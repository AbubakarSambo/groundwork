/**
 * WRITING THE ASSESSMENT, JUST AFTER THE CONVERSATION IS FINISHED (layer 1; the shape and the rules are in the-assessment.ts).
 *
 * Called on every path that ends a conversation: finishTheSession (the person, and the clock), setup's commit (the lead's
 * first check-in), decline, and a session nobody opened, closed as missed (no words, so no model call). Never awaited by the
 * close itself: the session is finished the moment Groundwork says so, and this runs after.
 *
 * One model call fills every part. The completeness check then matches every message the person sent to items; a second
 * call reads only what the first left unmatched, and anything still unmatched is kept whole. Then the assessment is stored,
 * marked ready. ASSESSMENT_READY is emitted by the caller once the readers that read from it have written
 * (theAssessmentIsReady), even when the read failed, so no listener waits for ever.
 *
 * MEASURED. Each assessment logs one line, "assessment-measure", with the model calls it made and the milliseconds from the
 * close to ready, and keeps both on the assessment, so the with-against-without test can read them.
 */
import { theDocumentsInOneRead, WITH_ITS_READING } from '../documents/what-a-document-says';
import { whoTheyMeant } from '../grounds/who-they-meant';
import { theSpeakerLine } from './the-person-speaking';
import { everybodyMayOpen } from './a-private-documents-numbers-stay-with-it';
import { GroundworkEvents, type AssessmentReadyEvent } from '../../common/events';
import {
  ASSESSMENT_PROMPT_KEY, THE_ASSESSMENT_PROMPT, theAssessmentSchemaFor, THE_ASSESSMENT_KIND, THE_ASSESSMENT_VERSION,
  theFilesPromptVersion, theMaterialAsText, theUnmatchedAsText, thePartsFrom, theUnmatched, withTheSecondRead, withWhatIsLeftKeptWhole, withTheOtherLineOnEachClaim, withWhatIsAboutTheLeadSetAside, withWhomEachItemIsAbout, theTwoPartsOfSetup,
  theItemsToCompareAgainst, thePreviousWithItsCorrections, theAssessmentIn, theColumnWith, whenItWasSaid,
  type AMessage, type AnItem, type AnotherPersonsLine, type HowItEnded, type TheAssessment, type TheMaterial, type TheReadParts,
} from './the-assessment';
import { whatTheySayAgainstTheLead, THE_TIMES_IT_IS_ASKED } from './what-they-say-against-the-lead';
import { oneOfEach } from './what-happened-to-what-they-said';
import { mayReadTheLine, EVERYBODY } from './who-may-read-a-line';
import { theRecordAcrossTime, theLeadsViewOf, type AnAssessmentSeen } from '../patterns/patterns-across-the-assessments';
import { theInterventionsAfter, type AnIntervention } from '../patterns/the-next-step-for-each-pattern';
import { theIdReadBack, theLeadsMarksOn } from '../patterns/what-the-record-shows-the-lead';

export interface AssessmentDeps {
  prisma: any;
  anthropic: { extract: <T>(system: string, history: { role: string; content: string }[], tool: any, options?: any) => Promise<T | null> };
  prompts?: { getActive?: (key: string) => Promise<{ id: string; content: string }> } | null;
  events?: { emit: (event: string, payload: unknown) => unknown } | null;
  logger?: { log: (m: string) => void; warn: (m: string) => void };
  /** The CONTEXT_ENABLED flag: off, every document is its uploader's alone (who-can-see-a-document.ts). On unless said. */
  contextEnabled?: boolean;
}

/** What setup gives beside the conversation: the lead's setup messages, and what she typed in the form (her notes on each person, the timing). */
export interface TheSetupGiven {
  words: string[];
  /** For each of `words`, in the same order, the question Groundwork had just asked, where there was one. */
  asked?: (string | null)[];
  given: string[];
}

export interface HowToAssess {
  howItEnded: HowItEnded;
  /** When the conversation was closed, for the time from close to ready. */
  closedAt: Date;
  setup?: TheSetupGiven | null;
  /** Where the person's turns arrived, when the caller knows it. */
  channel?: TheAssessment['about']['channel'];
}

const isoOf = (d: unknown): string | null => (d ? new Date(d as any).toISOString() : null);
const fullName = (u: any, given?: string | null) => [u?.firstName, u?.lastName].filter(Boolean).join(' ').trim() || (given ?? '').trim() || 'This person';

/** The assessment of one check-in, read from its column, or null. */
export async function theAssessmentOf(prisma: any, checkInId: string): Promise<TheAssessment | null> {
  const row = await prisma.checkIn.findUnique({ where: { id: checkInId }, select: { sessionReport: true } }).catch(() => null);
  return theAssessmentIn(row?.sessionReport);
}

/**
 * This person's assessments before this session, oldest first, the missed ones left out (assessment test, 2 November): a session
 * nobody answered holds nothing to compare against, so "last time" is the last conversation they had, and a missed Thursday between
 * two answered Mondays no longer breaks the run that patterns and next steps are counted across.
 */
async function theirEarlierAssessments(prisma: any, participantId: string, beforeSession?: number): Promise<AnAssessmentSeen[]> {
  const rows = ((await prisma.checkIn.findMany({
    where: { participantId, ...(beforeSession != null ? { sessionNumber: { lt: beforeSession } } : {}) },
    orderBy: { sessionNumber: 'asc' },
    select: { id: true, sessionNumber: true, completedAt: true, sessionReport: true },
  }).catch(() => [])) ?? []) as any[];
  return rows.map((r) => ({ checkInId: r.id, sessionNumber: r.sessionNumber, on: isoOf(r.completedAt), assessment: theAssessmentIn(r.sessionReport) as TheAssessment }))
    .filter((s) => !!s.assessment && s.assessment.about?.howItEnded !== 'missed');
}

export async function assessTheConversation(deps: AssessmentDeps, checkInId: string, how: HowToAssess): Promise<TheAssessment | null> {
  const log = deps.logger ?? { log: () => undefined, warn: () => undefined };
  let modelCalls = 0;
  let modelFailed = false;
  let row: any = null;
  try {
    row = await deps.prisma.checkIn.findUnique({
      where: { id: checkInId },
      select: {
        id: true, groundId: true, participantId: true, sessionNumber: true, startedAt: true, completedAt: true, whatWeHave: true, sessionReport: true,
        turns: { orderBy: { createdAt: 'asc' }, select: { id: true, role: true, content: true, createdAt: true } },
        participant: { select: { partyType: true, nameGiven: true, roleAsDescribed: true, user: { select: { firstName: true, lastName: true, jobTitle: true } } } },
        ground: { select: { label: true, initiator: { select: { firstName: true, lastName: true } } } },
      },
    });
    if (!row) return null;

    /* The messages, numbered: setup's words first, then each thing the person said in the check-in. */
    const messages: AMessage[] = [];
    const said = new Map<number, string>();
    const setupWords = (how.setup?.words ?? []).map((w, i) => ({ content: String(w ?? '').trim(), asked: String(how.setup?.asked?.[i] ?? '').trim() || null })).filter((w) => w.content);
    const setup = how.setup ? { words: setupWords.map((w, i) => ({ n: i + 1, ...w })), given: how.setup.given.filter(Boolean) } : null;
    for (const w of setup?.words ?? []) { messages.push({ n: w.n, turnId: null, where: 'setup', at: null }); said.set(w.n, w.content); }
    const turns: TheMaterial['turns'] = [];
    for (const t of (row.turns ?? []) as any[]) {
      const content = String(t.content ?? '').trim();
      if (!content) continue;
      if (t.role === 'PERSON') {
        const n = messages.length + 1;
        messages.push({ n, turnId: t.id, where: 'check-in', at: isoOf(t.createdAt) });
        said.set(n, content);
        turns.push({ role: 'person', content, n });
      } else turns.push({ role: 'groundwork', content });
    }

    const isTheLead = row.participant?.partyType === 'INITIATOR';
    const who = fullName(row.participant?.user, row.participant?.nameGiven);
    /* The role they were given: their own title; the lead's own description of herself. Never the lead's words about somebody else (decision 30). */
    const givenRole = row.participant?.user?.jobTitle ?? (isTheLead ? row.participant?.roleAsDescribed ?? null : null);
    const earlier = await theirEarlierAssessments(deps.prisma, row.participantId, row.sessionNumber);
    const previous = earlier[earlier.length - 1] ?? null;
    /*
     * THE TEAM'S PRIORITIES ARE THE TEAM'S, PLUS THIS PERSON'S OWN, AND NEVER ANOTHER PERSON'S (fix plan 17 November, group B). Every aim on
     * the ground was handed to every person's read as "the team's priorities", Mary's own "35" among them, so the read of Sam and of Asha
     * wrote "My own aim is 35." as theirs, and the board and Today then said Mary, Sam and Asha aim for 35, though the invitation promises
     * that only she and the lead see her share. Said once here, where the read's material is made, so no later page has to hide it.
     */
    /* The lead's read is given every goal on record by id, so a goal she changes, with her yes, is named (a-goal-changed-by-its-lead). */
    const goalsOnRecord = row.participant?.partyType === 'INITIATOR'
      ? (((await deps.prisma.groundObjective?.findMany?.({ where: { groundId: row.groundId }, select: { id: true, name: true, target: true }, orderBy: { sortOrder: 'asc' } })?.catch?.(() => [])) ?? []) as any[])
      : [];
    const priorities = (((await deps.prisma.groundObjective?.findMany?.({ where: { groundId: row.groundId }, select: { name: true, ownerParticipantId: true } })?.catch?.(() => [])) ?? []) as any[])
      .filter((o) => !o.ownerParticipantId || o.ownerParticipantId === row.participantId)
      .map((o) => String(o.name ?? '').trim()).filter(Boolean);
    /*
     * Their promises still open on the record: the read says what happened to each, and the settling reads that. Every open one, a promise
     * written from earlier words of this same session included (Msingi round 2, M18): a finished session takes words again in its period, so
     * Imani's "486 of 486, file attached" on Friday is read again with the promise of the count she made on Monday, and delivers it.
     */
    const openPromises = (((await deps.prisma.groundCommitment?.findMany?.({
      where: { groundId: row.groundId, participantId: row.participantId, status: 'UNKNOWN' },
      select: { id: true, text: true, whenSaid: true, createdAt: true }, orderBy: { createdAt: 'asc' }, take: 20,
    })?.catch?.(() => [])) ?? []) as any[]).map((c) => ({ id: String(c.id), text: String(c.text ?? ''), whenSaid: c.whenSaid ?? null, saidOn: isoOf(c.createdAt)?.slice(0, 10) ?? null })).filter((c) => c.text);
    /*
     * WHAT THE LEAD ATTACHED, WHICH EVERYBODY ON THE CHECK-IN MAY OPEN. A lead who puts the team's numbers in a sheet has given
     * them as surely as if she had typed them (Hafsah, 22 September), and what her assessment reads reaches everybody: the team's
     * aims. So her documents everybody may open are read with her words, and one marked "Only you" or "Only the lead" is not
     * (a-private-documents-numbers-stay-with-it.ts). A document she attached in setup is not among setup's words, so this is
     * the only way its numbers reach the aims.
     */
    const documents = isTheLead
      /* One read shared by her documents, each whole or as the reading of the whole of it, and never cut without saying so. */
      ? theDocumentsInOneRead((((await deps.prisma.groundDocument?.findMany?.({
          where: { groundId: row.groundId, participantId: row.participantId },
          orderBy: { createdAt: 'asc' },
          select: { fileName: true, content: true, visibility: true, ...WITH_ITS_READING },
        })?.catch?.(() => [])) ?? []) as any[])
          .filter((d) => everybodyMayOpen(d, deps.contextEnabled !== false) && String(d.content ?? '').trim()))
          .map((d) => ({ name: String(d.fileName ?? 'A document'), content: d.says.trim() }))
      : [];
    /*
     * WHAT THE OTHERS IN THIS CHECK-IN HAVE SAID, so a claim is weighed against the record and not against this person's words alone
     * (Msingi rounds 5 to 7, R5-13). Tobi's "Kisumu live 9 Nov" was counted as unproven work though Lerato said Kisumu is running; Lerato's
     * "count done and loaded" stood though Imani was still waiting on her for the count file. As everybody in the check-in may read them.
     */
    const ground = ((await deps.prisma.ground?.findUnique?.({ where: { id: row.groundId }, select: { whoSeesTargets: true } })?.catch?.(() => null)) ?? null) as any;
    const othersOnTheRecord: AnotherPersonsLine[] = ((((await deps.prisma.recordEntry?.findMany?.({
      where: { disputedAt: null, participantId: { not: row.participantId }, participant: { groundId: row.groundId, leftAt: null } },
      orderBy: { createdAt: 'asc' },
      take: 120,
      select: { text: true, type: true, standing: true, aboutParticipantId: true, participantId: true, checkInId: true, createdAt: true, saidWordForWord: true, participant: { select: { nameGiven: true, user: { select: { firstName: true, lastName: true } } } } },
    })?.catch?.(() => [])) ?? []) as any[])
      .filter((r) => mayReadTheLine(r, EVERYBODY, ground?.whoSeesTargets ?? null) && String(r.text ?? '').trim())
      .map((r, i) => ({ id: `o${i + 1}`, who: fullName(r.participant?.user, r.participant?.nameGiven), on: isoOf(r.createdAt)?.slice(0, 10) ?? null, words: String(r.text).trim(), saidWordForWord: r.saidWordForWord === true, participantId: r.participantId, checkInId: r.checkInId ?? null })));
    /*
     * AND WHAT THEY SENT (Msingi round 8, R8-6). Imani was told five times that nothing on the record backs what she said, though Kito's
     * inspection report holds the county certificate for the destruction she reported and Lerato's recount gives her figure. A claim is
     * backed by the record, not only by a file of the person's own: so the documents somebody else in the check-in shared with everybody are
     * read beside their lines, and the model judges whether one bears the claim out. Never a document only its sender or the lead may open.
     */
    const theirDocuments = theDocumentsInOneRead((((await deps.prisma.groundDocument?.findMany?.({
      where: { groundId: row.groundId, isConversation: false, participantId: { not: row.participantId } },
      orderBy: { createdAt: 'asc' },
      take: 20,
      select: { fileName: true, content: true, visibility: true, participantId: true, createdAt: true, ...WITH_ITS_READING, participant: { select: { leftAt: true, nameGiven: true, user: { select: { firstName: true, lastName: true } } } } },
    })?.catch?.(() => [])) ?? []) as any[])
      .filter((d) => d.participantId && !d.participant?.leftAt && everybodyMayOpen(d, deps.contextEnabled !== false) && String(d.content ?? '').trim()), 8_000);
    for (const d of theirDocuments) {
      othersOnTheRecord.push({ id: `o${othersOnTheRecord.length + 1}`, who: fullName(d.participant?.user, d.participant?.nameGiven), on: isoOf(d.createdAt)?.slice(0, 10) ?? null, words: `sent "${String(d.fileName ?? 'a document')}", which says: ${d.says.replace(/\s+/g, ' ').trim()}`, saidWordForWord: false, participantId: d.participantId, checkInId: null });
    }
    /* The one coaching step put to them and not yet finished, so what they say became of it is read from their words (group H). */
    const coaching = await deps.prisma.coachingState?.findUnique?.({ where: { participantId: row.participantId }, select: { currentStep: true, history: true } })?.catch?.(() => null);
    const raised = Array.isArray(coaching?.history) ? (coaching.history as any[])[coaching.history.length - 1] : null;
    const theirStep = coaching?.currentStep && raised?.step === coaching.currentStep && raised?.outcome == null && raised?.raisedAtSession != null ? String(coaching.currentStep) : null;
    /* The same promise written twice is put once; what is read about it settles both rows. */
    const openOnce = oneOfEach(openPromises);
    const material: TheMaterial = {
      who, speaking: theSpeakerLine(row.participant), isTheLead, theLead: isTheLead ? null : fullName(row.ground?.initiator, null), checkIn: row.ground?.label ?? null,
      on: isoOf(row.startedAt ?? row.completedAt ?? how.closedAt)?.slice(0, 10) ?? null, givenRole, priorities, goalsOnRecord, turns, setup, documents,
      draft: {
        claims: (((row.whatWeHave as any)?.claims ?? []) as any[]).map((c) => [c.said, c.number && `(${c.number}${c.measure ? ` ${c.measure}` : ''})`, c.date && `by ${c.date}`].filter(Boolean).join(' ')).filter(Boolean),
        /* The end card's lines are read from this assessment now, so they are not handed back to it as a draft. */
        lines: [],
      },
      previous: previous ? { checkInId: previous.checkInId, on: previous.on, items: theItemsToCompareAgainst(previous.assessment) } : null,
      openPromises: openOnce,
      othersOnTheRecord,
      theirStep,
    };

    /* Which instructions run: a stored version wins over the file, as with every prompt, and the one that ran is recorded. */
    const stored = deps.prompts?.getActive ? await deps.prompts.getActive(ASSESSMENT_PROMPT_KEY).catch(() => null) : null;
    const instructions = stored?.content ?? THE_ASSESSMENT_PROMPT;
    const opts = { hasSetup: !!setup, previous: previous ? { checkInId: previous.checkInId, on: previous.on } : null, givenRole, compares: openOnce.length > 0, isTheLead };
    const schema = theAssessmentSchemaFor({ hasSetup: opts.hasSetup, compares: !!opts.previous || opts.compares, isTheLead });

    let parts: TheReadParts = thePartsFrom(null, said, { ...opts, read: 1 });
    let matchedFirst = 0;
    let addedSecond = 0;
    let keptWhole = 0;
    if (messages.length) {
      modelCalls += isTheLead ? 1 : 1 + THE_TIMES_IT_IS_ASKED;
      /* What is said against the lead is asked on its own, beside the large read and whether or not that works (what-they-say-against-the-lead.ts). */
      const [first, against] = await Promise.all([
        deps.anthropic.extract<any>(instructions, [{ role: 'user', content: theMaterialAsText(material) }], schema as any, { patient: true })
          .catch((err: any) => { log.warn(`Assessment of ${checkInId}: the first read failed: ${err?.message ?? err}`); return null; }),
        isTheLead ? Promise.resolve<AnItem[] | null>([]) : whatTheySayAgainstTheLead((i, m, sc, o) => deps.anthropic.extract<any>(i, m as any, sc, o), { lead: material.theLead ?? null, turns, said }),
      ]);
      if (!first) modelFailed = true;
      /* Not asked: nothing of this conversation is stored where the lead reads it. The read is owed, and run again. */
      const unchecked = against === null;
      if (unchecked) { modelFailed = true; log.warn(`Assessment of ${checkInId}: what is said against the lead could not be asked, so nothing was stored.`); }
      parts = { ...thePartsFrom(unchecked ? null : first, said, { ...opts, read: 1 }), aboutTheLead: against ?? [] };
      let unmatched = theUnmatched(parts, messages);
      matchedFirst = messages.length - unmatched.length;
      /* THE COMPLETENESS CHECK: a second read only for what the first left unmatched. */
      if (unmatched.length && first && !unchecked) {
        modelCalls += 1;
        const second = await deps.anthropic.extract<any>(instructions, [{ role: 'user', content: theUnmatchedAsText(material, unmatched) }], schema as any, { patient: true })
          .catch((err: any) => { log.warn(`Assessment of ${checkInId}: the second read failed: ${err?.message ?? err}`); return null; });
        if (second) {
          parts = withTheSecondRead(parts, thePartsFrom(second, said, { ...opts, read: 2 }));
          const still = theUnmatched(parts, messages);
          addedSecond = unmatched.length - still.length;
          unmatched = still;
        }
      }
      keptWhole = unmatched.length;
      if (!unchecked) parts = withTheOtherLineOnEachClaim(withWhatIsLeftKeptWhole(parts, unmatched, said), othersOnTheRecord);
    }
    /* A complaint about the lead, and all read from the same messages, leaves every section before anything reads them. */
    const setAside = withWhatIsAboutTheLeadSetAside(isTheLead ? withWhomEachItemIsAbout(parts, await theTeamByName(deps.prisma, row.groundId, row.participantId)) : parts);
    const { herUpdate, ...theParts } = setAside.parts;
    parts = theParts;

    /* Setup in two parts: her own update is her first check-in, written as its turns (theTwoPartsOfSetup and herFirstCheckIn, below). */
    const theMessages = theTwoPartsOfSetup(messages, herUpdate);
    if (how.howItEnded === 'setup saved' && setup && !(row.turns ?? []).length) await herFirstCheckIn(deps.prisma, checkInId, theMessages, setup.words, log);

    const readyAt = new Date();
    const assessment: TheAssessment = {
      kind: THE_ASSESSMENT_KIND,
      version: THE_ASSESSMENT_VERSION,
      about: {
        checkInId, groundId: row.groundId, participantId: row.participantId, who, isTheLead, checkIn: row.ground?.label ?? null,
        sessionNumber: row.sessionNumber, startedAt: isoOf(row.startedAt), endedAt: isoOf(row.completedAt ?? how.closedAt),
        channel: how.channel ?? (how.howItEnded === 'setup saved' ? 'setup' : 'not known'), howItEnded: how.howItEnded,
      },
      ...parts,
      ...(setAside.keptFromTheLead ? { keptFromTheLead: setAside.keptFromTheLead } : {}),
      messages: theMessages,
      completeness: { messages: messages.length, matchedByTheFirstRead: matchedFirst, addedByTheSecondRead: addedSecond, keptWhole, ready: true },
      promptVersionId: stored?.id ?? null,
      promptFromFile: stored ? null : theFilesPromptVersion(),
      measure: { modelCalls, msFromCloseToReady: readyAt.getTime() - how.closedAt.getTime(), readyAt: readyAt.toISOString(), modelFailed },
    };

    /* LAYERS 2 AND 3: what this person's record shows over time, and the next step for each pattern, carried from the last one. */
    const seen: AnAssessmentSeen[] = [...earlier, { checkInId, sessionNumber: row.sessionNumber, on: assessment.about.endedAt, assessment }];
    const leadsView = isTheLead ? null : await theLeadsSetupViewOf(deps.prisma, row.groundId, who);
    const acrossTime = theRecordAcrossTime(row.participantId, seen, leadsView);
    const patterns = acrossTime.patterns;
    assessment.acrossTime = acrossTime;
    /* The lead's marks are carried; a pattern she said was wrong stays corrected: its steps end and no new one starts (the first principle). */
    const marks = theLeadsMarksOn(previous?.assessment);
    if (Object.keys(marks).length) assessment.theLeadsMarks = marks;
    const wrong = new Set(Object.entries(marks).filter(([, m]) => m?.mark === 'WRONG').map(([id]) => theIdReadBack(id)?.key).filter(Boolean));
    const carried = ((previous?.assessment.interventions ?? []) as AnIntervention[]).map((i) => (wrong.has(i.key) && (i.state === 'open' || i.state === 'waiting for the lead') ? { ...i, state: 'ended' as const } : i));
    assessment.interventions = theInterventionsAfter(carried, patterns.filter((p) => !wrong.has(p.key)), { checkInId, sessionNumber: row.sessionNumber });

    await deps.prisma.checkIn.update({ where: { id: checkInId }, data: { sessionReport: theColumnWith(assessment, row.sessionReport) as any } });
    /* What this person said is weighed against the others' claims now, in this same read, not only at their next check-in. */
    await theirClaimsWeighedAgain(deps.prisma, assessment, othersOnTheRecord).catch((err: any) => log.warn(`Weighing the others' claims after ${checkInId} failed: ${err?.message ?? err}`));
    /* A correction of an earlier item is kept on that item, as its history (once fixed, it stays fixed). */
    if (previous) {
      const corrected = thePreviousWithItsCorrections(previous.assessment, assessment.corrections, checkInId, readyAt);
      if (corrected) {
        const before = await deps.prisma.checkIn.findUnique({ where: { id: previous.checkInId }, select: { sessionReport: true } }).catch(() => null);
        await deps.prisma.checkIn.update({ where: { id: previous.checkInId }, data: { sessionReport: theColumnWith(corrected, before?.sessionReport) as any } }).catch(() => undefined);
      }
    }
    log.log(`assessment-measure checkIn=${checkInId} ended="${how.howItEnded}" calls=${modelCalls} msFromClose=${assessment.measure.msFromCloseToReady} messages=${messages.length} matchedFirst=${matchedFirst} addedSecond=${addedSecond} keptWhole=${keptWhole} patterns=${patterns.length} prompt=${assessment.promptVersionId ?? assessment.promptFromFile}`);
    return assessment;
  } catch (err: any) {
    log.warn(`Assessment of ${checkInId} could not be written: ${err?.message ?? err}`);
    return null;
  }
}

/** The people on the check-in other than the speaker, matched by the name the speaker used (whoTheyMeant: never a guess between two). */
async function theTeamByName(prisma: any, groundId: string, speakerId: string): Promise<(name: string) => string | null> {
  const people = ((await Promise.resolve(prisma.groundParticipant?.findMany?.({
    where: { groundId, id: { not: speakerId } },
    select: { id: true, email: true, nameGiven: true, user: { select: { firstName: true, lastName: true } } },
  })).catch(() => [])) ?? []) as any[];
  const parties = people.map((p) => ({ id: String(p.id), email: String(p.email ?? ''), name: [p.user?.firstName, p.user?.lastName].filter(Boolean).join(' ').trim() || p.nameGiven || null }));
  return (name: string) => whoTheyMeant(name, parties)?.id ?? null;
}

/**
 * HER FIRST CHECK-IN, AS ITS TURNS (Hafsah, 4 November 2026: one conversation on screen, "stored in two parts: setup facts stay private
 * to whoever runs the check-in; her 'where things stand today' is saved as her first check-in under the normal rules"). The messages the
 * read named as her own update are written onto session 1, each after the question Groundwork had asked, in the order she said them,
 * and each message keeps its turn, so her first check-in is a check-in like anybody's. Setup's own messages are never written as turns:
 * they stay setup's, in LeadSetupWords, read only by whoever runs the check-in. Written once: a session that already has turns is left.
 */
async function herFirstCheckIn(prisma: any, checkInId: string, messages: AMessage[], words: { n: number; content: string; asked?: string | null }[], log: { warn: (m: string) => void }): Promise<void> {
  const hers = messages.filter((m) => m.where === 'check-in' && !m.turnId);
  if (!hers.length || !prisma.conversationTurn?.create) return;
  let at = Date.now() - hers.length * 2;
  try {
    for (const m of hers) {
      const w = words.find((x) => x.n === m.n);
      if (!w) continue;
      if (w.asked) await prisma.conversationTurn.create({ data: { checkInId, role: 'AI', content: w.asked, createdAt: new Date(at++) } });
      const turn = await prisma.conversationTurn.create({ data: { checkInId, role: 'PERSON', content: w.content, createdAt: new Date(at++) } });
      m.turnId = turn?.id ?? null;
      m.at = new Date(at - 1).toISOString();
    }
  } catch (err: any) {
    log.warn(`Her first check-in's turns on ${checkInId} could not be written: ${err?.message ?? err}`);
  }
}

/**
 * THE ASSESSMENT AND WHAT WAS READ FROM IT ARE READY: said once, after the readers that read from it (the waits and the promises)
 * have written, so whatever listens (the board's records, the patterns, the report) never reads before them. Said on every path,
 * whether or not the assessment could be written, so no listener waits for ever.
 */
export function theAssessmentIsReady(deps: Pick<AssessmentDeps, 'events'>, e: AssessmentReadyEvent): void {
  deps.events?.emit(GroundworkEvents.ASSESSMENT_READY, e satisfies AssessmentReadyEvent);
}

/**
 * THE WEIGHING FOLLOWS THE NEW LINE (Msingi round 7; group H follow-up, 6 December 2026). Lerato said on 9 November that the Kisumu count
 * was done; Imani said on 11 November that she was still waiting on Lerato for the count file. Lerato's claim was weighed only when Lerato
 * was read, before Imani spoke, so it stood unweighed until Lerato spoke again. Imani's read is given Lerato's line too, and her own claim
 * is weighed against it (`theRecord`, `otherLine`); two lines that agree or go against each other do so both ways round, so the same mark
 * is put on Lerato's claim here, with Imani's words, and Lerato's record across time is read again from her own assessments. No second
 * read and no second list: it is the one read of the person who has just spoken. Only words everybody in the check-in may read are put on
 * somebody else's claim.
 */
async function theirClaimsWeighedAgain(prisma: any, a: TheAssessment, others: AnotherPersonsLine[]): Promise<void> {
  const sq = (t: unknown) => String(t ?? '').toLowerCase().replace(/[\s.!?]+$/, '').replace(/\s+/g, ' ').trim();
  const touched = new Set<string>();
  for (const w of a.claims ?? []) {
    const line = w.otherLine as { who?: string; words?: string } | undefined;
    const o = line && others.find((x) => x.who === line.who && x.words === line.words);
    if (!o?.checkInId || !o.participantId || w.whoMaySee !== 'the people in this check-in' || (w.theRecord !== 'agrees' && w.theRecord !== 'says otherwise')) continue;
    const row = await prisma.checkIn.findUnique({ where: { id: o.checkInId }, select: { sessionReport: true } }).catch(() => null);
    const theirs = theAssessmentIn(row?.sessionReport);
    const claim = (theirs?.claims ?? []).find((c) => sq(c.words) && (sq(o.words).includes(sq(c.words)) || sq(c.words).includes(sq(o.words))));
    if (!theirs || !claim) continue;
    claim.theRecord = w.theRecord;
    claim.otherLine = { who: a.about.who, on: (whenItWasSaid(a, w, null) ?? a.about.endedAt)?.slice(0, 10) ?? null, words: w.words, saidWordForWord: w.saidWordForWord === true };
    await prisma.checkIn.update({ where: { id: o.checkInId }, data: { sessionReport: theirs as any } });
    touched.add(o.participantId);
  }
  /* Their record across time, read again from their own assessments, kept on the newest as always. */
  for (const participantId of touched) {
    const seen = await theirEarlierAssessments(prisma, participantId);
    const newest = seen[seen.length - 1];
    if (!newest) continue;
    const leadsView = newest.assessment.about?.isTheLead ? null : await theLeadsSetupViewOf(prisma, a.about.groundId, newest.assessment.about?.who ?? '');
    const row = await prisma.checkIn.findUnique({ where: { id: newest.checkInId }, select: { sessionReport: true } }).catch(() => null);
    const stored = theAssessmentIn(row?.sessionReport);
    if (stored) await prisma.checkIn.update({ where: { id: newest.checkInId }, data: { sessionReport: { ...stored, acrossTime: theRecordAcrossTime(participantId, seen, leadsView) } as any } });
  }
}

/**
 * THE LEAD'S VIEW OF THIS PERSON, for the bias check (Hafsah, 2 November 2026: "the lead's own words about people in setup as her
 * view"): her setup assessment's words about them. Read only for a participant's assessment, and kept on it for the lead alone.
 */
async function theLeadsSetupViewOf(prisma: any, groundId: string, who: string) {
  const lead = await prisma.groundParticipant?.findFirst?.({
    where: { groundId, partyType: 'INITIATOR' },
    select: { id: true, nameGiven: true, user: { select: { firstName: true, lastName: true } } },
  })?.catch?.(() => null);
  if (!lead) return null;
  const rows = ((await prisma.checkIn.findMany({
    where: { participantId: lead.id },
    orderBy: { sessionNumber: 'asc' },
    select: { id: true, sessionNumber: true, completedAt: true, sessionReport: true },
  }).catch(() => [])) ?? []) as any[];
  const setup = rows.map((r) => ({ checkInId: r.id, sessionNumber: r.sessionNumber, on: isoOf(r.completedAt), assessment: theAssessmentIn(r.sessionReport) as TheAssessment }))
    .find((s) => !!s.assessment?.setup) ?? null;
  return theLeadsViewOf(who, setup, fullName(lead.user, lead.nameGiven));
}

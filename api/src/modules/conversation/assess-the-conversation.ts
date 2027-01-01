import { theDayOn, theOrganisationsZone, THE_PRODUCTS_OWN_ZONE } from '../../common/the-organisations-own-day';
/**
 * WRITING THE ASSESSMENT, JUST AFTER THE CONVERSATION IS FINISHED (layer 1; the shape and the rules are in the-assessment.ts).
 *
 * Called on every path that ends a conversation: finishTheSession (the person, and the clock), setup's commit (the lead's
 * first check-in), decline, and a session nobody opened, closed as missed (no words, so no model call). Never awaited by the
 * close itself: the session is finished the moment Groundwork says so, and this runs after.
 *
 * One model call fills every part. The completeness check then matches every message the person sent to items; a second
 * call reads only what the first left unmatched, and a message neither read took anything from is kept whole. Then the assessment is stored,
 * marked ready. ASSESSMENT_READY is emitted by the caller once the readers that read from it have written
 * (theAssessmentIsReady), even when the read failed, so no listener waits for ever.
 *
 * MEASURED. Each assessment logs one line, "assessment-measure", with the model calls it made and the milliseconds from the
 * close to ready, and keeps both on the assessment, so the with-against-without test can read them.
 */
import { inTheOrderSaid } from './the-order-things-were-said';
import { theBoardTheReadIsGiven } from './the-board-the-read-is-given';
import { theDocumentsInOneRead, WITH_ITS_READING } from '../documents/what-a-document-says';
import { whoTheyMeant } from '../grounds/who-they-meant';
import { theSpeakerLine } from './the-person-speaking';
import { everybodyMayOpen } from './a-private-documents-numbers-stay-with-it';
import { mayBeProof } from '../documents/what-kind-of-thing-a-document-is';
import { aDocumentsParts } from '../documents/a-documents-name';
import { GroundworkEvents, type AssessmentReadyEvent } from '../../common/events';
import {
  ASSESSMENT_PROMPT_KEY, THE_ASSESSMENT_PROMPT, theAssessmentSchemaFor, THE_ASSESSMENT_KIND, THE_ASSESSMENT_VERSION,
  theFilesPromptVersion, theMaterialAsText, theUnmatchedAsText, thePartsFrom, theUnmatched, withTheSecondRead, withWhatIsLeftKeptWhole, withTheOtherLineOnEachClaim, withProofOnlyWhereTheRecordHoldsIt, withWhatIsAboutTheLeadSetAside, withWhomEachItemIsAbout, theTwoPartsOfSetup,
  theItemsToCompareAgainst, theAssessmentIn, theColumnWith, whenItWasSaid,
  type AMessage, type AnItem, type AnotherPersonsLine, type HowItEnded, type TheAssessment, type TheMaterial, type TheReadParts,
} from './the-assessment';
import { withTheCorrectionsKept } from './a-correction-is-kept-on-its-item';
import { whatTheySayAgainstTheLead, THE_TIMES_IT_IS_ASKED } from './what-they-say-against-the-lead';
import { oneOfEach } from './what-happened-to-what-they-said';
import { withTheConfirmationsKept } from './confirmed-by-who-received-it';
import { theLinesThisReaderMayRead, EVERYBODY, THE_LEAD } from './who-may-read-a-line';
import { theTargetsNow, theirOpenPromisesAcrossTheOrganisation, thePromisesNow } from '../board/where-each-thing-stands-now';
import { theRecordAcrossTime, theLeadsViewOf, type AnAssessmentSeen, type AreAboutOneItem } from '../patterns/patterns-across-the-assessments';
import { theAccountOf, type TheAccount } from '../account/the-account';
import { theItemsALineNames } from '../reports/an-item-and-its-history';
import { theItemsTiedToALine } from '../account/the-facts-said';
import { theInterventionsAfter, type AnIntervention } from '../patterns/the-next-step-for-each-pattern';
import { theIdReadBack, theLeadsMarksOn } from '../patterns/what-the-record-shows-the-lead';

export interface AssessmentDeps {
  prisma: any;
  anthropic: { extract: <T>(system: string, history: { role: string; content: string }[], tool: any, options?: any) => Promise<T | null> };
  prompts?: { getActive?: (key: string) => Promise<{ id: string; content: string }> } | null;
  events?: { emit: (event: string, payload: unknown) => unknown; emitAsync?: (event: string, payload: unknown) => Promise<unknown> } | null;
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
        participant: { select: { partyType: true, nameGiven: true, roleAsDescribed: true, userId: true, user: { select: { firstName: true, lastName: true, jobTitle: true } } } },
        ground: { select: { label: true, organizationId: true, initiator: { select: { firstName: true, lastName: true } } } },
      },
    });
    if (!row) return null;
    /* Every day the reading is given is the organisation's own day, never the UTC one (theDayOn). */
    const zone = row.ground?.organizationId ? await theOrganisationsZone(deps.prisma as any, row.ground.organizationId).catch(() => null) : null;
    const dayOf = (d: unknown) => theDayOn(d as any, zone ?? THE_PRODUCTS_OWN_ZONE);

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
      ? await theTargetsNow<any>(deps.prisma, { groundId: row.groundId }, { select: { id: true, name: true, target: true, dueOn: true }, orderBy: { sortOrder: 'asc' } })
      : [];
    const priorities = (await theTargetsNow<any>(deps.prisma, { groundId: row.groundId }, { select: { name: true, ownerParticipantId: true } }))
      .filter((o) => !o.ownerParticipantId || o.ownerParticipantId === row.participantId)
      .map((o) => String(o.name ?? '').trim()).filter(Boolean);
    /*
     * Their promises still open on the record: the read says what happened to each, and the settling reads that. Every open one, a promise
     * written from earlier words of this same session included (Msingi round 2, M18): a finished session takes words again in its period, so
     * Imani's "486 of 486, file attached" on Friday is read again with the promise of the count she made on Monday, and delivers it.
     */
    /* In every check-in of theirs in this organisation (theirOpenPromisesAcrossTheOrganisation, retest 14, D-02-R14-07): one person, one set of promises. */
    const openPromises = (await theirOpenPromisesAcrossTheOrganisation<any>(deps.prisma, row.groundId, row.participantId, {
      select: { id: true, text: true, action: true, whenSaid: true, createdAt: true, alsoSaidAs: true }, orderBy: { createdAt: 'asc' }, take: 30,
    })).map((c) => ({ id: String(c.id), text: String(c.text ?? ''), action: String(c.action ?? '').trim() || null, whenSaid: c.whenSaid ?? null, saidOn: dayOf(c.createdAt), alsoSaidAs: (c.alsoSaidAs ?? []) as string[] })).filter((c) => c.text);
    /* And those this conversation settled, so words about one later in it name it and never keep it again (retest 53, D-03-R53-01). Known by the
       check-in that settled it: settledAt is the day it happened, so one forgotten yesterday was settled "before" this conversation began. */
    const settledHere = (await thePromisesNow<any>(deps.prisma, { groundId: row.groundId, participantId: row.participantId, status: { in: ['DONE', 'NOT_DONE'] }, settledInCheckInId: checkInId }, {
      select: { id: true, text: true, action: true, whenSaid: true, createdAt: true, alsoSaidAs: true, status: true }, take: 30,
    }).catch(() => [])).map((c) => ({ id: String(c.id), text: String(c.text ?? ''), action: String(c.action ?? '').trim() || null, whenSaid: c.whenSaid ?? null, saidOn: dayOf(c.createdAt), alsoSaidAs: (c.alsoSaidAs ?? []) as string[], settled: c.status === 'DONE' ? 'kept' : 'not kept' })).filter((c) => c.text);
    openPromises.push(...settledHere);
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
    /* Each person's current word only (fix plan 14, T5): a line its person later replaced is no line to weigh a claim against. */
    const othersOnTheRecord: AnotherPersonsLine[] = ((((await deps.prisma.recordEntry?.findMany?.({
      where: { disputedAt: null, participantId: { not: row.participantId }, participant: { groundId: row.groundId, leftAt: null }, ...theLinesThisReaderMayRead(EVERYBODY, ground?.whoSeesTargets ?? null) },
      orderBy: { createdAt: 'asc' },
      take: 120,
      select: { id: true, text: true, type: true, standing: true, aboutParticipantId: true, participantId: true, checkInId: true, createdAt: true, saidWordForWord: true, participant: { select: { nameGiven: true, user: { select: { firstName: true, lastName: true } } } } },
    })?.catch?.(() => [])) ?? []) as any[])
      .filter((r) => String(r.text ?? '').trim())
      .map((r, i) => ({ id: `o${i + 1}`, who: fullName(r.participant?.user, r.participant?.nameGiven), on: dayOf(r.createdAt), words: String(r.text).trim(), saidWordForWord: r.saidWordForWord === true, participantId: r.participantId, checkInId: r.checkInId ?? null, ...(r.id ? { lineId: String(r.id) } : {}) })));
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
      select: { fileName: true, content: true, visibility: true, participantId: true, createdAt: true, holds: true, origin: true, ...WITH_ITS_READING, participant: { select: { leftAt: true, nameGiven: true, user: { select: { firstName: true, lastName: true } } } } },
    })?.catch?.(() => [])) ?? []) as any[])
      .filter((d) => d.participantId && mayBeProof(d.origin) && !d.participant?.leftAt && everybodyMayOpen(d, deps.contextEnabled !== false) && String(d.content ?? '').trim()), 8_000);
    for (const d of theirDocuments) {
      othersOnTheRecord.push({ id: `o${othersOnTheRecord.length + 1}`, who: fullName(d.participant?.user, d.participant?.nameGiven), on: dayOf(d.createdAt), words: `sent ${aDocumentsParts({ fileName: d.fileName, ...(d.holds ?? {}) }).said}, which says: ${d.says.replace(/\s+/g, ' ').trim()}`, saidWordForWord: false, participantId: d.participantId, checkInId: null });
    }
    /*
     * WHAT THE RECORD HOLDS WITH EACH MESSAGE (decided for the client, 15 December 2026). A file is beside the message it came with: the one
     * whose words are the note kept with the file when it was stored (a WhatsApp caption is both). A file sent with no message is on record
     * for this conversation as a whole, from its start until their next check-in starts (a session is over once the next starts). Their
     * Desk files are read in this check-in's organisation only. Links are read from the message itself. Never a guess from timestamps; the
     * lead's files the same as anybody's. A claim stands proved only where the record holds something for it (withProofOnlyWhereTheRecordHoldsIt).
     */
    const next = await deps.prisma.checkIn?.findFirst?.({ where: { groundId: row.groundId, participantId: row.participantId, sessionNumber: { gt: row.sessionNumber } }, orderBy: { sessionNumber: 'asc' }, select: { startedAt: true } })?.catch?.(() => null);
    const from = row.startedAt ?? row.turns?.[0]?.createdAt ?? null;
    const during = { ...(from ? { gte: new Date(from) } : {}), ...(next?.startedAt ? { lt: new Date(next.startedAt) } : {}) };
    /* Named only where everybody on the check-in may open it, and never what it holds: a private file's name and numbers stay with it
       (a-private-documents-numbers-stay-with-it), and what is on record is that the file is there. Only that: who may open it is never
       put to the read, because whatever the read is told it writes up, and the National Assembly report then listed "only Ngozi may
       open the watchlist file" as something needing the lead (the 21 December demo run, F2.3; no privacy notes in messages or screens). */
    /* Called by what the reading says it is (documents/a-documents-name.ts), never the name it was stored under: the read wrote the stored
       name into proofIs, and Ask and the reports said "idec-packaging-machinery.pdf" to Fatima (the 21 December demo run, F2.6, F2.7). */
    const aFile = (d: { fileName?: unknown; holds?: any }, open: boolean, where = '') => (open ? `${aDocumentsParts({ fileName: String(d.fileName ?? ''), ...(d.holds ?? {}) }).said}${theDatesItBears(d.holds)}${where}` : `a file of theirs${where}`);
    /*
     * WITH THE DAYS ITS READING FOUND (recording 18, F4.E4). Tunde's acknowledgement letter is dated 14 October 2026, but the read was handed
     * the file by its name alone, gave no day his wait began, and Hajiya Fatima read that he had waited on the Ministry "since Thursday 7
     * January", the day he said it. A file everybody may open is handed with the days it bears, so a wait that rests on it begins on its day.
     */
    const theDatesItBears = (holds: any): string => {
      const dates = (Array.isArray(holds?.dates) ? holds.dates : []).filter((x: any) => String(x?.what ?? '').trim() && String(x?.when ?? '').trim());
      return dates.length ? `, which reads ${dates.map((x: any) => `${String(x.what).trim()} ${String(x.when).trim()}`).join(', and ')}` : '';
    };
    const theirFiles = [
      ...(((await deps.prisma.groundDocument?.findMany?.({
        where: { groundId: row.groundId, participantId: row.participantId, isConversation: false, createdAt: during },
        select: { fileName: true, visibility: true, uploaderNote: true, holds: true, origin: true },
      })?.catch?.(() => [])) ?? []) as any[]).map((d) => ({ note: String(d.uploaderNote ?? '').trim(), is: aFile(d, everybodyMayOpen(d, deps.contextEnabled !== false), mayBeProof(d.origin) ? '' : ', notes written with an AI, which are not proof of anything'), proves: mayBeProof(d.origin) })),
      ...(row.participant?.userId && row.ground?.organizationId ? (((await deps.prisma.deskDocument?.findMany?.({
        where: { organizationId: row.ground.organizationId, addedByUserId: row.participant.userId, createdAt: during },
        select: { title: true, forEveryone: true },
      })?.catch?.(() => [])) ?? []) as any[]).map((d) => ({ note: '', is: aFile({ fileName: d.title }, d.forEveryone === true, ' on their Desk'), proves: true })) : []),
    ];
    const personTurns = turns.filter((t) => t.role === 'person');
    const sentOnTheirOwn: string[] = [];
    /* Which messages came with something that may be proof, and which with an AI's notes only (null is a file sent with no message). */
    const proves = new Set<number | null>();
    const anAisNotes = new Set<number | null>();
    for (const f of theirFiles) {
      const t = f.note ? personTurns.find((x) => x.content === f.note) : undefined;
      (f.proves ? proves : anAisNotes).add(t?.n ?? null);
      if (t) t.onRecord = [...(t.onRecord ?? []), f.is];
      else sentOnTheirOwn.push(f.is);
    }
    for (const t of personTurns) {
      const links = t.content.split(/\s+/).filter((w) => URL.canParse(w) && /^https?:$/.test(new URL(w).protocol));
      if (links.length) { t.onRecord = [...(t.onRecord ?? []), ...links.map((l) => `the link ${l}`)]; proves.add(t.n!); }
    }
    const among = (s: Set<number | null>) => (n: number) => s.has(null) || s.has(n);
    const holds = among(proves);
    /* The one coaching step put to them and not yet finished, so what they say became of it is read from their words (group H). */
    const coaching = await deps.prisma.coachingState?.findUnique?.({ where: { participantId: row.participantId }, select: { currentStep: true, history: true } })?.catch?.(() => null);
    const raised = Array.isArray(coaching?.history) ? (coaching.history as any[])[coaching.history.length - 1] : null;
    const theirStep = coaching?.currentStep && raised?.step === coaching.currentStep && raised?.outcome == null && raised?.raisedAtSession != null ? String(coaching.currentStep) : null;
    /* The same promise written twice is put once; what is read about it settles both rows. */
    const openOnce = oneOfEach(openPromises);
    /*
     * THEIR OWN EARLIER LINES THAT STAND NOW (fix plan 14, T5), from every earlier check-in of theirs in this one, the newest sixty, so the read
     * says which of them a later word of theirs replaces. Only the previous assessment was given, so Achieng's "it's 730" two days after her 760
     * could correct nothing, and every reader went on reading 760 as now. Their own lines, as the lead reads them, through the owner.
     */
    const earlierLines = (((await deps.prisma.recordEntry?.findMany?.({
      where: { participantId: row.participantId, disputedAt: null, checkInId: { not: checkInId }, checkIn: { sessionNumber: { lte: row.sessionNumber } }, ...theLinesThisReaderMayRead(THE_LEAD) },
      orderBy: { createdAt: 'desc' },
      take: 60,
      select: { id: true, text: true, createdAt: true, checkInId: true },
    })?.catch?.(() => [])) ?? []) as any[]).filter((r) => String(r.text ?? '').trim()).reverse();
    /* In the order they were said, the lines of one message by where they stand in it (the-order-things-were-said, fix plan 16, V1). */
    const earlierInOrder = await inTheOrderSaid(deps.prisma, earlierLines);
    const theirEarlierLines = earlierInOrder.map((r, i) => ({ id: `e${i + 1}`, entryId: String(r.id), on: dayOf(r.createdAt), words: String(r.text).trim() }));
    /* The board, as this person may read it: the records and the waits are read in this same call (one-source plan, step 2). */
    const theBoard = await theBoardTheReadIsGiven(deps.prisma, { groundId: row.groundId, participantId: row.participantId, checkInId, isTheLead }).catch(() => null);
    const material: TheMaterial = {
      who, speaking: theSpeakerLine(row.participant), isTheLead, theLead: isTheLead ? null : fullName(row.ground?.initiator, null), checkIn: row.ground?.label ?? null,
      on: dayOf(row.startedAt ?? row.completedAt ?? how.closedAt), givenRole, priorities, goalsOnRecord, turns, sentOnTheirOwn, setup, documents,
      draft: {
        claims: (((row.whatWeHave as any)?.claims ?? []) as any[]).map((c) => [c.said, c.number && `(${c.number}${c.measure ? ` ${c.measure}` : ''})`, c.date && `by ${c.date}`].filter(Boolean).join(' ')).filter(Boolean),
        /* The end card's lines are read from this assessment now, so they are not handed back to it as a draft. */
        lines: [],
      },
      previous: previous ? { checkInId: previous.checkInId, on: previous.on, items: theItemsToCompareAgainst(previous.assessment) } : null,
      openPromises: openOnce,
      othersOnTheRecord,
      theirEarlierLines: theirEarlierLines.map(({ entryId: _e, ...l }) => l),
      theirStep,
      board: theBoard?.board ?? null,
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
        deps.anthropic.extract<any>(instructions, [{ role: 'user', content: theMaterialAsText(material) }], schema as any, { patient: true, theRecord: true })
          .catch((err: any) => { log.warn(`Assessment of ${checkInId}: the first read failed: ${err?.message ?? err}`); return null; }),
        isTheLead ? Promise.resolve<AnItem[] | null>([]) : whatTheySayAgainstTheLead((i, m, sc, o) => deps.anthropic.extract<any>(i, m as any, sc, o), { lead: material.theLead ?? null, turns, said }),
      ]);
      if (!first) modelFailed = true;
      /* Not asked: nothing of this conversation is stored where the lead reads it. The read is owed, and run again. */
      const unchecked = against === null;
      if (unchecked) { modelFailed = true; log.warn(`Assessment of ${checkInId}: what is said against the lead could not be asked, so nothing was stored.`); }
      parts = { ...thePartsFrom(unchecked ? null : first, said, { ...opts, read: 1 }), aboutTheLead: against ?? [] };
      let unmatched = theUnmatched(parts, messages, said);
      matchedFirst = messages.length - unmatched.size;
      /* THE COMPLETENESS CHECK: a second read only for what the first left unmatched. */
      if (unmatched.size && first && !unchecked) {
        modelCalls += 1;
        const second = await deps.anthropic.extract<any>(instructions, [{ role: 'user', content: theUnmatchedAsText(material, unmatched, ((parts as any).promises ?? []).map((p: any) => [p.action ?? p.words, p.when].filter(Boolean).join(', ')).filter(Boolean)) }], schema as any, { patient: true, theRecord: true })
          .catch((err: any) => { log.warn(`Assessment of ${checkInId}: the second read failed: ${err?.message ?? err}`); return null; });
        if (second) {
          parts = withTheSecondRead(parts, thePartsFrom(second, said, { ...opts, read: 2 }));
          const still = theUnmatched(parts, messages, said);
          addedSecond = unmatched.size - still.size;
          unmatched = still;
        }
      }
      const withTheUnread = unchecked ? parts : withWhatIsLeftKeptWhole(parts, unmatched);
      keptWhole = (withTheUnread.everythingElse ?? []).length - (parts.everythingElse ?? []).length;
      parts = withProofOnlyWhereTheRecordHoldsIt(withTheOtherLineOnEachClaim(withTheUnread, othersOnTheRecord), holds, among(anAisNotes));
    }
    /* The lines the read says a later word replaces are kept by the record's ids, never by the read's: an id it was not given names nothing. */
    const entryOf = new Map(theirEarlierLines.map((l) => [l.id, l.entryId]));
    parts = { ...parts, corrections: (parts.corrections ?? []).map((c: any) => (Array.isArray(c.replacesLines)
      ? { ...c, replacesLines: c.replacesLines.map((x: unknown) => entryOf.get(String(x).trim())).filter((x: string | undefined): x is string => !!x) }
      : c)),
      /* The wait on record each one is, by its row's id: an id the read was not given names nothing. */
      blockers: (parts.blockers ?? []).map((b: any) => ({ ...b, sameAs: theBoard?.waitIds.get(String(b.sameAs ?? '').trim()) ?? null })) };
    /* A complaint about the lead, and all read from the same messages, leaves every section before anything reads them. */
    const setAside = withWhatIsAboutTheLeadSetAside(isTheLead ? withWhomEachItemIsAbout(parts, await theTeamByName(deps.prisma, row.groundId, row.participantId)) : parts);
    const { herUpdate, ...theParts } = setAside.parts;
    parts = theParts;

    /* Setup in two parts: her own update is her first check-in, written as its turns (theTwoPartsOfSetup and herFirstCheckIn, below). */
    const theMessages = theTwoPartsOfSetup(messages, herUpdate);
    if (how.howItEnded === 'setup saved' && setup && !(row.turns ?? []).length) await herFirstCheckIn(deps.prisma, checkInId, theMessages, setup.words, log);

    const writtenAt = new Date();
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
      measure: { modelCalls, msFromCloseToReady: writtenAt.getTime() - how.closedAt.getTime(), modelFailed },
    };

    /* LAYERS 2 AND 3: what this person's record shows over time, and the next step for each pattern, carried from the last one. */
    const seen: AnAssessmentSeen[] = [...earlier, { checkInId, sessionNumber: row.sessionNumber, on: assessment.about.endedAt, assessment }];
    const leadsView = isTheLead ? null : await theLeadsSetupViewOf(deps.prisma, row.groundId, who);
    const acrossTime = theRecordAcrossTime(row.participantId, seen, leadsView, await whatTheAccountTiesToOneItem(deps.prisma, row.groundId));
    const patterns = acrossTime.patterns;
    assessment.acrossTime = acrossTime;
    /* The lead's marks are carried; a pattern she said was wrong stays corrected: its steps end and no new one starts (the first principle). */
    const marks = theLeadsMarksOn(previous?.assessment);
    if (Object.keys(marks).length) assessment.theLeadsMarks = marks;
    const wrong = new Set(Object.entries(marks).filter(([, m]) => m?.mark === 'WRONG').map(([id]) => theIdReadBack(id)?.key).filter(Boolean));
    const carried = ((previous?.assessment.interventions ?? []) as AnIntervention[]).map((i) => (wrong.has(i.key) && (i.state === 'open' || i.state === 'waiting for the lead') ? { ...i, state: 'ended' as const } : i));
    assessment.interventions = theInterventionsAfter(carried, patterns.filter((p) => !wrong.has(p.key)), { checkInId, sessionNumber: row.sessionNumber });

    /* A line somebody confirmed, or a document of theirs backs, stays proved when the check-in is read again: the stamp on the line is the
       owner (D-04-R3-01, D-12-R6-01). */
    const confirmed = ((await deps.prisma.recordEntry?.findMany?.({ where: { checkInId, OR: [{ confirmedAt: { not: null } }, { anchoredDocumentId: { not: null } }] }, select: { text: true, confirmedAt: true, anchoredOrigin: true } })?.catch?.(() => [])) ?? []) as { text: string; confirmedAt?: Date | null; anchoredOrigin?: string | null }[];
    /* A correction made in Ask on an item of this check-in, a move among them, stays when the check-in is read again (the first principle). */
    withTheCorrectionsKept(assessment, theAssessmentIn(row.sessionReport));
    const kept = withTheConfirmationsKept(assessment, confirmed.filter((l) => l.confirmedAt || mayBeProof(l.anchoredOrigin)).map((l) => ({ text: l.text, byDocument: !l.confirmedAt }))) ?? assessment;
    await deps.prisma.checkIn.update({ where: { id: checkInId }, data: { sessionReport: theColumnWith(kept, row.sessionReport) as any } });
    /* What this person said is weighed against the others' claims now, in this same read, not only at their next check-in. */
    await theirClaimsWeighedAgain(deps.prisma, assessment, othersOnTheRecord).catch((err: any) => log.warn(`Weighing the others' claims after ${checkInId} failed: ${err?.message ?? err}`));
    /* A correction of what they said before is kept by the record's one writer, which stamps the lines it replaces (fix plan 14, T5). */
    log.log(`assessment-measure checkIn=${checkInId} ended="${how.howItEnded}" calls=${modelCalls} msFromClose=${assessment.measure.msFromCloseToReady} messages=${messages.length} matchedFirst=${matchedFirst} addedSecond=${addedSecond} keptWhole=${keptWhole} patterns=${patterns.length} prompt=${assessment.promptVersionId ?? assessment.promptFromFile}`);
    return kept;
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
 * have written, so whatever listens (the patterns, the report) never reads before them. Said on every path, whether or not the
 * assessment could be written, so no listener waits for ever.
 *
 * THE BOARD'S ITEMS ARE READ FROM THE RECORD FIRST, AND WAITED FOR (the 21 December demo run, F2.3). Tunde said at 8:15 that the ministry
 * had approved the spare parts. His line was on the record at 8:18 and the read counted as over, but the item stayed "Waiting on someone
 * else" until 8:19:47, because the board moved its items only on hearing this event, after the read had ended. Hajiya Fatima opened the
 * board in between: "Last updated at 8:15am", "None is done yet", and the ministry "has not approved" it. The items are read now, before
 * the assessment is ready, so the read ends only once the item has moved; Ask's wait and every page's "still being read" cover it.
 */
export async function theAssessmentIsReady(deps: Pick<AssessmentDeps, 'events'> & { prisma?: any }, e: AssessmentReadyEvent): Promise<void> {
  await Promise.resolve(deps.events?.emitAsync?.(GroundworkEvents.RECORD_WRITTEN, e satisfies AssessmentReadyEvent)).catch(() => undefined);
  /*
   * AND ITS READY TIME IS THIS MOMENT, AND ONLY THIS ONE (R9-11's last window, 11 December 2026; month run 11, 12 December 2026). Ready is
   * said here, after the lines and the readers that write from it, so this is when it is ready, and a report written earlier reads it again
   * before it is shared. It is not stamped when the assessment is built: with that stamp, the hourly catch-up counted the answer as new in
   * the minutes before this event, wrote the report, and the event wrote it a second time for the same answer.
   */
  if (deps.prisma) {
    try {
      const row = await deps.prisma.checkIn.findUnique({ where: { id: e.checkInId }, select: { sessionReport: true } });
      const a = theAssessmentIn(row?.sessionReport);
      if (a?.measure) {
        const now = new Date();
        const closedAt = new Date(a.about?.endedAt ?? now);
        const measure = { ...a.measure, readyAt: now.toISOString(), msFromCloseToReady: now.getTime() - closedAt.getTime() };
        await deps.prisma.checkIn.update({ where: { id: e.checkInId }, data: { sessionReport: { ...a, measure } as any } });
      }
    } catch {
      /* The stamp from when it was built stands; nothing waits on this. */
    }
  }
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
    claim.otherLine = { who: a.about.who, on: theDayOn(whenItWasSaid(a, w, null) ?? a.about.endedAt), words: w.words, saidWordForWord: w.saidWordForWord === true };
    await prisma.checkIn.update({ where: { id: o.checkInId }, data: { sessionReport: theirs as any } });
    touched.add(o.participantId);
  }
  for (const participantId of touched) await theirRecordAcrossTimeReadAgain(prisma, a.about.groundId, participantId);
}

/**
 * One person's record across time, read again from their own assessments, kept on the newest as always: after anything changes an item of
 * theirs, and once after a change to how it is read (scripts/read-every-record-across-time-again.ts). Says whether what it holds changed;
 * with `write: false` it only says so.
 */
export async function theirRecordAcrossTimeReadAgain(prisma: any, groundId: string, participantId: string, opts: { write?: boolean } = {}): Promise<{ changed: boolean }> {
  const seen = await theirEarlierAssessments(prisma, participantId);
  const newest = seen[seen.length - 1];
  if (!newest) return { changed: false };
  const leadsView = newest.assessment.about?.isTheLead ? null : await theLeadsSetupViewOf(prisma, groundId, newest.assessment.about?.who ?? '');
  const row = await prisma.checkIn.findUnique({ where: { id: newest.checkInId }, select: { sessionReport: true } }).catch(() => null);
  const stored = theAssessmentIn(row?.sessionReport);
  if (!stored) return { changed: false };
  const acrossTime = theRecordAcrossTime(participantId, seen, leadsView, await whatTheAccountTiesToOneItem(prisma, groundId));
  const changed = JSON.stringify(acrossTime) !== JSON.stringify((stored as any).acrossTime ?? null);
  if (changed && opts.write !== false) await prisma.checkIn.update({ where: { id: newest.checkInId }, data: { sessionReport: { ...stored, acrossTime } as any } });
  return { changed };
}

/** Two lines are about one item where the account's items they name share one (theItemsALineNames, the account's own reading; fix round 28,
    BG), the other line's items being also those the account ties it to by its id, and where neither is about any (fix round 29, CB). */
async function whatTheAccountTiesToOneItem(prisma: any, groundId: string): Promise<AreAboutOneItem> {
  return twoLinesAboutOneItemIn(await theAccountOf(prisma, groundId).catch(() => null));
}

export function twoLinesAboutOneItemIn(account: Pick<TheAccount, 'items'> | null): AreAboutOneItem {
  const items = account?.items ?? [];
  return (claim, other) => {
    const named = new Set(theItemsALineNames(claim, items).map((i) => i.id));
    const theirs = [...(other.lineId ? theItemsTiedToALine(other.lineId, { items }) : []), ...theItemsALineNames(other.words, items)];
    /* Where neither is about any item, the record has nothing to pair them by, as for each side of a difference (each-side-is-the-lines-it-cites). */
    return (!named.size && !theirs.length) || theirs.some((i) => named.has(i.id));
  };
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

/**
 * WHAT A REPORT ON REQUEST MAY DRAW ON, FOR THIS READER AND NO WIDER (Batch S, S8).
 *
 * Nothing here decides who may read what. Every read asks the rules that already decide it:
 *   - the check-ins: `checkInsTheyMayRead` (assistant/what-they-said-that-you-may-read.ts), which asks the one rule in
 *     grounds/who-may-read-this-check-in.ts, with the departments resolved. A lead whose department matches the lead who runs a check-in
 *     reads it at `shared` (leadsTheSameDepartment), never an evaluation check-in; a member never reads a department's check-ins.
 *   - each check-in is read at the level that rule gave: `lead` reads the team picture as the lead does; `own` (they take part) and `shared`
 *     (their department) read it only once it is released, as the report itself serves it. The names go through the one wrapper
 *     (reports/no-internal-label-reaches-anyone.ts): the lead reads names, a person in it reads what the check-in lets them read, and a
 *     department head who is not in it reads "a colleague". Whoever runs it, and somebody in it for their own, also read what was said, through
 *     the one reader (theFactsOnRecord), as Ask does; a department head not in it reads only the synthesis.
 *   - the Desk: `theDeskInOneSentence`, the Company page's own read for this reader.
 *   - References and resources: the lines the lead keeps for the whole team, only on a check-in this reader runs or takes part in. Never a
 *     People note or anything kept about one person.
 *   - THE DOCUMENTS IN THE CHECK-INS THEY RUN OR TAKE PART IN (Halden round 3, group 15; R102). Ebele asked for a report and was told "I do not
 *     have the cash book" and "Please forward the documents", while the cash book was in her own check-in. Every document on a check-in this
 *     reader runs or takes part in is a source, read through the one rule for who may open a document (`theDocumentsTheyMayOpen`, Ask's own
 *     read): a person's own file is theirs, a file shared with the check-in is everyone's in it, the lead reads what the lead may read, and
 *     a conversation's transcript is never one. Named by what it is (a-documents-name.ts), never by its stored file name.
 *   - what they added: their own material for this one request, and nobody else's.
 *   - the office stock list as it stands, read by the one reader Ask uses (StockService.theStockListSaid), for anybody here but a guest.
 *   - WHAT CAME IN WITH NO CHECK-IN TO HOLD IT (channels month, run 9, R9-30). Amani asked for a January report and read "I have nothing to
 *     write this report from yet", while Ask had just told him what his departments did in January from the updates passed on to him. The
 *     report now reads what Ask reads, through the same functions (assistant/what-somebody-in-no-check-in-sends.ts): an admin reads what
 *     people sent with no check-in to hold it, one source for each sender, and everybody reads what they sent themselves.
 *
 * HELD TO THE PERIOD THEY ASKED FOR (Hafsah's list, gap A). When the request names a period (kept on its row, the-report-on-request.ts
 * `thePeriodOf`), a document that states its own span (the ledger dates it holds) is used only when that span touches the period. Anything
 * dated only by when it was said, sent or built (a check-in's lines and report, a reference, any other document, a message) is used when the
 * period had started by then, since what is said after a period is often about it (mayBeAboutThePeriod); the writer, told the period, uses
 * what falls in it from the dates each line holds. What they added for this one report is theirs for it, so it is always used. The Desk is
 * today's, and is said as today's. No period means no limit, as before.
 */
import { thePictureFilledFor } from '../account/the-facts-said';
import { checkInsTheyMayRead } from '../assistant/what-they-said-that-you-may-read';
import { theDifferencesThisReaderMayRead } from '../alignment/the-reconciliation-runs';
import { theDeskInOneSentence } from '../assistant/a-quarter-or-a-year-by-asking';
import { whatEachLabelIsCalled, withoutInternalLabelsIn } from '../reports/no-internal-label-reaches-anyone';
import { everybodyTheLettersBelongTo } from '../reports/party-labels';
import { colleaguesAreNamedInTheReport } from '../reports/how-each-report-was-shared';
import { nothingIdentifyingIn, whoMustNotBeNamed } from '../reports/what-the-respondents-get';
import { notTheWordParty } from '../reports/not-the-word-party';
import { theDocumentsTheyMayOpen } from '../assistant/a-question-is-answered-from-the-documents';
import { whatWasPassedToYou, whatYouSentThatNoCheckInHeld, type AMessageThatCameIn } from '../assistant/what-somebody-in-no-check-in-sends';
import { aMaterialLabel, inThePeriod, mayBeAboutThePeriod, theDayDueDaysAreSaidAgainst, type APeriod, type ASource, type TheChannel } from './the-report-on-request';
import { mayReadTheLine, EVERYBODY } from '../conversation/who-may-read-a-line';
import { theFactsOnRecord, aFactAsALine, type AFact } from '../conversation/the-facts-on-record';
import { aDaySaidInFull } from '../board/a-day-said-in-full';
import { theAccountOf } from '../account/the-account';
import { theAccountForThisReader } from '../account/the-account-for-this-reader';
import { theGoalChangesOn, theChangeThatMadeThisGoal, theChangeAsASentence } from '../grounds/a-goal-changed-by-its-lead';
import { whatPlannedItIs } from '../board/what-the-lead-set-stays-set';
import { theItemSaid, whatHasEndedSaid, theItemsLineForAFact, whatALineIsAboutSaid, theRoundsSaid, HOW_THE_ROUNDS_STAND } from '../account/the-facts-said';
import { StockService } from '../suites/the-stock.service';
import { theMoneyAhead, type ABoardToRead } from './the-money-ahead';
import { theQuietHoursNow } from '../../common/the-clock';

/** What the lead keeps for the whole team, by who may read it. The lead reads them all; a person in the check-in reads the rules and decisions. */
const FOR_THE_LEAD = ['STAGE_NEEDS', 'COACHING', 'RISK', 'WAY_OF_WORKING', 'DECISION'];
const FOR_A_PERSON_IN_IT = ['WAY_OF_WORKING', 'DECISION'];

const asText = (x: unknown): string => (Array.isArray(x) ? x.map(asText).filter(Boolean).join(' ') : x && typeof x === 'object' ? Object.values(x as any).map(asText).filter(Boolean).join(' ') : typeof x === 'string' ? x.trim() : '');

export interface TheReader { userId: string; organizationId: string; role: string | null; email: string | null }

/** What the lines of a check-in source are, and what each standing means on the record. */
export const HOW_A_LINE_STANDS = 'What each person said in their check-ins, oldest first. Each line says how it stands. Proven means the file or link they sent with it is on record, so it was supplied. Their word means nothing on record backs it. Where the record holds another person\'s line on the same thing that says otherwise, that line follows, with who said it. The record holds no other disagreement between these lines. A line the record ties to an item has, beside it, where that item stands now in the record\'s own sentences: say where the item stands as those sentences do, with the line as what it rests on, never a second reading of the line. A goal changed by whoever runs the check-in stands among the lines at the time it was changed, with what it was before.';

/**
 * GROUNDWORK'S OWN LIST, NEVER A FINDING (the 21 December demo run, F4.E6 and F5.E7). The report told the head of office that "status logs
 * disagree with the files" and that every bill was "marked as having no proof", which is how Groundwork keeps its own list, not anything her
 * office did. The source says what the list is; the writer's rule about it is in the prompt (writing-the-report.ts, WHAT_THE_RECORD_HOLDS).
 */
export const THE_WORK_ON_RECORD = 'This is Groundwork\'s own list of the work, kept from what people said and sent. Each request, bill or item is listed once, as it stood at the end of the period, in Groundwork\'s own sentences: where it stands and on whose word or which file, when it is due, its details, such as its value, its dates and who it is with, what is filed on it and who is waiting on what. It is not a document of the office\'s. Say a stage or a value that no document proves as the person\'s word ("Tunde reports that the Ministry approved it").';

export async function theSourcesThisReaderMayUse(prisma: any, grounds: any, reader: TheReader, a: { requestId: string | null; channel: TheChannel; period?: APeriod | null; waitForTheStock?: number; board?: ABoardToRead | null }): Promise<ASource[]> {
  const period = a.period ?? null;
  const out: ASource[] = [];
  let mayRead = await checkInsTheyMayRead(prisma, reader);
  /*
   * A DEPARTMENT HEAD'S REPORT IS ON HER DEPARTMENT (Batch S round 2, T8). Neema, head of operations, asked for a report for operations and
   * read twelve lines about every department. A lead or an admin with a department on People reads, for this report, the check-ins run by somebody in
   * that department, her own included. This only narrows what the one rule already lets her read; it never widens it. The chief executive and
   * finance read the organisation by their duty, so theirs is never narrowed.
   */
  const mine: any = await prisma.person.findFirst({ where: { organizationId: reader.organizationId, linkedUserId: reader.userId }, select: { id: true, department: true } }).catch(() => null);
  const department = String(mine?.department ?? '').trim();
  if (department && (reader.role === 'LEAD' || reader.role === 'ADMIN') && mayRead.length && !mayRead.some((g) => g.byDuty)) {
    const leads = [...new Set(mayRead.map((g: any) => g.initiatorId).filter(Boolean))];
    const theirs: any[] = (await prisma.person.findMany({ where: { organizationId: reader.organizationId, linkedUserId: { in: leads } }, select: { linkedUserId: true, department: true } }).catch(() => [])) ?? [];
    const inIt = new Set(theirs.filter((p) => String(p.department ?? '').trim() === department).map((p) => p.linkedUserId));
    mayRead = mayRead.filter((g: any) => g.initiatorId === reader.userId || inIt.has(g.initiatorId));
  }
  /* A check-in the lead keeps in the app is not read on WhatsApp (a-check-in-kept-in-the-app-is-not-read-on-whatsapp.ts). */
  if (a.channel === 'whatsapp' && mayRead.length) {
    const kept: any[] = (await prisma.ground.findMany({ where: { id: { in: mayRead.map((g: any) => g.id) }, overWhatsApp: false }, select: { id: true } }).catch(() => mayRead)) ?? [];
    const keptIds = new Set(kept.map((g) => g.id));
    mayRead = mayRead.filter((g: any) => !keptIds.has(g.id));
  }
  for (const g of mayRead as any[]) {
    const ground: any = await prisma.ground.findUnique({
      where: { id: g.id },
      select: {
        label: true, scenario: true, peersVisibleToEachOther: true, subjectsToCover: true, groundAuditLog: true,
        /* Everybody ever on it, so the report's letters are the ones it was written with (everybodyTheLettersBelongTo). Its lines are read
           from everybody still in it (stillInIt, below), as the check-in's own report reads them. */
        participants: everybodyTheLettersBelongTo({ user: { select: { firstName: true, lastName: true, email: true } } }),
        report: { select: { theOpening: true, sharedPicture: true, sharedPictureParts: true, agreements: true, divergences: true, centralQuestion: true, releasedAt: true, createdAt: true, builtAt: true, updatedAt: true, sharedAs: true } },
      },
    }).catch(() => null);
    if (!ground) continue;
    const name = String(ground.label ?? g.label ?? 'a check-in').replace(/[.\s]+$/, '');
    /* Everybody still in it, as the check-in's own report reads it (theLinesAReportReads). Every participant row was read, so on the 20
       December demo run (F2.8) the admin who set the check-in up and handed it over was read as somebody in the work, and the annual
       report gave him tasks on the sugar bill memo. */
    const stillInIt = (ground.participants ?? []).filter((p: any) => !p.leftAt);
    const me = stillInIt.find((p: any) => p.userId === reader.userId) ?? null;
    const level = g.level as 'lead' | 'own' | 'shared';
    /* The chief executive or finance, outside it: the shared picture and the work on record, never anybody's lines (readsByTheirDuty). */
    const byDuty = !me && level === 'shared' && !!g.byDuty;
    /* The people are named to them where they are named to each other, and never where its report is shared without names. */
    const namedToDuty = byDuty && colleaguesAreNamedInTheReport(ground, null);
    /* The picture's facts filled for this reader from the check-in's account, as the report page serves it (one-source plan, step 4). */
    const r = await thePictureFilledFor(prisma, g.id, ground.report, { participantId: level === 'shared' ? null : me?.id ?? null, runsIt: level === 'lead', outside: byDuty, byDuty }, null, ground.participants ?? []);
    let picture = '';
    /* Before it is released, only the lead reads the team's picture (decision 76, item 4). */
    if (r && (level === 'lead' || r.releasedAt) && mayBeAboutThePeriod(period, r.builtAt ?? r.updatedAt ?? r.createdAt)) {
      const called = whatEachLabelIsCalled(ground.participants ?? [], level === 'lead'
        ? { viewerIsLead: true, viewerParticipantId: me?.id ?? null, peersAreNamed: true, readerIsYou: true }
        : level === 'own'
          ? { viewerIsLead: false, viewerParticipantId: me?.id ?? null, peersAreNamed: colleaguesAreNamedInTheReport(ground, me?.id), readerIsYou: true }
          : { viewerIsLead: false, viewerParticipantId: null, peersAreNamed: namedToDuty });
      const named = withoutInternalLabelsIn({
        opening: asText(r.theOpening) || asText(r.sharedPicture),
        agree: asText(r.agreements), differ: asText(r.divergences), question: asText(r.centralQuestion),
      }, called);
      const read = level === 'lead' || ground.report.sharedAs !== 'ANONYMOUS' ? named : nothingIdentifyingIn(named, whoMustNotBeNamed(ground.participants));
      /* The same rewrite every path that serves report text runs (reports/every-path-that-serves-report-text.spec.ts). */
      picture = notTheWordParty([read.opening, read.agree && `Where people agree. ${read.agree}`, read.differ && `Where people see it differently. ${read.differ}`, read.question && `The open question. ${read.question}`].filter(Boolean).join('\n'));
    }
    /*
     * AND WHAT WAS SAID, FROM THE ONE READER (20-day run, day 01, D-070 and D-093). The report's summary holds no figures, so a report asked
     * for in Ask said "none of Wairimu Kamau's shipments were recorded" while her four check-ins held 22, 19, 12 and 18. Whoever runs the
     * check-in reads everybody's assessments, and somebody in it reads their own, as Ask does; an admin or a department head who does not run
     * it reads the report only.
     */
    /* A report is made to be shared, so it reads what everybody in the check-in may read (mayRead, the one rule): never the lead's private
       notes, words about one person, somebody's own target where each sees only their own, or set-up (release review). Somebody in it who
       does not run it reads their own lines of that. */
    const shared = g.initiatorId === reader.userId || (level === 'own' && me)
      ? await theFactsOnRecord(prisma, { groundId: g.id, reader: { kind: 'everybody in the check-in' }, participantIds: stillInIt.map((p: any) => p.id) }).catch(() => [] as AFact[])
      : [];
    const facts = g.initiatorId === reader.userId ? shared : shared.filter((f) => f.participantId === me?.id);
    /* Every document in it this reader may open, so the report is never short of one that is already here. */
    const documents = level === 'lead' || level === 'own'
      ? await theDocumentsTheyMayOpen(prisma, { organizationId: reader.organizationId, userId: reader.userId, groundId: g.id }).catch(() => [])
      : [];
    /*
     * ONE NAME FOR EACH DOCUMENT (the 21 December demo run, F4.E6). A line on the record names a file by the name it was stored under
     * ("photo sent on 7 January.jpeg"), while the same file is a source by its readable name ("Tunde's letter from the Ministry of Finance"),
     * so the report called one letter by two names. The line is given the name the source has.
     */
    const asTheSourceNamesIt = (line: string) => documents.reduce((l, d) => (d.storedAs && d.storedAs !== d.fileName ? l.split(d.storedAs).join(d.fileName) : l), line);
    /* What was said, line by line with how each stands, is the source; the report's prose picture is only for a reader who may not read the
       lines (an admin or a department head), so the two never disagree in one source and the outline is planned from the lines (release review). */
    /* How each line stands is the record's, said once here so the writer reads it as the record holds it (20-day run, D-128: lines proven by the
       file sent with them were read as documents "not supplied", and two lines nobody had set against each other were called a conflict). */
    /*
     * AND THE WORK ON RECORD, AS ASK READS IT (the 19 December demo run, issues 4 and 10). Each request or bill is kept once, as an item with
     * its stage, value, dates and proof; the report read only the lines, and said no watchlist was on file while Ngozi's three bills were on
     * the board. Whoever runs it reads every item, somebody in it their own (board/the-work-on-record.ts).
     */
    /* Each item as the check-in's account says it, everything on record by today, each due day said against the end of the period, cut for
       this reader, its files inside it (one-source plan, step 4; the 21 December demo run, F3.7; recording 24, F2.1A and F2.8). A reader who
       does not run it and is not in it reads the cut an admin outside it reads: its rounds and who answered, and nobody's words. */
    const runsIt = g.initiatorId === reader.userId;
    const whole = await theAccountOf(prisma, g.id, new Date(), { dueSaidAsOf: theDayDueDaysAreSaidAgainst(period) });
    const inIt = runsIt || (level === 'own' && !!me);
    const account = inIt || byDuty ? theAccountForThisReader(whole, byDuty ? { participantId: null, runsIt: false, outside: true, byDuty } : { participantId: me?.id ?? null, runsIt, onlyTheirOwn: !runsIt }) : null;
    const nameOf = (pid: string | null | undefined): string | null => { if (pid && pid === me?.id) return 'you'; if (byDuty && !namedToDuty) return null; const p = stillInIt.find((x: any) => x.id === pid); return p ? [p.user?.firstName, p.user?.lastName].filter(Boolean).join(' ') || p.nameGiven || null : null; };
    /* A reader by duty reads the rounds by name only where the people are named to them; anybody else outside reads a count. */
    const rounds = theRoundsSaid(account ?? theAccountForThisReader(whole, { participantId: null, runsIt: false, outside: true }), inIt || namedToDuty ? nameOf : null,
      inIt && Array.isArray(ground.subjectsToCover) ? ground.subjectsToCover.map((x: any) => String(x?.ask ?? '')) : []);
    /* A line the record ties to an item is the evidence behind that item, never a second reading of it (recording 15, F2.8: Tunde's "Done."
       was given with the assessment's own reading, "the reply has come in", and the report said he gave no outcome while the account said done
       on his word). Their words, then the item as the account says it now; the assessment's reading beside them is left out. */
    const aFactSaid = (f: AFact) => {
      const line = account ? theItemsLineForAFact(f, account) : null;
      const asALine = aFactAsALine(line ? { ...f, detail: null } : f, (d) => aDaySaidInFull(d), me && f.participantId === me.id ? 'you' : f.who);
      return asTheSourceNamesIt(line ? `${asALine}${whatALineIsAboutSaid(line, account!, nameOf)}` : asALine);
    };
    /* And what was said outside a session, in Ask or in a message passed on, from the same lines of the account Ask reads: no assessment holds
       them, so the facts above do not (31 December). Held to what everybody in the check-in may read, as the facts are. */
    const outsideASession = (account && !byDuty ? account.lines : [])
      .filter((l) => !l.checkInId && (runsIt || l.participantId === me?.id) && mayReadTheLine(l, EVERYBODY, whole.wall.whoSeesTargets) && mayBeAboutThePeriod(period, l.createdAt))
      .map((l) => ({ at: l.createdAt as Date | string | null, says: asTheSourceNamesIt(`- ${aDaySaidInFull(l.createdAt)}, ${nameOf(l.participantId) ?? 'somebody who has left'} said, outside a check-in, their word: ${l.text}${whatALineIsAboutSaid(l.id, account!, nameOf)}`) }));
    /* And each goal its lead changed, from the one log of changes Ask and the board read (a-goal-changed-by-its-lead). The goal's new day was here
       and the change was not, so "may need to move", said before Adam moved it, was written as still open (31 December). Only a goal this source
       already holds: one of its items, or one everybody in the check-in reads. */
    const everybodys = new Set(theAccountForThisReader(whole, { participantId: null, runsIt: false, outside: false }).targets.map((t) => t.id));
    const names = stillInIt.map((p: any) => String(p.user?.firstName ?? p.nameGiven ?? '').trim()).filter(Boolean);
    const changes = inIt && account ? theGoalChangesOn(ground.groundAuditLog) : [];
    const goalsChanged = [...new Set(changes.map((c) => c.objectiveId))].flatMap((id) => {
      const c = theChangeThatMadeThisGoal(changes, id);
      const item = account!.items.find((i) => whatPlannedItIs(i.record?.fields) === id);
      if (!c || !(item || everybodys.has(id)) || !mayBeAboutThePeriod(period, c.at)) return [];
      const by = nameOf(c.byParticipantId);
      return [{ at: c.at as Date | string | null, says: `- ${aDaySaidInFull(new Date(c.at))}, ${by === 'you' ? 'you, who run' : `${by ?? 'somebody'}, who runs`} the check-in, changed the goal “${c.toName}”. This is decided. ${theChangeAsASentence(c, names, runsIt)}${item ? ` It stands now as follows: ${theItemSaid(item, account!, nameOf).join(' ')}` : ''}` }];
    });
    const when = (x: { at: Date | string | null }) => (x.at ? new Date(x.at).getTime() : 0);
    const said = [...facts.filter((f) => mayBeAboutThePeriod(period, f.on)).map((f) => ({ at: f.on as Date | string | null, says: aFactSaid(f) })), ...outsideASession, ...goalsChanged]
      .sort((x, y) => when(x) - when(y)).map((x) => x.says);
    const work = (account?.items ?? []).map((i) => `- ${theItemSaid(i, account!, nameOf).join(' ')}`).map(asTheSourceNamesIt);
    /* And what has ended, from the account, beside the lines that said it was owed (fix round 26, K: D-17-R26-01). */
    const ended = account ? whatHasEndedSaid(account, nameOf) : '';
    const text = [rounds.length ? `${HOW_THE_ROUNDS_STAND}\n${rounds.join('\n')}` : '', said.length ? `${HOW_A_LINE_STANDS}\n${said.join('\n')}` : picture, work.length ? `${THE_WORK_ON_RECORD}\n${work.join('\n')}` : '', ended].filter(Boolean).join('\n');
    if (text.trim()) out.push({ id: `checkin:${g.id}`, kind: 'check_in', name, label: `the check-in "${name}"`, text });
    if (level === 'lead' || level === 'own') {
      const lines: any[] = (await prisma.groundContextItem.findMany({
        where: { groundId: g.id, closedAt: null, audience: 'EVERYONE', kind: { in: level === 'lead' ? FOR_THE_LEAD : FOR_A_PERSON_IN_IT } },
        select: { text: true, createdAt: true, authorUserId: true }, orderBy: { createdAt: 'asc' }, take: 40,
      }).catch(() => [])) ?? [];
      /* Each with who wrote it and when (recording 24: the plan Patience gave when she set the check-in up was read as Ngozi's own). */
      const authors: any[] = (await Promise.resolve(prisma.user?.findMany?.({ where: { id: { in: [...new Set(lines.map((l) => l.authorUserId).filter(Boolean))] } }, select: { id: true, firstName: true, lastName: true } })).catch(() => [])) ?? [];
      const wroteIt = (l: any) => (l.authorUserId === reader.userId ? 'You' : [authors.find((u) => u.id === l.authorUserId)?.firstName, authors.find((u) => u.id === l.authorUserId)?.lastName].filter(Boolean).join(' ') || null);
      const said = lines.filter((l) => mayBeAboutThePeriod(period, l.createdAt) && String(l.text ?? '').trim())
        .map((l) => `- ${String(l.text).trim().replace(/([^.!?])$/, '$1.')} ${wroteIt(l) ? `${wroteIt(l)} wrote this down` : 'This was written down'} on ${aDaySaidInFull(new Date(l.createdAt))}.`);
      if (said.length) out.push({ id: `refs:${g.id}`, kind: 'references', name, label: `What was written down about "${name}", with who wrote each line and when`, text: said.join('\n') });
      /* What the documents do not agree on, from the Difference rows, as this reader may read them (group 10, round 3b). */
      const differences = await theDifferencesThisReaderMayRead(prisma, g.id, { userId: reader.userId, level }).catch(() => '');
      if (differences) out.push({ id: `recon:${g.id}`, kind: 'references', name, label: `What the documents in "${name}" do not agree on`, text: differences });
      const ownPeriods = period ? await theirOwnPeriods(prisma, documents.map((d) => d.id).filter((x): x is string => !!x)) : new Map();
      for (const d of documents) {
        if (!d.id || d.groundId !== g.id) continue;
        const own = ownPeriods.get(d.id);
        if (!(own ? inThePeriod(period, own.from, own.to) : mayBeAboutThePeriod(period, d.sentOn ?? null))) continue;
        out.push({ id: `document:${d.id}`, kind: 'document', name: d.fileName, label: `${d.fileName}, in "${name}"`, text: d.content });
      }
    }
  }
  /* What came in with no check-in to hold it, as Ask reads it: for an admin, each sender's messages in the period; and their own. */
  const came: AMessageThatCameIn[] = await whatWasPassedToYou(prisma, reader.organizationId, reader.userId, period ? { from: period.from } : {}, 60).catch((): AMessageThatCameIn[] => []);
  const senders = [...new Set(came.map((c) => c.from))];
  /* Kept by who sent it, so the outline and the writing, read minutes apart, name the same source. */
  senders.forEach((from) => {
    const said = came.filter((c) => c.from === from).reverse().map((c) => c.said);
    out.push({ id: `message:from:${from}`, kind: 'message', name: from, label: `what ${from} sent you outside the check-ins`, text: said.join('\n') });
  });
  const yours = mine?.id ? await whatYouSentThatNoCheckInHeld(prisma, reader.organizationId, mine.id).catch(() => null) : null;
  if (yours) out.push({ id: 'message:yours', kind: 'message', name: 'you', label: 'what you sent outside the check-ins', text: yours });
  const desk = await theDeskInOneSentence(prisma, grounds, { userId: reader.userId, email: reader.email ?? '', organizationId: reader.organizationId, role: reader.role ?? 'MEMBER' }).catch(() => null);
  if (desk) out.push({ id: 'desk', kind: 'desk', name: 'the Desk', label: 'the Desk', text: `On the Desk, ${desk}` });
  /* The office stock list as it stands, the one Ask reads, for anybody here who is not a guest (the 19 December demo run, F3.7: printer paper
     was right in Ask and missing from every report). Today's, as the Desk is. */
  const stock = await new StockService(prisma).theStockListSaid(reader.organizationId, reader.userId, a.waitForTheStock).catch(() => null);
  if (stock) out.push({ id: 'stock', kind: 'stock', name: 'the office stock list', label: 'the office stock list', text: stock });
  /* The money ahead, for the chief executive and finance by their duty (the-money-ahead.ts). */
  const money = await theMoneyAhead(prisma, a.board, reader, { onWhatsApp: a.channel === 'whatsapp', from: period?.from ?? null, to: period?.to ?? null, now: theQuietHoursNow() }).catch(() => null);
  if (money) out.push(money);
  if (a.requestId) {
    /* Not the file's bytes: a source is its words and its one reading (reading-a-document.ts). */
    const added: any[] = (await prisma.reportMaterial.findMany({ where: { requestId: a.requestId, userId: reader.userId }, orderBy: { receivedAt: 'asc' }, select: { id: true, via: true, name: true, text: true, reading: true } }).catch(() => [])) ?? [];
    for (const m of added) out.push({ id: `material:${m.id}`, kind: 'material', name: m.name, label: aMaterialLabel(m.via, m.name), text: String(m.text ?? ''), reading: m.reading ?? null });
  }
  return out;
}

/** The period each document says it covers, where it holds one (documents/what-a-document-holds.ts, `ledger`). */
async function theirOwnPeriods(prisma: any, ids: string[]): Promise<Map<string, { from: string; to: string }>> {
  if (!ids.length) return new Map();
  const rows: any[] = (await prisma.groundDocument?.findMany?.({ where: { id: { in: ids } }, select: { id: true, holds: true } })?.catch?.(() => [])) ?? [];
  const out = new Map<string, { from: string; to: string }>();
  for (const r of rows) {
    const l = (r?.holds as any)?.ledger;
    if (l?.from && l?.to && Number.isFinite(Date.parse(l.from)) && Number.isFinite(Date.parse(l.to))) out.set(r.id, { from: l.from, to: l.to });
  }
  return out;
}

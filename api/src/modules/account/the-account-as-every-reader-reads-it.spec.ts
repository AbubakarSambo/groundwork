import { theAccountOf, theDueDaySaid, type TheAccount } from './the-account';
import { theAccountForThisReader, mayReadWhatAFileShows, type AnAccountsReader } from './the-account-for-this-reader';
import { aWaitIsStillWaitedFor } from './a-wait-is-open';
import { theDetailsWithTheirSources, withTheirSources, theSourceOfALine } from './a-detail-keeps-its-source';
import { whereItStandsInWords } from '../conversation/where-the-check-ins-work-stands';
import { aFilesName } from '../documents/a-documents-name';
import { THE_ASSESSMENT_KIND } from '../conversation/the-assessment';
import { theFingerprints, theRecordChanged, theRecordChangedIsToldBy } from './the-record-changed';
import { afterTheRecordChanged, whatTheRiskWriterReads, writeTheRisks, theRisksAsThisReaderReadsThem, THE_RISK_WRITER_PROMPT } from '../board/the-risk-writer';
import { answeringBothReadings } from '../board/the-risk-writers-two-readings.stand-in';
import { theFactSaid, theItemSaid, whatTheRecordRefuses, servedTo, anItemAsAWriterReadsIt, thePictureFilledFor, type APart, type ASaid } from './the-facts-said';
import { answerFromTheDocuments } from '../assistant/a-question-is-answered-from-the-documents';
import { theMatterDirectMorning } from '../engagement/the-direct-morning';
import { theNumberedThingsAsTheyStandNow, aNumberedThing } from '../engagement/what-the-morning-said';
import { whereTheCheckInsWorkStands } from '../conversation/where-the-check-ins-work-stands';
import { whatIsOpenFor } from '../conversation/the-one-thing-today';

/**
 * ONE CHECK-IN'S ACCOUNT, AS EVERY READER READS IT (one-source plan, step 1, 23 December 2026).
 *
 * The account of one check-in is built from the record, then cut for the lead, for each person in it, and for an admin who is not in it. A
 * fact is said once: where two readers may both read it, they read it the same, and the pages that read the account's owners (where a thing
 * stands, the one name of a file, whether a wait is open, who may read what a file shows) say it the same as the account does. And the cut
 * keeps today's privacy rules: a person never reads what another's file shows, a remark the lead made about somebody else, a claim put to
 * the lead, another person's corrections, or a target that is the lead's decision about somebody; an admin outside reads the round and
 * who answered, never anybody's words.
 *
 * Names are made up (Amina, Baraka, Lerato); the shape is the Kisumu count of the Msingi runs.
 */
const NOW = new Date('2026-11-12T09:00:00Z');
const day = (s: string) => new Date(s);

function theRecord(opts: { peersSee?: boolean; aCorrection?: boolean; rounds?: boolean; aRemarkOnAnItem?: boolean } = {}) {
  const ground = {
    id: 'g1', label: 'Depot move', initiatorId: 'u-lerato', peersVisibleToEachOther: opts.peersSee ?? true, whoSeesTargets: 'THEIR_OWN', scenario: 'PULSE_CHECK',
    status: 'ACTIVE', organizationId: 'o1',
    participants: [{ id: 'p-lerato', userId: 'u-lerato' }, { id: 'p-amina', userId: 'u-amina' }, { id: 'p-baraka', userId: 'u-baraka' }],
  };
  const lines = [
    { id: 'e1', participantId: 'p-amina', text: 'The Kisumu count is done and the sheet is filed.', type: 'UPDATE', createdAt: day('2026-11-09T08:00:00Z'), checkInId: 'c-amina', aboutParticipantId: null, standing: null, checkIn: { sessionNumber: 1 } },
    { id: 'e2', participantId: 'p-baraka', text: 'The delivery plan for Kisumu is started, I am waiting for the count file from Amina.', type: 'UPDATE', createdAt: day('2026-11-09T09:00:00Z'), checkInId: 'c-baraka', aboutParticipantId: null, standing: null, checkIn: { sessionNumber: 1 } },
    { id: 'e3', participantId: 'p-lerato', text: 'Baraka is slow with his reports.', type: 'UPDATE', createdAt: day('2026-11-10T09:00:00Z'), checkInId: 'c-lerato', aboutParticipantId: 'p-baraka', standing: null, checkIn: { sessionNumber: 1 } },
    { id: 'e4', participantId: 'p-baraka', text: 'The Kisumu delivery plan has the trucks booked for Friday.', type: 'UPDATE', createdAt: day('2026-11-11T09:00:00Z'), checkInId: 'c-baraka', aboutParticipantId: null, standing: null, checkIn: { sessionNumber: 1 } },
    /* Baraka said on 9 November that the depot roof was mended on Monday; on 11 November he corrected it in Ask: it was Tuesday. The line is
       stamped replaced and a line saying Tuesday is written in its check-in at that moment (a-correction-is-kept-on-its-item.ts). */
    ...(opts.aCorrection ? [
      { id: 'e5', participantId: 'p-baraka', text: 'The depot roof was mended on Monday.', type: 'UPDATE', createdAt: day('2026-11-09T09:05:00Z'), replacedAt: day('2026-11-11T12:00:00Z'), checkInId: 'c-baraka', aboutParticipantId: null, standing: null, checkIn: { sessionNumber: 1 } },
      { id: 'e6', participantId: 'p-baraka', text: 'The depot roof was mended on Tuesday.', type: 'UPDATE', createdAt: day('2026-11-11T12:00:00Z'), replacedAt: null, checkInId: 'c-baraka', aboutParticipantId: null, standing: null, checkIn: { sessionNumber: 1 } },
    ] : []),
  ];
  const sourceOf = (id: string) => theSourceOfALine(lines.find((l) => l.id === id) as any);
  const items = [
    { id: 'w-count', groundId: 'g1', kind: 'milestone', name: 'Kisumu count', stage: 'Done', dueAt: day('2026-11-07T12:00:00Z'), ownerParticipantId: 'p-amina', sourceEntryId: 'e1', createdAt: day('2026-11-09T08:00:00Z'),
      fields: withTheirSources({ Depot: 'Kisumu', Crates: '412' }, { Depot: 'Kisumu', Crates: '400' }, sourceOf('e1')) },
    { id: 'w-plan', groundId: 'g1', kind: 'milestone', name: 'Kisumu delivery plan', stage: 'Started', dueAt: day('2026-11-20T12:00:00Z'), ownerParticipantId: 'p-baraka', sourceEntryId: 'e2', createdAt: day('2026-11-09T09:00:00Z'),
      fields: withTheirSources({ Trucks: 'Booked for Friday', ...(opts.aRemarkOnAnItem ? { Verification: 'Lerato says Baraka is slow with his reports.' } : {}), _ownerClaim: { participantId: 'p-baraka', entryId: 'e2', on: '2026-11-09T09:00:00Z' } }, opts.aRemarkOnAnItem ? { Verification: 'Lerato says Baraka is slow with his reports.' } : {}, opts.aRemarkOnAnItem ? sourceOf('e3') : null) },
  ];
  const filings = [
    { id: 'f1', groundId: 'g1', workItemId: 'w-count', documentId: 'd-sheet', participantId: 'p-amina', readAs: 'The Kisumu count sheet', countsAs: 'Done', countsAsProof: true,
      shows: 'It shows 412 crates counted on 7 November.', createdAt: day('2026-11-09T08:01:00Z'), document: { fileName: 'count-kisumu.xlsx', holds: { called: 'Kisumu count sheet' } } },
  ];
  const waits = [
    { id: 'd-open', groundId: 'g1', workItemId: 'w-plan', fromParticipantId: 'p-baraka', onParticipantId: 'p-amina', onLabel: null, what: 'the count file', status: 'WAITING', clearedAt: null,
      updatedAt: day('2026-11-09T09:00:00Z'), createdAt: day('2026-11-09T09:00:00Z'), waitingSince: null, workItem: { stage: 'Started' } },
    { id: 'd-ended', groundId: 'g1', workItemId: null, fromParticipantId: 'p-amina', onParticipantId: 'p-lerato', onLabel: null, what: 'the depot keys', status: 'CLEARED', clearedAt: day('2026-11-10T10:00:00Z'),
      updatedAt: day('2026-11-10T10:00:00Z'), createdAt: day('2026-11-08T10:00:00Z'), waitingSince: null, workItem: null },
  ];
  const targets = [
    { id: 't-crates', groundId: 'g1', name: 'Crates counted at every depot', ownerParticipantId: null, isADecisionAboutAPerson: false, dueOn: null, createdAt: day('2026-11-01') },
    { id: 't-keep', groundId: 'g1', name: 'Decide whether to keep Baraka on', ownerParticipantId: null, isADecisionAboutAPerson: true, dueOn: null, createdAt: day('2026-11-01') },
  ];
  const promises = [
    { id: 'c-1', groundId: 'g1', participantId: 'p-amina', status: 'DONE', whenSaid: null, createdAt: day('2026-11-02'), settledAt: day('2026-11-09') },
    { id: 'c-2', groundId: 'g1', participantId: 'p-baraka', status: 'UNKNOWN', whenSaid: null, createdAt: day('2026-11-09'), settledAt: null },
  ];
  /* Each check-in's assessment, as it is kept in its column, with one correction on its first item. */
  const report = (checkInId: string, by: string, before: string, after: string) => ({
    kind: THE_ASSESSMENT_KIND, version: 1, about: { checkInId },
    workUpdates: [{ id: 'r1.workUpdates.0', history: [{ on: '2026-11-11T10:00:00Z', where: 'ask', by, said: before, nowSays: after, backed: true }] }],
  });
  const checkIns = [
    { id: 'c-amina', groundId: 'g1', participantId: 'p-amina', sessionNumber: 1, status: 'COMPLETED', completedAt: day('2026-11-09T08:30:00Z'), startedAt: day('2026-11-09T07:50:00Z'), createdAt: day('2026-11-08'),
      sessionReport: report('c-amina', 'u-amina', '400 crates', '412 crates') },
    { id: 'c-baraka', groundId: 'g1', participantId: 'p-baraka', sessionNumber: 1, status: 'COMPLETED', completedAt: day('2026-11-09T09:30:00Z'), startedAt: day('2026-11-09T08:50:00Z'), createdAt: day('2026-11-08'),
      sessionReport: report('c-baraka', 'u-baraka', 'trucks on Thursday', 'trucks on Friday') },
  ];
  /* Baraka's voice note of Tuesday 10 November came in a model outage and is kept with no words yet; Amina's had no speech in it. */
  const voiceNotes = [
    { id: 'v-baraka', organizationId: 'o1', userId: 'u-baraka', channel: 'whatsapp', transcript: null, createdAt: day('2026-11-10T08:15:00Z') },
    { id: 'v-amina', organizationId: 'o1', userId: 'u-amina', channel: 'whatsapp', transcript: '', createdAt: day('2026-11-10T08:20:00Z') },
  ];
  /* Amina's check-ins, one a day: the first on time, the second answered after the third opened, the third on time, the fourth open now. */
  if (opts.rounds) (ground as any).checkIns = [
    { id: 'r1', participantId: 'p-amina', sessionNumber: 1, status: 'COMPLETED', availableFrom: day('2026-11-08T06:00:00Z'), startedAt: day('2026-11-08T07:00:00Z'), completedAt: day('2026-11-08T07:30:00Z'), createdAt: day('2026-11-07'), closedReason: null, turns: [{ id: 't1', createdAt: day('2026-11-08T07:00:00Z') }] },
    { id: 'r2', participantId: 'p-amina', sessionNumber: 2, status: 'COMPLETED', availableFrom: day('2026-11-09T06:00:00Z'), startedAt: day('2026-11-10T07:00:00Z'), completedAt: day('2026-11-10T07:30:00Z'), createdAt: day('2026-11-07'), closedReason: null, turns: [{ id: 't2', createdAt: day('2026-11-10T07:00:00Z') }] },
    { id: 'r3', participantId: 'p-amina', sessionNumber: 3, status: 'COMPLETED', availableFrom: day('2026-11-10T06:00:00Z'), startedAt: day('2026-11-10T08:00:00Z'), completedAt: day('2026-11-10T08:30:00Z'), createdAt: day('2026-11-07'), closedReason: null, turns: [{ id: 't3', createdAt: day('2026-11-10T08:00:00Z') }] },
    { id: 'r4', participantId: 'p-amina', sessionNumber: 4, status: 'NOT_STARTED', availableFrom: day('2026-11-12T06:00:00Z'), startedAt: null, completedAt: null, createdAt: day('2026-11-07'), closedReason: null, turns: [] },
  ];
  return { ground, lines, items, filings, waits, targets, promises, checkIns, voiceNotes };
}

/** The record in memory, read as the database reads it for these owners: equality, in, not, null, ranges, AND and OR; a relation filter is the row's own. */
function matches(row: any, where: any): boolean {
  if (!where) return true;
  return Object.entries(where).every(([k, v]: [string, any]) => {
    if (k === 'AND') return (v as any[]).every((w) => matches(row, w));
    if (k === 'OR') return (v as any[]).some((w) => matches(row, w));
    if (k === 'NOT') return !(Array.isArray(v) ? v : [v]).some((w) => matches(row, w));
    const x = row[k];
    if (v === null) return x == null;
    if (v instanceof Date) return x instanceof Date && x.getTime() === v.getTime();
    if (typeof v !== 'object') return x === v;
    if ('is' in v || 'isNot' in v || 'some' in v || 'every' in v || 'none' in v) return true;
    if (!(k in row) && !['in', 'notIn', 'not', 'gt', 'gte', 'lt', 'lte', 'equals'].some((o) => o in v)) return true;
    if ('in' in v && !(v.in as any[]).includes(x)) return false;
    if ('notIn' in v && (v.notIn as any[]).includes(x)) return false;
    if ('not' in v && (v.not === null ? x == null : x === v.not)) return false;
    if ('equals' in v && x !== v.equals) return false;
    const t = x instanceof Date ? x.getTime() : x;
    const at = (d: any) => (d instanceof Date ? d.getTime() : d);
    if ('gt' in v && !(t != null && t > at(v.gt))) return false;
    if ('gte' in v && !(t != null && t >= at(v.gte))) return false;
    if ('lt' in v && !(t != null && t < at(v.lt))) return false;
    if ('lte' in v && !(t != null && t <= at(v.lte))) return false;
    return true;
  });
}
function theDatabase(r: ReturnType<typeof theRecord>) {
  const table = (rows: any[]) => ({
    findMany: jest.fn(async (a: any = {}) => rows.filter((x) => matches(x, a.where))),
    findFirst: jest.fn(async (a: any = {}) => rows.find((x) => matches(x, a.where)) ?? null),
    findUnique: jest.fn(async (a: any = {}) => rows.find((x) => matches(x, a.where)) ?? null),
    count: jest.fn(async (a: any = {}) => rows.filter((x) => matches(x, a.where)).length),
    update: jest.fn(async (a: any = {}) => { const row = rows.find((x) => matches(x, a.where)); if (row) Object.assign(row, a.data); return row; }),
  });
  const known: Record<string, any> = {
    ground: table([r.ground]), workItem: table(r.items), recordEntry: table(r.lines), itemEvidence: table(r.filings), groundDependency: table(r.waits),
    groundObjective: table(r.targets), groundCommitment: table(r.promises), checkIn: table(r.checkIns), voiceNote: table(r.voiceNotes), report: table((r as any).reports ?? []), groundDocument: table((r as any).documents ?? []), groundObjectiveSnapshot: table((r as any).snapshots ?? []), groundParticipant: table(r.ground.participants.map((p) => ({ ...p, groundId: 'g1' }))),
  };
  return new Proxy(known, { get: (t, k: string) => t[k] ?? (typeof k === 'string' && !k.startsWith('$') && k !== 'then' ? table([]) : undefined) });
}

const LEAD: AnAccountsReader = { participantId: 'p-lerato', runsIt: true };
const AMINA: AnAccountsReader = { participantId: 'p-amina', runsIt: false };
const BARAKA: AnAccountsReader = { participantId: 'p-baraka', runsIt: false };
const ADMIN_OUTSIDE: AnAccountsReader = { participantId: null, runsIt: false, outside: true };

async function theAccount(opts: { peersSee?: boolean; aCorrection?: boolean; rounds?: boolean; aRemarkOnAnItem?: boolean } = {}, asOf?: Date): Promise<TheAccount> {
  return theAccountOf(theDatabase(theRecord(opts)), 'g1', NOW, { asOf });
}

describe('one check-in\'s account, as every reader reads it', () => {
  /* Retest 34, D-20-R33-01: the KCB item still quoted Omari's "on Monday" after he put it right to Tuesday 12 January, as the item pointed
     at the line his correction replaced, and the board read that line straight from the table. */
  it('reads an item that came from a line a correction replaced as coming from the line now in its place', async () => {
    const r = theRecord({ aCorrection: true });
    r.items.push({ ...r.items[0], id: 'w-roof', name: 'Depot roof', stage: 'Done', ownerParticipantId: 'p-baraka', sourceEntryId: 'e5', fields: {} } as any);
    const roof = (await theAccountOf(theDatabase(r), 'g1', NOW)).items.find((i) => i.id === 'w-roof')!;
    expect(roof.cameFrom?.id).toBe('e6');
    expect(roof.cameFrom?.text).toBe('The depot roof was mended on Tuesday.');
  });

  it('is built from the record: where each thing stands, its due day in its tense, its file by its one name, its waits, its sources', async () => {
    const a = await theAccount();
    const count = a.items.find((i) => i.id === 'w-count')!;
    expect(count.standsSaid).toBe(whereItStandsInWords('Done'));
    expect(count.isDone).toBe(true);
    expect(count.known).toBe('shown by a file');
    expect(count.files.map((f) => f.name)).toEqual(['the Kisumu count sheet']);
    expect(count.files[0].name).toBe(aFilesName(theRecord().filings[0]));
    expect(count.dueSaid).toBe('Kisumu count was due on Saturday 7 November, which has passed');
    expect(count.cameFrom?.text).toBe('The Kisumu count is done and the sheet is filed.');
    /* The detail the line gave and the one that stands differ, and both are kept with where they came from. */
    const crates = count.details.find((d) => d.label === 'Crates')!;
    expect(crates.value).toBe('412');
    expect(crates.alsoSaid).toEqual([{ value: '400', from: expect.objectContaining({ kind: 'a line', entryId: 'e1', by: 'p-amina' }) }]);
    const plan = a.items.find((i) => i.id === 'w-plan')!;
    expect(plan.known).toBe('their word');
    expect(plan.claimedBy).toBe('p-baraka');
    expect(plan.dueSaid).toBe('Kisumu delivery plan is due on Friday 20 November');
    expect(plan.waits.map((w) => [w.id, w.open])).toEqual([['d-open', true]]);
    expect(plan.saidSince.map((l) => l.id)).toEqual(['e4']);
    expect(a.waits.find((w) => w.id === 'd-ended')!.ended).toEqual({ on: day('2026-11-10T10:00:00Z'), how: 'it was cleared' });
    expect(a.checkIn.counts).toMatchObject({ items: 2, done: 1, waitsOpen: 1, waitsEnded: 1, promisesOpen: 1 });
    expect(a.checkIn.withADocument).toBe(1);
    expect(a.people.find((p) => p.participantId === 'p-baraka')!.waitsOn).toEqual(['d-open']);
    expect(a.people.find((p) => p.participantId === 'p-amina')!.waitedOnBy).toEqual(['d-open']);
    expect(a.people.find((p) => p.participantId === 'p-amina')!.promises.kept).toEqual(['c-1']);
  });

  it('says each fact the same to every reader who may read it, and the same as the pages that read its owners', async () => {
    const a = await theAccount();
    const cuts = [LEAD, AMINA, BARAKA].map((r) => theAccountForThisReader(a, r));
    for (const item of a.items) {
      const said = cuts.map((c) => c.items.find((i) => i.id === item.id)).filter(Boolean);
      for (const i of said) {
        expect(i!.standsSaid).toBe(item.standsSaid);
        expect(i!.dueSaid).toBe(item.dueSaid);
        expect(i!.isDone).toBe(item.isDone);
        expect(i!.files.map((f) => f.name)).toEqual(item.files.map((f) => f.name));
        expect(i!.waits.map((w) => [w.id, w.open, w.ended])).toEqual(item.waits.filter((w) => i!.waits.some((x) => x.id === w.id)).map((w) => [w.id, w.open, w.ended]));
        /* The page readers: where a thing stands (the board), whether a wait is open (every wait reader), the file's one name (risk writer, Ask). */
        expect(i!.standsSaid).toBe(whereItStandsInWords(theRecord().items.find((x) => x.id === item.id)!.stage));
      }
    }
    for (const w of theRecord().waits) expect(a.waits.find((x) => x.id === w.id)!.open).toBe(aWaitIsStillWaitedFor(w));
    for (const f of theRecord().filings) expect(a.items.flatMap((i) => i.files).find((x) => x.documentId === f.documentId)!.name).toBe(aFilesName(f));
    /* Who may read what a file shows: the collections board, the office's open items and the board's evidence read mayReadWhatAFileShows,
       and the account's cut is the same rule. */
    for (const r of [LEAD, AMINA, BARAKA]) {
      const cut = theAccountForThisReader(a, r);
      for (const f of cut.items.flatMap((i) => i.files)) expect(f.shows !== null).toBe(mayReadWhatAFileShows(r, f.filedBy) && f.shows !== null);
    }
  });

  it('the due day is said in its tense against today, once', () => {
    expect(theDueDaySaid({ day: '2026-11-12' } as any, NOW)).toBe('is due today, Thursday 12 November');
    expect(theDueDaySaid({ day: '2026-11-11' } as any, NOW)).toBe('was due on Wednesday 11 November, which has passed');
    expect(theDueDaySaid(null, NOW)).toBeNull();
  });
});

describe('the account cut for each reader keeps today\'s privacy rules', () => {
  it('the lead reads it whole', async () => {
    const a = await theAccount();
    expect(theAccountForThisReader(a, LEAD)).toBe(a);
  });

  it('a person never reads what somebody else\'s file shows, a remark about somebody else, a claim put to the lead, another\'s corrections, or the lead\'s decision about somebody', async () => {
    const a = await theAccount();
    const baraka = theAccountForThisReader(a, BARAKA);
    const count = baraka.items.find((i) => i.id === 'w-count')!;
    expect(count.files.map((f) => [f.name, f.shows])).toEqual([['the Kisumu count sheet', null]]);
    expect(baraka.items.every((i) => i.claimedBy === null)).toBe(true);
    expect(baraka.targets.map((t) => t.id)).not.toContain('t-keep');
    expect(baraka.checkIn.corrections.map((c) => c.participantId)).toEqual(['p-baraka']);
    /* The lead's remark is about Baraka, so Baraka may read it and Amina may not. */
    expect(baraka.lines.map((l) => l.id)).toContain('e3');
    const amina = theAccountForThisReader(a, AMINA);
    expect(amina.lines.map((l) => l.id)).not.toContain('e3');
    expect(JSON.stringify(amina)).not.toContain('slow with his reports');
    expect(JSON.stringify(amina)).not.toContain('keep Baraka on');
    expect(amina.items.find((i) => i.id === 'w-count')!.files[0].shows).toBe('It shows 412 crates counted on 7 November.');
    /* Each person's own record is theirs: Amina reads Baraka's waits, as the people in one check-in are named to each other, not his promises. */
    const hisAsSheReadsIt = amina.people.find((p) => p.participantId === 'p-baraka')!;
    expect(hisAsSheReadsIt.promises.open).toEqual([]);
    expect(hisAsSheReadsIt.waitsOn).toEqual(['d-open']);
    expect(amina.checkIn.stillOpen.promises).toEqual([]);
  });

  it('an item\'s detail written from a remark about somebody goes only where the remark goes (retest 31, D-03-R31-01: "Moses is sloppy" in a Verification field)', async () => {
    const a = await theAccount({ aRemarkOnAnItem: true });
    const detail = (r: AnAccountsReader) => theAccountForThisReader(a, r).items.find((i) => i.id === 'w-plan')!.details.find((d) => d.label === 'Verification');
    expect(detail(LEAD)?.value).toBe('Lerato says Baraka is slow with his reports.');
    expect(detail(BARAKA)?.value).toBe('Lerato says Baraka is slow with his reports.');
    expect(detail(AMINA)).toBeUndefined();
    expect(JSON.stringify(theAccountForThisReader(a, AMINA))).not.toContain('slow with his reports');
    expect(JSON.stringify(theAccountForThisReader(a, ADMIN_OUTSIDE))).not.toContain('slow with his reports');
  });

  it('where people do not see each other, a person reads only their own work, and every wait in the check-in by name (Hafsah, 22 December)', async () => {
    const a = await theAccount({ peersSee: false });
    const baraka = theAccountForThisReader(a, BARAKA);
    expect(baraka.items.map((i) => i.id)).toEqual(['w-plan']);
    expect(baraka.waits.map((w) => w.id)).toEqual(['d-open', 'd-ended']);
    expect(baraka.people.map((p) => p.participantId)).toEqual(['p-baraka']);
    expect(baraka.checkIn.answered).toEqual(['p-baraka'].filter((p) => a.checkIn.answered.includes(p)));
    expect(JSON.stringify(baraka)).not.toContain('412 crates');
  });

  it('an admin outside the check-in reads its round and who answered, never anybody\'s words', async () => {
    const a = await theAccount();
    const admin = theAccountForThisReader(a, ADMIN_OUTSIDE);
    expect(admin.items).toEqual([]);
    expect(admin.lines).toEqual([]);
    expect(admin.waits).toEqual([]);
    expect(admin.targets).toEqual([]);
    expect(admin.checkIn.corrections).toEqual([]);
    expect(admin.checkIn.answered).toEqual(a.checkIn.answered);
    expect(admin.people.map((p) => p.checkIns)).toEqual(a.people.map((p) => p.checkIns));
    for (const said of ['Kisumu', 'crates', 'slow', 'trucks', 'count file']) expect(JSON.stringify(admin)).not.toContain(said);
  });
});

describe('the chief executive or finance, outside the check-in, reading by their duty', () => {
  const BY_DUTY: AnAccountsReader = { participantId: null, runsIt: false, outside: true, byDuty: true };
  it('reads the work and who waits on whom, and never a line\'s words, a pattern, a promise, a correction or the lead\'s decision about somebody', async () => {
    const a = await theAccount();
    const cut = theAccountForThisReader(a, BY_DUTY);
    expect(cut.items.map((i) => i.id)).toEqual(a.items.map((i) => i.id));
    expect(cut.waits.map((w) => w.id)).toEqual(a.waits.map((w) => w.id));
    expect(cut.lines.every((l) => l.text === '')).toBe(true);
    expect(cut.items.every((i) => !i.cameFrom && !i.saidSince.length && !i.patterns.length && !i.claimedBy)).toBe(true);
    expect([cut.promises, cut.documents, cut.checkIn.corrections]).toEqual([[], [], []]);
    expect(cut.targets.map((t) => t.id)).toEqual(['t-crates']);
    expect(JSON.stringify(cut)).not.toContain('whether to keep Baraka on');
  });
  it('and where its people do not read each other, names nobody but its lead\'s work', async () => {
    const cut = theAccountForThisReader(await theAccount({ peersSee: false }), BY_DUTY);
    expect(cut.people).toEqual([]);
    expect(cut.items.filter((i) => i.whose === 'p-amina' || i.whose === 'p-baraka')).toEqual([]);
  });
});

describe('a detail keeps where it came from', () => {
  it('a reading anchored on a file adds its value beside the one a person gave, and replaces nothing that was said', () => {
    const mine = { id: 'e1', participantId: 'p-amina', createdAt: day('2026-11-09T08:00:00Z'), anchoredDocumentId: null };
    const theLetter = { id: 'e9', participantId: 'p-amina', createdAt: day('2026-11-10T08:00:00Z'), anchoredDocumentId: 'd-letter', standing: 'proved' };
    const first = withTheirSources({ Amount: '3,000' }, { Amount: '3,000' }, theSourceOfALine(mine));
    const after = withTheirSources({ ...first, Amount: '5,000' }, { Amount: '5,000' }, theSourceOfALine(theLetter));
    const [amount] = theDetailsWithTheirSources(after);
    expect(amount).toEqual({
      label: 'Amount', value: '5,000',
      from: { kind: 'a file', entryId: 'e9', documentId: 'd-letter', by: 'p-amina', on: '2026-11-10T08:00:00.000Z' },
      alsoSaid: [{ value: '3,000', from: { kind: 'a line', entryId: 'e1', documentId: null, by: 'p-amina', on: '2026-11-09T08:00:00.000Z' } }],
    });
  });
  it('a detail keeps the figure said last, not the one read last (D-03-R25-01: "seven" stood after "six" and "five")', () => {
    const line = (id: string, on: string) => theSourceOfALine({ id, participantId: 'p-moses', createdAt: day(on), anchoredDocumentId: null } as any);
    const seven = withTheirSources({ 'Still to do': 'Seven tanks are still to do.' }, { 'Still to do': 'Seven tanks are still to do.' }, line('e7', '2027-01-19T05:46:00Z'));
    const five = withTheirSources({ ...seven, 'Still to do': 'Five tanks are still to go.' }, { 'Still to do': 'Five tanks are still to go.' }, line('e5', '2027-01-21T08:16:00Z'));
    /* The 19 January line read again after the 21 January one: its figure goes under its source, the newer stands. */
    const readAgain = withTheirSources({ ...five, 'Still to do': 'Seven tanks are still to do.' }, { 'Still to do': 'Seven tanks are still to do.' }, line('e7', '2027-01-19T05:46:00Z'));
    const [d] = theDetailsWithTheirSources(readAgain);
    expect(d.value).toBe('Five tanks are still to go.');
    expect(d.alsoSaid.map((x) => x.value)).toEqual(['Seven tanks are still to do.']);
  });
  it('a file taken back is no source: its detail says what still stands, or is gone (D-12-R24-06: "as shown by account-letter-stamped.txt")', () => {
    const said = theSourceOfALine({ id: 'e1', participantId: 'p-peter', createdAt: day('2027-01-14T08:00:00Z'), anchoredDocumentId: null } as any);
    const letter = theSourceOfALine({ id: 'e9', participantId: 'p-mercy', createdAt: day('2027-01-16T08:00:00Z'), anchoredDocumentId: 'd-letter', standing: 'proved' } as any);
    const onTheLetter = 'Mercy Jeptoo sent the stamped bank confirmation again, as shown by account-letter-stamped.txt.';
    const first = withTheirSources({ Status: 'The account is not open yet.' }, { Status: 'The account is not open yet.' }, said);
    const both = withTheirSources({ ...first, Status: 'The account is open.', Activity: onTheLetter }, { Status: 'The account is open.', Activity: onTheLetter }, letter);
    expect(theDetailsWithTheirSources(both).map((d) => d.value)).toEqual(['The account is open.', onTheLetter]);
    const taken = theDetailsWithTheirSources(both, new Set(['d-letter']));
    expect(taken).toEqual([{ label: 'Status', value: 'The account is not open yet.', from: said, alsoSaid: [] }]);
    expect(JSON.stringify(taken)).not.toContain('account-letter-stamped.txt');
  });
  it('a detail kept before sources were says it has none, rather than guessing one', () => {
    expect(theDetailsWithTheirSources({ Amount: '3,000' })).toEqual([{ label: 'Amount', value: '3,000', from: null, alsoSaid: [] }]);
  });
});

/*
 * THE PAGES, RENDERED FROM ONE ACCOUNT (one-source plan, step 1, part 6). The board, My work, Today and Ask's fact block are served from the
 * round 15 record (Drop Access, "Sales team, Q4", as it stood on Friday 16 October), each as its reader: Grace, who runs it, Kevin and Joseph.
 * Each fact a page says is the account's, cut for the same reader: an item's stage, its due day and its files on the board; whether a wait is
 * open on Today and My work; and Ask's line for each item. One item is given a due day here, so the due day is read across the pages too.
 */
describe('the board, My work, Today and Ask say each fact as the account does', () => {
  /* eslint-disable @typescript-eslint/no-var-requires */
  const { theRound15AsADatabase, R15, R15_FRIDAY_EVENING, thePersonOfRound15 } = require('../board/the-round-15-bed');
  const { BoardService } = require('../board/board.service');
  const { ReportsService } = require('../reports/reports.service');
  const { readMyWork } = require('../board/my-work');
  const { whatTodayReads } = require('../reports/what-today-reads-from-the-record');
  jest.setTimeout(120_000);
  const NOW15: Date = R15_FRIDAY_EVENING;
  const G15: string = R15.drop.ground.id;
  const juja = (R15.drop.items as any[]).find((i) => i.name === 'Juja Hardware');
  juja.dueAt = '2026-10-14T12:00:00.000Z';
  const db = () => theRound15AsADatabase({ asOf: NOW15 });
  const theBoard = () => new BoardService(db(), { respond: jest.fn(async () => null) }, { getSessionProgress: async () => null }, Object.create(ReportsService.prototype));
  const readers = () => {
    const a = (first: string) => thePersonOfRound15(first);
    return [
      { who: 'Grace', userId: R15.drop.ground.initiatorId as string, participantId: (R15.drop.participants as any[]).find((p) => p.userId === R15.drop.ground.initiatorId)!.id as string, runsIt: true },
      { who: 'Kevin', ...a('Kevin'), runsIt: false },
      { who: 'Joseph', ...a('Joseph'), runsIt: false },
    ];
  };
  let account: TheAccount;
  beforeAll(async () => { account = await theAccountOf(db(), G15, NOW15); });

  it('the board serves each item at the account\'s stage, on its due day, with its files as the reader may read them', async () => {
    expect(account.items.find((i) => i.name === 'Juja Hardware')!.dueSaid).toBe('Juja Hardware was due on Wednesday 14 October, which has passed');
    for (const r of readers()) {
      const cut = theAccountForThisReader(account, { participantId: r.participantId, runsIt: r.runsIt });
      const board = await theBoard().get(G15, r.userId, undefined, { now: NOW15 });
      const rows = ((board.workRecords ?? []) as any[]).flatMap((s) => s.rows ?? []);
      expect(rows.length).toBeGreaterThan(0);
      for (const row of rows) {
        const item = cut.items.find((i) => i.id === row.id);
        expect({ reader: r.who, row: row.name, served: !!item }).toEqual({ reader: r.who, row: row.name, served: true });
        if (item!.stage) expect([r.who, row.name, row.stage]).toEqual([r.who, row.name, item!.stage]);
        expect([r.who, row.name, row.due ?? null]).toEqual([r.who, row.name, item!.due?.day ?? null]);
        expect([r.who, row.name, (row.evidence ?? []).map((e: any) => [e.readAs, e.shows, e.countsAsProof])])
          .toEqual([r.who, row.name, item!.files.filter((f) => mayReadWhatAFileShows(r, f.filedBy)).map((f) => [f.readAs, f.shows, f.isProof])]);
      }
    }
  });

  it('Today and My work say as waiting only what the account has open, and never a wait that has ended', async () => {
    const open = account.waits.filter((w) => w.open).map((w) => w.what);
    const ended = account.waits.filter((w) => !w.open && !open.includes(w.what)).map((w) => w.what);
    expect(ended.length).toBeGreaterThan(0);
    for (const r of readers()) {
      const today = await whatTodayReads(db(), G15, { userId: r.userId });
      const myWork = await readMyWork(db(), theBoard(), { groundId: G15, userId: r.userId, personId: null }, NOW15);
      const waitingSaid = [
        ...((today.forTheLead ?? []) as any[]).map((f) => `${f.decide} ${f.why}`),
        ...((myWork.toDo?.othersNeed ?? []) as any[]).map((x) => x.text),
      ];
      for (const said of waitingSaid) {
        expect({ reader: r.who, said, anOpenWait: open.some((w) => said.includes(w)) }).toEqual({ reader: r.who, said, anOpenWait: true });
      }
      for (const w of ended) for (const said of waitingSaid) expect(said).not.toContain(`for ${w}.`);
    }
  });

  /* Since step 4, part 5, Ask is handed each item as every writer is (anItemAsAWriterReadsIt), with how it is known in place of its own "Proof on file". */
  it('Ask is given each item it may read with the account\'s stage, how it is known, due day and files, and a person only their own', async () => {
    const asAskReadsIt = (i: any, cut: TheAccount) => anItemAsAWriterReadsIt(i, cut, { day: () => null, who: (pid) => (pid ? 'Joseph' : null), inWords: (t) => t });
    for (const r of readers()) {
      const cut = theAccountForThisReader(account, { participantId: r.participantId, runsIt: r.runsIt, onlyTheirOwn: true });
      if (!r.runsIt) expect(cut.items.every((i) => i.ownerParticipantId === r.participantId)).toBe(true);
      for (const i of cut.items) {
        const said = asAskReadsIt(i, cut);
        /* Changed in recording 13, F4: the writer is handed where an item stands and what that rests on as the one sentence the stands fact is said in, with no `known` label beside it (the writer pasted "as shown by a file" into Ngozi's message). */
        /* CHANGED (recording 18, F2.3): who last spoke of an item is named where this reader may read it, so "somebody" in the account is Joseph here. */
        const stands = i.standsSaid.replace('somebody last spoke', 'Joseph last spoke');
        expect(said).toMatchObject({ id: i.id, stands: expect.stringMatching(new RegExp(`^(?:${stands.replace(/^(?:last )?said to be /, '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}, as Joseph (?:last )?said|${stands.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}, (?:and |with |as the lead set it))`)), due: i.dueSaid });
        expect(said).not.toHaveProperty('known');
        expect(said.files.map((f: any) => f.name)).toEqual(i.files.map((f) => f.name));
      }
    }
    expect(asAskReadsIt(account.items.find((i) => i.name === 'Juja Hardware')!, account)).toMatchObject({ owner: 'Joseph', stands: "need established, as Joseph last said, with nothing filed that shows it yet", due: 'Juja Hardware was due on Wednesday 14 October, which has passed' });
  });

  /* Recording 18, F4.E1: an item known by a file with no proof file to name was said "…, and the record shows it", and Ngozi read that the
     sugar bill "is still only written down, as the record shows". Only a named file shows it; otherwise it says what is filed. */
  it('an item known by a file says the file that shows it, and with none to name never says "the record" shows it', () => {
    const o = { day: () => null, who: () => null, inWords: (t: string) => t };
    /* Changed 26 December: the bill is built as the account builds one nobody has spoken of since (no stage, no day last spoken of), not by
       overriding its sentence alone, which kept items[0]'s day; the stand is said from the stage and that day (8c8bd0c2a). */
    const bill: any = { ...account.items[0], name: 'National Sugar Development Council (Amendment) Bill 2026', known: 'shown by a file', stage: null, lastSaidOn: null, saidSince: [], standsSaid: whereItStandsInWords(null), whose: null };
    expect(anItemAsAWriterReadsIt({ ...bill, files: [] }, account, o).stands).toBe('on record, and nobody has said since that it has moved, with nothing filed that shows it yet');
    expect(anItemAsAWriterReadsIt({ ...bill, files: [{ id: 'd-1', name: 'the hearing invitation', isProof: false }] }, account, o).stands).toBe('on record, and nobody has said since that it has moved, and the hearing invitation is filed on it');
    expect(anItemAsAWriterReadsIt({ ...bill, files: [{ id: 'd-1', name: 'the bills list', isProof: true }] }, account, o).stands).toBe('on record, and nobody has said since that it has moved, and the bills list shows it');
  });
});

/*
 * WHAT STEP 3 ADDS TO THE ACCOUNT (one-source plan, step 3, 24 December 2026): a message Groundwork could not read yet is a fact, as every reader
 * reads it (recording 8, cause B); the account as things stood on a day, with every correction made since applied; and each person's check-ins
 * made on time, counted from the record (recording 8, cause C4: "on time 2 days running" after one day).
 */
describe('a message not read yet, the account as of a day, and check-ins on time', () => {
  it('a voice note not read yet is said as one, to the lead and to its sender, and to nobody else; one with no speech in it is not', async () => {
    const a = await theAccount();
    const said = (cut: TheAccount, pid: string) => cut.people.find((p) => p.participantId === pid)?.notReadYet.map((x) => x.said) ?? [];
    expect(said(theAccountForThisReader(a, LEAD), 'p-baraka')).toEqual(['sent a voice note on Tuesday 10 November that we could not read yet']);
    expect(said(theAccountForThisReader(a, BARAKA), 'p-baraka')).toEqual(['sent a voice note on Tuesday 10 November that we could not read yet']);
    expect(said(theAccountForThisReader(a, LEAD), 'p-amina')).toEqual([]);
    for (const r of [AMINA, ADMIN_OUTSIDE]) expect(JSON.stringify(theAccountForThisReader(a, r))).not.toContain('voice note');
  });

  it('as of a day, a fact corrected since is said as corrected, and what happened after that day is not there yet', async () => {
    const now = await theAccount({ aCorrection: true });
    const then = await theAccount({ aCorrection: true }, day('2026-11-10T08:00:00Z'));
    for (const a of [now, then]) {
      const text = a.lines.map((l) => l.text).join(' ');
      expect(text).toContain('The depot roof was mended on Tuesday.');
      expect(text).not.toContain('mended on Monday');
    }
    expect(then.asOf).toEqual(day('2026-11-10T08:00:00Z'));
    /* Said after that morning: Lerato's remark of 10 November at 09:00 and Baraka's trucks of 11 November. */
    expect(then.lines.map((l) => l.id)).toEqual(expect.arrayContaining(['e1', 'e2', 'e6']));
    expect(then.lines.map((l) => l.id)).not.toEqual(expect.arrayContaining(['e3']));
    expect(then.lines.map((l) => l.id)).not.toContain('e4');
    /* The depot keys were still waited for that morning; they were cleared at 10:00. */
    expect(then.waits.find((w) => w.id === 'd-ended')).toMatchObject({ open: true, ended: null });
    expect(now.waits.find((w) => w.id === 'd-ended')!.open).toBe(false);
    /* The due day is said in its tense against that day. */
    expect(then.items.find((i) => i.id === 'w-plan')!.dueSaid).toBe('Kisumu delivery plan is due on Friday 20 November');
  });

  it('counts each person\'s check-ins made on time from the record, and how many of the latest in a row', async () => {
    const a = await theAccount({ rounds: true });
    const amina = a.people.find((p) => p.participantId === 'p-amina')!;
    /* Four opened; three answered; the second after the third had opened; the fourth is open and not answered yet, so it is not late. */
    expect(amina.checkIns).toEqual({ due: 4, made: 3, started: 0, missed: 0, onTime: 2, onTimeInARow: 1 });
    /* As of the evening of 9 November, two had opened and one was answered on time; the second was still open. */
    const then = (await theAccount({ rounds: true }, day('2026-11-09T18:00:00Z'))).people.find((p) => p.participantId === 'p-amina')!;
    expect(then.checkIns).toEqual({ due: 2, made: 1, started: 0, missed: 0, onTime: 1, onTimeInARow: 1 });
    /* Her own count is hers and the lead's; Baraka reads none of it. */
    expect(theAccountForThisReader(a, BARAKA).people.find((p) => p.participantId === 'p-amina')!.checkIns).toEqual({ due: 0, made: 0, started: 0, missed: 0, onTime: 0, onTimeInARow: 0 });
  });
});

/*
 * ONE "THE RECORD CHANGED" EVENT, AND ONLY THE JUDGEMENTS IT TOUCHED WRITTEN AGAIN (one-source plan, step 3). Baraka corrects in Ask what he
 * said of the Kisumu delivery plan (the trucks are booked for Saturday, not Friday). The correction replaces his line and fires the event.
 * Its follower writes again the risk of the delivery plan, whose fingerprint moved, and the story, which reads the whole check-in; the
 * count's risk is not written, because nothing it rests on moved. A second event with nothing new writes nothing, and opening the board,
 * Today and My work fires nothing.
 */
describe('the record changed: only what it touched is written again, and opening a page writes nothing', () => {
  const theCorrection = (r: ReturnType<typeof theRecord>) => {
    const e4 = r.lines.find((l) => l.id === 'e4') as any;
    e4.replacedAt = day('2026-11-11T12:00:00Z');
    r.lines.push({ ...e4, id: 'e7', text: 'The Kisumu delivery plan has the trucks booked for Saturday.', createdAt: day('2026-11-11T12:00:00Z'), replacedAt: null });
  };

  it('a correction moves the fingerprints of the item it is about and of the story, and of nothing else', async () => {
    const r = theRecord();
    const before = theFingerprints(await theAccountOf(theDatabase(r), 'g1', NOW));
    theCorrection(r);
    const after = theFingerprints(await theAccountOf(theDatabase(r), 'g1', NOW));
    expect(after.items['w-plan']).not.toBe(before.items['w-plan']);
    expect(after.items['w-count']).toBe(before.items['w-count']);
    expect(after.story).not.toBe(before.story);
  });

  /* Retest 29, D-20-R29-01: Zuri's judgement stayed the one an inactive prompt version wrote, as no fact had moved. */
  it('a different prompt version running moves the story, so a story an inactive version wrote is written again, and no risk moves', async () => {
    const account = await theAccountOf(theDatabase(theRecord()), 'g1', NOW);
    const before = theFingerprints(account, ['v8']);
    const after = theFingerprints(account, ['v1']);
    expect(after.story).not.toBe(before.story);
    expect(after.items).toEqual(before.items);
  });

  it('a promise called off moves the story and every risk, as a risk may rest on a promise that is on no item (D-12-R25-01)', async () => {
    const r = theRecord() as any;
    const before = theFingerprints(await theAccountOf(theDatabase(r), 'g1', NOW));
    const open = r.promises.find((p: any) => p.status === 'UNKNOWN');
    Object.assign(open, { status: 'DROPPED', settledAt: day('2026-11-11T12:00:00Z') });
    const after = theFingerprints(await theAccountOf(theDatabase(r), 'g1', NOW));
    expect(after.story).not.toBe(before.story);
    for (const id of Object.keys(before.items)) expect(after.items[id]).not.toBe(before.items[id]);
  });

  it('the event writes again the delivery plan\'s risk and the story, never the count\'s, and keeps what they were written from', async () => {
    const r = theRecord() as any;
    r.reports = [{ id: 'rep', groundId: 'g1', engagement: { readFrom: theFingerprints(await theAccountOf(theDatabase(r), 'g1', NOW)) } }];
    theCorrection(r);
    const db = theDatabase(r);
    const story = jest.fn(async () => undefined);
    const extract = jest.fn(async () => ({ risks: [] }));
    theRecordChangedIsToldBy({ emitAsync: async (_e: string, p: any) => [await afterTheRecordChanged({ prisma: db, anthropic: { extract } as any, story }, p.groundId, p.heard, !!p.everything)] });
    await theRecordChanged('g1');
    /* The risk writer's own read of the items it writes (id, stage and fields): only the delivery plan. */
    const risksWritten = () => (db.workItem.findMany as jest.Mock).mock.calls.filter(([a]) => Object.keys(a?.select ?? {}).join() === 'id,stage,fields').map(([a]) => a.where.id?.in ?? 'every item');
    expect(risksWritten()).toEqual([['w-plan']]);
    expect(story).toHaveBeenCalledTimes(1);
    /* The risks' fingerprints are kept once their write lands; the story's is kept by the report's own write, which `story` stands for here. */
    expect(r.reports[0].engagement.readFrom.items).toEqual(theFingerprints(await theAccountOf(theDatabase(r), 'g1', NOW)).items);

    /* Nothing new: nothing is written. */
    (db.workItem.findMany as jest.Mock).mockClear();
    extract.mockClear();
    r.reports[0].engagement.readFrom.story = theFingerprints(await theAccountOf(theDatabase(r), 'g1', NOW)).story;
    await theRecordChanged('g1');
    expect(risksWritten()).toEqual([]);
    expect(extract).not.toHaveBeenCalled();
    expect(story).toHaveBeenCalledTimes(1);

    /* A write of everything writes the story too, though the record did not move (retest 33: the run that wrote all 75 reports again wrote
       13, and the D2U2 report kept the network picture the old code wrote). Groundwork's own reading (a history Ask kept) leaves it. */
    theRecordChangedIsToldBy({ emitAsync: async (_e: string, p: any) => [await afterTheRecordChanged({ prisma: db, anthropic: { extract } as any, story }, p.groundId, p.heard, !!p.everything, !!p.everything && !p.derived)] });
    await theRecordChanged('g1', null, { everything: true, derived: true });
    expect(story).toHaveBeenCalledTimes(1);
    await theRecordChanged('g1', null, { everything: true });
    expect(story).toHaveBeenCalledTimes(2);
  });

  it('opening the board, Today and My work, as every reader, fires nothing', async () => {
    /* eslint-disable @typescript-eslint/no-var-requires */
    const { theRound15AsADatabase, R15, R15_FRIDAY_EVENING, thePersonOfRound15 } = require('../board/the-round-15-bed');
    const { BoardService } = require('../board/board.service');
    const { ReportsService } = require('../reports/reports.service');
    const { readMyWork } = require('../board/my-work');
    const { whatTodayReads } = require('../reports/what-today-reads-from-the-record');
    const fired = jest.fn(async () => []);
    theRecordChangedIsToldBy({ emitAsync: fired });
    const db = () => theRound15AsADatabase({ asOf: R15_FRIDAY_EVENING });
    const board = () => new BoardService(db(), { respond: jest.fn(async () => null) }, { getSessionProgress: async () => null }, Object.create(ReportsService.prototype));
    const g = R15.drop.ground.id;
    for (const userId of [R15.drop.ground.initiatorId, thePersonOfRound15('Kevin').userId, thePersonOfRound15('Joseph').userId]) {
      await board().get(g, userId, undefined, { now: R15_FRIDAY_EVENING });
      await whatTodayReads(db(), g, { userId });
      await readMyWork(db(), board(), { groundId: g, userId, personId: null }, R15_FRIDAY_EVENING);
    }
    expect(fired).not.toHaveBeenCalled();
  }, 120_000);
});

/**
 * EVERY WRITER SAYS EACH FACT AS THE ACCOUNT DOES (one-source plan, step 4, part 0, 24 December 2026).
 *
 * The 21 December demo run's state, as the audit's §4.5 fixture: Joseph's memo written down with only a plan date, the spare parts said
 * done by Kevin with the wait on the supplier ended, the packaging with the Ministry of Finance acknowledgement filed (Joseph called it
 * approval), the letter Joseph forwarded from the Ministry of Trade, and three applications, one with no reply day. One account goes to
 * every reader (Grace the lead, Kevin, Joseph, and an admin outside the check-in), and each fact is said one way to everybody who may read
 * it. At this part it holds the renderer and the cut; each writer joins it in its own part, and this fails when two of them say one fact
 * two ways.
 */
const HALDEN_NOW = new Date('2027-01-11T09:00:00Z');
function theDemoRunsRecord(opts: { peersSee?: boolean } = {}) {
  const participants = [
    { id: 'p-grace', userId: 'u-grace', partyType: 'INITIATOR', createdAt: day('2027-01-01T08:00:00Z'), leftAt: null, user: { firstName: 'Grace', lastName: 'Wanjiru' } },
    { id: 'p-kevin', userId: 'u-kevin', partyType: 'PARTICIPANT', createdAt: day('2027-01-01T08:01:00Z'), leftAt: null, user: { firstName: 'Kevin', lastName: 'Otieno' } },
    { id: 'p-joseph', userId: 'u-joseph', partyType: 'PARTICIPANT', createdAt: day('2027-01-01T08:02:00Z'), leftAt: null, user: { firstName: 'Joseph', lastName: 'Mwangi' } },
  ];
  const ground: any = {
    id: 'g1', label: 'Export licences', initiatorId: 'u-grace', peersVisibleToEachOther: opts.peersSee ?? true, whoSeesTargets: 'THEIR_OWN', scenario: 'PULSE_CHECK', status: 'ACTIVE', organizationId: 'o1', participants,
    /* Grace checked in herself once (her own check-ins are optional, decision 133); Kevin answered his first two. */
    checkIns: [
      { id: 'k-grace', participantId: 'p-grace', sessionNumber: 1, status: 'COMPLETED', optional: true, availableFrom: null, startedAt: day('2027-01-05T07:00:00Z'), completedAt: day('2027-01-05T07:20:00Z'), createdAt: day('2027-01-05'), closedReason: null, turns: [{ id: 'tg', createdAt: day('2027-01-05T07:00:00Z') }] },
      { id: 'k-kevin-1', participantId: 'p-kevin', sessionNumber: 1, status: 'COMPLETED', availableFrom: day('2027-01-04T06:00:00Z'), startedAt: day('2027-01-04T08:00:00Z'), completedAt: day('2027-01-04T08:30:00Z'), createdAt: day('2027-01-03'), closedReason: null, turns: [{ id: 'tk1', createdAt: day('2027-01-04T08:00:00Z') }] },
      { id: 'k-kevin-2', participantId: 'p-kevin', sessionNumber: 2, status: 'COMPLETED', availableFrom: day('2027-01-08T06:00:00Z'), startedAt: day('2027-01-08T08:00:00Z'), completedAt: day('2027-01-08T08:30:00Z'), createdAt: day('2027-01-03'), closedReason: null, turns: [{ id: 'tk2', createdAt: day('2027-01-08T08:00:00Z') }] },
    ],
  };
  const line = (id: string, participantId: string, text: string, at: string, extra: Record<string, unknown> = {}) =>
    ({ id, participantId, text, type: 'UPDATE', createdAt: day(at), checkInId: `k-${participantId.slice(2)}`, aboutParticipantId: null, standing: null, checkIn: { sessionNumber: 1 }, ...extra });
  const lines = [
    line('e-memo', 'p-joseph', 'I will draft the cabinet memo, the plan is to have it by Friday 15 January.', '2027-01-04T09:00:00Z'),
    line('e-parts', 'p-kevin', 'The spare parts order is done, the supplier delivered them.', '2027-01-08T08:10:00Z'),
    line('e-pack', 'p-kevin', 'The packaging approval is with the Ministry of Finance.', '2027-01-04T08:10:00Z'),
    line('e-pack2', 'p-joseph', 'The packaging approval from the Ministry of Finance came in.', '2027-01-07T09:00:00Z'),
    line('e-letter', 'p-joseph', 'Forwarding the letter on the export permit.', '2027-01-07T09:05:00Z', { anchoredDocumentId: 'doc-letter', standing: 'proved' }),
    line('e-apps', 'p-joseph', 'The export permit, import licence and tax waiver applications are all in.', '2027-01-05T09:00:00Z'),
    line('e-waiver', 'p-kevin', 'The tax waiver application went to the Ministry of Finance.', '2027-01-05T09:10:00Z'),
    line('e-waiver2', 'p-joseph', 'The tax waiver is with the Federal Inland Revenue Service, not the ministry.', '2027-01-06T09:00:00Z'),
  ];
  const sourceOf = (id: string) => theSourceOfALine(lines.find((l) => l.id === id) as any);
  const item = (id: string, name: string, stage: string, owner: string, source: string, extra: Record<string, unknown> = {}) =>
    ({ id, groundId: 'g1', kind: 'milestone', name, stage, ownerParticipantId: owner, sourceEntryId: source, createdAt: lines.find((l) => l.id === source)!.createdAt, dueAt: null, fields: {}, ...extra });
  const items = [
    /* Joseph's by-when is the memo's due day, read so from his line (the-kind-of-work.ts), never a detail beside it. */
    item('w-memo', 'Cabinet memo', 'Logged', 'p-joseph', 'e-memo', { dueAt: day('2027-01-15T12:00:00Z') }),
    item('w-parts', 'Spare parts order', 'Done', 'p-kevin', 'e-parts'),
    item('w-pack', 'Packaging approval', 'In progress', 'p-kevin', 'e-pack', { fields: withTheirSources({ Ministry: 'Ministry of Finance' }, { Ministry: 'Ministry of Finance' }, sourceOf('e-pack')) }),
    item('w-permit', 'Export permit application', 'In progress', 'p-joseph', 'e-apps', {
      dueAt: day('2027-01-20T12:00:00Z'),
      /* Only what was said of the permit: the letter's ministry. Kevin's "Ministry of Finance" was said of the packaging, and is on it. */
      fields: withTheirSources({ Ministry: 'Ministry of Trade' }, { Ministry: 'Ministry of Trade' }, sourceOf('e-letter')),
    }),
    item('w-licence', 'Import licence application', 'In progress', 'p-kevin', 'e-apps', { dueAt: day('2027-01-06T12:00:00Z') }),
    /* A real disagreement on one item: Kevin said the Ministry of Finance, and Joseph, later, the Federal Inland Revenue Service. */
    item('w-waiver', 'Tax waiver application', 'In progress', 'p-joseph', 'e-apps', {
      fields: withTheirSources(withTheirSources({ Ministry: 'Federal Inland Revenue Service' }, { Ministry: 'Ministry of Finance' }, sourceOf('e-waiver')), { Ministry: 'Federal Inland Revenue Service' }, sourceOf('e-waiver2')),
    }),
  ];
  const filings = [
    { id: 'f-ack', groundId: 'g1', workItemId: 'w-pack', documentId: 'doc-ack', participantId: 'p-kevin', readAs: 'An acknowledgement', countsAs: null, countsAsProof: false,
      shows: 'It acknowledges that the packaging application came in on 6 January; it is not an approval.', createdAt: day('2027-01-07T08:00:00Z'), document: { fileName: 'mof-ack.pdf', holds: { called: 'Ministry of Finance acknowledgement' } } },
  ];
  const documents = [
    { id: 'doc-ack', groundId: 'g1', participantId: 'p-kevin', fileName: 'mof-ack.pdf', holds: { called: 'Ministry of Finance acknowledgement', whatItIs: 'An acknowledgement of the packaging application.' }, createdAt: day('2027-01-07T08:00:00Z') },
    { id: 'doc-letter', groundId: 'g1', participantId: 'p-joseph', fileName: 'fwd-letter.pdf', holds: { called: 'letter from the Ministry of Trade', whatItIs: 'A letter from the Ministry of Trade asking for the export permit papers.' }, createdAt: day('2027-01-07T09:05:00Z') },
  ];
  const waits = [
    { id: 'd-parts', groundId: 'g1', workItemId: 'w-parts', fromParticipantId: 'p-kevin', onParticipantId: null, onLabel: 'the supplier', what: 'the spare parts', status: 'CLEARED', clearedAt: day('2027-01-08T10:00:00Z'),
      updatedAt: day('2027-01-08T10:00:00Z'), createdAt: day('2027-01-04T08:15:00Z'), waitingSince: null, workItem: { stage: 'Done' } },
    { id: 'd-permit', groundId: 'g1', workItemId: 'w-permit', fromParticipantId: 'p-joseph', onParticipantId: null, onLabel: 'the Ministry of Trade', what: 'a reply on the export permit', status: 'WAITING', clearedAt: null,
      updatedAt: day('2027-01-05T09:00:00Z'), createdAt: day('2027-01-05T09:00:00Z'), waitingSince: null, workItem: { stage: 'In progress' } },
  ];
  const targets = [{ id: 't-apps', groundId: 'g1', name: 'Applications sent', target: 3, count: 3, ownerParticipantId: null, isADecisionAboutAPerson: false, dueOn: null, createdAt: day('2027-01-01') }];
  const snapshots = [{ objectiveId: 't-apps', sessionNumber: 1, count: 1, takenAt: day('2027-01-05T18:00:00Z') }];
  const report = (checkInId: string, by: string, on: string) => ({
    kind: THE_ASSESSMENT_KIND, version: 1, about: { checkInId },
    workUpdates: [{ id: `${checkInId}.workUpdates.0`, history: [{ on, where: 'check-in', by, said: 'the packaging is approved', nowSays: 'the packaging is acknowledged, not approved', backed: true }] }],
  });
  const checkIns = [{ id: 'k-joseph', groundId: 'g1', participantId: 'p-joseph', sessionNumber: 1, status: 'COMPLETED', completedAt: day('2027-01-07T09:30:00Z'), createdAt: day('2027-01-03'), sessionReport: report('k-joseph', 'u-joseph', '2027-01-09T10:00:00Z') }];
  return { ground, lines, items, filings, waits, targets, promises: [] as any[], checkIns, voiceNotes: [] as any[], documents, snapshots };
}

const GRACE: AnAccountsReader = { participantId: 'p-grace', runsIt: true };
const KEVIN: AnAccountsReader = { participantId: 'p-kevin', runsIt: false };
const JOSEPH: AnAccountsReader = { participantId: 'p-joseph', runsIt: false };
const THE_DEMO_RUNS_PEOPLE = new Map([['p-grace', 'Grace'], ['p-kevin', 'Kevin'], ['p-joseph', 'Joseph']]);

describe('every writer says each fact as the account does', () => {
  const theDemoRunsAccount = (opts: { peersSee?: boolean } = {}, asOf?: Date) => theAccountOf(theDatabase(theDemoRunsRecord(opts) as any), 'g1', HALDEN_NOW, { asOf });
  const asRead = (a: TheAccount, reader: AnAccountsReader, part: any) => theFactSaid(part, theAccountForThisReader(a, reader), THE_DEMO_RUNS_PEOPLE);

  it('says each fact on each item one way to Grace, Kevin and Joseph, and nothing of it to an admin outside', async () => {
    const a = await theDemoRunsAccount();
    for (const i of a.items) {
      for (const fact of ['name', 'stands', 'due', 'files'] as const) {
        const part = { fact, ref: i.id };
        const said = [GRACE, KEVIN, JOSEPH].map((r) => asRead(a, r, part));
        expect(said[0]).not.toBeNull();
        expect(new Set(said).size).toBe(1);
        expect(asRead(a, ADMIN_OUTSIDE, part)).toBeNull();
      }
    }
    for (const w of a.waits) expect(new Set([GRACE, KEVIN, JOSEPH].map((r) => asRead(a, r, { fact: 'wait', ref: w.id }))).size).toBe(1);
  });

  it('the memo is written down on Joseph\'s word, due on the day he said it would be ready, never "not started" nor without a due day', async () => {
    /* Changed 24 December 2026 (the 21 December demo run, the memo's risk): Joseph's "the plan is to have it by Friday 15 January" is the
       memo's due day, read so from his line, where it was kept before as a "Plan date" detail and the memo said it had no due day. */
    const a = await theDemoRunsAccount();
    expect(asRead(a, KEVIN, { fact: 'stands', ref: 'w-memo' })).toBe("on record, and nobody has said since that it has moved, with nothing filed that shows it yet");
    for (const r of [GRACE, KEVIN, JOSEPH]) expect(asRead(a, r, { fact: 'due', ref: 'w-memo' })).toBe('Cabinet memo is due on Friday 15 January');
    expect(asRead(a, ADMIN_OUTSIDE, { fact: 'due', ref: 'w-memo' })).toBeNull();
  });

  it('the spare parts are said done on Kevin\'s word, and their wait as ended, to everybody', async () => {
    const a = await theDemoRunsAccount();
    expect(asRead(a, GRACE, { fact: 'stands', ref: 'w-parts' })).toBe("done, as Kevin said, with nothing filed that shows it yet");
    for (const r of [GRACE, KEVIN, JOSEPH]) {
      const said = asRead(a, r, { fact: 'wait', ref: 'd-parts' })!;
      /* Changed 24 December 2026 (the 21 December demo run, recording 9, F4.E4): the wait ended with its item, on Kevin's word alone, and is
         said so, where "when it was cleared" said his word as fact. */
      expect(said).toBe('Kevin was waiting on the supplier for the spare parts, until Kevin said on Friday 8 January that it was done, with nothing filed that shows it yet');
    }
  });

  /* Recording 10, F4: Ask told Fatima Tunde's wait "ended on Friday 8 January", as a fact. Every writer was handed the wait's end as bare
     fields ("ended": "its item was said to be done") beside the renderer's sentence, and wrote from the fields. */
  it('every writer is handed the end of the spare parts wait only in the renderer\'s words, on Kevin\'s word', async () => {
    const a = await theDemoRunsAccount();
    const parts = a.items.find((i) => i.id === 'w-parts')!;
    const handed = anItemAsAWriterReadsIt(parts, a, { day: (d) => (d ? d.toISOString().slice(0, 10) : null), who: (pid) => (pid === 'p-kevin' ? 'Kevin' : pid ?? null), inWords: (t) => t });
    const wait = handed.waits.find((w: any) => w.id === 'd-parts')! as Record<string, unknown>;
    console.log(`WHAT EVERY WRITER IS HANDED FOR THE SPARE PARTS WAIT\n${JSON.stringify(wait)}`);
    expect(wait).toMatchObject({ open: false, said: 'Kevin was waiting on the supplier for the spare parts, until Kevin said on Friday 8 January that it was done, with nothing filed that shows it yet.' });
    expect(Object.keys(wait)).not.toContain('ended');
    expect(Object.keys(wait)).not.toContain('since');
  });

  it('an acknowledgement filed while the spare parts waited proves the wait, so done is said on Kevin\'s word to everybody (F2.3)', async () => {
    const record = theDemoRunsRecord();
    record.filings.push({ id: 'f-parts-ack', groundId: 'g1', workItemId: 'w-parts', documentId: 'doc-parts-ack', participantId: 'p-kevin', readAs: 'The acknowledgement letter', countsAs: 'Waiting on someone else' as any, countsAsProof: false,
      shows: 'It acknowledges the spare parts application and says it is under review.', createdAt: day('2027-01-05T08:00:00Z'), document: { fileName: 'parts-ack.pdf', holds: { called: 'supplier acknowledgement' } } });
    const a = await theAccountOf(theDatabase(record as any), 'g1', HALDEN_NOW);
    const parts = a.items.find((i) => i.id === 'w-parts')!;
    expect(parts.known).toBe('their word');
    expect(parts.proof).toEqual([]);
    expect(parts.files.map((f) => f.isProof)).toEqual([false]);
    for (const r of [GRACE, KEVIN, JOSEPH]) {
      /* Changed in fix round 29 (D-12-R29-06): the stand names what is filed and no longer judges it against the stage, which called a checklist showing Chemka 1 passed a miss; what the file shows is its own fact. */ expect(asRead(a, r, { fact: 'stands', ref: 'w-parts' })).toBe("done, as Kevin said, and the supplier acknowledgement is filed on it");
      expect(theItemSaid(theAccountForThisReader(a, r).items.find((i) => i.id === 'w-parts')!, theAccountForThisReader(a, r), THE_DEMO_RUNS_PEOPLE).join(' ')).not.toMatch(/shows it\b(?! yet)/);
    }
  });

  it('the packaging\'s acknowledgement is said by its one name to everybody, and what it shows only to Grace and Kevin, who filed it', async () => {
    const a = await theDemoRunsAccount();
    for (const r of [GRACE, KEVIN, JOSEPH]) expect(asRead(a, r, { fact: 'files', ref: 'w-pack' })).toBe('the Ministry of Finance acknowledgement');
    const shows = 'It acknowledges that the packaging application came in on 6 January; it is not an approval.';
    expect(asRead(a, GRACE, { fact: 'files', ref: 'w-pack', label: 'shows' })).toBe(shows);
    expect(asRead(a, KEVIN, { fact: 'files', ref: 'w-pack', label: 'shows' })).toBe(shows);
    expect(asRead(a, JOSEPH, { fact: 'files', ref: 'w-pack', label: 'shows' })).toBeNull();
  });

  it('the forwarded letter is Joseph\'s, and what it says is said beside what Kevin said, never in place of it', async () => {
    const a = await theDemoRunsAccount();
    const letter = a.documents.find((d) => d.id === 'doc-letter')!;
    expect(letter.shows).toBe('A letter from the Ministry of Trade asking for the export permit papers.');
    expect(theAccountForThisReader(a, JOSEPH).documents.map((d) => d.id)).toEqual(['doc-letter']);
    expect(theAccountForThisReader(a, KEVIN).documents.map((d) => d.id)).toEqual(['doc-ack']);
    expect(theAccountForThisReader(a, ADMIN_OUTSIDE).documents).toEqual([]);
    /* Changed 24 December 2026 (the 21 December demo run, F5.E5): Kevin's "Ministry of Finance" was said of the packaging, so it is the
       packaging's ministry and never stands under the permit's; the permit's ministry is the letter's alone, said as one plain sentence. */
    expect(asRead(a, GRACE, { fact: 'detail', ref: 'w-permit', label: 'Ministry' })).toBe('Ministry of Trade, as the letter from the Ministry of Trade says');
    expect(asRead(a, GRACE, { fact: 'detail', ref: 'w-pack', label: 'Ministry' })).toBe('Ministry of Finance, as Kevin said');
  });

  it('each item\'s details read as whole sentences, one source plainly, a real disagreement with both said, to each reader as they may read them', async () => {
    const a = await theDemoRunsAccount();
    const said = (reader: AnAccountsReader, id: string) => {
      const cut = theAccountForThisReader(a, reader);
      const i = cut.items.find((x) => x.id === id);
      return i ? theItemSaid(i, cut, THE_DEMO_RUNS_PEOPLE).filter((x) => /ministry is|due/i.test(x)) : null;
    };
    const rendered = Object.fromEntries([['Grace', GRACE], ['Kevin', KEVIN], ['Joseph', JOSEPH], ['an admin outside', ADMIN_OUTSIDE]].map(([who, r]) => [who, ['w-permit', 'w-pack', 'w-waiver', 'w-memo'].map((id) => said(r as AnAccountsReader, id))]));
    console.log(`THE DETAILS AND DUE DAYS, AS EACH READER READS THEM\n${JSON.stringify(rendered, null, 1)}`);
    expect(said(GRACE, 'w-permit')).toEqual(['Export permit application is due on Wednesday 20 January.', "Export permit application's ministry is Ministry of Trade, as the letter from the Ministry of Trade says."]);
    expect(said(JOSEPH, 'w-permit')).toEqual(said(GRACE, 'w-permit'));
    /* Kevin may not read Joseph's letter, so it is named by who sent it. */
    expect(said(KEVIN, 'w-permit')).toEqual(['Export permit application is due on Wednesday 20 January.', "Export permit application's ministry is Ministry of Trade, as the file Joseph sent says."]);
    for (const r of [GRACE, KEVIN, JOSEPH]) {
      expect(said(r, 'w-pack')).toEqual(['Packaging approval has no due day.', "Packaging approval's ministry is Ministry of Finance, as Kevin said."]);
      expect(said(r, 'w-waiver')).toEqual(['Tax waiver application has no due day.', "Tax waiver application's ministry is Federal Inland Revenue Service, as Joseph said, though Kevin said Ministry of Finance."]);
      expect(said(r, 'w-memo')).toEqual(['Cabinet memo is due on Friday 15 January.']);
    }
    for (const id of ['w-permit', 'w-pack', 'w-waiver', 'w-memo']) expect(said(ADMIN_OUTSIDE, id)).toBeNull();
    expect(JSON.stringify(rendered)).not.toMatch(/On the ministry of|; Kevin|Plan date|plan date|has no due day\. For Cabinet memo/);
  });

  it('the three applications each have their reply day in its tense, and one has none', async () => {
    const a = await theDemoRunsAccount();
    expect(asRead(a, JOSEPH, { fact: 'due', ref: 'w-permit' })).toBe('Export permit application is due on Wednesday 20 January');
    expect(asRead(a, JOSEPH, { fact: 'due', ref: 'w-licence' })).toBe('Import licence application was due on Wednesday 6 January, which has passed');
    expect(asRead(a, JOSEPH, { fact: 'due', ref: 'w-waiver' })).toBe('Tax waiver application has no due day');
  });

  it('refuses a writer whose sentence the record contradicts, and passes one that says the record truly', async () => {
    /* Changed 24 December 2026 (one-source plan, step 4, the correction of direction): the check reads each whole sentence against what the
       record says of the things it lists, and refuses only a contradiction or a fact about a thing it does not list. The model is stubbed: it
       finds what it is set to, so this proves what it is given and that a thing outside the reader's cut is still refused by code. */
    const a = theAccountForThisReader(await theDemoRunsAccount(), GRACE);
    const model = { extract: jest.fn(async (_s: string, m: any[]) => ({ found: /"says":"[^"]*Ministry of Finance/.test(m[0].content) ? [{ sentence: 1, reason: 'contradicts', record_says: "Export permit application's ministry is Ministry of Trade, as the letter from the Ministry of Trade says.", says: 'The letter from the Ministry of Trade says Ministry of Trade.' }] : [] })) };
    const check = async (said: ASaid, cut = a) => (await whatTheRecordRefuses([{ id: 'k', said }], cut, model as any, { who: THE_DEMO_RUNS_PEOPLE })).has('k');
    const apps = ['w-permit', 'w-licence', 'w-waiver'].map((ref) => ({ fact: 'stands' as const, ref }));
    expect(await check({ about: apps, says: 'All three wait on the Ministry of Finance.' })).toBe(true);
    /* The model reads what the record says of the things the sentence lists, as Grace's account says them, as corrected: a correction is one
       of the record's facts already, so it is not given again beside them (changed, the correction of direction). */
    const read = model.extract.mock.calls[0][1][0].content;
    expect(read).toContain("Export permit application's ministry is Ministry of Trade, as the letter from the Ministry of Trade says.");
    expect(read).not.toContain('wasSaid');
    expect(await check({ about: [{ fact: 'wait', ref: 'd-permit' }], says: 'Joseph Mwangi is waiting on the Ministry of Trade for a reply on the export permit, so ask about the reply.' })).toBe(false);
    const outside = theAccountForThisReader(await theDemoRunsAccount(), ADMIN_OUTSIDE);
    expect(await check({ about: [{ fact: 'wait', ref: 'd-permit' }], says: 'Ask about the reply.' }, outside)).toBe(true);
  });

  it('served through the one wrapper, the letters become the names this reader may read, and nothing is left unfilled', async () => {
    const db = theDatabase(theDemoRunsRecord() as any);
    const parts: APart[] = [{ text: 'Good news: ' }, { fact: 'wait', ref: 'd-parts' }, { text: '.' }];
    expect(await servedTo(db, GRACE, 'g1', parts, HALDEN_NOW)).toBe('Good news: Kevin Otieno was waiting on the supplier for the spare parts, until Kevin Otieno said on Friday 8 January that it was done, with nothing filed that shows it yet.');
    expect(await servedTo(db, KEVIN, 'g1', 'A sentence kept from before.', HALDEN_NOW)).toBe('A sentence kept from before.');
    /* An admin outside holds no wait, so the sentence that pointed at one is left out whole, never "Good news:." */
    expect(await servedTo(db, ADMIN_OUTSIDE, 'g1', parts, HALDEN_NOW)).toBe('');
  });

  /*
   * THE RISK WRITER READS THE ACCOUNT, AND SAYS WHAT THE RENDERER SAYS (one-source plan, step 4, part 1). In the 21 December demo run the
   * risk called the packaging "only written down" while the board showed the Ministry of Finance acknowledgement filed on it (F4.E1). The
   * writer now reads the account, so the acknowledgement and what it shows are on the packaging, and the memo is known on Joseph's word;
   * and the risk it writes points at the facts, so each reader reads them as the account's renderer says them to that reader.
   */
  it('the risk writer reads the acknowledgement filed on the packaging and the memo on Joseph\'s word, and each reader reads the risk as the renderer says it', async () => {
    const db = theDatabase(theDemoRunsRecord() as any);
    const reading = (await whatTheRiskWriterReads({ prisma: db, anthropic: null, history: async () => null } as any, 'g1', HALDEN_NOW))!;
    const given = JSON.parse(reading.content.split('\n').find((l) => l.startsWith('{"items"'))!).items;
    const pack = given.find((i: any) => i.id === 'w-pack');
    expect(pack.files).toEqual([expect.objectContaining({ name: 'the Ministry of Finance acknowledgement', shows: 'It acknowledges that the packaging application came in on 6 January; it is not an approval.' })]);
    /* The acknowledgement is not an approval, so the packaging is still known on Kevin's word: the file is beside it, never in place of it. */
    /* Changed in fix round 29 (D-12-R29-06): the stand names what is filed and no longer judges it against the stage, which called a checklist showing Chemka 1 passed a miss; what the file shows is its own fact. */ expect(pack.stands).toMatch(/^under way, as Kevin said, and the Ministry of Finance acknowledgement is filed on it$/);
    expect(given.find((i: any) => i.id === 'w-memo').stands).toMatch(/^on record/);

    const on = (item: string): ASaid[] => [{ about: [{ fact: 'name', ref: item }, { fact: 'stands', ref: item }], says: 'Ask about it before it is due.' }];
    const model = answeringBothReadings({
      extract: async (system: string) => (system === THE_RISK_WRITER_PROMPT ? {
        risks: ['w-pack', 'w-memo'].map((item) => ({ item, says_to_the_lead: on(item), says_to_the_team: on(item), latest_useful_date: '2027-01-15', rests_on: 'record', who_acts: 'lead' })),
      } : { risks: [] }),
    });
    await writeTheRisks({ prisma: db, anthropic: model, history: async () => null } as any, 'g1', HALDEN_NOW);
    /* What the one wrapper serves for the same pointers, as every other page serves a sentence written in parts. */
    const said = new Map<string, string>();
    for (const r of [GRACE, KEVIN, JOSEPH]) for (const item of ['w-pack', 'w-memo']) said.set(`${r.participantId}:${item}`, await servedTo(db, r, 'g1', on(item), HALDEN_NOW));
    const asTheRendererSays = (r: AnAccountsReader, item: string) => said.get(`${r.participantId}:${item}`)!;
    const servedTo_ = async (r: AnAccountsReader) => new Map((await theRisksAsThisReaderReadsThem(db, 'g1', r, HALDEN_NOW)).map((x) => [x.itemId, x.says]));
    const grace = await servedTo_(GRACE);
    console.log(`WHAT EACH READER READS OF THE RISKS\nGrace: ${[...grace.values()].join(' | ')}`);
    expect(grace.get('w-pack')).toBe(asTheRendererSays(GRACE, 'w-pack'));
    expect(grace.get('w-memo')).toBe(asTheRendererSays(GRACE, 'w-memo'));
    /* Kevin reads only the risk on his packaging, Joseph only the one on his memo: each in the same words as the renderer says them. */
    const kevin = await servedTo_(KEVIN);
    const joseph = await servedTo_(JOSEPH);
    console.log(`Kevin: ${[...kevin.values()].join(' | ')}\nJoseph: ${[...joseph.values()].join(' | ')}`);
    expect([...kevin.keys()]).toEqual(['w-pack']);
    expect(kevin.get('w-pack')).toBe(asTheRendererSays(KEVIN, 'w-pack'));
    expect([...joseph.keys()]).toEqual(['w-memo']);
    expect(joseph.get('w-memo')).toBe(asTheRendererSays(JOSEPH, 'w-memo'));
    /* Changed 24 December 2026 (one-source plan, step 4, the correction of direction): a sentence is served as the writer wrote it. */
    expect(asTheRendererSays(JOSEPH, 'w-memo')).toBe('Ask about it before it is due.');
    /* An admin outside the check-in reads none of it. */
    expect(await theRisksAsThisReaderReadsThem(db, 'g1', { runsIt: false, participantId: null, outside: true }, HALDEN_NOW)).toEqual([]);
  });

  /*
   * A RISK THAT NAMES THE LEAD REACHES EVERYBODY WHO READS IT (the 20-day rebuild on 3ec7c5025). The writer was given the lead as "[lead]", wrote
   * "lead" among a sentence's refs, and the cut dropped every such sentence for every reader ("It lists lead, which this reader's record does
   * not hold"). The lead is now given by her real id, and a ref the writer makes up is dropped, never the sentence.
   */
  it('a risk naming the lead as the one to act reaches Grace, Kevin and Joseph', async () => {
    const db = theDatabase(theDemoRunsRecord() as any);
    const reading = (await whatTheRiskWriterReads({ prisma: db, anthropic: null, history: async () => null } as any, 'g1', HALDEN_NOW))!;
    expect(reading.content).toContain('[p-grace] Grace, who runs it');
    expect(reading.content).not.toContain('[lead]');
    const naming = (item: string, lead: string): ASaid[] => [{ about: [{ fact: 'name', ref: item }, { fact: 'person', ref: lead }], says: 'Grace should decide on it before it is due.' }];
    const model = answeringBothReadings({
      extract: async (system: string) => (system === THE_RISK_WRITER_PROMPT ? {
        /* On the packaging, the lead by the id she was given; on the memo, the "lead" a writer made up. */
        risks: [['w-pack', 'p-grace'], ['w-memo', 'lead']].map(([item, lead]) => ({ item, says_to_the_lead: naming(item, lead), says_to_the_team: naming(item, lead), latest_useful_date: '2027-01-15', rests_on: 'record', who_acts: 'p-grace' })),
      } : { risks: [] }),
    });
    await writeTheRisks({ prisma: db, anthropic: model, history: async () => null } as any, 'g1', HALDEN_NOW);
    const read = async (r: AnAccountsReader) => Object.fromEntries((await theRisksAsThisReaderReadsThem(db, 'g1', r, HALDEN_NOW)).map((x) => [x.itemId, x.says]));
    const served = { Grace: await read(GRACE), Kevin: await read(KEVIN), Joseph: await read(JOSEPH) };
    console.log(`A RISK NAMING THE LEAD, AS EACH READER READS IT\n${JSON.stringify(served, null, 1)}`);
    expect(served.Grace).toEqual({ 'w-pack': 'Grace should decide on it before it is due.', 'w-memo': 'Grace should decide on it before it is due.' });
    expect(served.Kevin).toEqual({ 'w-pack': 'Grace should decide on it before it is due.' });
    expect(served.Joseph).toEqual({ 'w-memo': 'Grace should decide on it before it is due.' });
  });

  it('counts the lead\'s own check-in she answered, and none she never opened', async () => {
    const a = await theDemoRunsAccount();
    expect(a.people.find((p) => p.participantId === 'p-grace')!.checkIns).toEqual({ due: 1, made: 1, started: 0, missed: 0, onTime: 1, onTimeInARow: 1 });
    expect(a.people.find((p) => p.participantId === 'p-kevin')!.checkIns).toEqual({ due: 2, made: 2, started: 0, missed: 0, onTime: 2, onTimeInARow: 2 });
    expect(asRead(a, GRACE, { fact: 'onTime', ref: 'p-kevin' })).toBe('answered 2 of 2 check-ins, 2 of them on time, the last 2 in a row');
  });

  /* Step 4, part 3: the lead's morning and its numbered list write no fact of their own; they say each through the one renderer. */
  it('Grace\'s morning says the export permit wait as the renderer does, and never the spare parts as still waited for', async () => {
    /* The morning tells the lead of a wait on somebody outside only where it blocks the work: the permit's, here. */
    const record = theDemoRunsRecord();
    record.waits.find((w) => w.id === 'd-permit')!.status = 'BLOCKING';
    const a = await theAccountOf(theDatabase(record as any), 'g1', HALDEN_NOW);
    const people = record.ground.participants.map((p: any) => ({ id: p.id, name: `${p.user.firstName} ${p.user.lastName}` }));
    const m = theMatterDirectMorning({ groundId: 'g1', label: 'Export licences', board: {}, people, hers: new Set(['p-grace']), account: a, lastCheckIn: {}, firstOpened: {}, workingDays: null, now: HALDEN_NOW, zone: 'Africa/Nairobi' } as any);
    const lines = m.parts.flatMap((p) => p.lines.map((l) => l.text));
    const permit = asRead(a, GRACE, { fact: 'wait', ref: 'd-permit' })!;
    console.log(`WHAT GRACE READS IN HER MORNING\n${lines.join('\n')}`);
    expect(lines).toContain(`${permit.charAt(0).toUpperCase()}${permit.slice(1)}.`);
    expect(lines.join('\n')).not.toMatch(/spare parts/);
  });

  it('the numbered list read back to Grace says the memo\'s stage and the spare parts wait as the renderer does', async () => {
    const db: any = theDatabase(theDemoRunsRecord() as any);
    const a = await theDemoRunsAccount();
    /* Changed 25 December 2026 (recording 10, F4): each number opens on the words it was sent with, then where it stands now. */
    const [one, two] = ['The cabinet memo is due on Friday 15 January.', 'The spare parts are still awaited.'];
    const [memo, parts] = await theNumberedThingsAsTheyStandNow(db, { numbered: [aNumberedThing(1, 'g1', 'risk-w-memo', one), aNumberedThing(2, 'g1', 'wait-d-parts', two)], sentAt: '2027-01-11T07:00:00.000Z' }, HALDEN_NOW);
    const now = ' Here is where it stands now, as the record holds it. ';
    console.log(`WHAT ASK IS HANDED FOR GRACE'S NUMBERS\n${memo}\n${parts}`);
    /* The read-back is served with the names Grace may read in full; the rest of each fact is the renderer's, word for word. */
    const inFull = (t: string) => t.replace(/\bJoseph\b/g, 'Joseph Mwangi').replace(/\bKevin\b/g, 'Kevin Otieno');
    expect(memo).toBe(`1. ${one}${now}Cabinet memo is ${inFull(asRead(a, GRACE, { fact: 'stands', ref: 'w-memo' })!)}. ${asRead(a, GRACE, { fact: 'due', ref: 'w-memo' })}.`);
    expect(parts).toContain(`2. ${two}${now}${inFull(asRead(a, GRACE, { fact: 'wait', ref: 'd-parts' })!)}. Spare parts order is ${inFull(asRead(a, GRACE, { fact: 'stands', ref: 'w-parts' })!)}.`);
  });

  /* Step 4, part 4: the check-in's own blocks and its opener read the account cut for the person in it. */
  it('Joseph\'s check-in is handed his memo\'s stage, and Kevin\'s the spare parts wait, as the renderer says them to each', async () => {
    const a = await theDemoRunsAccount();
    const block = await whereTheCheckInsWorkStands(theDatabase(theDemoRunsRecord() as any), { groundId: 'g1', participantId: 'p-kevin' }, false, undefined, HALDEN_NOW);
    console.log(`WHAT KEVIN'S CHECK-IN IS HANDED\n${block}`);
    const toKevin = new Map([['p-grace', 'Grace'], ['p-kevin', 'you'], ['p-joseph', 'Joseph']]);
    const said = (part: any) => theFactSaid(part, theAccountForThisReader(a, KEVIN), toKevin);
    /* CHANGED 31 DECEMBER 2026 (production): the memo is Joseph's, so it is read as his check-in is handed it, and Kevin's is not handed it
       (where-the-check-ins-work-stands.ts: a colleague's work only once they speak of it). */
    expect(block).not.toContain('Cabinet memo');
    const josephs = await whereTheCheckInsWorkStands(theDatabase(theDemoRunsRecord() as any), { groundId: 'g1', participantId: 'p-joseph' }, false, undefined, HALDEN_NOW);
    const toJoseph = (part: any) => theFactSaid(part, theAccountForThisReader(a, JOSEPH), new Map([['p-grace', 'Grace'], ['p-kevin', 'Kevin'], ['p-joseph', 'you']]));
    expect(josephs).toContain(`- Cabinet memo. It is theirs. It is ${toJoseph({ fact: 'stands', ref: 'w-memo' })}. ${toJoseph({ fact: 'due', ref: 'w-memo' })}.`);
    expect(block).toContain(`It is ${said({ fact: 'stands', ref: 'w-parts' })}.`);
    /* A fact that begins a sentence begins with a capital; the rest is the renderer's, word for word. */
    const parts = said({ fact: 'wait', ref: 'd-parts' })!;
    expect(block).toContain(`${parts.charAt(0).toUpperCase()}${parts.slice(1)}.`);
    expect(said({ fact: 'wait', ref: 'd-parts' })).toBe('you were waiting on the supplier for the spare parts, until you said on Friday 8 January that it was done, with nothing filed that shows it yet');
  });

  it('Kevin\'s opener never picks the spare parts, said to be done, by a due day that has passed, and asks about the licence that is not', async () => {
    const record = theDemoRunsRecord();
    (record.items.find((i) => i.id === 'w-parts') as any).dueAt = day('2027-01-05T12:00:00Z');
    const open = await whatIsOpenFor(theDatabase(record as any), { groundId: 'g1', participantId: 'p-kevin', now: HALDEN_NOW });
    console.log(`WHAT KEVIN'S OPENER IS WRITTEN FROM\n${open?.things.map((t) => t.says).join('\n')}`);
    expect(open!.things.map((t) => t.key)).not.toContain('item:w-parts');
    expect(open!.things.map((t) => t.key)).toContain('item:w-licence');
    /* What a prepared opener is compared against is the account's own facts, said as the renderer says them to Kevin. */
    const toKevin = theAccountForThisReader(await theAccountOf(theDatabase(record as any), 'g1', HALDEN_NOW), KEVIN);
    const said = (part: any) => theFactSaid(part, toKevin);
    expect(open!.facts).toContain([said({ fact: 'stands', ref: 'w-licence' }), said({ fact: 'due', ref: 'w-licence' }), said({ fact: 'files', ref: 'w-licence' })].join('|'));
  });

  /*
   * Step 5: Ask says each fact of the work as the record does (the 21 December demo run, F5.E4 and F5.E5). Ask said "all three wait on the
   * Ministry of Finance" where the letter says the Ministry of Trade, and that nothing was filed beside a filed acknowledgement. Changed 24
   * December 2026 (one-source plan, step 4, the correction of direction): Ask writes whole sentences in the record's words, each listing what
   * it is about; one the record contradicts is asked for once more and then dropped, and one about a thing the reader may not read is never
   * served to them.
   */
  it('Ask, asked where the export permit stands and who it waits on, says the ministry and the memo\'s stage as the record does', async () => {
    const permit: ASaid[] = [{ about: [{ fact: 'stands', ref: 'w-permit' }, { fact: 'detail', ref: 'w-permit', label: 'Ministry' }], says: 'The export permit application is with the Ministry of Trade, as its letter says, so the reply is the thing to chase.' }];
    const waits: ASaid[] = [{ about: [{ fact: 'wait', ref: 'd-permit' }], says: 'Joseph Mwangi is waiting on the Ministry of Trade for a reply on the export permit, since Tuesday 5 January.' }];
    const memo: ASaid[] = [{ about: [{ fact: 'stands', ref: 'w-memo' }], says: "Cabinet memo is on record, and nobody has said since that it has moved." }];
    const wrongMinistry: ASaid[] = [{ about: [{ fact: 'stands', ref: 'w-permit' }], says: 'All three wait on the Ministry of Finance.' }];
    const askedOf = (answers: any[]) => {
      const calls: string[] = [];
      const engine = { extract: jest.fn(async (system: string, history: any[], tool: any) => {
        /* The one check finds the ministry the record contradicts, as the real model does, and nothing else. */
        if (tool?.name === 'the_writers_check') {
          const sentences = JSON.parse(String(history[0]?.content ?? '').split('THE SENTENCES:\n')[1]);
          return { found: sentences.filter((x: any) => /Ministry of Finance/.test(x.says ?? '')).map((x: any) => ({ sentence: x.sentence, reason: 'contradicts', record_says: x.about.flatMap((t: any) => t.said).find((t: string) => /letter from the Ministry of Trade says/.test(t)), says: 'The letter from the Ministry of Trade says Ministry of Trade.' })) };
        }
        if (tool?.name === 'is_it_theirs_to_hear') return { notTheirs: false };
        if (tool?.name !== 'answer_from_the_documents') return null;
        calls.push(String(history[0]?.content ?? ''));
        return answers[Math.min(calls.length, answers.length) - 1];
      }) };
      return { engine, calls };
    };
    const question = 'Where does the export permit stand, and who does it wait on?';
    const ask = (userId: string, engine: any) => answerFromTheDocuments({ prisma: theDatabase(theDemoRunsRecord() as any), engine }, { organizationId: 'o1', userId, question });
    jest.useFakeTimers({ now: HALDEN_NOW, doNotFake: ['nextTick', 'setImmediate', 'setTimeout', 'setInterval', 'queueMicrotask'] });
    try {
      const grace = askedOf([{ found: true, lead: permit, points: [waits, memo] }]);
      const toGrace = await ask('u-grace', grace.engine);
      console.log(`WHAT GRACE READS IN ASK\n${toGrace}`);
      /* Handed the items with their ids and Groundwork's own sentences for their facts, and each person with their id. */
      const given = grace.calls[0];
      expect(given).toContain('"id":"w-permit"');
      expect(given).toContain("Export permit application's ministry is Ministry of Trade, as the letter from the Ministry of Trade says.");
      expect(given).toContain('Cabinet memo is due on Friday 15 January.');
      expect(given).toContain('[p-joseph] Joseph Mwangi');
      expect(given).not.toMatch(/\baccount\b/i);
      for (const s of [...permit, ...waits, ...memo]) expect(toGrace).toContain(s.says);
      /* Joseph reads the sentences about his own work; Kevin, who may not read the permit or the memo in Ask, is never served them. */
      const joseph = askedOf([{ found: true, lead: permit, points: [memo] }]);
      const toJoseph = await ask('u-joseph', joseph.engine);
      expect(toJoseph).toContain(permit[0].says);
      expect(toJoseph).toContain(memo[0].says);
      const kevin = askedOf([{ found: true, lead: permit, points: [memo] }]);
      expect(await ask('u-kevin', kevin.engine)).not.toMatch(/export permit|Cabinet memo/i);
      /* Changed 24 December 2026 (the lead session's decision): a lead the record contradicts is logged by the one check after the answer is
         given, as one line a run can count; it is never asked for again or dropped, so the answer reads whole. */
      const warn = jest.spyOn((await import('@nestjs/common')).Logger.prototype, 'warn');
      const wrong = askedOf([{ found: true, lead: wrongMinistry, points: [memo] }]);
      const logged = await ask('u-grace', wrong.engine);
      expect(wrong.calls).toHaveLength(1);
      expect(logged).toContain(wrongMinistry[0].says);
      expect(logged).toContain(memo[0].says);
      for (let n = 0; n < 20 && !warn.mock.calls.some((c) => String(c[0]).startsWith('[sentence-refused] ')); n++) await new Promise((r) => setImmediate(r));
      const refused = warn.mock.calls.map((c) => String(c[0])).filter((x) => x.startsWith('[sentence-refused] ')).map((x) => JSON.parse(x.slice('[sentence-refused] '.length)));
      expect(refused).toEqual([{ writer: 'Ask', refs: ['w-permit'], reason: 'The letter from the Ministry of Trade says Ministry of Trade.' }]);
      warn.mockRestore();
    } finally { jest.useRealTimers(); }
  });

  it('Ask is handed how each promise that has ended ended, from the promise itself, to its maker and the lead, and to nobody else (retest 31, D-02-R31-08)', async () => {
    const record: any = theDemoRunsRecord();
    record.promises = [{ id: 'c-rashid', groundId: 'g1', participantId: 'p-kevin', text: "if it's not signed by Monday I'll copy Rashid.", status: 'DROPPED', whenSaid: null, source: 'CHECK_IN', explicit: true, createdAt: day('2027-01-08T08:20:00Z'), settledAt: day('2027-01-08T12:00:00Z'), settledBy: 'SAID' }];
    const handed = async (userId: string) => {
      const calls: string[] = [];
      const engine = { extract: jest.fn(async (_s: string, history: any[], tool: any) => { if (tool?.name === 'answer_from_the_documents') calls.push(String(history[0]?.content ?? '')); return null; }) };
      await answerFromTheDocuments({ prisma: theDatabase(record), engine: engine as any }, { organizationId: 'o1', userId, question: 'Do I still need to copy Rashid?' }).catch(() => undefined);
      return calls.join('\n');
    };
    jest.useFakeTimers({ now: HALDEN_NOW, doNotFake: ['nextTick', 'setImmediate', 'setTimeout', 'setInterval', 'queueMicrotask'] });
    try {
      const toKevin = await handed('u-kevin');
      expect(toKevin).toContain('HOW EACH PROMISE THAT HAS ENDED ENDED');
      expect(toKevin).toContain(`[you] promised "if it's not signed by Monday I'll copy Rashid". It was called off on 8 January, so nobody failed it.`);
      expect(await handed('u-grace')).toContain(`[Kevin Otieno] promised "if it's not signed by Monday I'll copy Rashid". It was called off`);
      expect(await handed('u-joseph')).not.toContain("if it's not signed by Monday");
    } finally { jest.useRealTimers(); }
  });

  it('as it stood on a day: a correction made after it is not listed yet, and a target\'s figure is the one read by then', async () => {
    const before = await theDemoRunsAccount({}, day('2027-01-06T12:00:00Z'));
    expect(before.checkIn.corrections).toEqual([]);
    expect(before.targets.find((t) => t.id === 't-apps')!.count).toBe(1);
    const now = await theDemoRunsAccount();
    expect(now.checkIn.corrections.map((c) => c.after)).toEqual(['the packaging is acknowledged, not approved']);
  });

  /*
   * THE REPORT'S SHARED PICTURE IS PARTS, FILLED FOR EACH READER WHEN SERVED (one-source plan, step 4, part 6). The writer points at the memo's
   * stage and the spare parts wait; each reader is served them as the account's renderer says them to that reader, as the check-in stood on
   * the round's day, with each person's letter for the wrapper to name. An admin outside reads the round and who answered, and nothing else.
   */
  it('the report\'s shared picture says the memo\'s stage and the spare parts wait as the renderer does, to each reader, as the round stood', async () => {
    const { labelsForParties } = require('../reports/party-labels');
    const record = theDemoRunsRecord();
    const db = theDatabase(record as any);
    const parts: APart[] = [
      { fact: 'round', ref: 'g1' }, { text: ' ' }, { fact: 'answered', ref: 'g1' }, { text: ' answered. ' },
      { text: 'The cabinet memo is ' }, { fact: 'stands', ref: 'w-memo' }, { text: ', so ask for the draft before it is due. ' },
      { fact: 'wait', ref: 'd-parts' }, { text: ', so nothing holds the spare parts now.' },
    ];
    const stored = { sharedPicture: 'The words kept for the lead when it was written.', sharedPictureParts: parts };
    const letters = labelsForParties(record.ground.participants as any);
    const thatDay = await theDemoRunsAccount({}, HALDEN_NOW);
    const read: Record<string, string> = {};
    for (const [who, reader] of [['Grace', GRACE], ['Kevin', KEVIN], ['Joseph', JOSEPH], ['an admin outside', ADMIN_OUTSIDE]] as const) {
      /* Changed 24 December 2026 (one-source plan, step 4): the filler moved from the reports service to the one place every page, list and mail reads a stored picture through. */
      const served: any = await thePictureFilledFor(db, 'g1', stored, reader, HALDEN_NOW, record.ground.participants as any);
      expect(served).not.toHaveProperty('sharedPictureParts');
      read[who] = served.sharedPicture;
      const cut = theAccountForThisReader(thatDay, reader);
      const said = (part: any) => theFactSaid(part, cut, letters);
      if (reader === ADMIN_OUTSIDE) {
        expect(said({ fact: 'stands', ref: 'w-memo' })).toBeNull();
        expect(served.sharedPicture).toBe(`${said({ fact: 'round', ref: 'g1' })} ${said({ fact: 'answered', ref: 'g1' })} answered.`);
        continue;
      }
      const wait = said({ fact: 'wait', ref: 'd-parts' })!;
      expect(served.sharedPicture).toContain(`The cabinet memo is ${said({ fact: 'stands', ref: 'w-memo' })}, so ask for the draft before it is due.`);
      expect(served.sharedPicture).toContain(`${wait.charAt(0).toUpperCase()}${wait.slice(1)}, so nothing holds the spare parts now.`);
    }
    /* One way to everybody who may read it: Grace, Kevin and Joseph are served the same letters, which the wrapper names for each. */
    expect(new Set([read.Grace, read.Kevin, read.Joseph]).size).toBe(1);
    expect(read.Grace).toContain("on record, and nobody has said since that it has moved, with nothing filed that shows it yet");
    expect(read.Grace).toContain('Participant A was waiting on the supplier for the spare parts, until Participant A said on Friday 8 January that it was done, with nothing filed that shows it yet, so nothing holds the spare parts now.');
    expect(read['an admin outside']).toBe('Check-in 2 finished on 8 January. Participant A answered.');
    /* What each person reads, named, through the one wrapper. */
    expect(await servedTo(db, KEVIN, 'g1', parts, HALDEN_NOW)).toContain("The cabinet memo is on record, and nobody has said since that it has moved, with nothing filed that shows it yet");
    expect(await servedTo(db, JOSEPH, 'g1', parts, HALDEN_NOW)).toContain('Kevin Otieno was waiting on the supplier for the spare parts, until Kevin Otieno said on Friday 8 January that it was done, with nothing filed that shows it yet, so nothing holds the spare parts now.');
  });
});

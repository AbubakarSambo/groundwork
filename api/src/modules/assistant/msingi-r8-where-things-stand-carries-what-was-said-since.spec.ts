import { theRecordTheyMayRead } from './a-question-is-answered-from-the-documents';

/**
 * MSINGI ROUND 8, R8-10, IN WHAT ASK READS FOR BARAKA (Q2, mail 87, 27 November): "Where is each depot on the new stock system, and what has
 * actually been proven?" The answer gave each depot's stage ("reported live") and its proof, and left out Kisumu's partial count (Imani,
 * 18 November), the recount (Lerato, 24 November, 486 of 486 at 2.1 percent) and the Mombasa scanners being installed (Tobi, 24 November).
 * Where the record is too long to read whole, Ask reads "where things stand" (the items, their stage and proof) and only as much of the
 * rest as fits, and the newest lines are the last of each person's record. Where things stand now carries the newest lines too.
 */
const NOW = new Date('2026-11-27T17:10:00+03:00');
const people = [
  { id: 'p-baraka', groundId: 'g', userId: 'u-baraka', email: 'baraka@msingi.test', nameGiven: null },
  { id: 'p-lerato', groundId: 'g', userId: 'u-lerato', email: 'lerato@msingi.test', nameGiven: null },
  { id: 'p-imani', groundId: 'g', userId: 'u-imani', email: 'imani@msingi.test', nameGiven: null },
  { id: 'p-tobi', groundId: 'g', userId: 'u-tobi', email: 'tobi@msingi.test', nameGiven: null },
];
const users = [
  { id: 'u-baraka', firstName: 'Baraka', lastName: 'Mutua' }, { id: 'u-lerato', firstName: 'Lerato', lastName: 'Nkosi' },
  { id: 'u-imani', firstName: 'Imani', lastName: 'Hassan' }, { id: 'u-tobi', firstName: 'Tobi', lastName: 'Adeyemi' },
];
const item = (words: string) => ({ id: words.slice(0, 10), words, from: [1], whoMaySee: 'the people in this check-in', saidWordForWord: true, proof: 'said' });
const said = (participantId: string, who: string, n: number, endedAt: string, words: string) => ({
  participantId, completedAt: new Date(endedAt), sessionNumber: n, status: 'COMPLETED',
  sessionReport: { kind: 'assessment', version: 1, about: { checkInId: `c-${participantId}-${n}`, groundId: 'g', participantId, who, isTheLead: false, sessionNumber: n, endedAt }, summary: '', setup: null, comparedWithLastTime: {}, workUpdates: [item(words)] },
});
const OLD = 'Kisumu stock count done and loaded into Ledgerline on Saturday. Going live today.';
const PARTIAL = 'Kisumu variance sheet attached; only 212 of 486 dry goods lines have a count, chiller and juices are blank.';
const RECOUNT = 'Kisumu recount done, 486 of 486 lines counted, variance 2.1 percent.';
const SCANNERS = 'Mombasa depot scanners installed at the depot today.';
const checkIns = [
  said('p-lerato', 'Lerato Nkosi', 2, '2026-11-09T09:00:00Z', OLD),
  said('p-imani', 'Imani Hassan', 3, '2026-11-18T09:00:00Z', PARTIAL),
  said('p-lerato', 'Lerato Nkosi', 4, '2026-11-24T09:00:00Z', RECOUNT),
  said('p-tobi', 'Tobi Adeyemi', 4, '2026-11-24T12:00:00Z', SCANNERS),
];
const prisma: any = {
  organization: { findUnique: async () => ({ personJudgementsOn: true }) },
  ground: { findMany: async ({ where }: any) => [{ id: 'g', label: 'Ledgerline stock system move', initiatorId: 'u-baraka', cadence: 'WEEKLY', cadenceDays: [3], cadenceAnchorDay: 3, workingDays: [1, 2, 3, 4, 5] }].filter((g) => where.OR.some((o: any) => o.initiatorId === g.initiatorId || (o.participants && people.some((p) => p.userId === o.participants.some.userId)))) },
  groundParticipant: { findMany: async ({ where }: any) => people.filter((p) => !where.userId || p.userId === where.userId).map((p) => ({ ...p })) },
  user: { findMany: async ({ where }: any) => users.filter((u) => where.id.in.includes(u.id)) },
  checkIn: { findMany: async ({ where }: any) => checkIns.filter((c) => !where.participantId?.in || where.participantId.in.includes(c.participantId)) },
  workItem: { findMany: async ({ where }: any) => [
    { id: 'w-kisumu', kind: 'depot', name: 'Kisumu', stage: 'Live', fields: {}, ownerParticipantId: 'p-lerato' },
    { id: 'w-mombasa', kind: 'depot', name: 'Mombasa', stage: 'In progress', fields: {}, ownerParticipantId: 'p-tobi' },
  ].filter((i) => !where.ownerParticipantId || where.ownerParticipantId.in.includes(i.ownerParticipantId)) },
  itemEvidence: { findMany: async () => [] },
};

describe('where things stand carries what was said of the work since (R8-10)', () => {
  it('Baraka: each depot\'s stage where things stand, and the newest lines in the record, with the day and who said it', async () => {
    const [doc] = await theRecordTheyMayRead(prisma, { organizationId: 'o', userId: 'u-baraka' }, NOW);
    const standing = doc.standing!;
    console.log(`WHERE THINGS STAND, AS ASK READS IT FOR BARAKA\n${standing}`);
    /* As the account's item, one JSON line each, with whose word it stands on and what is filed said inside where it stands (recording 13, F3.7). */
    const item = (name: string) => standing.split('\n').filter((l) => l.startsWith('{"id"')).map((l) => JSON.parse(l)).find((i) => i.name === name);
    expect(item('Kisumu')).toMatchObject({ kind: 'depot', owner: '[p-lerato] Lerato Nkosi', stands: 'live, as Lerato Nkosi last said, with nothing filed that shows it yet', due: 'Kisumu has no due day', files: [] });
    expect(item('Mombasa')).toMatchObject({ kind: 'depot', owner: '[p-tobi] Tobi Adeyemi', stands: 'under way, as Tobi Adeyemi said, with nothing filed that shows it yet', due: 'Mombasa has no due day', files: [] });
    /* What was said since is read with the record, each person's newest lines with their day and who said it (one-source plan: the
       "what was said most recently" block is gone; each person's own record carries it). */
    expect(doc.content).toContain(`Tuesday 24 November, Tobi Adeyemi said, work updates, their word: ${SCANNERS}`);
    expect(doc.content).toContain(`Tuesday 24 November, Lerato Nkosi said, work updates, their word: ${RECOUNT}`);
    expect(doc.content).toContain(`Wednesday 18 November, Imani Hassan said, work updates, their word: ${PARTIAL}`);
  });

  it('Lerato reads only her own lines, never Imani\'s or Tobi\'s', async () => {
    const [doc] = await theRecordTheyMayRead(prisma, { organizationId: 'o', userId: 'u-lerato' }, NOW);
    expect(doc.content).toContain(`you said, work updates, their word: ${RECOUNT}`);
    expect(doc.content).not.toContain(PARTIAL);
    expect(doc.content).not.toContain(SCANNERS);
    expect(doc.standing).not.toContain(PARTIAL);
    expect(doc.standing).not.toContain(SCANNERS);
  });
});

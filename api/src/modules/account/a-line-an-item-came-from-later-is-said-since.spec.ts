import { theAccountOf } from './the-account';
import { theItemSaid } from './the-facts-said';

/**
 * WHAT WAS SAID SINCE AN ITEM WAS WRITTEN DOWN HOLDS THE LINE IT NOW COMES FROM (fix round 26, cause L: D-02-R25-04).
 *
 * Mercy said the stacker's 500-hour service was due and nobody had booked it, and the item was written down from her line. Achieng then said
 * she had booked it under ref CMC-4471, and her line (replaced by its reading) became the line the item comes from. The account left the line
 * an item comes from out of what was said since, so Still open read "written down, and nobody has said since that it has moved" beside her
 * booking. Names are made up.
 */
const day = (s: string) => new Date(s);
function theDatabase() {
  const lines = [
    { id: 'l-mercy', participantId: 'p-mercy', checkInId: 'c-mercy', type: 'ASK', text: "The stacker's 500-hour service was due on Wednesday and nobody has booked it.", createdAt: day('2027-01-18T02:20:00Z'), replacedAt: null, disputedAt: null, aboutParticipantId: null, standing: null },
    { id: 'l-first', participantId: 'p-achieng', checkInId: 'c-achieng', type: 'PROGRESS', text: "Booked the reach stacker's 500-hour service this morning, booking ref CMC-4471.", createdAt: day('2027-01-18T22:19:00Z'), replacedAt: day('2027-01-19T05:58:00Z'), disputedAt: null, aboutParticipantId: null, standing: null },
    { id: 'l-now', participantId: 'p-achieng', checkInId: 'c-achieng', type: 'PROGRESS', text: "Achieng said the dealer confirmed the reach stacker's 500-hour service for Thursday under booking ref CMC-4471.", createdAt: day('2027-01-19T05:58:00Z'), replacedAt: null, disputedAt: null, aboutParticipantId: null, standing: null },
  ];
  const items = [{ id: 'w-stacker', groundId: 'g1', kind: 'equipment', name: "stacker's 500-hour service", stage: null, ownerParticipantId: 'p-achieng', sourceEntryId: 'l-now', createdAt: day('2027-01-18T02:20:00Z'), fields: {} }];
  const rows: Record<string, any[]> = {
    ground: [{ id: 'g1', initiatorId: 'u-achieng', peersVisibleToEachOther: true, whoSeesTargets: 'THEIR_OWN', scenario: 'PULSE_CHECK', participants: [{ id: 'p-achieng', userId: 'u-achieng' }, { id: 'p-mercy', userId: 'u-mercy' }] }],
    workItem: items, recordEntry: lines,
  };
  const table = (name: string) => {
    const all = rows[name] ?? [];
    const keep = (a: any = {}) => all.filter((r) => name !== 'recordEntry' || (a.where?.replacedAt === null ? !r.replacedAt : true));
    return { findMany: jest.fn(async (a: any) => keep(a)), findFirst: jest.fn(async (a: any) => keep(a)[0] ?? null), findUnique: jest.fn(async () => all[0] ?? null), count: jest.fn(async () => 0) };
  };
  return new Proxy({}, { get: (_t, k: string) => (typeof k === 'string' && !k.startsWith('$') && k !== 'then' ? table(k) : undefined) });
}

describe('what was said since an item was written down', () => {
  it('holds the line the item now comes from when that line came after it was written down, and never says nothing was said since', async () => {
    const a = await theAccountOf(theDatabase(), 'g1', day('2027-01-21T14:00:00Z'));
    const stacker = a.items.find((i) => i.id === 'w-stacker')!;
    expect(stacker.cameFrom?.id).toBe('l-now');
    expect(stacker.saidSince.map((l) => l.id)).toEqual(['l-now']);
    const said = theItemSaid(stacker, a, new Map([['p-achieng', 'Achieng Oduya']]))[0];
    expect(said).not.toMatch(/nothing said since/);
    /* CHANGED (recording 18, F2.3): who last spoke of it is said by name, where this reader may read it, not only the day. */
    expect(said).toMatch(/^Stacker's 500-hour service is written down, and Achieng Oduya last spoke of it on Tuesday 19 January/);
  });
});

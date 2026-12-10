import { whereTheCheckInsWorkStands, whereItStandsInWords } from './where-the-check-ins-work-stands';

/**
 * WHERE THE CHECK-IN'S WORK STANDS, AS EACH PERSON IN IT IS HANDED IT (Msingi round 7, R7-5 and R7-9).
 *
 * Lerato wrote "Kisumu stock count done and loaded into Ledgerline on Saturday" and was told "That moves the first of the four depots
 * onto Ledgerline": Nairobi and Nakuru had been live for a week. The reply never saw the check-in's aim or its items. Here is what the
 * model is now handed for her turn, and for each other reader: the aim counted as the board counts it, the shares as the board serves
 * them to that reader, and every other item in plain words.
 */
const aim = (heldBy: string) => ({ _aim: { objectiveId: 'o-depots', heldBy, thing: 'depots', one: 'depot', done: 'live' } });

function aWorld(over: { peersVisibleToEachOther?: boolean; disputed?: boolean; whoSeesTargets?: string } = {}) {
  const participants = [
    { id: 'p-baraka', userId: 'u-baraka', nameGiven: 'Baraka Mutua', user: { firstName: 'Baraka' } },
    { id: 'p-tobi', userId: 'u-tobi', nameGiven: 'Tobi Adeyemi', user: { firstName: 'Tobi' } },
    { id: 'p-kito', userId: 'u-kito', nameGiven: 'Kito Mwangi', user: { firstName: 'Kito' } },
    { id: 'p-lerato', userId: 'u-lerato', nameGiven: 'Lerato Nkosi', user: { firstName: 'Lerato' } },
  ];
  const items = [
    { id: 'i1', name: 'Nairobi', stage: 'Done', dueAt: null, fields: aim('p-tobi'), ownerParticipantId: 'p-tobi', sourceEntryId: 'e1' },
    { id: 'i2', name: 'Nakuru', stage: 'Done', dueAt: null, fields: aim('p-kito'), ownerParticipantId: 'p-kito', sourceEntryId: 'e2' },
    { id: 'i3', name: 'Kisumu', stage: 'Logged', dueAt: null, fields: aim('p-lerato'), ownerParticipantId: 'p-lerato', sourceEntryId: 'e3' },
    { id: 'i4', name: 'Mombasa', stage: 'Logged', dueAt: null, fields: aim('p-lerato'), ownerParticipantId: 'p-lerato', sourceEntryId: 'e3' },
    { id: 'i5', name: 'Kisumu stock count', stage: 'Logged', dueAt: new Date('2026-11-07T00:00:00Z'), fields: {}, ownerParticipantId: 'p-lerato', sourceEntryId: 'e3' },
    { id: 'i6', name: 'Mombasa scanners', stage: 'Waiting on someone else', dueAt: null, fields: {}, ownerParticipantId: 'p-tobi', sourceEntryId: 'e4' },
  ];
  const lines = [
    { id: 'e1', participantId: 'p-tobi', disputedAt: null },
    { id: 'e2', participantId: 'p-kito', disputedAt: null },
    { id: 'e3', participantId: 'p-lerato', disputedAt: null },
    { id: 'e4', participantId: 'p-tobi', disputedAt: over.disputed ? new Date() : null },
  ];
  return {
    ground: {
      findUnique: async () => ({
        id: 'g1', scenario: 'PULSE_CHECK', initiatorId: 'u-baraka', organizationId: 'org-msingi', kindOfWork: null, workStages: null,
        peersVisibleToEachOther: over.peersVisibleToEachOther ?? true, whoSeesTargets: over.whoSeesTargets ?? 'THEIR_OWN', participants,
        objectives: [{ id: 'o-depots', name: 'All four depots live on Ledgerline', target: 4, ownerParticipantId: null, isADecisionAboutAPerson: false }],
      }),
    },
    workItem: { findMany: async () => items },
    recordEntry: { findMany: async () => lines },
    itemEvidence: { findMany: async () => [] },
  };
}

describe("what the check-in is handed about where its work stands", () => {
  it("Lerato's turn: the aim as the board counts it, her own share, and her other items in plain words", async () => {
    const block = await whereTheCheckInsWorkStands(aWorld(), { groundId: 'g1', participantId: 'p-lerato' }, false);
    console.log(`WHAT THE MODEL IS HANDED FOR LERATO'S TURN\n${block}`);
    expect(block).toContain('- All four depots live on Ledgerline. Two of the four depots are said to be live (Nairobi and Nakuru). Proof is in for none of them yet. You hold the Kisumu and Mombasa depots. Neither is said to be live yet.');
    expect(block).toContain('- Kisumu stock count. It is theirs. It is written down, with nothing said since about it moving. It is due Saturday 7 November.');
    expect(block).toContain('- Mombasa scanners. It is said to be waiting on somebody else to act. No date was given for it.');
    /* A colleague's share is not hers to read, as targetsFor keeps a person's number to them. */
    expect(block).not.toMatch(/Tobi holds|Kito holds/);
    /* R7-9: no stage name Groundwork keeps reaches the model, so none can be said back. */
    expect(block).not.toMatch(/\bLogged\b|Waiting on someone else|where it stands:/);
  });

  it('Baraka, who runs it, is handed every share, and every item', async () => {
    const block = await whereTheCheckInsWorkStands(aWorld({ peersVisibleToEachOther: false }), { groundId: 'g1', participantId: 'p-baraka' }, true);
    console.log(`WHAT THE MODEL IS HANDED FOR BARAKA'S TURN\n${block}`);
    expect(block).toMatch(/Tobi holds the Nairobi depot, which is said to be live\./);
    expect(block).toMatch(/Kito holds the Nakuru depot, which is said to be live\./);
    expect(block).toMatch(/Lerato holds the Kisumu and Mombasa depots\./);
    expect(block).toContain('- Mombasa scanners.');
  });

  it('where people do not see each other, Lerato is handed her own items only, and no colleague is named', async () => {
    const block = await whereTheCheckInsWorkStands(aWorld({ peersVisibleToEachOther: false }), { groundId: 'g1', participantId: 'p-lerato' }, false);
    console.log(`WHAT THE MODEL IS HANDED FOR LERATO'S TURN, BEHIND THE WALL\n${block}`);
    expect(block).toContain('- Kisumu stock count.');
    /* She reads how many, and her own share as hers, never which of her colleagues' depots are live. */
    expect(block).toContain('- All four depots live on Ledgerline. Two of the four depots are said to be live. Proof is in for none of them yet. You hold the Kisumu and Mombasa depots. Neither is said to be live yet.');
    expect(block).not.toMatch(/Tobi|Kito|Nairobi|Nakuru/);
    expect(block).not.toContain('Mombasa scanners');
  });

  it('where people do not see each other, Baraka, who runs it, still reads which ones are live', async () => {
    const block = await whereTheCheckInsWorkStands(aWorld({ peersVisibleToEachOther: false }), { groundId: 'g1', participantId: 'p-baraka' }, true);
    expect(block).toContain('Two of the four depots are said to be live (Nairobi and Nakuru).');
  });

  it('an item whose line was disputed is nobody\'s record, and is not handed to anybody', async () => {
    const block = await whereTheCheckInsWorkStands(aWorld({ disputed: true }), { groundId: 'g1', participantId: 'p-lerato' }, false);
    expect(block).not.toContain('Mombasa scanners');
  });

  it('nothing at all where the check-in keeps no aims and no items', async () => {
    const db = { ...aWorld(), workItem: { findMany: async () => [] } };
    expect(await whereTheCheckInsWorkStands(db, { groundId: 'g1', participantId: 'p-lerato' }, false)).toBe('');
  });

  it("says each of Groundwork's own stages in words", () => {
    expect(['Logged', 'In progress', 'Waiting on someone else', 'Done', 'Quoted'].map(whereItStandsInWords)).toEqual([
      'written down, with nothing said since about it moving', 'said to be under way', 'said to be waiting on somebody else to act', 'said to be done', 'last said to be quoted',
    ]);
  });
});

import { BoardListener } from './board.listener';
import { theAimsCountedNow } from './an-aim-is-counted-now';
import { theSharesThisReaderReads, theCountThisReaderReads, onlyWhatIsOnRecord, theQuestionAboutWhichItems, AIM_KEPT, type ACountFromTheItems } from './an-aim-counted-from-its-items';

/**
 * MSINGI ROUNDS 5 TO 7, U5 AND U6: THE DEPOTS ARE COUNTED FROM WHAT PEOPLE SAID, AND EACH IS HELD BY WHOEVER BARAKA GAVE IT TO.
 *
 * Baraka set the check-in up with Kito as "depot supervisor at Nakuru" and Lerato as "logistics officer for Kisumu and Mombasa". Tobi and
 * Lerato said Nairobi, Nakuru and Kisumu went live, and the board's items read Done for all three. The target still read "0 of 4" and
 * "It has not moved since check-in 1", and Today said "Nobody holds an individual target or share of the 4 depots". Played here from the
 * round 7 record (database gw_sweep_msingi_r7b): the items, their stages, and the people's work as Baraka described it.
 */
const TARGET = { id: 'o-depots', name: 'The team is aiming to move 4 depots (Nairobi, Nakuru, Kisumu and Mombasa) off the old stock system onto Ledgerline.', target: 4, ownerParticipantId: null };
const AIM_WITH_NO_NUMBER = { id: 'o-know', name: 'Baraka knows where each depot really stands and what is in the way.', target: null, ownerParticipantId: null };
const PEOPLE = [
  { id: 'p-kito', partyType: 'PARTICIPANT', nameGiven: null, roleAsDescribed: 'depot supervisor at Nakuru', remitAsGiven: null, user: { firstName: 'Kito', lastName: 'Dube' } },
  { id: 'p-lerato', partyType: 'PARTICIPANT', nameGiven: null, roleAsDescribed: 'logistics officer for Kisumu and Mombasa', remitAsGiven: null, user: { firstName: 'Lerato', lastName: 'Nkosi' } },
  { id: 'p-tobi', partyType: 'PARTICIPANT', nameGiven: null, roleAsDescribed: 'engineer, answers by email', remitAsGiven: null, user: { firstName: 'Tobi', lastName: 'Adeyemi' } },
  { id: 'p-imani', partyType: 'PARTICIPANT', nameGiven: null, roleAsDescribed: 'operations analyst, new', remitAsGiven: null, user: { firstName: 'Imani', lastName: 'Hassan' } },
  { id: 'p-baraka', partyType: 'INITIATOR', nameGiven: null, roleAsDescribed: null, remitAsGiven: null, user: { firstName: 'Baraka', lastName: 'Mutua' } },
];
const ITEMS = () => [
  { id: 'w-kisumu-count', name: 'Kisumu count', stage: 'Done', ownerParticipantId: 'p-lerato', fields: {} },
  { id: 'w-scanners', name: 'Mombasa scanners', stage: 'Waiting on someone else', ownerParticipantId: 'p-lerato', fields: {} },
  { id: 'w-kisumu', name: 'Kisumu', stage: 'Done', ownerParticipantId: 'p-tobi', fields: { _stages: [{ stage: 'Done', on: '2026-11-09T07:40:00.000Z', by: 'check-in' }] } },
  { id: 'w-nakuru', name: 'Nakuru', stage: 'Done', ownerParticipantId: 'p-tobi', fields: { _stages: [{ stage: 'Done', on: '2026-11-02T08:00:00.000Z', by: 'check-in' }] } },
  { id: 'w-nairobi', name: 'Nairobi', stage: 'Done', ownerParticipantId: 'p-tobi', fields: { _stages: [{ stage: 'Done', on: '2026-10-26T08:00:00.000Z', by: 'check-in' }] } },
  { id: 'w-mombasa', name: 'Mombasa cutover', stage: 'Waiting on someone else', ownerParticipantId: 'p-tobi', fields: {} },
  { id: 'w-cold-room', name: 'Cold room', stage: 'Logged', ownerParticipantId: 'p-kito', fields: {} },
  { id: 'w-variance', name: 'Nakuru variance', stage: 'Done', ownerParticipantId: 'p-imani', fields: {} },
];
/* What the reading says: the four depot moves count, nothing else does; Baraka gave Nakuru to Kito and Kisumu and Mombasa to Lerato. */
const READ = {
  items: [
    { itemId: 'w-kisumu-count' }, { itemId: 'w-scanners' }, { itemId: 'w-cold-room' }, { itemId: 'w-variance' },
    { itemId: 'w-kisumu', targetId: 'o-depots', givenTo: 'p-lerato', called: 'Kisumu' },
    { itemId: 'w-nakuru', targetId: 'o-depots', givenTo: 'p-kito', called: 'Nakuru' },
    { itemId: 'w-nairobi', targetId: 'o-depots', called: 'Nairobi' },
    { itemId: 'w-mombasa', targetId: 'o-depots', givenTo: 'p-lerato', called: 'Mombasa' },
  ],
  targets: [{ targetId: 'o-depots', thing: 'depots', one: 'depot', done: 'live' }],
};

function theStockCheckIn(evidence: { workItemId: string }[] = []) {
  const items = ITEMS();
  const extract = jest.fn(async () => READ);
  const prisma: any = {
    ground: {
      findUnique: jest.fn(async ({ select }: any) => ({
        id: 'g-stock', organizationId: 'o-msingi', kindOfWork: "an office's open items", workStages: null,
        objectives: select?.objectives ? [TARGET, AIM_WITH_NO_NUMBER].map((o) => ({ ...o, count: 0 })) : undefined,
        participants: PEOPLE,
      })),
    },
    groundObjective: { update: jest.fn(async () => ({})), findMany: jest.fn(async () => [TARGET, AIM_WITH_NO_NUMBER]) },
    groundObjectiveSnapshot: { updateMany: jest.fn(async () => ({ count: 1 })) },
    workItem: {
      findMany: jest.fn(async () => items),
      update: jest.fn(async ({ where, data }: any) => Object.assign(items.find((i) => i.id === where.id)!, data)),
    },
    itemEvidence: { findMany: jest.fn(async ({ where }: any) => evidence.filter((e) => where.workItemId.in.includes(e.workItemId))) },
    platformSetting: { findUnique: jest.fn(async () => null) },
  };
  return { prisma, items, extract, listener: new BoardListener(prisma, { extract } as any) };
}
const KIND = { id: 'g-stock', organizationId: 'o-msingi', kindOfWork: "an office's open items" };
const names: Record<string, string> = { 'p-kito': 'Kito Dube', 'p-lerato': 'Lerato Nkosi' };

describe('the depots are counted from what people said (U6)', () => {
  it('the reading is given each item and the work Baraka gave each person, and only what is on record is kept', () => {
    const q = theQuestionAboutWhichItems([TARGET], ITEMS(), PEOPLE.slice(0, 4).map((p) => ({ id: p.id, name: `${p.user.firstName} ${p.user.lastName}`, work: p.roleAsDescribed })));
    expect(q).toContain('- id p-lerato: Lerato Nkosi, logistics officer for Kisumu and Mombasa');
    expect(q).toContain('- id w-mombasa: "Mombasa cutover", at Waiting on someone else');
    const kept = onlyWhatIsOnRecord({ items: [{ itemId: 'w-nakuru', targetId: 'o-made-up', givenTo: 'p-kito' }, { itemId: 'w-ghost', targetId: 'o-depots' }, { itemId: 'w-kisumu', targetId: 'o-depots', givenTo: 'p-nobody' }] }, [TARGET], ITEMS(), []);
    expect(kept.get('w-nakuru')).toEqual({ objectiveId: null, heldBy: null, thing: null, done: null, called: null, one: null });
    expect(kept.has('w-ghost')).toBe(false);
    expect(kept.get('w-kisumu')).toMatchObject({ objectiveId: 'o-depots', heldBy: null });
  });

  it('after the check-in, the target stands at 3, said and not proven, and Baraka reads which three, never "0 of 4"', async () => {
    const o = theStockCheckIn();
    await o.listener.countTheAimsFromTheDeals('g-stock', 2);
    expect(o.items.find((i) => i.id === 'w-nakuru')!.fields).toMatchObject({ [AIM_KEPT]: { objectiveId: 'o-depots', heldBy: 'p-kito', thing: 'depots', one: 'depot', done: 'live', called: 'Nakuru' } });
    /* The item Tobi logged as "Mombasa cutover" is the Mombasa depot, which Baraka gave Lerato at setup ("logistics officer for Kisumu and Mombasa"). */
    expect(o.items.find((i) => i.id === 'w-mombasa')!.fields).toMatchObject({ [AIM_KEPT]: { heldBy: 'p-lerato', called: 'Mombasa' } });
    expect(o.prisma.groundObjective.update).toHaveBeenCalledWith({ where: { id: 'o-depots' }, data: { count: 3 } });
    expect(o.prisma.groundObjectiveSnapshot.updateMany).toHaveBeenCalledWith({ where: { groundId: 'g-stock', objectiveId: 'o-depots', sessionNumber: 2 }, data: { count: 3 } });

    const c = (await theAimsCountedNow(o.prisma, KIND, [TARGET])).get('o-depots') as unknown as ACountFromTheItems;
    const lead = theCountThisReaderReads(c, { runsIt: true, participantId: 'p-baraka', peersSeeEachOther: false }, (p) => names[p] ?? null).says;
    expect(lead).toBe('Three of the four depots are said to be live (Nairobi, Nakuru and Kisumu). Proof is in for none of them yet.');
    expect(lead).not.toMatch(/0 of 4|has not moved|\d/);
    /* What every reader may read names none of them. */
    expect(c.says).toBe('Three of the four depots are said to be live. Proof is in for none of them yet.');
  });

  it('a count sheet filed on Kisumu is proof for it, and the sentence says so', async () => {
    const o = theStockCheckIn([{ workItemId: 'w-kisumu' }]);
    await o.listener.readWhichItemsEachAimCounts('g-stock');
    const c = (await theAimsCountedNow(o.prisma, KIND, [TARGET])).get('o-depots') as unknown as ACountFromTheItems;
    expect(theCountThisReaderReads(c, { runsIt: true, participantId: 'p-baraka', peersSeeEachOther: false }, () => null).says).toBe('Three of the four depots are said to be live (Nairobi, Nakuru and Kisumu). Proof is in for one of them.');
    expect(c.proven).toBe(1);
  });

  it('an item that moves moves the target, with no new reading: Mombasa said live makes it 4', async () => {
    const o = theStockCheckIn();
    await o.listener.readWhichItemsEachAimCounts('g-stock');
    o.items.find((i) => i.id === 'w-mombasa')!.stage = 'Done';
    const c = (await theAimsCountedNow(o.prisma, KIND, [TARGET])).get('o-depots') as unknown as ACountFromTheItems;
    expect(c.count).toBe(4);
    expect(await o.listener.readWhichItemsEachAimCounts('g-stock')).toBe(0);
    expect(o.extract).toHaveBeenCalledTimes(1);
  });
});

describe('which depots are live is read behind the check-in\'s wall', () => {
  const counted = async () => {
    const o = theStockCheckIn();
    await o.listener.readWhichItemsEachAimCounts('g-stock');
    return (await theAimsCountedNow(o.prisma, KIND, [TARGET])).get('o-depots') as unknown as ACountFromTheItems;
  };
  const read = async (reader: { runsIt: boolean; participantId: string; peersSeeEachOther: boolean }) => {
    const r = theCountThisReaderReads(await counted(), reader, (p) => names[p] ?? null);
    return [r.says, ...r.shares].join(' ');
  };

  it('where people do not see each other, Lerato reads how many and her own depots, and nothing of Kito\'s or Tobi\'s', async () => {
    const lerato = await read({ runsIt: false, participantId: 'p-lerato', peersSeeEachOther: false });
    expect(lerato).toBe('Three of the four depots are said to be live. Proof is in for none of them yet. You hold the Kisumu and Mombasa depots. Kisumu is said to be live, and Mombasa is not yet.');
    expect(lerato).not.toMatch(/Tobi|Kito|Nairobi|Nakuru/);
  });

  it('where people do not see each other, Baraka still reads which ones and every share', async () => {
    expect(await read({ runsIt: true, participantId: 'p-baraka', peersSeeEachOther: false })).toBe('Three of the four depots are said to be live (Nairobi, Nakuru and Kisumu). Proof is in for none of them yet. Lerato Nkosi holds the Kisumu and Mombasa depots. Kisumu is said to be live, and Mombasa is not yet. Kito Dube holds the Nakuru depot, which is said to be live.');
  });

  it('where people see each other, Lerato reads which ones, and still only her own share', async () => {
    expect(await read({ runsIt: false, participantId: 'p-lerato', peersSeeEachOther: true })).toBe('Three of the four depots are said to be live (Nairobi, Nakuru and Kisumu). Proof is in for none of them yet. You hold the Kisumu and Mombasa depots. Kisumu is said to be live, and Mombasa is not yet.');
  });
});

describe('each depot is held by whoever Baraka gave it to (U5)', () => {
  const counted = async () => {
    const o = theStockCheckIn();
    await o.listener.readWhichItemsEachAimCounts('g-stock');
    return (await theAimsCountedNow(o.prisma, KIND, [TARGET])).get('o-depots') as unknown as ACountFromTheItems;
  };

  it('Baraka, who runs it, reads every share as theirs, and nothing says nobody holds a share', async () => {
    const lines = theSharesThisReaderReads(await counted(), { runsIt: true, participantId: 'p-baraka' }, (p) => names[p] ?? null);
    expect(lines).toEqual([
      'Lerato Nkosi holds the Kisumu and Mombasa depots. Kisumu is said to be live, and Mombasa is not yet.',
      'Kito Dube holds the Nakuru depot, which is said to be live.',
    ]);
    expect(lines.join(' ')).not.toMatch(/[Nn]obody|cutover|\d/);
  });

  it('an item read before it was given its setup name is read once more, so its share is named as Baraka gave it', async () => {
    const o = theStockCheckIn();
    const old = { objectiveId: 'o-depots', heldBy: 'p-lerato', thing: 'depots', done: 'live', of: ['o-depots'] };
    for (const i of o.items) i.fields = { ...i.fields, [AIM_KEPT]: i.id === 'w-mombasa' ? old : { objectiveId: null, heldBy: null, thing: null, done: null, of: ['o-depots'] } } as any;
    expect(await o.listener.readWhichItemsEachAimCounts('g-stock')).toBeGreaterThan(0);
    expect(o.items.find((i) => i.id === 'w-mombasa')!.fields).toMatchObject({ [AIM_KEPT]: { called: 'Mombasa' } });
  });

  it('two depots, both said, and none said, read in words', () => {
    const c = { done: 'live', thing: 'depots', one: 'depot', shares: [{ participantId: 'p-lerato', items: [{ name: 'Kisumu', said: true, proven: false }, { name: 'Mombasa', said: true, proven: false }] }, { participantId: 'p-kito', items: [{ name: 'Nakuru', said: false, proven: false }, { name: 'Eldama', said: false, proven: false }, { name: 'Thika', said: false, proven: false }] }] };
    expect(theSharesThisReaderReads(c, { runsIt: true, participantId: 'p-baraka' }, (p) => names[p] ?? null)).toEqual([
      'Lerato Nkosi holds the Kisumu and Mombasa depots. Both are said to be live.',
      'Kito Dube holds the Nakuru, Eldama and Thika depots. None of them is said to be live yet.',
    ]);
  });

  it('Kito reads his own share and not Lerato\'s', async () => {
    expect(theSharesThisReaderReads(await counted(), { runsIt: false, participantId: 'p-kito' }, (p) => names[p] ?? null)).toEqual(['You hold the Nakuru depot, which is said to be live.']);
  });

  it('Lerato reads hers and not Kito\'s; Tobi, given no depot, reads no share', async () => {
    const c = await counted();
    expect(theSharesThisReaderReads(c, { runsIt: false, participantId: 'p-lerato' }, (p) => names[p] ?? null)).toEqual(['You hold the Kisumu and Mombasa depots. Kisumu is said to be live, and Mombasa is not yet.']);
    expect(theSharesThisReaderReads(c, { runsIt: false, participantId: 'p-tobi' }, (p) => names[p] ?? null)).toEqual([]);
  });
});

import { theCollectionsBoardFor } from './the-collections-board.service';
import { aReadIsUnderWay } from '../conversation/the-read-is-owed';

/*
 * D-11-01 (20-day run, day 11, Thandiwe on D2T VAT monthly at 375 and 800). The board said "No item is on record yet" and "Nothing needs
 * you", while Ask named Riaan Botha's two goals, due on Wednesday 27 and Friday 29 January, from the check-in's goals. The open-items board
 * read work items only. It now reads the check-in's goals as items, from the same store Ask reads, for whoever runs the check-in.
 */
function aBed() {
  const anyTable = () => ({ findMany: jest.fn(async () => []), findFirst: jest.fn(async () => null), findUnique: jest.fn(async () => null), count: jest.fn(async () => 0) });
  const tables: Record<string, any> = {
    ground: {
      ...anyTable(),
      findUnique: jest.fn(async () => ({
        id: 'g-vat', organizationId: 'org', scenario: 'TEAM_UPDATES', label: 'D2T VAT monthly', brief: null, kindOfWork: "an office's open items", kindOfWorkSetBy: null,
        checkInType: null, checkInTypeConfirmedAt: null, initiatorId: 'u-thandiwe',
        participants: [
          { id: 'p-thandiwe', userId: 'u-thandiwe', nameGiven: 'Thandiwe', partyType: 'INITIATOR', user: { firstName: 'Thandiwe' } },
          { id: 'p-riaan', userId: 'u-riaan', nameGiven: 'Riaan Botha', partyType: 'PARTICIPANT', user: { firstName: 'Riaan' } },
        ],
      })),
    },
    groundObjective: {
      ...anyTable(),
      findMany: jest.fn(async () => [
        { id: 'o1', name: 'Riaan Botha files the January VAT return', target: null, count: 0, direction: 'DEADLINE', ownerParticipantId: 'p-riaan', dueOn: new Date('2027-01-27'), createdAt: new Date('2027-01-04') },
        { id: 'o2', name: 'Riaan Botha reconciles input VAT to the ledger', target: null, count: 0, direction: 'DEADLINE', ownerParticipantId: 'p-riaan', dueOn: new Date('2027-01-29'), createdAt: new Date('2027-01-04') },
      ]),
    },
  };
  return new Proxy(tables, { get: (t, k: string) => (k in t ? t[k] : typeof k === 'string' && !k.startsWith('$') && k !== 'then' ? (t[k] = anyTable()) : undefined) });
}

describe('D-11-01: the check-in’s goals are items on the open-items board', () => {
  const now = new Date('2027-01-25T09:00:00Z');

  it('Thandiwe, who runs it, reads Riaan’s two goals as two items, and the one due soonest needs her', async () => {
    const b = await theCollectionsBoardFor(aBed(), 'g-vat', { runsIt: true, participantId: 'p-thandiwe' }, now);
    expect(b!.answer).toBe('Two items are on record. None is done yet. None is overdue.');
    expect(b!.answer).not.toMatch(/There are no items yet/);
    expect(JSON.stringify(b)).toContain('Riaan Botha files the January VAT return');
    expect(JSON.stringify(b)).toContain('Riaan Botha reconciles input VAT to the ledger');
  });

  it('Riaan, in it, is not served the lead’s goals list on this board', async () => {
    const b = await theCollectionsBoardFor(aBed(), 'g-vat', { runsIt: false, participantId: 'p-riaan' }, now);
    expect(JSON.stringify(b)).not.toContain('reconciles input VAT');
  });

  /* D-06-R3-02: Sipho's two targets, "Days a payment is held" at most 5 and "Held payments total" at most 2,000,000 rand, were drawn as
     items owned by "Nobody" with no figure. A goal with a figure is a target, drawn with its figure among the targets, never an item. */
  it('a target with a figure is not drawn as an item', async () => {
    const bed: any = aBed();
    bed.groundObjective.findMany = jest.fn(async () => [
      { id: 'o1', name: 'Riaan Botha files the January VAT return', target: null, ownerParticipantId: 'p-riaan', dueOn: new Date('2027-01-27'), createdAt: new Date('2027-01-04') },
      { id: 'o3', name: 'Days a payment is held', target: 5, ownerParticipantId: null, dueOn: null, createdAt: new Date('2027-01-04') },
      { id: 'o4', name: 'Held payments total', target: 2000000, ownerParticipantId: null, dueOn: new Date('2027-02-26'), createdAt: new Date('2027-01-04') },
    ]);
    const b = await theCollectionsBoardFor(bed, 'g-vat', { runsIt: true, participantId: 'p-thandiwe' }, now);
    expect(b!.answer).toBe('One item is on record. None is done yet. None is overdue.');
    expect(JSON.stringify(b)).not.toContain('Days a payment is held');
    expect(JSON.stringify(b)).not.toContain('Held payments total');
    /* "Nobody has followed up yet." is the follow-up part being empty, and is about no item. Nothing else on the board may say "Nobody". */
    const followUp = (b as any).followUp;
    expect(followUp.empty).toBe('Nobody has followed up yet.');
    expect(JSON.stringify({ ...b, followUp: { ...followUp, empty: null } })).not.toContain('Nobody');
  });

  /* D-06-R4-01 (retest 4): Sipho's check-in tracks two targets and no item, and it opened on an empty open-items board. With no item to
     show and targets with figures, this board is not served, so the board that draws the targets opens. */
  it('a check-in with targets and no item does not open on an empty open-items board', async () => {
    const bed: any = aBed();
    bed.groundObjective.findMany = jest.fn(async () => [
      { id: 'o3', name: 'Days a payment is held', target: 5, ownerParticipantId: null, dueOn: null, createdAt: new Date('2027-01-04') },
      { id: 'o4', name: 'Held payments total', target: 2000000, ownerParticipantId: null, dueOn: new Date('2027-02-26'), createdAt: new Date('2027-01-04') },
    ]);
    bed.groundObjective.count = jest.fn(async () => 2);
    for (const reader of [{ runsIt: true, participantId: 'p-thandiwe' }, { runsIt: false, participantId: 'p-riaan' }]) {
      expect(await theCollectionsBoardFor(bed, 'g-vat', reader, now)).toBeNull();
    }
  });
});

/* D-11-R25-01 (retest 25): Ask told Thandiwe "Its board shows no items" while the board said two. Ask's record of the check-in now carries
   what the board says, from the board's own owner, for each reader who may read the board. */
import { theRecordTheyMayRead } from '../assistant/a-question-is-answered-from-the-documents';
describe('D-11-R25-01: Ask reads what the open-items board says, as each reader', () => {
  const now = new Date('2027-01-25T09:00:00Z');
  const askedBy = async (userId: string) => {
    const bed: any = aBed();
    const g = await bed.ground.findUnique();
    bed.ground.findMany = jest.fn(async () => [{ ...g, status: 'ACTIVE', createdByUserId: 'u-thandiwe', createdAt: new Date('2027-01-04') }]);
    bed.groundParticipant.findMany = jest.fn(async ({ where }: any) => g.participants.filter((p: any) => !where?.userId || p.userId === where.userId).map((p: any) => ({ ...p, email: `${p.userId}@x.test`, leftAt: null })));
    bed.organizationMembership.findUnique = jest.fn(async () => ({ role: userId === 'u-thandiwe' ? 'ADMIN' : 'MEMBER' }));
    return (await theRecordTheyMayRead(bed, { organizationId: 'org', userId }, now)).map((d) => d.content).join('\n');
  };

  it('Thandiwe, who runs it, reads that two items are on record, as her board says', async () => {
    const read = await askedBy('u-thandiwe');
    console.log(`THANDIWE'S ASK IS GIVEN\n${read}`);
    expect(read).toContain('WHAT ITS BOARD SAYS NOW, word for word: Two items are on record. None is done yet. None is overdue.');
  });

  it('Riaan reads what his own board says, never the lead’s goals counted as items', async () => {
    const read = await askedBy('u-riaan');
    expect(read).not.toContain('Two items are on record');
  });

  /* Recording 18, F4.F1.3: right after the save, the board said "There are no items yet" while the three bills given at set-up were still
     being read onto the record. While that read is under way, the board says so, from the same answer as its "in a moment" line. */
  it('with no item yet, while what was said at set-up is still being read, says the items are being put on the board', async () => {
    const bed: any = aBed();
    bed.groundObjective.findMany = jest.fn(async () => []);
    bed.checkIn.findFirst = jest.fn(async () => ({ id: 'ci-setup' }));
    /* Changed in recording 19 (F1.2): only where set-up gave things to list, which its key facts on the record are. */
    bed.groundContextItem = { ...(bed.groundContextItem ?? {}), count: jest.fn(async () => 3) };
    const end = aReadIsUnderWay({ groundId: 'g-vat', participantId: 'p-thandiwe', checkInId: 'ci-setup' });
    try {
      const reading = await theCollectionsBoardFor(bed, 'g-vat', { runsIt: true, participantId: 'p-thandiwe' }, now);
      expect(reading?.answer).toBe('The items you gave when you set this up are being put on the board now.');
    } finally { end(); }
    const after = await theCollectionsBoardFor(bed, 'g-vat', { runsIt: true, participantId: 'p-thandiwe' }, now);
    expect(after?.answer ?? 'There are no items yet.').toBe('There are no items yet.');
  });

  /* Recording 19, F1.2: Federal requests was set up with questions only, and its empty board said its items were being put on. */
  it('set up with questions only, the board never says items given at set-up are being put on it', async () => {
    const bed: any = aBed();
    bed.groundObjective.findMany = jest.fn(async () => []);
    bed.checkIn.findFirst = jest.fn(async () => ({ id: 'ci-setup' }));
    bed.groundContextItem = { ...(bed.groundContextItem ?? {}), count: jest.fn(async () => 0) };
    const end = aReadIsUnderWay({ groundId: 'g-vat', participantId: 'p-thandiwe', checkInId: 'ci-setup' });
    try {
      const reading = await theCollectionsBoardFor(bed, 'g-vat', { runsIt: true, participantId: 'p-thandiwe' }, now);
      expect(reading?.answer ?? 'There are no items yet.').toBe('There are no items yet.');
    } finally { end(); }
  });
});

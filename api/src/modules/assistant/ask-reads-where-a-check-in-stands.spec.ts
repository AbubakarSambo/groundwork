import { theRecordTheyMayRead } from './a-question-is-answered-from-the-documents';
import { NOT_SHARED_YET } from '../grounds/who-may-read-this-check-in';

/**
 * 20-DAY RUN, DAY 02, RETEST 3 (D-203, D-240M, D-241M, D-252M, D-253M). Ask read no state, end or reminders of a check-in, so it guessed.
 * Here the record each reader's Ask answers from is printed, built from rows like the bed's, and checked for what each person may read.
 * The ground query is run against the rows by its own where clause, so the privacy rule tested is the one in the code.
 */
const NOW = new Date('2027-01-13T14:00:00Z'); // Wednesday afternoon, the bed's clock
const GROUNDS = [
  /* Set up by Halima for Bashir to run; waits for him. Funke is in it. */
  { id: 'g-trucks', label: 'D2T Kano trucks and payments', status: 'AWAITING_LEAD', initiatorId: 'u-bashir', createdByUserId: 'u-halima', createdAt: new Date('2027-01-13T09:00:00Z'), startsAt: null, endsAt: new Date('2027-04-13T00:00:00Z'), timelineDays: 90, runsUntilEnded: false, cadence: 'BIWEEKLY', chaseAfterDays: [2], chasingStopped: false, tellTheLead: true, cadenceAnchorDay: 3 },
  /* Lilian's own, waiting for an admin; reminders kept as she set them (Thursday and Monday from a Wednesday). */
  { id: 'g-breakdowns', label: 'D2 Breakdowns weekly', status: 'AWAITING_APPROVAL', initiatorId: 'u-lilian', createdByUserId: null, createdAt: new Date('2027-01-13T09:00:00Z'), startsAt: null, endsAt: new Date('2027-04-13T00:00:00Z'), timelineDays: 90, runsUntilEnded: false, cadence: 'WEEKLY', chaseAfterDays: [1, 5], chasingStopped: false, tellTheLead: true, cadenceAnchorDay: 3 },
  /* Set up by Halima for Bashir, and confirmed by him. */
  { id: 'g-recon', label: 'D2S Kano reconciliation', status: 'AWAITING_PARTIES', initiatorId: 'u-bashir', createdByUserId: 'u-halima', createdAt: new Date('2027-01-11T09:00:00Z'), startsAt: null, endsAt: new Date('2027-04-13T00:00:00Z'), timelineDays: 90, runsUntilEnded: false, cadence: 'BIWEEKLY', chaseAfterDays: [3, 7, 14], chasingStopped: false, tellTheLead: true, cadenceAnchorDay: null },
];
const FUNKES_WORDS = 'Two bags short on KN-114, the driver says they were loaded short in Kano';
const PEOPLE: Record<string, { id: string; userId: string; first: string; last: string }[]> = {
  'g-trucks': [{ id: 'p-bashir', userId: 'u-bashir', first: 'Bashir', last: 'Lawal' }, { id: 'p-funke', userId: 'u-funke', first: 'Funke', last: 'Adeyemi' }],
  'g-breakdowns': [{ id: 'p-lilian', userId: 'u-lilian', first: 'Lilian', last: 'Otieno' }, { id: 'p-collins', userId: 'u-collins', first: 'Collins', last: 'Kipkemboi' }],
  'g-recon': [{ id: 'p-bashir2', userId: 'u-bashir', first: 'Bashir', last: 'Lawal' }, { id: 'p-funke2', userId: 'u-funke', first: 'Funke', last: 'Adeyemi' }],
};

/** The ground query's own OR, run against the rows. */
function matches(g: any, or: any[]): boolean {
  return or.some((c) => {
    if (c.initiatorId) return g.initiatorId === c.initiatorId;
    if (c.createdByUserId) return g.createdByUserId === c.createdByUserId;
    if (c.participants) {
      const inIt = PEOPLE[g.id].some((p) => p.userId === c.participants.some.userId);
      return inIt && !(c.status?.notIn ?? []).includes(g.status);
    }
    return false;
  });
}

function aBed(): any {
  const users = Object.values(PEOPLE).flat();
  return {
    organization: { findUnique: jest.fn(async () => ({ personJudgementsOn: true })) },
    ground: { findMany: jest.fn(async ({ where }: any) => (where?.NOT || !where?.OR ? [] : GROUNDS.filter((g) => matches(g, where.OR)))) },
    groundParticipant: { findMany: jest.fn(async ({ where }: any) => (PEOPLE[where.groundId] ?? []).filter((p) => !where.userId || p.userId === where.userId).map((p) => ({ id: p.id, userId: p.userId, email: null, nameGiven: null, user: { firstName: p.first, lastName: p.last } }))) },
    user: { findMany: jest.fn(async () => users.map((u) => ({ id: u.userId, firstName: u.first, lastName: u.last }))) },
    checkIn: { findMany: jest.fn(async () => []) },
    /* Funke's own words on the confirmed one: what she said of a truck, and a file she sent. */
    workItem: { findMany: jest.fn(async ({ where }: any) => (where.groundId === 'g-recon' ? [{ id: 'w1', kind: 'item', name: 'Truck KN-114', stage: 'Short', fields: { said: FUNKES_WORDS }, ownerParticipantId: 'p-funke2' }] : [])) },
    itemEvidence: { findMany: jest.fn(async () => []) },
    groundDocument: { findMany: jest.fn(async ({ where }: any) => (where.participantId === 'p-funke2' ? [{ fileName: 'kano-weighbridge-tickets.pdf', createdAt: NOW }] : [])) },
  };
}

/** An item of the work as Ask is handed it: the account's item, one JSON line each (one-source plan, step 4, part 5). */
const theWorkIn = (said: string, name: string) => said.split('\n').filter((l) => l.startsWith('{"id"')).map((l) => JSON.parse(l)).find((i) => i.name === name);

async function whatAskReads(userId: string): Promise<string> {
  const docs = await theRecordTheyMayRead(aBed(), { organizationId: 'o', userId }, NOW);
  const said = docs.filter((d) => d.fileName.startsWith('the record of ')).map((d) => `${d.fileName}\n${(d as any).standing ?? d.content}`).join('\n\n');
  console.log(`ASK READS, FOR ${userId}\n${said}`);
  return said;
}

describe('Ask reads where a check-in stands', () => {
  it('Funke reads nothing of a check-in that waits for Bashir, and reads the one he confirmed (D-203)', async () => {
    const funke = await whatAskReads('u-funke');
    expect(NOT_SHARED_YET).toContain('AWAITING_LEAD');
    expect(funke).not.toContain('D2T Kano trucks and payments');
    expect(funke).toContain('the record of D2S Kano reconciliation');
    /* A participant never reads how the lead's reminders are set. */
    expect(funke).not.toContain('REMINDERS');
    expect(funke).toContain('WHERE IT STANDS: It has started, and the people in it have been invited.');
  });

  it('Lilian reads that hers waits for an admin and nobody is invited, and her reminder days as they are kept (D-241M, D-240M)', async () => {
    const lilian = await whatAskReads('u-lilian');
    expect(lilian).toContain('WHERE IT STANDS: Check-in 1 has not opened yet, because an admin has not accepted this check-in. Nobody in it has been invited yet, and nobody has been asked anything.');
    expect(lilian).not.toContain('WHO HAS NOT ANSWERED WHAT IS OPEN NOW');
    expect(lilian).toMatch(/REMINDERS\. Anybody who has not answered is reminded on Thursday and Monday, 1 day and 5 days after it opens on Wednesday\./);
    expect(lilian).toContain('IT RUNS UNTIL Tuesday 13 April 2027.');
  });

  it('Halima, an admin who set them up for Bashir and is in neither, reads where each stands and nobody\'s words (D-253M, D-252M)', async () => {
    const halima = await whatAskReads('u-halima');
    /* An admin gets the summary, not the words (Hafsah): no person, no item, no file, no words of Funke's. Bashir, who runs it, reads them. */
    expect(halima).not.toContain(FUNKES_WORDS);
    expect(halima).not.toMatch(/PERSON:|THE WORK ON RECORD|kano-weighbridge-tickets|Truck KN-114|WHO HAS NOT ANSWERED/);
    const bashir = await whatAskReads('u-bashir');
    expect(bashir).toContain(FUNKES_WORDS);
    expect(halima).toContain('WHERE IT STANDS: It waits for Bashir Lawal to read and confirm it. Nobody in it has been invited yet, and nobody has been asked anything.');
    expect(halima).toContain('WHERE IT STANDS: It has started, because Bashir Lawal, who runs it, confirmed it, and the people in it have been invited.');
    expect(halima).toContain('IT RUNS UNTIL Tuesday 13 April 2027.');
  });
});

/**
 * DAY 02, RETEST 4 (D-285M, D-252M). Kevin's D2U checkout Tuesdays was accepted on Wednesday 13 January and its first session opens on Tuesday
 * 19 January. Ask told him "Session 1 is still open" and "there is no figure on record for how many sessions are still to come".
 */
describe('Ask reads a check-in before its first session, with the sessions done and left (D-285M, D-252M)', () => {
  const checkout = { id: 'g-checkout', label: 'D2U checkout Tuesdays', status: 'AWAITING_PARTIES', initiatorId: 'u-kevin', createdByUserId: 'u-kevin', createdAt: NOW, startsAt: new Date('2027-01-19T00:00:00Z'), endsAt: new Date('2027-03-31T00:00:00Z'), timelineDays: 77, runsUntilEnded: false, cadence: 'WEEKLY', chaseAfterDays: [1], chasingStopped: false, tellTheLead: true, cadenceAnchorDay: 2 };
  const people = [
    { id: 'p-kevin', userId: 'u-kevin', email: 'kevin@kodilabs.test', partyType: 'INITIATOR', managingOnly: true, nameGiven: null, user: { firstName: 'Kevin', lastName: 'Mutua' } },
    { id: 'p-aisha', userId: 'u-aisha', email: 'aisha@kodilabs.test', partyType: 'PARTICIPANT', managingOnly: false, nameGiven: null, user: { firstName: 'Aisha', lastName: 'Abdi' } },
    { id: 'p-faith', userId: 'u-faith', email: 'faith@kodilabs.test', partyType: 'PARTICIPANT', managingOnly: false, nameGiven: null, user: { firstName: 'Faith', lastName: 'Chepkoech' } },
  ];
  const rows = ['p-aisha', 'p-faith'].map((participantId) => ({ participantId, sessionNumber: 1, status: 'NOT_STARTED', isSetup: false, availableFrom: new Date('2027-01-19T05:00:00Z'), createdAt: NOW, startedAt: null, completedAt: null }));
  const bed: any = {
    organization: { findUnique: jest.fn(async () => ({ personJudgementsOn: true })) },
    ground: { findMany: jest.fn(async () => [checkout]), findUnique: jest.fn(async () => ({ scenario: null, participants: people, checkIns: rows })) },
    groundParticipant: { findMany: jest.fn(async () => people) },
    user: { findMany: jest.fn(async () => []) },
    checkIn: { findMany: jest.fn(async () => rows) },
    workItem: { findMany: jest.fn(async () => []) },
    itemEvidence: { findMany: jest.fn(async () => []) },
    groundDocument: { findMany: jest.fn(async () => []) },
  };

  it('says the first session opens on Tuesday 19 January, never that it is open, and counts none done of 11', async () => {
    const docs = await theRecordTheyMayRead(bed, { organizationId: 'o', userId: 'u-kevin' }, NOW);
    const record = docs.filter((d) => d.fileName === 'the record of D2U checkout Tuesdays').map((d) => d.content).join('\n');
    console.log(`WHAT KEVIN'S ASK READS\n${record}`);
    expect(record).toContain('- Their check-ins: session 1 opens on Tuesday 19 January 2027, so nobody has been asked it yet.');
    expect(record).not.toMatch(/still open/);
    expect(record).toContain('SESSIONS: 0 of 11 sessions done, so 11 are still to come.');
  });
});

/*
 * D-12-R10-01 (day 12, retest 10). Peter's signed checklists proved his line "Inspections are done at Chemka 1 and Chemka 3"
 * (confirmTheLine, the one owner of a line's proof), and WhatsApp then told him his Chemka 1 and 3 "still show no proof attached",
 * read from the files filed on the items alone. An item made from a proved line is proved.
 */
describe('an item made from a proved line is proved where Ask reads the work (D-12-R10-01)', () => {
  it('as Peter: Chemka 1 is proven by the document he sent, and Chemka 2, from a line only said, has no proof on file', async () => {
    const bed = aBed();
    bed.workItem.findMany = jest.fn(async ({ where }: any) => (where.groundId === 'g-recon' ? [
      { id: 'w-c1', kind: 'kiosk', name: 'Chemka 1', stage: 'Done', fields: {}, ownerParticipantId: 'p-funke2', sourceEntryId: 'r-proved' },
      { id: 'w-c2', kind: 'kiosk', name: 'Chemka 2', stage: 'In progress', fields: {}, ownerParticipantId: 'p-funke2', sourceEntryId: 'r-said' },
    ] : []));
    bed.recordEntry = { findMany: jest.fn(async ({ where }: any) => [
      { id: 'r-proved', standing: 'proved', anchoredDocumentId: 'd-checklists', confirmedAt: null },
      { id: 'r-said', standing: 'said', anchoredDocumentId: null, confirmedAt: null },
    ].filter((r) => !where?.id?.in || where.id.in.includes(r.id))) };
    const docs = await theRecordTheyMayRead(bed, { organizationId: 'o', userId: 'u-funke' }, NOW);
    const said = docs.map((d) => `${(d as any).standing ?? ''}\n${d.content}`).join('\n');
    /* Each with its kind since D-08-R23-01; since step 4, part 5, as the account's item with its id, with how it is known said inside where it stands. */
    expect(theWorkIn(said, 'Chemka 1')).toMatchObject({ id: 'w-c1', kind: 'kiosk', owner: expect.stringMatching(/^\[p-[\w-]+\] you$/), stands: 'said to be done, and a document they sent shows it', due: 'Chemka 1 has no due day' });
    expect(theWorkIn(said, 'Chemka 2')).toMatchObject({ id: 'w-c2', kind: 'kiosk', owner: expect.stringMatching(/^\[p-[\w-]+\] you$/), stands: expect.stringMatching(/under way.*nothing filed that shows it yet/), due: 'Chemka 2 has no due day' });
  });
});

/*
 * D-08-R23-01 (day 8, retest 23). Amani's Ask listed Halima and an entry named Thursday as stakeholders: they are milestones on his board,
 * and Ask was handed each work item without its kind. Ask reads each with the kind the board keeps it under.
 */
describe('Ask reads each work item with its kind (D-08-R23-01)', () => {
  it('a milestone is read as a milestone and a stakeholder as a stakeholder', async () => {
    const bed = aBed();
    bed.workItem.findMany = jest.fn(async ({ where }: any) => (where.groundId === 'g-recon' ? [
      { id: 'w-m', kind: 'milestone', name: 'Halima', stage: 'Planned', fields: {}, ownerParticipantId: 'p-funke2', sourceEntryId: null },
      { id: 'w-s', kind: 'stakeholder', name: 'Shela Dunes Guesthouse owner', stage: null, fields: {}, ownerParticipantId: 'p-funke2', sourceEntryId: null },
      { id: 'w-o', kind: 'office item', name: 'The memo on the sugar bill', stage: null, fields: {}, ownerParticipantId: 'p-funke2', sourceEntryId: null },
    ] : []));
    const docs = await theRecordTheyMayRead(bed, { organizationId: 'o', userId: 'u-funke' }, NOW);
    const said = docs.map((d) => `${(d as any).standing ?? ''}\n${d.content}`).join('\n');
    expect(theWorkIn(said, 'Halima')).toMatchObject({ kind: 'milestone', owner: expect.stringMatching(/^\[p-[\w-]+\] you$/) });
    expect(theWorkIn(said, 'Shela Dunes Guesthouse owner')).toMatchObject({ kind: 'stakeholder', owner: expect.stringMatching(/^\[p-[\w-]+\] you$/) });
    expect(theWorkIn(said, 'The memo on the sugar bill')).toMatchObject({ kind: 'office item', owner: expect.stringMatching(/^\[p-[\w-]+\] you$/) });
  });
});

/*
 * THE LAST CHECK-IN THAT ENDED, AND WHETHER ITS REPORT WENT OUT, AS THE BOARD SAYS BOTH (fix plan 19, Y5: D-03-R19-02). Patrick read
 * "Nothing in the record shows whether you have shared the first report" beside his board's "Not shared" and "Check-in 1 finished on
 * 16 January.".
 */
describe('Ask reads the round that ended as the board says it (Y5)', () => {
  const ROWS = [
    { participantId: 'p-collins', sessionNumber: 1, status: 'COMPLETED', startedAt: new Date('2027-01-06T08:00:00Z'), completedAt: new Date('2027-01-06T09:00:00Z'), availableFrom: new Date('2027-01-06T05:00:00Z'), createdAt: new Date('2027-01-05T05:00:00Z'), isSetup: false, turns: [{ id: 't' }] },
    { participantId: 'p-collins', sessionNumber: 2, status: 'NOT_STARTED', startedAt: null, completedAt: null, availableFrom: new Date('2027-01-20T05:00:00Z'), createdAt: new Date('2027-01-06T05:00:00Z'), isSetup: false, turns: [] },
  ];
  async function lilianReads(released: boolean): Promise<string> {
    const bed = aBed();
    bed.ground.findMany = jest.fn(async () => [{ ...GROUNDS[1], status: 'OPEN' }]);
    bed.checkIn.findMany = jest.fn(async () => ROWS);
    bed.report = { findUnique: jest.fn(async () => (released ? { releasedAt: new Date('2027-01-07T09:00:00Z'), releasedSessions: [1] } : { releasedAt: null, releasedSessions: [] })) };
    const docs = await theRecordTheyMayRead(bed, { organizationId: 'o', userId: 'u-lilian' }, NOW);
    return docs.filter((d) => d.fileName.startsWith('the record of ')).map((d) => (d as any).standing ?? d.content).join('\n');
  }

  it('the lead reads the day it finished and that its report is not shared', async () => {
    expect(await lilianReads(false)).toContain('THE LATEST CHECK-IN THAT HAS ENDED, as the board says it: Check-in 1 finished on 6 January. Its report has not been shared with the people in it yet.');
  });

  it('and that it is shared, once it went out', async () => {
    expect(await lilianReads(true)).toContain('Its report has been shared with the people in it.');
  });
});

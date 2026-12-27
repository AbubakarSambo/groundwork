import { theLeadsPlaceIn, theLeadTakesPart } from './check-in-yourself';

/*
 * D-08-04 and D-09-04 (20-day run, days 08 and 09, Amani and Nadia). The lead's own row was the done set-up row with no turns, so a lead who
 * is one of the people in it was never asked, and Amani read "Done. Your report is being written" on a check-in she never answered. Her row
 * is now like anybody else's when she is in it; a lead who only runs it keeps no row to answer.
 */
function aDb(turns = 0) {
  const rows: any[] = [];
  const checkIns: any[] = [];
  return {
    rows, checkIns,
    groundParticipant: {
      create: jest.fn(async ({ data }: any) => { const r = { id: 'p-lead', ...data }; rows.push(r); return r; }),
      update: jest.fn(async ({ where, data }: any) => Object.assign(rows.find((r) => r.id === where.id), data)),
    },
    checkIn: {
      create: jest.fn(async ({ data }: any) => { const c = { id: `c${checkIns.length + 1}`, isSetup: false, ...data }; checkIns.push(c); return c; }),
      findFirst: jest.fn(async ({ where }: any) => checkIns.filter((c) => c.participantId === where.participantId && (where.isSetup === undefined || c.isSetup === where.isSetup)).sort((a, b) => a.sessionNumber - b.sessionNumber)[0] ?? null),
      update: jest.fn(async ({ where, data }: any) => Object.assign(checkIns.find((c) => c.id === where.id), data)),
    },
    conversationTurn: { count: jest.fn(async () => turns) },
  };
}

describe('D-08-04: a lead who is one of the people in it is asked like anybody else', () => {
  it('a lead who only runs it keeps the done set-up row and takes no part', async () => {
    const db = aDb();
    await theLeadsPlaceIn(db, 'g', { userId: 'u-amani', email: 'amani@x.test', heldTheSetUp: true });
    expect(db.rows[0].managingOnly).toBe(true);
    expect(db.checkIns).toEqual([expect.objectContaining({ sessionNumber: 1, status: 'COMPLETED', isSetup: true })]);
  });

  it('Amani in "Jabari and me" has a first check-in to answer, not "Done"', async () => {
    const db = aDb();
    await theLeadsPlaceIn(db, 'g', { userId: 'u-amani', email: 'amani@x.test', heldTheSetUp: true, takesPart: true });
    expect(db.rows[0].managingOnly).toBe(false);
    expect(db.checkIns).toEqual([expect.objectContaining({ sessionNumber: 1, status: 'NOT_STARTED', isSetup: false })]);
  });

  it('Nadia named after the save, with her set-up conversation on record, keeps it and answers the next one', async () => {
    const db = aDb(6);
    await theLeadsPlaceIn(db, 'g', { userId: 'u-nadia', email: 'nadia@x.test', heldTheSetUp: true });
    await theLeadTakesPart(db, 'g', 'p-lead');
    expect(db.rows[0].managingOnly).toBe(false);
    expect(db.checkIns.map((c) => [c.sessionNumber, c.status, c.isSetup])).toEqual([[1, 'COMPLETED', true], [2, 'NOT_STARTED', false]]);
  });
});

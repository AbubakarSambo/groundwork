import { StockService } from '../suites/the-stock.service';
import { whatTheyMeanNow } from './the-report-on-request';

/**
 * THE STOCK AT ITS LAST MOVE, AND A PERIOD THAT ENDS TODAY (the 21 December demo run, F3.7; one-source plan, step 4).
 *
 * Hajiya Fatima's report said the office stock list "as it stood at 4:12pm", the minute the report was written, of counts Comfort last
 * changed that morning; and her report for "2026", asked for on 24 December, covered 1 January to 31 December, days still to come. The
 * stock list now says the time of its owner's last move (StockService.theLastMoves), and a period that has begun ends no later than today.
 */
const ORG = 'org-halden';
const MORNING = new Date('2026-12-24T07:20:00Z');

function anOffice() {
  const prisma: any = {
    organizationMembership: { findUnique: async () => ({ role: 'ADMIN' }) },
    organization: { findUnique: async () => ({ id: ORG, timeZone: 'Africa/Lagos' }) },
    organizationSuite: { findUnique: async () => ({ isOn: true, answers: { keeper: 'u-comfort' } }) },
    user: {
      findUnique: async () => ({ firstName: 'Comfort', lastName: 'Bello' }),
      findMany: async () => [{ id: 'u-comfort', firstName: 'Comfort', lastName: 'Bello' }],
    },
    stockItem: { findMany: async () => [{ id: 's-paper', name: 'Printer paper (A4)', count: 17, unit: 'boxes', place: 'Store room', lowAt: null, details: {} }] },
    stockMove: { findMany: async () => [{ itemId: 's-paper', at: MORNING, byUserId: 'u-comfort', kind: 'in', change: 5, note: null }] },
  };
  return new StockService(prisma);
}

describe('the stock list says the time of its last move, never the time it was read', () => {
  it('Hajiya Fatima reads the list as it stood when Comfort logged the paper in, whenever the report is written', async () => {
    jest.useFakeTimers({ doNotFake: ['nextTick', 'setImmediate', 'queueMicrotask'] });
    jest.setSystemTime(new Date('2026-12-24T15:12:00Z'));
    const said = await anOffice().theStockListSaid(ORG, 'u-fatima', 0);
    jest.useRealTimers();
    console.log(`THE STOCK LIST AS HER REPORT READS IT\n${said}`);
    expect(said).toContain('This is the office stock list as it stood at 8:20am on Thursday 24 December 2026, after every item logged in and out.');
    expect(said).not.toContain('4:12pm');
    /* Changed 24 December 2026 (the 21 December demo run, G): each item says its own time, not only its day. */
    expect(said).toContain('It last changed at 8:20am on Thursday 24 December 2026, when Comfort Bello added 5 boxes of printer paper (A4).');
  });
});

/*
 * EACH ITEM WITH ITS OWN TIME (the 21 December demo run, G). Fatima's snapshot of 7 January said the supplies were "fully stocked after
 * Comfort Adaji updated all eight items at 9:05am": the eight counts were set at 8:53am, at 9:05am only 2 boxes of paper went out, and no
 * item has a running-low level. The list gave one time for all of it. Each item now carries its count, when it was last set or moved and
 * by whom, and its running-low level only where it has one. Halden fixture.
 */
describe('each item on the stock list says when it was last set or moved, and its running-low level only where it has one', () => {
  const SET = new Date('2027-01-07T07:53:00Z');
  const OUT = new Date('2027-01-07T08:05:00Z');
  const office = () => new StockService({
    organizationMembership: { findUnique: async () => ({ role: 'ADMIN' }) },
    organization: { findUnique: async () => ({ id: ORG, timeZone: 'Africa/Lagos' }) },
    organizationSuite: { findUnique: async () => ({ isOn: true, answers: { keeper: 'u-comfort' } }) },
    user: { findUnique: async () => ({ firstName: 'Comfort', lastName: 'Adaji' }), findMany: async () => [{ id: 'u-comfort', firstName: 'Comfort', lastName: 'Adaji' }] },
    stockItem: { findMany: async () => [
      { id: 's-paper', name: 'Printer paper (A4)', count: 10, unit: 'boxes', place: 'Store room', lowAt: null, details: {} },
      { id: 's-toner', name: 'Toner cartridges', count: 4, unit: null, place: 'Store room', lowAt: 2, details: {} },
    ] },
    stockMove: { findMany: async () => [
      { itemId: 's-paper', at: OUT, byUserId: 'u-comfort', kind: 'out', change: -2, note: null },
      { itemId: 's-toner', at: SET, byUserId: 'u-comfort', kind: 'set', change: 4, note: null },
      { itemId: 's-paper', at: SET, byUserId: 'u-comfort', kind: 'set', change: 12, note: null },
    ] },
  } as any);

  it('Hajiya Fatima\'s report reads 8:53am on the toner and 9:05am only on the paper, and a level only on the toner', async () => {
    const said = (await office().theStockListSaid(ORG, 'u-fatima', 0))!;
    console.log(`THE STOCK LIST AS HER SNAPSHOT READS IT\n${said}`);
    expect(said).toContain('This is the office stock list as it stood at 9:05am on Thursday 7 January 2027, after every item logged in and out.');
    const paper = said.split('\n').find((l) => /paper/.test(l))!;
    const toner = said.split('\n').find((l) => /toner/.test(l))!;
    expect(paper).toContain('It last changed at 9:05am on Thursday 7 January 2027, when Comfort Adaji took 2 boxes of printer paper (A4) out.');
    expect(paper).not.toMatch(/running low/);
    expect(toner).toContain('It counts as running low at 2 or fewer.');
    expect(toner).toContain('It last changed at 8:53am on Thursday 7 January 2027, when Comfort Adaji added 4 toner cartridges to the stock list.');
  });
});

describe('a period that has begun ends today', () => {
  const read = (period: any, extra: any = {}) => whatTheyMeanNow({
    stage: 'new', message: 'Write me a report for 2026.', today: new Date('2026-12-24T10:00:00Z'),
    extract: async () => ({ means: 'new', formats: [], period, ...extra }),
  });

  it('"2026", asked for on 24 December, covers 1 January to 24 December', async () => {
    const r = await read({ said: '2026', from: '2026-01-01', to: '2026-12-31' });
    expect(r.period).toEqual({ said: '2026', from: new Date('2026-01-01T00:00:00Z'), to: new Date('2026-12-24T00:00:00Z') });
  });

  it('a period already over is kept whole', async () => {
    const r = await read({ said: 'November 2026', from: '2026-11-01', to: '2026-11-30' });
    expect(r.period?.to).toEqual(new Date('2026-11-30T00:00:00Z'));
  });

  it('a report that comes again is written once its period ends, so its period is kept whole', async () => {
    const r = await read({ said: 'the fourth quarter of 2026', from: '2026-10-01', to: '2026-12-31' }, { every: 'quarter' });
    expect(r.period?.to).toEqual(new Date('2026-12-31T00:00:00Z'));
  });
});

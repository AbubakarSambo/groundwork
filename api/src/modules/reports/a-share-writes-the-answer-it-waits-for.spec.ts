import { aReportWaitsForThis, TheTwoLanes } from '../conversation/a-person-never-waits-behind-a-report';
/**
 * A SHARE WRITES THE REPORT AGAIN FOR AN ANSWER IT WAITS FOR (recording 17, ceb8fa64, 26 December 2026).
 *
 * A daily check-in, one person and a lead who only manages. The report was last written from the lead's set-up, at 09:22 on 4 January.
 * Ngozi's session 1 answer was ready at 03:02 on 5 January and wrote no line to the record, so the story's fingerprint did not move. The
 * share was asked for at once, and every quarter hour it said "1 came in after it was written" and shared nothing, because only a moved
 * fingerprint wrote the report again. Session 2 waited the same way. The share now writes the report again for the answer it waits for.
 */
import { ReportsService } from './reports.service';
import { theFingerprintsOf } from '../account/the-record-changed';

jest.mock('../account/the-record-changed', () => ({
  ...jest.requireActual('../account/the-record-changed'),
  /* The record did not move: her answer wrote no line. */
  theFingerprintsOf: jest.fn(async () => ({ story: 'the same story' })),
  theFingerprintsKept: jest.fn(async () => ({ story: 'the same story' })),
}));
jest.mock('../conversation/the-read-is-owed', () => ({ ...jest.requireActual('../conversation/the-read-is-owed'), theAnswersStillBeingRead: jest.fn(async () => []) }));

const G = 'g-ceb8fa64';
const readyAt = (iso: string) => ({ kind: 'the-assessment', version: 1, messages: [], measure: { readyAt: iso } });

function aShare() {
  const report: any = { groundId: G, builtAt: new Date('2027-01-04T09:22:42Z'), releasedAt: null, releasedSessions: [] };
  const prisma: any = {
    ground: { findFirst: jest.fn(async () => ({ id: G, scenario: 'OKR_ALIGNMENT', participants: [{ id: 'p-ngozi', user: { passwordHash: 'h' } }], report })) },
    report: {
      findUnique: jest.fn(async () => ({ ...report })),
      update: jest.fn(async ({ data }: any) => Object.assign(report, data)),
    },
    checkIn: {
      findMany: jest.fn(async () => [{ id: 'c-ngozi-1', completedAt: new Date('2027-01-04T23:05:22Z'), sessionReport: readyAt('2027-01-05T03:02:57.852Z'), writesOwed: null }]),
    },
  };
  const svc: any = Object.create(ReportsService.prototype);
  Object.assign(svc, {
    prisma, logger: { log: jest.fn(), warn: jest.fn(), error: jest.fn() }, anthropic: { theLongestCall: 0 }, usage: { emit: jest.fn(async () => undefined) },
    theSessionToShare: jest.fn(async () => ({ session: 1, itIsTheOneHeld: true })),
    /* Writing it again reads the record now, after her answer was ready. */
    writeTheStoryAgain: jest.fn(async () => { report.builtAt = new Date('2027-01-05T03:10:00Z'); }),
    tellThemTheReportIsReady: jest.fn(async () => ({ attempted: 2, failed: 0 })),
    generatePostReportGuides: jest.fn(async () => undefined),
    wordTheReadsFor: jest.fn(async () => undefined),
  });
  return { svc, report };
}

describe('a share writes the report again for the answer it waits for', () => {
  it('an answer ready after the report was written, which moved no line, is written in, and the session is shared and told', async () => {
    const { svc, report } = aShare();
    await svc.release(G, 'org', { sessionNumber: 1 });
    expect(svc.writeTheStoryAgain).toHaveBeenCalledWith(G);
    expect(svc.tellThemTheReportIsReady).toHaveBeenCalledWith(G, 1, undefined, undefined);
    expect(report.releasedSessions).toEqual([1]);
  });

  it('a report that already read every answer, with the record as it was, is shared without being written again', async () => {
    const { svc, report } = aShare();
    report.builtAt = new Date('2027-01-05T03:05:00Z');
    await svc.release(G, 'org', { sessionNumber: 1 });
    expect(svc.writeTheStoryAgain).not.toHaveBeenCalled();
    expect(report.releasedSessions).toEqual([1]);
  });
});

/*
 * A REWRITE THAT WAITED ASKS AGAIN WHEN ITS TURN COMES (27 December 2026). Timed on one check-in: with everybody in, the report was written from
 * 702s to 842s and again from 842s to 995s, and nothing on the record had moved between them.
 */
describe('a rewrite that waited behind another write', () => {
  function aWriteUnderWay() {
    const { svc, report } = aShare();
    delete svc.writeTheStoryAgain;
    let land!: () => void;
    const written: string[] = [];
    Object.assign(svc, { synthesisWaiting: new Map(), synthesisQueue: new Map(), theRecordsChanges: new Map() });
    svc.synthesizeInTheOrganisationsDay = jest.fn(async () => {
      written.push('a report');
      if (written.length === 1) await new Promise<void>((r) => { land = r; });
      report.builtAt = new Date('2027-01-05T03:10:00Z');
    });
    const first = svc.synthesize(G, 1);
    return { svc, report, written, first, itLands: async () => { await new Promise((r) => setImmediate(r)); land(); } };
  }

  it('a share that waits for a rewrite already under way takes it to the front, and a rewrite nobody waits for stays in turn', async () => {
    const theOrder = async (aShareWaits: boolean) => {
      const svc = Object.create(ReportsService.prototype) as any;
      Object.assign(svc, { synthesisWaiting: new Map(), synthesisQueue: new Map(), theRecordsChanges: new Map(), logger: { warn: jest.fn(), log: jest.fn() }, finishTheSharesAskedFor: jest.fn(async () => undefined) });
      const lanes = new TheTwoLanes(1, 1);
      const ran: string[] = [];
      const work = (name: string) => () => new Promise<void>((done) => { ran.push(name); setImmediate(done); });
      svc.synthesizeInTheOrganisationsDay = jest.fn(() => lanes.inTheBackground(work('the report')));
      const others = [lanes.inTheBackground(work('another check-in')), lanes.inTheBackground(work('the risks')), lanes.inTheBackground(work('the guides'))];
      const rewrite = svc.synthesize('g1');
      const share = aShareWaits ? aReportWaitsForThis(() => svc.synthesize('g1')) : Promise.resolve();
      await Promise.all([...others, rewrite, share]);
      return ran.slice(0, 4);
    };
    expect((await theOrder(true)).slice(0, 2)).toEqual(['another check-in', 'the report']);
    expect(await theOrder(false)).toEqual(['another check-in', 'the risks', 'the guides', 'the report']);
  });

  it('writes nothing where the write before it read the same record', async () => {
    const w = aWriteUnderWay();
    const again = w.svc.writeTheStoryAgain(G);
    await w.itLands();
    await Promise.all([w.first, again]);
    expect(w.written).toHaveLength(1);
  });

  it('writes it where the record moved while the write before it ran', async () => {
    const w = aWriteUnderWay();
    const again = w.svc.writeTheStoryAgain(G);
    (theFingerprintsOf as jest.Mock).mockResolvedValueOnce({ story: 'a story that moved' });
    await w.itLands();
    await Promise.all([w.first, again]);
    expect(w.written).toHaveLength(2);
  });

  it('writes it whatever moved, where the change is one the record does not show, even beside one that may write nothing', async () => {
    const w = aWriteUnderWay();
    const both = [w.svc.writeTheStoryAgain(G), w.svc.writeTheStoryAgain(G, { whateverMoved: true })];
    await w.itLands();
    await Promise.all([w.first, ...both]);
    expect(w.written).toHaveLength(2);
  });
});

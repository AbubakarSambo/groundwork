/**
 * A REPORT EVERYBODY FINISHED IS SHARED BY THE SHARE JOB (recording 15, the 21 December demo run, 26 December 2026).
 *
 * The bed's sequence: a daily check-in with no set time, one person. Session 1 is closed by the clock at night; its report is still being
 * written when session 2 is closed the next night. Session 1's "everybody in" then called release() with no session, which picked the session
 * the report held by then (2), found an answer of session 2 not yet in the report, and shared nothing. Nothing tried again, because only a
 * check-in with a set time was ever looked at again. And the listener still told both people "the round 1 report is ready" of a report
 * nobody could open. Both check-ins ended the run with nothing shared.
 *
 * Now everybody in asks for that session's share as the lead would, on the share job a press uses: it shares the session named, and asks
 * again each quarter hour until the report holds every answer, and nobody is told until it is shared.
 */
import { ReportsListener } from './reports.listener';
import { ReportsService } from './reports.service';

const LEAD = 'lead-1';
const G = 'g-federal';

/** The two tables the job works on, in memory. */
function theTables(released: number[] = []) {
  const shares: any[] = [];
  const report = { groundId: G, releasedAt: released.length ? new Date() : null, releasedSessions: released };
  const matches = (row: any, where: any): boolean => Object.entries(where ?? {}).every(([k, v]: [string, any]) => {
    if (k === 'OR') return (v as any[]).some((w) => matches(row, w));
    if (v && typeof v === 'object' && !(v instanceof Date)) {
      if ('not' in v) return row[k] != null;
      if ('lt' in v) return row[k] != null && row[k] < v.lt;
      return false;
    }
    return v === null ? row[k] == null : row[k] === v;
  });
  const prisma: any = {
    ground: { findUnique: jest.fn(async () => ({ initiatorId: LEAD })) },
    report: { findUnique: jest.fn(async () => ({ releasedAt: report.releasedAt, releasedSessions: [...report.releasedSessions] })) },
    reportShare: {
      createMany: jest.fn(async ({ data }: any) => {
        if (shares.some((s) => s.groundId === data.groundId && s.sessionNumber === data.sessionNumber)) return { count: 0 };
        shares.push({ id: `s${shares.length + 1}`, ...data });
        return { count: 1 };
      }),
      updateMany: jest.fn(async ({ where, data }: any) => {
        const hit = shares.filter((s) => matches(s, where));
        hit.forEach((s) => Object.assign(s, data));
        return { count: hit.length };
      }),
      update: jest.fn(async ({ where, data }: any) => Object.assign(shares.find((s) => s.id === where.id), data)),
      findMany: jest.fn(async ({ where }: any) => shares.filter((s) => matches(s, where)).map((s) => ({ ...s, ground: { organizationId: 'org', initiatorId: LEAD } }))),
    },
  };
  return { prisma, shares, report };
}

function theService(t: ReturnType<typeof theTables>, sharesWhen: (session: number) => boolean) {
  const svc: any = Object.create(ReportsService.prototype);
  svc.prisma = t.prisma;
  svc.logger = { log: jest.fn(), warn: jest.fn(), error: jest.fn() };
  svc.releasedAs = [] as Array<{ session?: number; by: string }>;
  /* release() itself is checked elsewhere; here it shares the session named only once the report holds every answer of it. */
  svc.releaseAsTheLead = jest.fn(async (_g: string, by: string, _o: string, session?: number) => {
    svc.releasedAs.push({ session, by });
    if (session && sharesWhen(session)) {
      t.report.releasedAt = t.report.releasedAt ?? new Date();
      t.report.releasedSessions = [...t.report.releasedSessions, session];
    }
  });
  return svc;
}

const settle = () => new Promise((go) => setImmediate(go));

describe('a report everybody finished is shared by the share job', () => {
  it('everybody in on session 1 asks for session 1, even when the report already holds session 2, and tells nobody itself', async () => {
    /* Changed 26 December: the listener now reads whether a report is written before it leaves the writing to the share, so the stand-in has one. */
    const prisma: any = { ground: { findUnique: jest.fn(async () => ({ organizationId: 'org', status: 'ACTIVE', cadence: 'DAILY', reportSharesAt: null })), update: jest.fn() }, report: { findUnique: jest.fn(async () => ({ groundId: G })) } };
    const grounds: any = { isSessionReadyForReport: jest.fn(async () => true) };
    const reports: any = { synthesize: jest.fn(), shareItself: jest.fn(), release: jest.fn(), tellThemTheReportIsReady: jest.fn(), wordTheReadsFor: jest.fn(async () => []) };
    const l = new ReportsListener(prisma, grounds, reports, {} as any, { get: () => undefined } as any);
    await l.onceItIsReadOntoTheBoard({ checkInId: 'c1', groundId: G, participantId: 'p1', sessionNumber: 1, howItEnded: 'closed by the clock' } as any);
    expect(reports.shareItself).toHaveBeenCalledWith(G, 1);
    expect(reports.release).not.toHaveBeenCalled();
    expect(reports.tellThemTheReportIsReady).not.toHaveBeenCalled();
  });

  it('the job shares session 1 as its lead, and session 2 waits for its last answer and is taken up again until it is shared', async () => {
    const t = theTables();
    let session2IsRead = false;
    const svc = theService(t, (s) => s === 1 || session2IsRead);

    await svc.shareItself(G, 1);
    await svc.shareItself(G, 2);
    await settle();
    expect(svc.releasedAs).toEqual([{ session: 1, by: LEAD }, { session: 2, by: LEAD }]);
    expect(t.report.releasedSessions).toEqual([1]);
    expect(t.shares.find((s) => s.sessionNumber === 1).finishedAt).toBeInstanceOf(Date);
    /* Not shared yet, so not said to be: left for the next quarter hour. */
    expect(t.shares.find((s) => s.sessionNumber === 2)).toMatchObject({ finishedAt: null, failedAt: null, workingAt: null });

    session2IsRead = true;
    await svc.finishTheSharesAskedFor();
    expect(t.report.releasedSessions).toEqual([1, 2]);
    expect(t.shares.find((s) => s.sessionNumber === 2).finishedAt).toBeInstanceOf(Date);
  });

  /* The renewal check-in of 27 December 2026: its share asked at 466s, while an answer was still being read, the report that read it was written
     at 749s, and it was shared at 927s, by the quarter hour. */
  it('the write that reads the last answer takes the share up at once, without the quarter hour', async () => {
    const t = theTables();
    let theReportHoldsIt = false;
    const svc = theService(t, () => theReportHoldsIt);
    Object.assign(svc, { synthesisWaiting: new Map(), synthesisQueue: new Map(), synthesizeInTheOrganisationsDay: jest.fn(async () => { theReportHoldsIt = true; }) });
    await svc.shareItself(G, 1);
    await settle();
    expect(t.report.releasedSessions).toEqual([]);
    await svc.synthesize(G, undefined, { onlyIf: async () => false });
    await settle();
    expect(t.report.releasedSessions).toEqual([]);
    await svc.synthesize(G);
    await settle();
    expect(t.report.releasedSessions).toEqual([1]);
  });

  it('a session already shared is not shared again when everybody in comes a second time', async () => {
    const t = theTables();
    const svc = theService(t, () => true);
    await svc.shareItself(G, 1);
    await settle();
    await svc.shareItself(G, 1);
    await settle();
    expect(svc.releasedAs).toEqual([{ session: 1, by: LEAD }]);
  });
});

/**
 * AND THE SHARE IS NOT HELD BEHIND A REPORT WRITE OF THE LISTENER'S OWN (Halden Abuja recording, 26 December 2026). Session 2 of both check-ins on
 * the bed shared a day late: the last finish waited for a whole report write of its own, queued behind the write already running, before it
 * asked whether the session was ready. The share writes the report again itself where the record moved, waiting no longer than a model call.
 */
describe('everybody in on a check-in that shares now asks for the share without writing the report first', () => {
  function theListener(o: { ready: boolean; written: boolean; sharesAt?: string | null }) {
    const order: string[] = [];
    const prisma: any = {
      ground: { findUnique: jest.fn(async () => ({ organizationId: 'org', status: 'ACTIVE', cadence: 'DAILY', reportSharesAt: o.sharesAt ?? null })), update: jest.fn() },
      report: { findUnique: jest.fn(async () => (o.written ? { groundId: G, releasedAt: null, releasedSessions: [] } : null)) },
    };
    const grounds: any = { isSessionReadyForReport: jest.fn(async () => o.ready) };
    const reports: any = {
      synthesize: jest.fn(async () => { order.push('written'); }),
      shareItself: jest.fn(async () => { order.push('share asked for'); }),
      tellThemTheReportIsReady: jest.fn(), wordTheReadsFor: jest.fn(async () => []),
    };
    const l = new ReportsListener(prisma, grounds, reports, {} as any, { get: () => undefined } as any);
    return { order, run: () => l.onceItIsReadOntoTheBoard({ checkInId: 'c2', groundId: G, participantId: 'p1', sessionNumber: 2, howItEnded: 'closed by the clock' } as any) };
  }

  it('session 2 of a daily check-in with no set time: the share is asked for at once, and the report is written by the share', async () => {
    const l = theListener({ ready: true, written: true });
    await l.run();
    expect(l.order).toEqual(['share asked for']);
  });

  it('where no report is written yet, it is written first, then the share is asked for', async () => {
    const l = theListener({ ready: true, written: false });
    await l.run();
    expect(l.order).toEqual(['written', 'share asked for']);
  });

  it('a session not everybody has finished is written, as the forming picture, and not shared', async () => {
    const l = theListener({ ready: false, written: true });
    await l.run();
    expect(l.order).toEqual(['written']);
  });

  it('a check-in with a set time is written now, for the lead to read before it shares itself at that time', async () => {
    const l = theListener({ ready: true, written: true, sharesAt: '09:00' });
    await l.run();
    expect(l.order).toEqual(['written']);
  });
});

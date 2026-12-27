import { ReportsService } from './reports.service';
import { ReportsListener } from './reports.listener';
import * as theRecord from '../account/the-record-changed';
import * as thePersonsRecords from '../board/the-persons-record-store';

/**
 * A REPORT THAT FELL BEHIND THE RECORD, AND WHAT CATCHES IT UP.
 *
 * Synthesis runs on every completion, so a report is normally as current as the record. It is not always: a synthesis that throws leaves the
 * PREVIOUS report standing, and on the IDEC check-in the same people kept answering and sending documents after 14 November, so a sweep that
 * counted people who had answered never saw anything new, and the report Ebele read stayed the one of 14 November (Halden round 3, group 15;
 * R75).
 *
 * Changed 24 December (one-source plan, step 3), and why: this spec pinned the hourly catch-up's test, the newest line, document, wait or
 * promise against the report's `builtAt`, and the separate catch-up after a correction (catchUpIfBehind). Both are replaced by the one
 * "the record changed" event: the report keeps the fingerprint of the record it was written from, and the event's follower writes the
 * report and the week again when the record's fingerprint is not that one, and each person's record every time (it writes nothing when
 * nothing moved). Each hour the event is fired for every running check-in whose report keeps a fingerprint, which writes again what a
 * failed write left behind. The cases are the same people and the same changes, told through the fingerprint; the cases that pinned which
 * timestamps were asked about are now the case that only running check-ins with a fingerprint are followed.
 *
 * Changed 25 December, and why: since fix round 26 (K) every kept week is built, from code alone, before anything a model writes, on every
 * change; and once more with the report when the report is written again. So `weeks` holds a check-in once, or twice where its report moved.
 *
 * Changed 26 December (retest 29, D-02-R29-09), and why: what code alone writes (the week, each person's record) is also written at once when
 * the change comes in, before the run reads the waits with the model, so a person's block never lags a cleared wait by minutes. So `weeks`
 * and `rebuilt` hold each check-in once more per change.
 */
function aBed(reports: { groundId: string; kept?: string; now?: string; running?: boolean }[]) {
  const synthesised: string[] = [];
  const weeks: string[] = [];
  const rebuilt: string[] = [];
  const kept = (id: string) => reports.find((r) => r.groundId === id)?.kept;
  const prisma: any = {
    report: {
      findMany: jest.fn(async ({ where }: any) => reports.filter((r) => r.running !== false && where.ground.status.notIn.includes('CLOSED')).map((r) => ({ groundId: r.groundId, engagement: r.kept ? { readFrom: { story: r.kept, items: {}, stands: {} } } : {} }))),
      findUnique: jest.fn(async ({ where }: any) => ({ engagement: kept(where.groundId) ? { readFrom: { story: kept(where.groundId), items: {}, stands: {} } } : {} })),
      update: jest.fn(async () => ({})),
    },
    voiceNote: { findMany: jest.fn(async () => []) },
  };
  const service = new ReportsService(prisma, {} as any, {} as any, {} as any, {} as any, {} as any, {} as any, { tell: async () => [] } as any);
  jest.spyOn(service, 'synthesize').mockImplementation(async (id: string) => { synthesised.push(id); return undefined as any; });
  const listener = new ReportsListener(prisma, {} as any, service, {} as any, {} as any, { buildEveryWeek: async (id: string) => { weeks.push(id); } } as any);
  theRecord.theRecordChangedIsToldBy({ emitAsync: async (_e: string, p: any) => [await listener.onTheRecordChanged(p)] });
  jest.spyOn(theRecord, 'theFingerprintsOf').mockImplementation(async (_db: any, id: string) => ({ story: reports.find((r) => r.groundId === id)?.now ?? 'the same', items: {}, stands: {} }));
  jest.spyOn(thePersonsRecords, 'rebuildThePersonsRecords').mockImplementation(async (_db: any, id: any) => { rebuilt.push(id); return 1; });
  return { service, prisma, synthesised, weeks, rebuilt };
}

afterEach(() => jest.restoreAllMocks());

describe('what catches a report up with its record', () => {
  it('a document that came in after it was written moves the record, so the hour writes the report and the week again', async () => {
    const b = aBed([{ groundId: 'idec', kept: 'before the cash book', now: 'with the cash book' }]);
    await b.service.catchUpReportsLeftBehind();
    expect(b.synthesised).toEqual(['idec']);
    expect(b.weeks).toEqual(['idec', 'idec', 'idec']);
  });

  /* Retest 22, D-02-R22-03: Otieno's wait ended in Ask at 01:49, and D2U2's report and week still said he waited on Achieng hours later. */
  it('a wait that ended moves the record: the event writes the report and the week again at once', async () => {
    const b = aBed([{ groundId: 'd2u2', kept: 'Otieno waits on Achieng', now: 'Otieno waits on nobody' }]);
    await theRecord.theRecordChanged('d2u2');
    expect(b.synthesised).toEqual(['d2u2']);
    expect(b.weeks).toEqual(['d2u2', 'd2u2', 'd2u2']);
  });

  /* Retest 22, D-12-R22-03 and D-12-R21-02: Grace took back her burnt board in Ask at 01:54, and the pump report was still the one of the
     evening before two hours later; Daniel's block said his cleared wait was still open. A correction says the record changed, and
     everything written from it that moved is written again: the report, the week, and each person's record. */
  it('a check-in a correction touched is written again at once: its report, its week and each person’s record', async () => {
    const b = aBed([{ groundId: 'pump', kept: 'with the burnt board', now: 'without the burnt board' }, { groundId: 'kiosk', kept: 'the same' }]);
    await theRecord.theRecordChanged('pump');
    await theRecord.theRecordChanged('kiosk');
    expect(b.synthesised).toEqual(['pump']);
    expect(b.weeks).toEqual(['pump', 'pump', 'pump', 'kiosk', 'kiosk']);
    /* Each person's record is rebuilt on every change; it writes nothing when nothing in it moved (the-persons-record-store.ts). */
    expect(b.rebuilt).toEqual(['pump', 'pump', 'kiosk', 'kiosk']);
  });

  /* Retest 23, D-12-R21-02 and D-02-R23-03: a report being written when a correction lands is not written twice, but each person's record and
     the week are written all the same. The report's own queue keeps one waiting run (a-report-is-written-once-and-nobody-is-left-unread). */
  it('writes each person’s record and the week even while the report is being written', async () => {
    const b = aBed([{ groundId: 'kiosk', kept: 'with the controller', now: 'without the controller' }]);
    (b.service.synthesize as jest.Mock).mockImplementation(() => new Promise(() => undefined));
    void theRecord.theRecordChanged('kiosk');
    for (let i = 0; i < 50 && b.weeks.length < 3; i++) await new Promise((r) => setImmediate(r));
    expect(b.rebuilt).toEqual(['kiosk', 'kiosk']);
    expect(b.weeks).toEqual(['kiosk', 'kiosk', 'kiosk']);
  });

  it('leaves a report alone when nothing on its record moved', async () => {
    const b = aBed([{ groundId: 'idec', kept: 'the same' }]);
    await b.service.catchUpReportsLeftBehind();
    expect(b.synthesised).toEqual([]);
    /* Its weeks are built from code alone, and nothing a model writes is asked for. */
    expect(b.weeks).toEqual(['idec', 'idec']);
  });

  it('never fires for a report written before fingerprints were kept, so a deploy does not write every old report at once', async () => {
    const b = aBed([{ groundId: 'old', now: 'anything' }]);
    await b.service.catchUpReportsLeftBehind();
    expect(b.synthesised).toEqual([]);
  });

  it('carries on down the list when one ground fails', async () => {
    const b = aBed([{ groundId: 'g1', kept: 'a', now: 'b' }, { groundId: 'g2', kept: 'a', now: 'b' }]);
    (b.service.synthesize as jest.Mock).mockImplementationOnce(async () => { throw new Error('the model returned prose'); }).mockImplementation(async (id: string) => { b.synthesised.push(id); });
    await expect(b.service.catchUpReportsLeftBehind()).resolves.toBeUndefined();
    expect(b.synthesised).toEqual(['g2']);
  });

  it('says nothing and throws nothing when the read itself fails', async () => {
    const b = aBed([]);
    b.prisma.report.findMany = jest.fn(async () => { throw new Error('the database is not there'); });
    await expect(b.service.catchUpReportsLeftBehind()).resolves.toBeUndefined();
  });

  it('only looks at grounds that are still running', async () => {
    const b = aBed([]);
    await b.service.catchUpReportsLeftBehind();
    expect(b.prisma.report.findMany.mock.calls[0][0].where.ground.status.notIn).toEqual(expect.arrayContaining(['CLOSED', 'RESOLVED']));
  });
});

import { ReportsService } from './reports.service';
import { whenWhatItReadCameIn, theReportsBehindTheRecord } from './a-report-is-rebuilt-when-something-new-comes-in';

/**
 * A REPORT IS WRITTEN ONCE PER RUN, AND NOBODY WHO FINISHES WHILE IT IS WRITTEN IS LEFT UNREAD (Msingi round 9, R9-12).
 *
 * A run used to be repeated inline, up to three times, whenever the count of finished check-ins moved while it ran, so one rewrite of a
 * five-person report took 17 to 30 minutes (1,831, 1,483 and 1,033 seconds measured). Now a run is one run. Somebody who finishes while
 * it runs is read by the one waiting run their own finish asks for, or, if that never came, by the hourly catch-up.
 */
function aWriter(finishedAsTheRunGoes: number[]) {
  const svc = Object.create(ReportsService.prototype) as any;
  svc.synthesisQueue = new Map(); svc.synthesisWaiting = new Map(); svc.logger = { warn() {}, log() {} };
  let reads = 0;
  svc.prisma = {
    ground: { findUnique: jest.fn(async () => ({ organizationId: 'org-msingi' })) },
    organization: { findUnique: jest.fn(async () => ({ timeZone: 'Africa/Nairobi' })) },
    /* What the old loop counted before and after each run: it moves on every read, as it did while five people finished. */
    checkIn: { findMany: jest.fn(async () => Array.from({ length: finishedAsTheRunGoes[Math.min(reads++, finishedAsTheRunGoes.length - 1)] }, (_, i) => ({ participantId: `p${i}`, sessionNumber: 2 }))) },
  };
  return svc;
}

describe('a report is written once per run', () => {
  it('somebody finishing while it is written does not make the run write the whole report again', async () => {
    const svc = aWriter([3, 4, 5, 5]);
    let n = 0;
    svc.synthesizeNow = jest.fn(async () => ++n);
    expect(await svc.synthesize('g-msingi')).toBe(1);
    expect(svc.synthesizeNow).toHaveBeenCalledTimes(1);
  });

  it('their own finish asks for a report, which waits behind the run and reads them: one more run, not a loop', async () => {
    const svc = aWriter([3]);
    const onTheRecord = ['Baraka', 'Imani', 'Lerato'];
    const read: string[][] = [];
    let letTheFirstFinish: (() => void) | null = null;
    svc.synthesizeNow = jest.fn(async () => {
      read.push([...onTheRecord]);
      if (read.length === 1) await new Promise<void>((r) => { letTheFirstFinish = r; });
      return read.length;
    });
    const first = svc.synthesize('g-msingi');
    await new Promise((r) => setTimeout(r, 0));
    /* Kito and Tobi finish while the first run is written; each finish asks for a report (the listener, on ASSESSMENT_READY). */
    onTheRecord.push('Kito');
    const kitos = svc.synthesize('g-msingi');
    onTheRecord.push('Tobi');
    const tobis = svc.synthesize('g-msingi');
    letTheFirstFinish!();
    expect(await first).toBe(1);
    expect(await kitos).toBe(2);
    expect(await tobis).toBe(2);
    expect(svc.synthesizeNow).toHaveBeenCalledTimes(2);
    /* The first run read the three who had finished; the one waiting run read all five. */
    expect(read).toEqual([['Baraka', 'Imani', 'Lerato'], ['Baraka', 'Imani', 'Lerato', 'Kito', 'Tobi']]);
  });

  it('and if no report was asked for, the hourly catch-up finds the close the run did not read and writes it again', async () => {
    const readAt = new Date('2026-12-03T08:40:00Z');
    const linesTheRunRead = [
      { createdAt: new Date('2026-12-03T08:10:00Z'), checkIn: { completedAt: new Date('2026-12-03T08:20:00Z') } },
      { createdAt: new Date('2026-12-03T08:25:00Z'), checkIn: { completedAt: new Date('2026-12-03T08:30:00Z') } },
    ];
    const builtAt = whenWhatItReadCameIn(linesTheRunRead, [], readAt);
    /* Kito's lines were said before the run began, and written when his check-in closed, after it. */
    const kitosLine = { createdAt: new Date('2026-12-03T08:15:00Z'), checkIn: { completedAt: new Date('2026-12-03T08:45:00Z') } };
    const record = [...linesTheRunRead, kitosLine];
    const after = (t: Date | undefined, gt: Date) => !!t && t.getTime() > gt.getTime();
    const db = {
      report: { findMany: jest.fn(async () => [{ groundId: 'g-msingi', builtAt }]) },
      recordEntry: { findFirst: jest.fn(async ({ where }: any) => record.find((l) => where.OR.some((o: any) => (o.createdAt && after(l.createdAt, o.createdAt.gt)) || (o.checkIn && after(l.checkIn.completedAt, o.checkIn.completedAt.gt)))) ?? null) },
      groundDocument: { findFirst: jest.fn(async () => null) },
    };
    expect(await theReportsBehindTheRecord(db)).toEqual(['g-msingi']);
    /* Once a run has read him, nothing is left behind. */
    const builtAgain = whenWhatItReadCameIn(record, [], new Date('2026-12-03T09:00:00Z'));
    db.report.findMany.mockResolvedValue([{ groundId: 'g-msingi', builtAt: builtAgain }]);
    expect(await theReportsBehindTheRecord(db)).toEqual([]);
  });
});

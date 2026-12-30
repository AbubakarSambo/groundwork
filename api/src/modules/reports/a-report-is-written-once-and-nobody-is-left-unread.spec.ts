import { ReportsService } from './reports.service';
import { theCheckInsTheHourFollows } from '../account/the-record-changed';

/**
 * A REPORT IS WRITTEN ONCE PER RUN, AND NOBODY WHO FINISHES WHILE IT IS WRITTEN IS LEFT UNREAD (Msingi round 9, R9-12).
 *
 * A run used to be repeated inline, up to three times, whenever the count of finished check-ins moved while it ran, so one rewrite of a
 * five-person report took 17 to 30 minutes (1,831, 1,483 and 1,033 seconds measured). Now a run is one run. Somebody who finishes while
 * it runs is read by the one waiting run their own finish asks for, or, if that never came, by the hourly record-changed event.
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

  /* Changed 24 December (one-source plan, step 3): the hourly catch-up and its test of when each close was ready are gone. Each hour the
     record-changed event is fired for every running check-in whose report keeps what it was written from, and its follower writes the
     report again only when the record's fingerprint moved (a-report-that-fell-behind-catches-up.case.spec.ts, the account spec). */
  it('and if no report was asked for, the hourly event is fired for its check-in, and a report written before fingerprints were kept waits for a real change', async () => {
    const db = {
      report: { findMany: jest.fn(async () => [{ groundId: 'g-msingi', engagement: { readFrom: { story: 'abc', items: {} } } }, { groundId: 'g-old', engagement: {} }]) },
      voiceNote: { findMany: jest.fn(async () => []) },
    };
    expect(await theCheckInsTheHourFollows(db)).toEqual(['g-msingi']);
    expect((db.report.findMany.mock.calls as any[])[0][0].where.ground.status.notIn).toEqual(['CLOSED', 'RESOLVED']);
  });
});

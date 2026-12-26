import { ReportsService } from './reports.service';
import { theRecordChanged, theRecordChangedIsToldBy } from '../account/the-record-changed';

/**
 * FIX ROUND 30, DA (D-02-R30-01, D-02-R30-02). After Achieng's correction the judgement, its What to do and each person's block were rewritten
 * 20 to 54 minutes late: the report write under way read the record before the correction, and the write after it waited for the whole of
 * it. A write the record changing asked for now stops at its next step once the record changes again, and the run waiting behind it reads
 * the record as it is now. A write asked for any other way (a session's end) is never stopped.
 */
function aService() {
  const svc = Object.create(ReportsService.prototype) as any;
  svc.synthesisQueue = new Map(); svc.synthesisWaiting = new Map(); svc.theRecordsChanges = new Map();
  svc.logger = { warn: jest.fn(), log: jest.fn() };
  svc.prisma = { checkIn: { findMany: jest.fn(async () => []) }, recordEntry: { findMany: jest.fn(async () => []) } };
  const stored: string[] = [];
  const steps: (() => void)[] = [];
  let record = 'before the correction';
  /* Each write reads the record when it starts, takes its steps, and stores what it read. */
  svc.synthesizeNow = jest.fn(async (groundId: string, _s: unknown, o: any) => {
    const read = record;
    const stop = svc.aStopFor(groundId, o ?? {});
    await new Promise<void>((go) => steps.push(go));
    stop();
    stored.push(read);
    return read;
  });
  const step = async () => { await new Promise((r) => setImmediate(r)); steps.shift()?.(); await new Promise((r) => setImmediate(r)); };
  return { svc, stored, step, correct: () => { record = 'after the correction'; } };
}

describe('a report write the record changing asked for stops when the record moves on (fix round 30, DA)', () => {
  it('Achieng corrects the KEBS form while the report is written: the old write stores nothing, and the next reads her correction', async () => {
    const { svc, stored, step, correct } = aService();
    const first = svc.writeTheStoryAgain('g-d2u2');
    await new Promise((r) => setImmediate(r));
    correct();
    /* Changed for recording 19: only a change people made stops the write under way, and her correction is one. */
    const second = svc.writeTheStoryAgain('g-d2u2', { peopleChangedIt: true });
    await step();
    await step();
    await Promise.all([first, second]);
    expect(stored).toEqual(['after the correction']);
    expect(svc.logger.log).toHaveBeenCalledWith('The report for g-d2u2 stopped part-way: the record changed again, so it is written from the record as it is now.');
  });

  it('a write asked for by a session\'s end is never stopped', async () => {
    const { svc, stored, step, correct } = aService();
    const atTheEnd = svc.synthesize('g-d2u2', 3);
    await new Promise((r) => setImmediate(r));
    correct();
    const after = svc.writeTheStoryAgain('g-d2u2', { peopleChangedIt: true });
    await step();
    await step();
    await Promise.all([atTheEnd, after]);
    expect(stored).toEqual(['before the correction', 'after the correction']);
  });
});

/*
 * RECORDING 19: THE FOLLOWERS OF A WRITE NEVER STOP IT. On the bed, 6 January, 06:17 to 07:37, the report of f796676d stopped part-way 14
 * times and 9c13bb81 6 times, with no report stored between: each check before a share ("1 came in after it was written") and each rewrite
 * after Groundwork's own reading moved the record counted as the record moving, and stopped the write the last one had started.
 */
describe('only a change people made stops a report write (recording 19)', () => {
  it('rewrites before a share and after Groundwork\'s own readings wait their turn, and every one of them is stored', async () => {
    const { svc, stored, step } = aService();
    const writes = [svc.writeTheStoryAgain('g-f796'), svc.writeTheStoryAgain('g-f796'), svc.writeTheStoryAgain('g-f796', { peopleChangedIt: false })];
    for (let i = 0; i < 4; i++) await step();
    await Promise.all(writes);
    expect(stored.length).toBeGreaterThan(0);
    expect(svc.logger.log).not.toHaveBeenCalledWith(expect.stringContaining('stopped part-way'));
  });

  it('a correction during such a write still stops it, and the next write reads the correction', async () => {
    const { svc, stored, step, correct } = aService();
    const sharing = svc.writeTheStoryAgain('g-f796');
    await new Promise((r) => setImmediate(r));
    correct();
    const corrected = svc.writeTheStoryAgain('g-f796', { peopleChangedIt: true });
    await step();
    await step();
    await Promise.all([sharing, corrected]);
    expect(stored).toEqual(['after the correction']);
  });

  it('the record-changed event says when Groundwork\'s own reading raised it, and the listener writes without stopping anything then', async () => {
    const heard: any[] = [];
    theRecordChangedIsToldBy({ emitAsync: async (_e: string, p: any) => { heard.push(p); return []; } });
    await theRecordChanged('g-f796', null, { derived: true });
    await theRecordChanged('g-f796', { participantId: 'p-tunde', words: 'The letter is dated 14 October 2026.', on: new Date('2027-01-06T06:20:00Z') });
    expect(heard.map((p) => !!p.derived)).toEqual([true, false]);
    const { ReportsListener } = await import('./reports.listener');
    const reports = { writeTheStoryAgain: jest.fn(async () => undefined) };
    const listener = Object.create(ReportsListener.prototype) as any;
    listener.reports = reports; listener.logger = { warn: jest.fn() };
    listener.writeTheStory('g-f796', !heard[0].derived);
    listener.writeTheStory('g-f796', !heard[1].derived);
    await new Promise((r) => setImmediate(r));
    expect(reports.writeTheStoryAgain.mock.calls).toEqual([['g-f796', { peopleChangedIt: false }], ['g-f796', { peopleChangedIt: true }]]);
  });
});

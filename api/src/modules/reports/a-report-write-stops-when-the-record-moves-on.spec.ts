import { ReportsService } from './reports.service';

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
    const second = svc.writeTheStoryAgain('g-d2u2');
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
    const after = svc.writeTheStoryAgain('g-d2u2');
    await step();
    await step();
    await Promise.all([atTheEnd, after]);
    expect(stored).toEqual(['before the correction', 'after the correction']);
  });
});

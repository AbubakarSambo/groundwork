import { ReportsListener } from './reports.listener';
import { GroundworkEvents } from '../../common';

/*
 * D-02-R4-01 (20-day run, retest 4). Achieng's whole board said, under What needs you, "Kitengela reefer plug-in downtime reached 6 hours
 * in check-in 3 ... no newer weekly figure was reported in check-ins 4, 5, or 6", when those check-ins gave 3 hours, and 21, 34 and 39
 * containers. The report was written when each check-in ended, before the figures were read onto the targets minutes later, and nothing
 * wrote it again. A figure landing is something new: the report is written again from the counts as they are now.
 *
 * Changed 24 December (one-source plan, step 3): a figure landing is one of the changes the one "the record changed" event carries; the
 * separate "figures landed" event is gone. Its follower writes the report and the week again when the story's fingerprint moved. A fresh
 * check-in with no fingerprint kept has moved, so these read what the listener does with the event.
 */
const aListener = (synthesize: jest.Mock, build?: jest.Mock) => new ReportsListener({} as any, {} as any, { writeTheStoryAgain: synthesize } as any, {} as any, {} as any, build ? ({ buildEveryWeek: build } as any) : undefined);

describe('D-02-R4-01: the report is written again when its figures land', () => {
  it('listens for the record changing, and writes the report of that check-in again', async () => {
    const synthesize = jest.fn(async () => undefined);
    await aListener(synthesize).onTheRecordChanged({ groundId: 'g-kitengela' });
    /* Changed for recording 19: the write is told whether people made the change, so only that stops a write under way. */
    /* Changed 27 December: and whether it is written whatever moved, so a write that waited may find it has nothing to do. */
    expect(synthesize).toHaveBeenCalledWith('g-kitengela', { peopleChangedIt: true, whateverMoved: false });
    expect(GroundworkEvents.RECORD_CHANGED).toBe('record.changed');
  });
  /* Fix plan 15, U1 (D-02-R14-01): the weekly report was built at 14:12, the 730 landed after it, and the weekly report kept overtime at 0. */
  /* Changed in fix round 26 (K, D-12-R25-06): every week kept is built again, the week now first (buildEveryWeek), not the week now alone. */
  it('and this week\'s weekly report is built again, from the targets as they stand now', async () => {
    const build = jest.fn(async () => null);
    await aListener(jest.fn(async () => undefined), build).onTheRecordChanged({ groundId: 'g-kitengela-week' });
    expect(build).toHaveBeenCalledWith('g-kitengela-week');
  });
  /* Fix plan 16, V1 (D-02-R16-01): on the D2U2 re-read the report's rewrite took minutes and failed, and the weekly report waited behind it. */
  it('the weekly report is built without waiting for the report\'s rewrite', async () => {
    const synthesize = jest.fn(() => new Promise<void>(() => undefined));
    const build = jest.fn(async () => null);
    void aListener(synthesize, build).onTheRecordChanged({ groundId: 'g-kitengela-slow' });
    for (let i = 0; i < 50 && !build.mock.calls.length; i++) await new Promise((r) => setImmediate(r));
    expect(build).toHaveBeenCalledWith('g-kitengela-slow');
  });
  it('a failed write is said in the log, never thrown at the reader', async () => {
    await expect(aListener(jest.fn(async () => { throw new Error('model slow'); })).onTheRecordChanged({ groundId: 'g-failed' })).resolves.toBeUndefined();
  });
});

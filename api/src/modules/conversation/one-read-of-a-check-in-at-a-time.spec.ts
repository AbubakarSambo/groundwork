import { aCheckIn } from './__fixtures__/a-check-in-with-a-stand-in-model';
import { oneReadAtATime } from './the-read-is-owed';

/**
 * ONE READ OF A CHECK-IN AT A TIME (20-day run, retest 12, D-12-R12-04).
 *
 * Mercy's S3-12 check-in was read twice twenty seconds apart, during a read of it again: two assessments of the same conversation, each
 * writing its record, so the second updated lines the first had already deleted ("recordEntry.update ... Record to update not found"). Two
 * locks held some paths in line and the close, a decline, set-up's save, the owed pass and the end card's read ran behind nothing.
 *
 * Every path now goes through the one read at a time (the-read-is-owed.ts, oneReadAtATime): a read asked for while another of the same
 * check-in runs waits for it, then runs once, reading the turns as they are then. None is dropped.
 */
const CHECK_IN = { id: 'ci1', participantId: 'p1', groundId: 'g1', sessionNumber: 12 };

function mercy() {
  const { service } = aCheckIn(['Thank you, Mercy.'], {}, { user: { firstName: 'Mercy', lastName: 'Wanjiku' } });
  const s = service as any;
  const order: string[] = [];
  const turns = ['her email'];
  const gates: (() => void)[] = [];
  const aRead = (name: string) => async () => {
    order.push(`start ${name}, reading ${turns.join(' and ')}`);
    await new Promise<void>((r) => gates.push(r));
    order.push(`end ${name}`);
  };
  s.assessAndThenReadNow = jest.fn(async (_c: any, how: any) => aRead(`the read (${how.howItEnded})`)());
  s.theAssessmentAtTheCloseNow = jest.fn(async () => { await aRead('the end card read')(); return null; });
  const settle = async () => { for (let i = 0; i < 20; i++) await new Promise((r) => setImmediate(r)); };
  const releaseTheOneRunning = async () => { gates.shift()?.(); await settle(); };
  return { s, order, turns, settle, releaseTheOneRunning };
}

describe("Mercy's check-in is read once at a time, whichever path asks", () => {
  it('the close, an answer taken after it, and the end card each wait for the read before them, and none is dropped', async () => {
    const { s, order, turns, settle, releaseTheOneRunning } = mercy();
    const theOpenRound = s.assessAndThenRead(CHECK_IN, { howItEnded: 'still open', closedAt: new Date() });
    await settle();
    turns.push('her second email');
    const theAnswerTaken = s.readWhatAFinishedSessionTook(CHECK_IN);
    const theEndCard = s.theAssessmentAtTheClose(CHECK_IN);
    await settle();
    /* Only the first is running while it runs. */
    expect(order).toEqual(['start the read (still open), reading her email']);

    await releaseTheOneRunning();
    expect(order).toEqual([
      'start the read (still open), reading her email',
      'end the read (still open)',
      'start the read (finished by the person), reading her email and her second email',
    ]);
    await releaseTheOneRunning();
    await releaseTheOneRunning();
    await Promise.all([theOpenRound, theAnswerTaken, theEndCard]);
    expect(order).toEqual([
      'start the read (still open), reading her email',
      'end the read (still open)',
      'start the read (finished by the person), reading her email and her second email',
      'end the read (finished by the person)',
      'start the end card read, reading her email and her second email',
      'end the end card read',
    ]);
  });

  it('a read that fails does not stop the next one', async () => {
    const order: string[] = [];
    const first = oneReadAtATime('ci-fails', async () => { order.push('first'); throw new Error('the model could not read the conversation'); });
    const second = oneReadAtATime('ci-fails', async () => { order.push('second'); return 'read'; });
    await expect(first).rejects.toThrow('the model could not read the conversation');
    await expect(second).resolves.toBe('read');
    expect(order).toEqual(['first', 'second']);
  });

  it('two check-ins are read side by side; only the same check-in waits', async () => {
    const order: string[] = [];
    let release!: () => void;
    const held = new Promise<void>((r) => { release = r; });
    const a = oneReadAtATime('ci-a', async () => { order.push('a starts'); await held; order.push('a ends'); });
    const b = oneReadAtATime('ci-b', async () => { order.push('b starts'); });
    await b;
    expect(order).toEqual(['a starts', 'b starts']);
    release();
    await a;
  });
});

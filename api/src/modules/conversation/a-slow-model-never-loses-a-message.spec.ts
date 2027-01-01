import { BadRequestException, ServiceUnavailableException } from '@nestjs/common';
import { ConversationService } from './conversation.service';
import { engineUnavailable } from './anthropic.service';
import { ALateAnswerIsSentWhenReady, AN_ANSWER_IS_LATE, THE_ANSWER_IS_LATE, THE_LATE_ANSWER_IS_TRIED_AFTER_MS } from './a-late-answer-is-sent-when-ready';

/**
 * A SLOW MODEL NEVER LOSES A MESSAGE (20-day run, fix round 5, F1: D-03-R4-03, D-18-R4-01).
 *
 * Ruth answered her check-in by email; the model ran out of time and nothing reached her. The one reply entry every door uses
 * (ConversationService.sendMessage) now turns a late model into one honest sentence, and asks for the turn to be answered as soon as the
 * model can, by the job that sends the answer the way she wrote.
 */
function aConversationWhoseModelIs(late: 'late' | 'refused', lastTurn: 'PERSON' | 'AI' = 'PERSON') {
  const s: any = Object.create(ConversationService.prototype);
  s.openRoundReads = new Map();
  const emitted: any[] = [];
  s.logger = { log: () => {}, warn: () => {}, error: () => {} };
  s.events = { emit: (name: string, payload: any) => emitted.push({ name, payload }) };
  s.readTheOpenRoundSoon = () => {};
  s.aSessionUnderway = async () => ({ id: 'ruth-1' });
  s.prisma = {
    checkIn: { update: async () => ({}), updateMany: async () => ({ count: 1 }) },
    conversationTurn: { findFirst: async () => ({ role: lastTurn }) },
  };
  /* The turn itself: kept, then the model fails (the inner call, which the real one makes after keeping her words). */
  const real = ConversationService.prototype.sendMessage;
  s.sendMessage = function (id: string, who: any, words: string, how: any = {}) {
    if (how.alreadyJoined) return Promise.reject(late === 'late' ? engineUnavailable(new Error('Gemini respond() timed out after 45s')) : new BadRequestException('This check-in is closed.'));
    return real.call(this, id, who, words, how);
  };
  return { s, emitted };
}

describe('a check-in turn the model was late for', () => {
  it('says plainly that the answer is late and will be sent, and asks for it to be answered as soon as the model can', async () => {
    const { s, emitted } = aConversationWhoseModelIs('late');
    const err = await s.sendMessage('ruth-1', 'u-ruth', 'The technician comes on Monday.', { door: 'email' }).catch((e: any) => e);
    expect(err).toBeInstanceOf(ServiceUnavailableException);
    console.log(`WHAT RUTH READS WHEN THE MODEL IS LATE\n${err.message}`);
    expect(err.message).toBe(THE_ANSWER_IS_LATE);
    expect(err.message).not.toMatch(/try again|send it again/i);
    expect(emitted).toEqual([{ name: AN_ANSWER_IS_LATE, payload: { checkInId: 'ruth-1' } }]);
  });

  it('promises nothing when her words were not kept, and any other failure passes through untouched', async () => {
    const notKept = aConversationWhoseModelIs('late', 'AI');
    const a = await notKept.s.sendMessage('ruth-1', 'u-ruth', 'Hello', {}).catch((e: any) => e);
    expect(a.message).not.toBe(THE_ANSWER_IS_LATE);
    expect(notKept.emitted).toEqual([]);

    const refused = aConversationWhoseModelIs('refused');
    const b = await refused.s.sendMessage('ruth-1', 'u-ruth', 'Hello', {}).catch((e: any) => e);
    expect(b).toBeInstanceOf(BadRequestException);
    expect(refused.emitted).toEqual([]);
  });
});

describe('the late answer is sent when ready', () => {
  const aMoment = () => new Promise((r) => setImmediate(r));
  const wait = async (ms: number) => { const until = Date.now() + ms; while (Date.now() < until) await aMoment(); };
  /** The job is loaded when it first runs, which a busy machine takes its time over, so its run is waited for and not guessed at. */
  const hasRun = async (job: jest.Mock, times: number) => { const until = Date.now() + 4_000; while (job.mock.calls.length < times && Date.now() < until) await aMoment(); };

  it('waits a little more than the minute the job needs, by default', () => {
    expect(new ALateAnswerIsSentWhenReady().afterMs).toBe(THE_LATE_ANSWER_IS_TRIED_AFTER_MS);
    expect(THE_LATE_ANSWER_IS_TRIED_AFTER_MS).toBeGreaterThan(60_000);
  });

  it('runs the job that answers words left without a reply once, for several late answers at once', async () => {
    const countOrphanedTurns = jest.fn(async () => undefined);
    const listener = new ALateAnswerIsSentWhenReady({ get: () => ({ countOrphanedTurns }) } as any);
    listener.afterMs = 20;
    listener.soon();
    listener.soon();
    listener.soon();
    expect(countOrphanedTurns).not.toHaveBeenCalled();
    await hasRun(countOrphanedTurns, 1);
    await wait(100);
    expect(countOrphanedTurns).toHaveBeenCalledTimes(1);
  });

  it('is asked again when the model is late again', async () => {
    const countOrphanedTurns = jest.fn(async () => undefined);
    const listener = new ALateAnswerIsSentWhenReady({ get: () => ({ countOrphanedTurns }) } as any);
    listener.afterMs = 10;
    listener.soon();
    await hasRun(countOrphanedTurns, 1);
    listener.soon();
    await hasRun(countOrphanedTurns, 2);
    expect(countOrphanedTurns).toHaveBeenCalledTimes(2);
  });
});

import { readFileSync } from 'fs';
import { join } from 'path';
import { GroundsCron } from './grounds.cron';
import { CheckInStatus } from '@prisma/client';

/**
 * THE CLOCK CLOSING A SESSION DOES WHAT A PERSON CLOSING IT DOES.
 *
 * The sweep decides which sessions are stale and nothing else. It used to write COMPLETED itself,
 * emit, close the round, and skip the record, the artifact, the usage event and the next session -
 * a second definition of "finished" that left the person who walked away with nothing and the next
 * round unable to complete. Pinned as source because the failure was a write existing here at all.
 */
const CODE = readFileSync(join(__dirname, 'grounds.cron.ts'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');

describe('the auto-close sweep', () => {
  it('writes no COMPLETED of its own and closes no round of its own', () => {
    /* Writes, not reads: the backstop still QUERIES for COMPLETED, which is fine. A `data:` block is a write. */
    const writes = [...CODE.matchAll(/status:\s*CheckInStatus\.COMPLETED/g)].filter((m) =>
      /\bdata:\s*\{/.test(CODE.slice(Math.max(0, m.index! - 200), m.index!)),
    );
    expect(writes).toHaveLength(0);
    /* The SWEEP closes no round. The backstop, a different job in the same file, repairs rounds that closed and were never recorded - that is its job. */
    const sweep = CODE.slice(CODE.indexOf('async autoCloseStaleCheckIns('), CODE.indexOf('async fireSessionClosingWarnings('));
    expect(sweep).not.toMatch(/recordRoundCompletion\(/);
  });

  it('hands each stale session to the conversation service', () => {
    const at = CODE.indexOf('async autoCloseStaleCheckIns(');
    const body = CODE.slice(at, CODE.indexOf('async fireSessionClosingWarnings('));
    expect(body).toMatch(/await this\.conversation\.closeByTheClock\(checkIn\.id\)/);
  });

  it('behaviourally: a session quiet for twelve hours is closed by the clock, one still talking is left alone', async () => {
    /* Changed 20 December 2026: the clock closes after twelve quiet hours once the day of the last word is over (whenAQuietSessionCloses, R5-11),
       so with the real clock a word thirteen hours ago could still be today and the test failed in the evening. It runs at ten in the morning. */
    jest.useFakeTimers({ now: new Date('2026-12-16T10:00:00Z'), doNotFake: ['nextTick', 'setImmediate', 'setTimeout', 'setInterval', 'queueMicrotask', 'clearTimeout', 'clearInterval', 'clearImmediate', 'performance'] });
    try {
      const twoDaysAgo = new Date(Date.now() - 49 * 3600 * 1000);
      const lastWord: Record<string, Date> = { stale: new Date(Date.now() - 13 * 3600 * 1000), fresh: new Date() };
      const prisma: any = {
        withAdvisoryLock: async (_k: number, fn: () => Promise<void>) => { await fn(); return true; },
        checkIn: {
          findMany: jest.fn(async () => [
            { id: 'stale', groundId: 'g', participantId: 'p1', sessionNumber: 1, startedAt: twoDaysAgo, createdAt: twoDaysAgo },
            { id: 'fresh', groundId: 'g', participantId: 'p2', sessionNumber: 1, startedAt: new Date(), createdAt: new Date() },
          ]),
          update: jest.fn(),
        },
        conversationTurn: { findFirst: jest.fn(async (q: any) => ({ createdAt: lastWord[q.where.checkInId], role: 'AI' })) },
      };
      const conversation: any = { closeByTheClock: jest.fn(async () => ({ status: 'completed', groundId: 'g' })) };
      const cron = new GroundsCron(prisma, {} as any, {} as any, { emit: jest.fn() } as any, {} as any, {} as any, conversation);
      await cron.autoCloseStaleCheckIns();
      expect(conversation.closeByTheClock).toHaveBeenCalledTimes(1);
      expect(conversation.closeByTheClock).toHaveBeenCalledWith('stale');
      expect(prisma.checkIn.update).not.toHaveBeenCalledWith(expect.objectContaining({ data: expect.objectContaining({ status: CheckInStatus.COMPLETED }) }));
    } finally {
      jest.useRealTimers();
    }
  });

  /*
   * R5-11 (Msingi round 5). Lerato's session 1 opened on 4 November. On 9 November she wrote on WhatsApp that
   * Kisumu was done, the model asked her a question about her job, and eleven seconds later the 48-hour age rule
   * closed it and told her phone "has closed, because it has been open for two days". The conversation decides
   * a check-in is over, not its age: a session the person is talking in stays open, and nothing tells her it closed.
   */
  it('a session opened two days ago stays open while the person is talking in it, and her phone is told nothing', async () => {
    const now = Date.now();
    const fiveDaysAgo = new Date(now - 118 * 3600 * 1000);
    const turns = [
      { role: 'AI', content: 'How did the Kisumu count go?', createdAt: fiveDaysAgo },
      { role: 'PERSON', content: 'Kisumu is done.', createdAt: new Date(now - 20_000) },
      { role: 'AI', content: 'Good. Which part of the count was yours, and who did the rest?', createdAt: new Date(now - 11_000) },
    ];
    const prisma: any = {
      withAdvisoryLock: async (_k: number, fn: () => Promise<void>) => { await fn(); return true; },
      platformSetting: { findUnique: jest.fn(async () => null) },
      checkIn: {
        findMany: jest.fn(async () => [{ id: 'lerato-1', groundId: 'g', participantId: 'lerato', sessionNumber: 1, startedAt: fiveDaysAgo, createdAt: fiveDaysAgo }]),
        update: jest.fn(),
      },
      conversationTurn: { findFirst: jest.fn(async () => [...turns].sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())[0]) },
      whatsAppSend: { findFirst: jest.fn(async () => ({ id: 'w1' })) },
    };
    const whatsapp: any = { sendFor: jest.fn(async () => ({ sent: true })) };
    const conversation: any = { closeByTheClock: jest.fn(async () => ({ status: 'completed', groundId: 'g' })) };
    const cron = new GroundsCron(prisma, {} as any, {} as any, { emit: jest.fn() } as any, {} as any, whatsapp, conversation);
    await cron.autoCloseStaleCheckIns();
    expect(conversation.closeByTheClock).not.toHaveBeenCalled();
    expect(whatsapp.sendFor).not.toHaveBeenCalled();
  });
});

import { GroundsCron, LEFT_WITHOUT_A_REPLY_FOR_MS, AN_ANSWER_TAKES_AT_MOST_MS } from './grounds.cron';
import { CheckInStatus, TurnRole } from '@prisma/client';

/**
 * NOBODY'S WORDS ARE LEFT WITHOUT A REPLY (Msingi round 6, R6-7).
 *
 * Changed from "the orphaned-turn counter": this sweep only logged an open session whose last word was the person's. It now answers it,
 * through the same reply path, on their own channel (the whole path is proved in conversation/a-reply-that-fails-keeps-the-words.spec.ts,
 * with the first model call timing out). Here: which sessions it answers, and which it leaves.
 */
const minutes = (n: number) => new Date(Date.now() - n * 60_000);

const cronWith = (lastTurnByCheckIn: Record<string, { role: TurnRole; createdAt: Date } | null>, thread: any = null) => {
  const sendMessage = jest.fn(async (id: string) => ({ reply: `The reply for ${id}.`, sessionComplete: false }));
  const sendFor = jest.fn(async () => ({ sent: true }));
  const prisma: any = {
    checkIn: { findMany: jest.fn(async () => Object.keys(lastTurnByCheckIn).map((id) => ({ id, participant: { userId: `u-${id}` }, ground: { simplerWords: false } }))) },
    conversationTurn: { findFirst: jest.fn(async ({ where }: any) => (lastTurnByCheckIn[where.checkInId] ? { ...lastTurnByCheckIn[where.checkInId], content: 'their words' } : null)) },
    whatsAppThread: { findFirst: jest.fn(async () => thread) },
  };
  const cron = new GroundsCron(prisma, {} as any, {} as any, { emit: jest.fn() } as any, {} as any, { sendFor } as any, { sendMessage } as any);
  (cron as any).logger = { warn: jest.fn(), log: jest.fn(), error: jest.fn(), debug: jest.fn() };
  return { cron, prisma, sendMessage, sendFor };
};

describe('words left without a reply', () => {
  /* CHANGED in channels month, run 8: the wait is a minute, not five, so the recent one is thirty seconds old. */
  it('answers an open session whose last turn is the person\'s and waited more than a minute, and leaves the others', async () => {
    const { cron, sendMessage } = cronWith({
      hanging: { role: TurnRole.PERSON, createdAt: minutes(30) },
      answered: { role: TurnRole.AI, createdAt: minutes(30) },
      recent: { role: TurnRole.PERSON, createdAt: minutes(0.5) },
    });
    expect(await cron.answerTheTurnsLeftWithoutAReply()).toEqual({ answered: ['hanging'], stillWaiting: [] });
    expect(sendMessage).toHaveBeenCalledWith('hanging', 'u-hanging', 'their words', { door: 'web', theirTurnLeftWithoutAReply: true });
  });

  it('sends the reply to their phone when their WhatsApp thread is on that check-in', async () => {
    const { cron, sendFor } = cronWith({ hanging: { role: TurnRole.PERSON, createdAt: minutes(30) } }, { organizationId: 'org1', phone: '+254700000001' });
    await cron.answerTheTurnsLeftWithoutAReply();
    expect(sendFor).toHaveBeenCalledWith('org1', '+254700000001', 'The reply for hanging.', { checkInId: 'hanging', kind: 'reply' });
  });

  it('a reply that fails again is left for the next sweep', async () => {
    const { cron, sendMessage } = cronWith({ hanging: { role: TurnRole.PERSON, createdAt: minutes(30) } });
    sendMessage.mockRejectedValueOnce(new Error('Gemini respond() timed out after 45s'));
    expect(await cron.answerTheTurnsLeftWithoutAReply()).toEqual({ answered: [], stillWaiting: ['hanging'] });
  });

  it('only looks at open sessions with a person\'s turn older than a minute and younger than a day', async () => {
    const { cron, prisma } = cronWith({});
    const now = new Date();
    await cron.answerTheTurnsLeftWithoutAReply(now);
    const where = prisma.checkIn.findMany.mock.calls[0][0].where;
    expect(where.status).toBe(CheckInStatus.IN_PROGRESS);
    expect(where.turns.some.role).toBe(TurnRole.PERSON);
    expect(where.turns.some.createdAt.lt.getTime()).toBe(now.getTime() - LEFT_WITHOUT_A_REPLY_FOR_MS);
    /* And none whose answer is being worked on, on any copy, unless that has run past the longest an answer takes. */
    expect(where.OR).toEqual([{ answeringSince: null }, { answeringSince: { lt: new Date(now.getTime() - AN_ANSWER_TAKES_AT_MOST_MS) } }]);
  });
});

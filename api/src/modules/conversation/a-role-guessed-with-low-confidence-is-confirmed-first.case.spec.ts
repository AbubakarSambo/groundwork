import { ConversationService } from './conversation.service';

/**
 * A ROLE GUESSED WITH LOW CONFIDENCE IS CONFIRMED BEFORE IT IS USED (decision 57, item 5).
 *
 * `roleConfirmationBlockFor` is the piece that reaches the model's own prompt: below the
 * not yet confirmed, it tells the model to ask the plain-words question once in this check-in, behind anything they just said -
 * unless it was already asked, in any check-in of theirs (once, ever: Msingi R5-12, 6 December 2026).
 */
const svc = (over: { confirmedAt?: Date | null; recentlyAskedAtSession?: number | null; kindOfWork?: string | null } = {}) => {
  const s = Object.create(ConversationService.prototype) as any;
  s.prisma = {
    groundParticipant: {
      findUnique: async () => ({ detectedFunctionConfirmedAt: over.confirmedAt ?? null, ground: { kindOfWork: over.kindOfWork ?? null } }),
    },
    conversationTurn: {
      findFirst: async () =>
        over.recentlyAskedAtSession == null ? null : { checkIn: { sessionNumber: over.recentlyAskedAtSession } },
    },
  };
  return s as ConversationService;
};

describe('roleConfirmationBlockFor', () => {
  it('asks, in decision 57\'s own plain words, when the read is below the threshold and unconfirmed', async () => {
    const s = svc();
    const block = await (s as any).roleConfirmationBlockFor('p1', 'SALES', 0.4, 3);
    expect(block).toContain('From what you have told me, most of your work is selling. Is that right? If not, tell me in your own words what you do.');
  });

  it('where the one call hears the check-in, asks what their job is, and puts no guess to them', async () => {
    const block = await (svc() as any).roleConfirmationBlockFor('p1', 'OPS', 0.4, 3, true);
    expect(block).toContain('What is your job here, in your own words?');
    expect(block).not.toMatch(/most of your work|Is that right/);
  });

  it('adds nothing when there is no guessed function at all', async () => {
    const s = svc();
    expect(await (s as any).roleConfirmationBlockFor('p1', null, 0, 3)).toBe('');
  });

  it('adds nothing once it has already been confirmed', async () => {
    const s = svc({ confirmedAt: new Date() });
    expect(await (s as any).roleConfirmationBlockFor('p1', 'SALES', 0.4, 3)).toBe('');
  });

  /* Round 3, group 13 (R100): the 0.5 threshold is gone. Any read nobody has confirmed is asked about once, however sure the read is;
     only a read the check-in's own kind of work agrees with counts as confirmed (Hafsah, 16 October 2026). */
  it('asks about a confident read nobody has confirmed too, since the threshold is gone', async () => {
    const s = svc();
    expect(await (s as any).roleConfirmationBlockFor('p1', 'SALES', 0.6, 3)).toContain('From what you have told me, most of your work is selling.');
  });

  it('adds nothing when the check-in\'s kind of work already agrees with the read', async () => {
    const s = svc({ kindOfWork: 'sales team' });
    expect(await (s as any).roleConfirmationBlockFor('p1', 'SALES', 0.6, 3)).toBe('');
  });

  it('asked once, not every check-in: says nothing again after an unclear answer', async () => {
    const s = svc({ recentlyAskedAtSession: 2 });
    expect(await (s as any).roleConfirmationBlockFor('p1', 'SALES', 0.4, 3)).toBe('');
  });

  /* Was "asks again once the cooldown has passed". The cooldown is gone (Msingi R5-12: Lerato was asked about her role four times):
     once asked, the question is never put to the same person again, however many check-ins later. */
  it('never asks again, however many check-ins later', async () => {
    const s = svc({ recentlyAskedAtSession: 1 });
    expect(await (s as any).roleConfirmationBlockFor('p1', 'SALES', 0.4, 9)).toBe('');
  });

  it('is not asked of somebody already asked about their job in an earlier check-in', async () => {
    const s = svc() as any;
    /* Round 8: the job question is looked for in their first check-in only, one check-in's turns, like every turn this service loads. */
    s.prisma.checkIn = { ...(s.prisma.checkIn ?? {}), findFirst: async () => ({ id: 'c-first' }) };
    s.prisma.conversationTurn.findMany = async (q: any) => (q?.where?.checkInId === 'c-first' ? [{ content: 'What is your job day to day, and what are you responsible for?' }] : []);
    expect(await s.roleConfirmationBlockFor('p1', 'SALES', 0.4, 2)).toBe('');
  });
});

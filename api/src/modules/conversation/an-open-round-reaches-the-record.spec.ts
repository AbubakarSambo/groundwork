import { ConversationService } from './conversation.service';

/* D-360W, D-04-05: what is said in a round still open reaches the record once its person goes quiet, by the one path every close uses. */
describe('an open round reaches the record while it is open', () => {
  const service = (status: string, turns: { id: string; content: string }[]) => {
    const prisma: any = {
      checkIn: { findUnique: jest.fn(async ({ select }: any) => (select?.sessionReport ? { sessionReport: null } : { id: 'ci-1', status, participantId: 'p-1', groundId: 'g-1', sessionNumber: 2, isSetup: false, isSelfCorrection: false })) },
      conversationTurn: { findMany: jest.fn(async () => turns.map((t) => ({ ...t, role: 'PERSON', createdAt: new Date() }))) },
    };
    const s: any = new ConversationService(prisma, {} as any, {} as any, {} as any, {} as any, {} as any, {} as any, {} as any, {} as any, { get: () => '' } as any);
    s.assessAndThenReadNow = jest.fn(async () => undefined);
    return s;
  };

  it('reads what Halima said in her open round as "still open"', async () => {
    const s = service('IN_PROGRESS', [{ id: 't1', content: 'We moved 19 containers this week.' }]);
    expect(await s.readTheOpenRound('ci-1')).toBe(true);
    expect(s.assessAndThenReadNow).toHaveBeenCalledWith(expect.objectContaining({ id: 'ci-1' }), expect.objectContaining({ howItEnded: 'still open' }));
  });

  it('leaves a finished session to its close, and an open round with nothing said', async () => {
    const done = service('COMPLETED', [{ id: 't1', content: 'Done.' }]);
    expect(await done.readTheOpenRound('ci-1')).toBe(false);
    const quiet = service('IN_PROGRESS', []);
    expect(await quiet.readTheOpenRound('ci-1')).toBe(false);
    expect(done.assessAndThenReadNow).not.toHaveBeenCalled();
    expect(quiet.assessAndThenReadNow).not.toHaveBeenCalled();
  });
});

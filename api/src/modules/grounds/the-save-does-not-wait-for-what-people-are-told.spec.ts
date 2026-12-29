/**
 * THE SAVE DOES NOT WAIT FOR WHAT PEOPLE ARE TOLD (D25-7). Opening the confirmation link sat on a loading screen while a model wrote the line
 * that tells invited people what the check-in is for. That line is now written beside the save, and an invitation that needs it waits for
 * that one write: it says the line, and the model is asked once.
 */
import { theTellingInForce, whileItIsWritten } from './the-telling-in-force';

describe('what people are told, while it is being written', () => {
  const told = 'This check-in follows where each IDEC application stands with the ministries.';

  function aGround() {
    const row: any = { toldToParticipants: null, brief: 'Track IDEC applications.', scenario: 'NEW_PROJECT', startedFrom: null };
    const prisma: any = {
      ground: {
        findUnique: jest.fn(async () => ({ ...row })),
        updateMany: jest.fn(async ({ data }: any) => { Object.assign(row, data); return { count: 1 }; }),
      },
      groundParticipant: { findMany: jest.fn(async () => []) },
    };
    return { row, prisma };
  }

  it('an invitation read while the line is written waits for it and says it, and the model is not asked again', async () => {
    const { row, prisma } = aGround();
    const anthropic = { respond: jest.fn(async () => 'a second telling') };
    let finish!: () => void;
    const writing = new Promise<void>((r) => { finish = () => { row.toldToParticipants = told; r(); }; });
    void whileItIsWritten('g-1', writing);

    let read: string | null | undefined;
    const reading = theTellingInForce(prisma, anthropic, 'g-1').then((t) => { read = t; });
    await new Promise((r) => setTimeout(r, 20));
    expect(read).toBeUndefined();

    finish();
    await reading;
    expect(read).toBe(told);
    expect(anthropic.respond).not.toHaveBeenCalled();
  });

  it('a write that fails still lets the invitation go, and it writes the line itself as before', async () => {
    const { prisma } = aGround();
    const anthropic = { respond: jest.fn(async () => told) };
    await whileItIsWritten('g-2', Promise.reject(new Error('the model was busy'))).catch(() => undefined);
    await theTellingInForce(prisma, anthropic, 'g-2');
    expect(anthropic.respond).toHaveBeenCalledTimes(1);
  });

  it('nothing being written is not waited for', async () => {
    const { row, prisma } = aGround();
    row.toldToParticipants = told;
    const anthropic = { respond: jest.fn(async () => 'unused') };
    await expect(theTellingInForce(prisma, anthropic, 'g-3')).resolves.toBe(told);
    expect(anthropic.respond).not.toHaveBeenCalled();
  });
});

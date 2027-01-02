import { IS_THERE_ANYTHING_ELSE } from './one-call-hears-the-check-in';
import { aCheckIn } from './__fixtures__/a-check-in-with-a-stand-in-model';
import { saysWhatAnUntoldGoalWithholds, withoutWhatAnUntoldGoalWithholds } from './an-untold-goals-number-is-not-said';

/**
 * DECISION 56, ITEM 2, SECOND LAYER: the reply guard that catches a number or a "goal has been set"
 * sentence that should never have reached a person their lead has not told yet.
 */
const untold = [{ text: 'Hit 40 stock counts by Friday', target: '40' }];

describe('saysWhatAnUntoldGoalWithholds', () => {
  it('is false for an ordinary reply about the work, in figures', () => {
    expect(saysWhatAnUntoldGoalWithholds('How are the stock counts going this week?', untold)).toBe(false);
  });

  it('catches the goal\'s own number stated in figures', () => {
    expect(saysWhatAnUntoldGoalWithholds('Your lead is looking for 40 of them.', untold)).toBe(true);
  });

  it('catches the target field even when the wording differs from the goal text', () => {
    expect(saysWhatAnUntoldGoalWithholds('There is a number to hit here: 40.', untold)).toBe(true);
  });

  it('catches a sentence that says a goal or target has been set, with no number at all', () => {
    expect(saysWhatAnUntoldGoalWithholds('Your lead has set a goal for this.', untold)).toBe(true);
    expect(saysWhatAnUntoldGoalWithholds('You have a target set for the stock counts.', untold)).toBe(true);
  });

  it('does not fire on an unrelated number the person raises themselves', () => {
    expect(saysWhatAnUntoldGoalWithholds('I counted 12 pallets yesterday.', untold)).toBe(false);
  });

  it('is false with nothing untold on this check-in', () => {
    expect(saysWhatAnUntoldGoalWithholds('The target is 40.', [])).toBe(false);
  });

  it('a short number like a session count is not treated as the target by accident', () => {
    expect(saysWhatAnUntoldGoalWithholds('This is session 4 of 8.', untold)).toBe(false);
  });
});

/* When the second try named it too, the first was sent (1 January 2027). Read through the real sendMessage, on the conversation people are in. */
describe('a goal their lead has not told them about is never sent', () => {
  const PRISMA = (goals: () => Promise<any[]>) => ({ findMany: jest.fn((q: any) => (q?.where?.awareness === 'NOT_TOLD' ? goals() : Promise.resolve([]))) });
  const notTold = async () => [{ participantId: 'p1', text: 'Hit 40 stock counts by Friday', target: '40', authoredBy: 'LEAD', awareness: 'NOT_TOLD' }];
  const sent = async (replies: string[], goals: () => Promise<any[]>) => {
    const it = aCheckIn(replies);
    (it.service as any).prisma.personObjective = PRISMA(goals);
    return it.service.sendMessage('ci1', 'user-1', 'I did the counts at the two smaller shops.') as Promise<any>;
  };

  it('when every try names it, that sentence comes out and the question stands', async () => {
    const out = await sent(['Your lead has set a goal of 40. Which shop is next?'], notTold);
    expect(out.reply).toContain('Which shop is next?');
    expect(out.reply).not.toMatch(/40|goal/);
  });

  it('when nothing else is left of any try, a plain question is asked and the check-in stays open', async () => {
    const out = await sent(['How will you get to 40 by Friday?'], notTold);
    expect(out).toMatchObject({ reply: IS_THERE_ANYTHING_ELSE, sessionComplete: false });
  });

  it('a read that fails once is tried again, and the reply goes', async () => {
    let n = 0;
    const out = await sent(['Which shop is next?'], async () => { n += 1; if (n === 1) throw new Error('no connection was free'); return notTold(); });
    expect(out.reply).toBe('Which shop is next?');
  });

  it('when the goals cannot be read, nothing is sent', async () => {
    await expect(sent(['How will you get to 40 by Friday?'], () => Promise.reject(new Error('the database is away')))).rejects.toThrow('the database is away');
  });

  it('where what is left still says it, none of it is sent', () => {
    expect(withoutWhatAnUntoldGoalWithholds('How are the counts going?', untold)).toEqual({ text: 'How are the counts going?', cut: [] });
    expect(withoutWhatAnUntoldGoalWithholds('You need 40. How are the counts going?', untold)).toEqual({ text: 'How are the counts going?', cut: [expect.stringContaining('40')] });
  });
});

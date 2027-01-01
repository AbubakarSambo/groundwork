import { ConversationService } from './conversation.service';
import { leanIsOnForThisProcess } from './the-lean-conversation';
import { HERS_TO_DRAW } from './a-verdict-is-not-a-question';
import { IT_NAMED_THE_UNTOLD_NUMBER } from './an-untold-goals-number-is-not-said';
import { SAY_THE_DATE } from './a-period-is-not-a-day';
import { A_STANDING_IS_NOT_A_TARGET } from './where-you-are-is-not-what-you-aim-at';
import { THEY_CORRECTED_YOU } from './asked-twice-and-told-no-twice';
import { ASK_ONE_THING } from './a-turn-asks-one-thing';
import { askedOnceMoreBecause } from './nobody-is-left-looking-at-a-paragraph';

/**
 * HAFSAH, 14 OCTOBER 2026 (fix list, item 4): "Don't change the live conversation until she's read the transcripts and said yes." The lean
 * version exists only for replays on this computer. This file was lost in a merge with the client's half of it, and Halima's opening with them.
 */
const LOCAL = { GW_LEAN_CONVERSATION: '1', NODE_ENV: 'development', DATABASE_URL: 'postgresql://nobody@localhost:5432/gw_sweep_lean' };

describe('the lean conversation is never on where people are', () => {
  it('is on only with the switch, in development, against a local test database, and is off in this test run', () => {
    expect(leanIsOnForThisProcess(LOCAL as any)).toBe(true);
    for (const not of [{ GW_LEAN_CONVERSATION: undefined }, { NODE_ENV: 'production' }, { DATABASE_URL: 'postgresql://user@db.example.internal:5432/railway' }, { DATABASE_URL: 'postgresql://nobody@localhost:5432/groundwork' }]) {
      expect(leanIsOnForThisProcess({ ...LOCAL, ...not } as any)).toBe(false);
    }
    expect(leanIsOnForThisProcess()).toBe(false);
  });
});

describe('a second try the lean conversation does not make', () => {
  const before = Object.fromEntries(Object.keys(LOCAL).map((k) => [k, process.env[k]]));
  beforeEach(() => { Object.assign(process.env, LOCAL); });
  afterEach(() => { for (const [k, v] of Object.entries(before)) if (v === undefined) delete process.env[k]; else process.env[k] = v; });
  const service = () => {
    const s: any = Object.create(ConversationService.prototype);
    s.logger = { log: jest.fn(), warn: jest.fn() };
    s.anthropic = { respond: jest.fn(async () => "Hello, good to see you. What's on your mind today?") };
    return s;
  };

  it('Halima reads the opening about her batches: an opening a little long is never swapped for one written with no instructions', async () => {
    const s = service();
    const opening = `Kanem Cement Batch 7 and Batch 8, Kanem Fertilizer Batch 2, and the letters for the Group President's office are the federal requests open right now, and each one of them has papers that say where it stands and what it is waiting for today at each of the offices. Do you have the letters or approvals for any of those, as a photo, a file, a voice note or a forwarded message?`;
    expect(await s.theOpenerIsHeldToTheSameBar('ci-1', 'THE WORK', '<<BEGIN_CHECK_IN>>', opening)).toBe(opening);
    expect(s.logger.warn).toHaveBeenCalledWith(expect.stringMatching(/the opener \d+ words/));
    expect(s.anthropic.respond).not.toHaveBeenCalled();
  });

  it('is not sent for style, and one that guards a hard limit goes with the whole prompt', async () => {
    const s = service();
    expect(await s.aSecondTry('ci-1', 'THE WORK', ASK_ONE_THING, [])).toBe('');
    expect(s.anthropic.respond).not.toHaveBeenCalled();
    for (const kept of [HERS_TO_DRAW, IT_NAMED_THE_UNTOLD_NUMBER, THEY_CORRECTED_YOU, SAY_THE_DATE('end of year', 'Thursday 31 December'), A_STANDING_IS_NOT_A_TARGET(4, 6), askedOnceMoreBecause([], { mayClose: false })]) {
      await s.aSecondTry('ci-1', 'THE WORK', kept, []);
      expect(s.anthropic.respond).toHaveBeenLastCalledWith(`THE WORK\n\n${kept}`, []);
    }
  });
});

import { ConversationService } from './conversation.service';
import { theNewConversationIsFor, theNewConversationIsForSomebody } from './the-lean-conversation';
import { HERS_TO_DRAW } from './a-verdict-is-not-a-question';
import { IT_NAMED_THE_UNTOLD_NUMBER } from './an-untold-goals-number-is-not-said';
import { SAY_THE_DATE } from './a-period-is-not-a-day';
import { A_STANDING_IS_NOT_A_TARGET } from './where-you-are-is-not-what-you-aim-at';
import { THEY_CORRECTED_YOU } from './asked-twice-and-told-no-twice';
import { ASK_ONE_THING } from './a-turn-asks-one-thing';
import { askedOnceMoreBecause } from './nobody-is-left-looking-at-a-paragraph';

/**
 * HAFSAH, 14 OCTOBER 2026 (fix list, item 4): "Don't change the live conversation until she's read the transcripts and said yes." Until then the
 * setting is not set where people are, and with it not set nobody gets it. It used to need a test database and NODE_ENV too, so it could not be
 * tried with a few people first; now it names them (2 January 2027).
 */
const ON = { NEW_CONVERSATION_FOR: 'everyone' };

describe('who gets the new conversation', () => {
  const is = (organizationId: string | null, setting?: string) => theNewConversationIsFor(organizationId, { NEW_CONVERSATION_FOR: setting } as any);

  it('nobody, where the setting is not set, as in this test run', () => {
    expect(process.env.NEW_CONVERSATION_FOR).toBeUndefined();
    expect(theNewConversationIsFor('org-halden')).toBe(false);
    for (const empty of [undefined, '', ' ', ',']) {
      expect(is('org-halden', empty)).toBe(false);
      expect(theNewConversationIsForSomebody({ NEW_CONVERSATION_FOR: empty } as any)).toBe(false);
    }
  });

  it('only the organisations it names, whole, and never by any other word or setting', () => {
    expect(is('org-halden', 'org-kanem, org-halden')).toBe(true);
    expect(is('org-halden-2', 'org-kanem, org-halden')).toBe(false);
    expect(is(null, 'org-halden')).toBe(false);
    for (const wrong of ['1', 'true', 'all', 'everyone, org-kanem']) expect(is('org-halden', wrong)).toBe(false);
    expect(theNewConversationIsFor('org-halden', { GW_LEAN_CONVERSATION: '1', NODE_ENV: 'development', DATABASE_URL: 'postgresql://localhost/gw_sweep_lean' } as any)).toBe(false);
  });

  it('everyone, where it says everyone', () => {
    expect(is('org-halden', 'everyone')).toBe(true);
  });
});

describe('a second try the lean conversation does not make', () => {
  const before = Object.fromEntries(Object.keys(ON).map((k) => [k, process.env[k]]));
  beforeEach(() => { Object.assign(process.env, ON); });
  afterEach(() => { for (const [k, v] of Object.entries(before)) if (v === undefined) delete process.env[k]; else process.env[k] = v; });
  const service = () => {
    const s: any = Object.create(ConversationService.prototype);
    s.logger = { log: jest.fn(), warn: jest.fn() };
    s.anthropic = { respond: jest.fn(async () => "Hello, good to see you. What's on your mind today?") };
    s.prisma = { checkIn: { findUnique: jest.fn(async () => null) } };
    return s;
  };

  it('Halima reads the opening about her batches: an opening a little long is never swapped for one written with no instructions', async () => {
    const s = service();
    const opening = `Kanem Cement Batch 7 and Batch 8, Kanem Fertilizer Batch 2, and the letters for the Group President's office are the federal requests open right now, and each one of them has papers that say where it stands and what it is waiting for today at each of the offices. Do you have the letters or approvals for any of those, as a photo, a file, a voice note or a forwarded message?`;
    expect(await s.theOpenerIsHeldToTheSameBar('ci-1', 'THE WORK', '<<BEGIN_CHECK_IN>>', opening, true)).toBe(opening);
    expect(s.logger.warn).toHaveBeenCalledWith(expect.stringMatching(/the opener \d+ words/));
    expect(s.anthropic.respond).not.toHaveBeenCalled();
  });

  it('is not sent for style, and one that guards a hard limit goes with the whole prompt', async () => {
    const s = service();
    expect(s.theOneCallKeeps(ASK_ONE_THING)).toBe(false);
    for (const kept of [HERS_TO_DRAW, IT_NAMED_THE_UNTOLD_NUMBER, THEY_CORRECTED_YOU, SAY_THE_DATE('end of year', 'Thursday 31 December'), A_STANDING_IS_NOT_A_TARGET(4, 6), askedOnceMoreBecause([], { mayClose: false })]) {
      expect(s.theOneCallKeeps(kept)).toBe(true);
      await s.aSecondTry('ci-1', 'THE WORK', kept, []);
      expect(s.anthropic.respond).toHaveBeenLastCalledWith(`THE WORK\n\n${kept}`, []);
    }
  });
});

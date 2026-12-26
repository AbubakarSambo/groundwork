import { EntryService } from './entry.service';

/**
 * REVIEWER, 14 OCTOBER 2026. Grace's first check-in, inside set-up, ignored "finish", answered "I have to go" with "You have to
 * go. Before you do...", said "The owner of Kilele Hotel paid for 40 units today." back to her, and asked about her job twice.
 * The guard is driven here with the model's reply given, and what Grace reads is checked.
 */
function guard(modelSays: string) {
  const svc = Object.create(EntryService.prototype) as any;
  svc.anthropic = { respond: jest.fn(async () => modelSays) };
  svc.logger = { log: jest.fn(), warn: jest.fn(), error: jest.fn() };
  /* Changed 17 December 2026 (D-341W): saying they are done ends their own check-in (chat, endedByThem), and no longer the set-up's
     conversation, which shares the guard; their check-in is driven here as chat drives it. */
  return async (messages: { role: 'user' | 'assistant'; content: string }[]) => svc.endedByThem(await svc.guardedReplyWithClose('system', messages), messages);
}

/* D-341W: Achieng's "That's all, no targets." in her set-up of the Friday word closed it on her first message, under the check-in's
   "That's all for today. Below is what I wrote down from your answers." with nothing below. Setup is ended by the model, not a word. */
it('a set-up is not closed by "That\'s all, no targets.", and never says "Below is what I wrote down"', async () => {
  const svc = Object.create(EntryService.prototype) as any;
  svc.anthropic = { respond: jest.fn(async () => 'You want me to ask Musa, Wairimu and Hamid every Friday, “What got in your way this week?”, with no targets. Is anything wrong?') };
  svc.logger = { log: jest.fn(), warn: jest.fn(), error: jest.fn() };
  const r = await svc.guardedReplyWithClose('system', [{ role: 'user', content: 'D2W2 Friday word. Every Friday just ask Musa, Wairimu and Hamid one thing: "What got in your way this week?" That\'s all, no targets.' }]);
  expect(r.closed).toBe(false);
  expect(r.reply).not.toMatch(/Below is what I wrote down|That’s all for today/);
});

describe('the first check-in inside set-up keeps the check-in’s rules', () => {
  it('"I have to go" closes it, with nothing more asked and their leaving not said back', async () => {
    const r = await guard('You have to go. Before you do, what is the one thing you want me to know about Kilele?')([
      { role: 'assistant', content: 'What moved on Kilele Hotel today?' },
      { role: 'user', content: 'The owner of Kilele Hotel paid for 40 units today.' },
      { role: 'assistant', content: 'What comes next for Bahari Cafe?' },
      { role: 'user', content: 'I have to go.' },
    ]);
    expect(r.closed).toBe(true);
    expect(r.reply).not.toMatch(/You have to go|Before you do|one thing you want me to know/);
  });

  it('"finish" closes it too', async () => {
    const r = await guard('Thanks. What else happened today?')([
      { role: 'assistant', content: 'What moved today?' }, { role: 'user', content: 'Kevin closed Bahari Cafe.' },
      { role: 'assistant', content: 'What comes next?' }, { role: 'user', content: 'finish' },
    ]);
    expect(r.closed).toBe(true);
  });

  /*
   * CHANGED 4 November 2026 (fix plan, release batch 1, group 5). These two pinned word matchers that cut a reply after the model wrote it
   * (their own sentence said back, the job question asked again). Setup's leads in round 39 still said it asked the same things over and
   * over; the matchers are removed from the setup path and the conversation is told what it knows instead. What it is told is checked.
   */
  it('their own sentence is not handed back: the conversation is told so, and nothing cuts the reply afterwards', async () => {
    const { OPEN_WITH_SOMETHING_THEY_DO_NOT_ALREADY_HAVE } = require('../conversation/prompt-library');
    expect(OPEN_WITH_SOMETHING_THEY_DO_NOT_ALREADY_HAVE).toMatch(/NEVER OPEN BY SAYING THEIR OWN ANSWER BACK TO THEM/);
    const r = await guard('What shows the payment came in?')([
      { role: 'assistant', content: 'What moved on Kilele Hotel today?' },
      { role: 'user', content: 'The owner of Kilele Hotel paid for 40 units today.' },
    ]);
    expect(r.reply).toBe('What shows the payment came in?');
  });
});

import type { anInboundHarness as TheHarness } from './a-whatsapp-inbound-harness';
import { LOOKING_THROUGH_THE_RECORD, A_HOLDING_LINE_AFTER_MS } from '../assistant/the-holding-line';

/* The holding line keeps the clock it loaded with (the-holding-line.ts), so the door is loaded after fake timers are on. */
let anInboundHarness: typeof TheHarness;
beforeEach(() => {
  jest.useFakeTimers();
  jest.isolateModules(() => { ({ anInboundHarness } = require('./a-whatsapp-inbound-harness')); });
});

/**
 * "GIVE ME A MOMENT." WHEN THE ANSWER IS NOT READY IN A FEW SECONDS (channels month, run 7, R7-1). Amani asked for a check-in to be set up
 * at 16:01 and read nothing for four minutes: the line had been said to him at 11:30, and it was said once a day. Now the clock starts when
 * his message comes in, and the line goes only if nothing has been said back by then; every time, and never after the answer.
 */
describe('on WhatsApp, a slow answer is preceded by "Give me a moment."', () => {
  afterEach(() => jest.useRealTimers());
  const anAnswerAfter = (ms: number, body: string) => () => new Promise((r) => setTimeout(() => r({ blocks: [{ type: 'text', body }] }), ms));
  const amani = () => anInboundHarness({ who: { personId: 'p-amani', userId: 'u-amani' } });
  const writes = async (h: ReturnType<typeof amani>, words: string, takes: number) => {
    const done = h.service.handle('org-1', h.message(words), 'ours');
    await jest.advanceTimersByTimeAsync(takes + 1);
    await done;
  };

  it('a slow set-up reply gets it first, and so does the second one the same day', async () => {
    const h = amani();
    h.assistant.respond
      .mockImplementationOnce(anAnswerAfter(40_000, 'Who should be in it?'))
      .mockImplementationOnce(anAnswerAfter(40_000, 'I will set it up for Juma, Wanjiru and Otieno. Shall I send the invitations?'));
    await writes(h, 'Set up a check-in for my drivers.', 40_000);
    await writes(h, 'Juma, Wanjiru and Otieno.', 40_000);
    console.log(`ON WHATSAPP AMANI READS\n${h.said.join('\n')}`);
    expect(h.said).toEqual([
      LOOKING_THROUGH_THE_RECORD, 'Who should be in it?',
      LOOKING_THROUGH_THE_RECORD, 'I will set it up for Juma, Wanjiru and Otieno. Shall I send the invitations?',
    ]);
  });

  it('an answer ready within a few seconds comes alone, and nothing is said after it', async () => {
    const h = amani();
    h.assistant.respond.mockImplementationOnce(anAnswerAfter(A_HOLDING_LINE_AFTER_MS - 2_000, 'Nothing is due this week.'));
    await writes(h, 'What is due?', A_HOLDING_LINE_AFTER_MS - 2_000);
    await jest.advanceTimersByTimeAsync(30_000);
    expect(h.said).toEqual(['Nothing is due this week.']);
  });

  /* Changed 19 December 2026 (demo run, issue 14): it went at six seconds while WhatsApp's "typing…" was still showing, so nearly every
     reply had it, and a second line at a minute. It now goes once, when "typing…" has gone (Meta keeps it up for 25 seconds). */
  it('it goes when WhatsApp\'s "typing…" has gone, at 25 seconds, so a reply of twenty seconds comes alone', async () => {
    expect(A_HOLDING_LINE_AFTER_MS).toBe(25_000);
    const h = amani();
    h.assistant.respond.mockImplementationOnce(anAnswerAfter(20_000, 'Nothing is due this week.'));
    await writes(h, 'What is due?', 20_000);
    expect(h.said).toEqual(['Nothing is due this week.']);
  });

  it('an answer that takes over a minute gets the one line, and nothing more before or after the answer', async () => {
    const h = amani();
    h.assistant.respond.mockImplementationOnce(anAnswerAfter(165_000, 'You are the chief executive and head of Operations. Which of these are you approving it as?'));
    await writes(h, 'Then it comes to me.', 165_000);
    await jest.advanceTimersByTimeAsync(120_000);
    console.log(`ON WHATSAPP WANJIRU READS\n${h.said.join('\n')}`);
    expect(h.said).toEqual([LOOKING_THROUGH_THE_RECORD, 'You are the chief executive and head of Operations. Which of these are you approving it as?']);
  });
});

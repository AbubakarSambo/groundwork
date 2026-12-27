import { ServiceUnavailableException } from '@nestjs/common';
import { anInboundHarness } from './a-whatsapp-inbound-harness';
import { THE_OPENER_IS_SLOW } from '../conversation/a-failed-open-says-the-right-thing-to-each-reader';
import { THE_FIRST_QUESTION_NEVER_CAME } from '../public-api/whatsapp-for-an-organisation.service';

/**
 * A MESSAGE SENT WHILE THE FIRST QUESTION IS BEING WRITTEN WAITS FOR IT (20-day run, retest 2, D-03-R2-01). Ruth wrote "Hi", then her full
 * answer about the fridge logs, while the model was slow to write her first question. She was told twice to "Press Try again", which WhatsApp
 * has no button for, her answer was never kept, and her later "Yes, carry on" became the answer to the first question. Now the phone waits for
 * the first question, her answer is kept and answered after it, and nothing she reads asks her to press anything.
 */
const ANSWER = 'All three clinics log fridge temperatures twice a day. Kitgum missed two days last week when the nurse was away.';

function ruth() {
  const open = [{ id: 'ci-fridge', label: 'S2 Clinic fridge logs', status: 'NOT_STARTED' as 'NOT_STARTED' | 'IN_PROGRESS' }];
  const h = anInboundHarness({ open, who: { personId: 'person-ruth', userId: 'u-ruth' } });
  return { h, open };
}

describe('Ruth writes while her first question is still being written', () => {
  it('her answer is kept and answered after the first question, and she is never told to press anything', async () => {
    const { h, open } = ruth();
    let release: () => void = () => undefined;
    let calls = 0;
    h.conversation.open = jest.fn(async () => {
      calls += 1;
      if (calls === 1) throw new ServiceUnavailableException(THE_OPENER_IS_SLOW);
      await new Promise<void>((r) => { release = r; });
      open[0].status = 'IN_PROGRESS';
      return { reply: 'Are fridge temperatures at all three clinics being logged?' };
    });
    h.conversation.sendMessage = jest.fn(async () => ({ reply: 'Thank you. Who covers the log at Kitgum when the nurse is away?', sessionComplete: false }));

    const hi = h.service.handle('org-1', h.message('Hi'), 'ours');
    for (let i = 0; i < 50 && calls < 2; i++) await new Promise((r) => setTimeout(r, 5));
    const answer = h.service.handle('org-1', h.message(ANSWER), 'ours');
    await new Promise((r) => setTimeout(r, 20));
    expect(h.conversation.sendMessage).not.toHaveBeenCalled();
    release();
    await Promise.all([hi, answer]);

    const all = h.said.join('\n---\n');
    console.log(`WHAT RUTH READS\n${all}`);
    expect(all).not.toMatch(/Press Try again|press/i);
    expect(h.conversation.sendMessage).toHaveBeenCalledWith('ci-fridge', 'u-ruth', ANSWER, expect.anything());
    const question = h.said.findIndex((s) => s.includes('Are fridge temperatures'));
    const reply = h.said.findIndex((s) => s.includes('Who covers the log at Kitgum'));
    expect(question).toBeGreaterThanOrEqual(0);
    expect(reply).toBeGreaterThan(question);
  });

  it('when the first question never comes, she is told in words that fit a phone', async () => {
    const { h } = ruth();
    h.conversation.open = jest.fn(async () => { throw new ServiceUnavailableException(THE_OPENER_IS_SLOW); });
    await h.service.handle('org-1', h.message(ANSWER), 'ours');
    console.log(`WHAT RUTH READS\n${h.said.join('\n---\n')}`);
    expect(h.conversation.open).toHaveBeenCalledTimes(3);
    expect(h.said.join('\n')).toContain(THE_FIRST_QUESTION_NEVER_CAME);
    expect(h.said.join('\n')).not.toMatch(/Press Try again/);
  });
});

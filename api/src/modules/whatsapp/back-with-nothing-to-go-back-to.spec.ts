import { anInboundHarness } from './a-whatsapp-inbound-harness';
import { SAID_WITH_NO_CHECK_IN_RUNNING_PROMPT } from '../assistant/said-with-no-check-in-running';

/**
 * A person with no check-in open who wrote "back" was handed to Ask Groundwork, which answered "I cannot
 * answer that one yet. Here is what I can do with "back"." followed by a list. Found by driving the
 * journeys through the signed webhook. They are told there is nothing to go back to.
 */
describe('"back" with no check-in open', () => {
  it('says there is nothing to go back to, and does not ask the assistant', async () => {
    const h = anInboundHarness({ open: [] });
    await h.service.handle('org-1', h.message('back'), 'ours');
    /* Changed 1 December 2026 (Halden round 3, group 4): said only to somebody in no running check-in, so it says that (grounds/the-session-for-a-day.ts). */
    expect(h.said).toEqual(['You are not in a check-in that is running, so there is nothing to go back to. Your assistant is still here.']);
    expect(h.assistant.respond).not.toHaveBeenCalled();
  });
  /* The 19 December demo run, F1.8: a lead running two open check-ins said "Hi" and was told there was nothing to go back to. A greeting with
     no session of theirs is not a wish to go back: Ask answers it, knowing what they lead and when theirs opens. */
  it('a first "Hi" with nothing of theirs running is answered by Ask, never "nothing to go back to"', async () => {
    const h = anInboundHarness({ open: [] });
    await h.service.handle('org-1', h.message('Hi'), 'ours');
    expect(h.assistant.respond).toHaveBeenCalled();
    expect(h.said.join(' ')).not.toContain('nothing to go back to');
  });
  it('a real question still goes to Ask Groundwork', async () => {
    const h = anInboundHarness({ open: [] });
    await h.service.handle('org-1', h.message('What is on my list?'), 'ours');
    expect(h.assistant.respond).toHaveBeenCalled();
  });

  /* R12-17: the fixed line stood behind the model. Now the model answers from what they wrote and where they stand; the line above is said
     only when that call fails (the harness's model writes nothing for it). */
  it('is answered by the model from what they wrote, and the fixed line is only its fallback', async () => {
    const h = anInboundHarness({ open: [] });
    const asked: string[] = [];
    const model = (h.service as any).anthropic;
    const before = model.extract;
    model.extract = jest.fn(async (prompt: string, m: any[], ...rest: any[]) => {
      if (prompt !== SAID_WITH_NO_CHECK_IN_RUNNING_PROMPT) return before(prompt, m, ...rest);
      asked.push(m[0].content);
      return { reply: 'Nothing is open for you to go back to just now, Amina. Your next check-in opens on Monday morning, and you can ask me anything until then.' };
    });
    await h.service.handle('org-1', h.message('back to my check-in'), 'ours');
    expect(h.said).toEqual(['Nothing is open for you to go back to just now, Amina. Your next check-in opens on Monday morning, and you can ask me anything until then.']);
    expect(asked[0]).toContain('What they wrote: back to my check-in');
    expect(asked[0]).toContain('nothing to go back to');
  });

  it('"switch" with nothing to choose is answered by the model too', async () => {
    const h = anInboundHarness({ open: [] });
    const model = (h.service as any).anthropic;
    const before = model.extract;
    model.extract = jest.fn(async (prompt: string, m: any[], ...rest: any[]) => (prompt === SAID_WITH_NO_CHECK_IN_RUNNING_PROMPT ? { reply: 'You have no check-in to switch to right now.' } : before(prompt, m, ...rest)));
    await h.service.handle('org-1', h.message('switch'), 'ours');
    expect(h.said).toEqual(['You have no check-in to switch to right now.']);
  });
});

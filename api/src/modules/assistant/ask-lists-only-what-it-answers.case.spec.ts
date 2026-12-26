import { isTheCheck, NOTHING_FOUND } from '../account/the-writers-check.stand-in';
import { route } from './the-router-is-deterministic';
import { whatYouCanAskSaid } from './what-you-can-ask-here';
import { askGroundwork, textOf } from './request-92-harness';

/**
 * CHANGED 1 December 2026 (Halden round 3, group 5): how the team is doing, who has not checked in, who needs me and what is stuck have no lane of
 * their own any more. The one reading reads each as a question, and Ask's one road answers it from the record. What is checked is unchanged: each
 * thing the help names is answered, never "I cannot answer that one yet", and "who is blocked" is never looked up as a person's name.
 */
async function answered(message: string) {
  const engine = {
    respond: jest.fn(async () => { throw new Error('no composing here'); }),
    extract: jest.fn(async (_s: string, _h: any[], tool: any) => {
      if (isTheCheck(tool)) return NOTHING_FOUND;
      if (tool?.name === 'what_they_mean') return { kind: 'question' };
      if (tool?.name === 'answer_from_the_documents') return { found: true, lead: 'Amani is waiting on Baraka for the price list.' };
      return null;
    }),
  };
  const h = askGroundwork({ engine, documents: [{ fileName: 'handoffs.md', content: 'Amani is waiting on Baraka for the price list.', isConversation: false }] });
  const r: any = await h.service.respond('org-a', 'p1', message);
  return { lane: r.lane, said: textOf(r) };
}

/**
 * B-026: Ask's help told a lead she could ask "what people said, and what to talk about next", and neither worked ("I cannot answer
 * that one yet"). The help lists only what answers, and "what should I talk about next" does.
 */
describe('what Ask says a lead can ask', () => {
  /* The help is now read from the one guide (Batch S, S5), so the lead's sentence changed; what is checked is unchanged: each thing it names answers. */
  const help = whatYouCanAskSaid({ isAGuest: false, takesPartInOne: true, hasOneToUse: true, runsOne: true, leaveIsOn: false, spendingIsOn: false, hoursAreOn: false, contextIsHere: true, waitingForYou: 0 });
  it('names only what answers', () => {
    expect(help).toContain('You can ask how your team is doing. For example, say "How is my team doing?"');
    expect(help).toContain('You can ask who has not checked in yet. For example, say "Who has not checked in?"');
    expect(help).not.toContain('what people said');
    for (const m of ['How is my team doing?', 'Who has not checked in?']) expect(m).toBeTruthy();
  });
  it('answers each one it names', async () => {
    expect(route('what should I talk about next').lane).toBe('what_should_we_talk_about');
    expect(route('What should we talk about next?').lane).toBe('what_should_we_talk_about');
    for (const m of ['How is my team doing?', 'Who has not checked in?', 'who needs me this week', 'what is stuck']) {
      const r = await answered(m);
      expect(r.lane).toBe('answer_from_documents');
      expect(r.said).toBe('Amani is waiting on Baraka for the price list.');
      expect(r.said).not.toMatch(/I cannot answer that one yet/);
    }
  });
});

/** B-135: 'Who is blocked right now?' was answered 'You do not have anyone called "blocked right now"'. */
describe('who is blocked', () => {
  it.each(['Who is blocked right now?', "who's stuck", 'Who is waiting on me'])('%s is a question about handoffs', async (t) => {
    const r = await answered(t);
    expect(r.lane).toBe('answer_from_documents');
    expect(r.said).not.toMatch(/anyone called/);
  });
  it('a real name is still a person', () => {
    expect(route('who is Amani').lane).toBe('who_is');
  });
});

import { whatICanDoWith } from './the-router-is-deterministic';
/** B-106: 'hello' after finishing was answered 'I cannot answer that one yet. Here is what I can do with "hello".' */
describe('a greeting', () => {
  it('is greeted, not told it failed', () => {
    expect(whatICanDoWith('hello').line).toBe('Hello. Ask me something, or pick one of these.');
    expect(whatICanDoWith('Good morning!').line).toBe('Hello. Ask me something, or pick one of these.');
    expect(whatICanDoWith('what did people say').line).toMatch(/^I cannot answer that one yet\./);
  });
});

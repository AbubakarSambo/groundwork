import { AssistantService } from './assistant.service';

/* D-346M (20-day run, day 02, retest 6): a draft named after Kwabena's sentence was open, and his next email, "Read through it, happy with it.
   Go ahead and start it.", a reply about another check-in, got "I have noted that. What is the number, and by when?". The model is given the
   question as it was asked, with the draft it is about, and a message it reads as something else goes on as itself. */
describe('an open draft never takes a message about something else', () => {
  function withADraft(read: any) {
    const seen: string[] = [];
    const s: any = Object.create(AssistantService.prototype);
    s.prompts = null;
    s.engine = { extract: jest.fn(async (_p: string, h: any[]) => { seen.push(String(h[0].content)); return read; }) };
    s.drafts = { answer: jest.fn(async () => ({ askNext: { asks: 'What is the number, and by when?' } })) };
    s.prisma = {
      objectiveDraft: { findFirst: jest.fn(async () => ({ id: 'd1', workingTitle: 'Please also keep a note that Yaw’s share is bigger', target: null, measure: null })) },
      assistantTurn: { findMany: jest.fn(async () => [{ lane: 'set_an_objective' }]) },
    };
    return { s, seen };
  }

  it('reads the question with the draft it is about, and leaves a start for another check-in alone', async () => {
    const k = withADraft({ for: 'ask' });
    const r = await k.s.continueTheDraft('org-m', 'x-kwabena', 'Read through it, happy with it. Go ahead and start it. Kwabena');
    expect(r).toBeNull();
    expect(k.s.drafts.answer).not.toHaveBeenCalled();
    expect(k.seen[0]).toContain('About the draft goal called "Please also keep a note that Yaw’s share is bigger".');
  });
});

import { thinkingFor } from './anthropic.service';

/* Run 5 of the Halden quarter test (27 November 2026): on gemini-4-neon every reply failed with
   "Thinking budget is not supported for this model. Use thinking level instead." */
describe('a thinking budget, as each model takes it', () => {
  it('the 2.5 models keep the number of tokens, including none', () => {
    expect(thinkingFor('gemini-2.5-pro', 2048)).toEqual({ thinkingBudget: 2048 });
    expect(thinkingFor('gemini-2.5-flash', 0)).toEqual({ thinkingBudget: 0 });
  });
  it('never more than the model takes (24 December 2026: a long read leaves its answer 32,768 tokens and could think 49,152)', () => {
    expect(thinkingFor('gemini-2.5-pro', 49152)).toEqual({ thinkingBudget: 32768 });
    expect(thinkingFor('gemini-2.5-flash', 30000)).toEqual({ thinkingBudget: 24576 });
  });
  it('gemini-4-neon gets a level it accepts, never a number and never MINIMAL', () => {
    /* Changed when #478 met #496 (25 December 2026): 1024 was MEDIUM and 2048 HIGH. Thinking is billed as output there, with nothing bounding it,
       so every call is sent the floor, and GEMINI_THINKING_LEVEL raises it. */
    for (const budget of [0, 256, 1024, 2048]) expect(thinkingFor('gemini-4-neon', budget)).toEqual({ thinkingLevel: 'LOW' });
    process.env.GEMINI_THINKING_LEVEL = 'high';
    try { expect(thinkingFor('gemini-4-neon', 2048)).toEqual({ thinkingLevel: 'HIGH' }); } finally { delete process.env.GEMINI_THINKING_LEVEL; }
  });
});

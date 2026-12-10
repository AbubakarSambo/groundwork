import { thinkingFor } from './anthropic.service';

/* Run 5 of the Halden quarter test (27 November 2026): on gemini-4-neon every reply failed with
   "Thinking budget is not supported for this model. Use thinking level instead." */
describe('a thinking budget, as each model takes it', () => {
  it('the 2.5 models keep the number of tokens, including none', () => {
    expect(thinkingFor('gemini-2.5-pro', 2048)).toEqual({ thinkingBudget: 2048 });
    expect(thinkingFor('gemini-2.5-flash', 0)).toEqual({ thinkingBudget: 0 });
  });
  it('gemini-4-neon gets a level it accepts, never a number and never MINIMAL', () => {
    expect(thinkingFor('gemini-4-neon', 0)).toEqual({ thinkingLevel: 'LOW' });
    expect(thinkingFor('gemini-4-neon', 256)).toEqual({ thinkingLevel: 'LOW' });
    expect(thinkingFor('gemini-4-neon', 1024)).toEqual({ thinkingLevel: 'MEDIUM' });
    expect(thinkingFor('gemini-4-neon', 2048)).toEqual({ thinkingLevel: 'HIGH' });
  });
});

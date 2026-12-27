/**
 * A THING TO BUY IS SAID AS THEY WROTE IT (20-day run, day 01, round 2, D-058).
 *
 * Aisha wrote "I need to buy a test phone for the app. It costs KES 15,000. Can I spend that?" and read "You asked to spend KES 15,000
 * on test phone for the app". The model's draft of the purpose had dropped her "a". The draft is told to keep the small words she wrote,
 * and the rules' own reading of what was bought no longer keeps the full stop that ended her sentence.
 */
import { readSpending, spendingSaidBack, spendingSent } from './spend-said-in-chat';
import { READ_THE_REQUEST_PROMPT } from '../assistant/a-request-read-by-the-model';

const AISHA = 'I need to buy a test phone for the app. It costs KES 15,000. Can I spend that?';
const facts = { currency: 'KES', team: 'Product and engineering', left: null, limit: 10000, approver: 'admin' as const, approverFirstName: 'Wanjiru' };

describe('what Aisha reads when she asks to spend on a test phone', () => {
  it('the say-back and the line after her yes both say "a test phone for the app", once, with one full stop', () => {
    const read = readSpending(AISHA, 'KES');
    expect(read).toEqual({ kind: 'ok', said: { amount: 15000, what: 'a test phone for the app', currency: 'KES' } });
    const said = (read as any).said;
    const back = spendingSaidBack(said, facts, 'January');
    console.log(`AISHA READS\n${back}`);
    expect(back).toBe('You asked to spend KES 15,000 on a test phone for the app. There is no budget set for Product and engineering for January. This is over KES 10,000, so Wanjiru must approve it. Shall I still send it to Wanjiru to approve?');
    expect(spendingSent(said, 'KES', 'Wanjiru')).toBe('I have sent your request to spend KES 15,000 on a test phone for the app to Wanjiru. It is not approved until they decide, and nothing is spent until then.');
  });

  it('the model reading the request keeps the small words she wrote with the purpose', () => {
    expect(READ_THE_REQUEST_PROMPT).toContain('"a test phone for the app", never "test phone for the app"');
  });
});

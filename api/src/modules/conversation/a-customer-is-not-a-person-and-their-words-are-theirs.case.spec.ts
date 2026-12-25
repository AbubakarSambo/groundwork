import { screen } from './nothing-invented-reaches-them';

/**
 * DROP ACCESS RUN 1, ITEMS 30 AND 31. Mercy, day 9 (gw_sweep_drop10). What she had said on day 8, and the customers on record.
 */
const MERCY_SAID = [
  "Kawangware Fresh: Esther hasn't given me a budget yet. Tuskys Westgate is still set for the 28th.",
  "I'll follow up with Esther on Kawangware Fresh tomorrow to see if she has a budget.",
  'Esther says she can spend KES 15,000 for the 3 units. She decides herself.',
];
const KNOWN = [...MERCY_SAID, 'Grace', 'Achieng', 'Mercy', 'Wairimu', 'Joseph', 'Kariuki', 'Kevin', 'Omondi', ...['Tuskys Westgate', 'Kawangware Fresh', 'Mama Mboga Mart', 'Greenfield Supermarket']];

describe('Groundwork never speaks as Mercy (item 30)', () => {
  it('her own sentence, said back in the first person, is said back to her as hers', () => {
    const r = screen("I'm following up with Esther on Kawangware Fresh tomorrow to see if she has a budget.", KNOWN, 'Mercy', []);
    /* Changed (Msingi R6-5): her own "she" is hers and stays; nothing swaps it for a name now. */
    expect(r.text).toBe("You're following up with Esther on Kawangware Fresh tomorrow to see if she has a budget.");
    expect(r.text).not.toMatch(/^I\b|\bI'm\b/);
  });
  it('the product\'s own "I" is left alone', () => {
    expect(screen('I have one more question before we finish. What will you do about this, and by when?', KNOWN, 'Mercy', []).text)
      .toBe('I have one more question before we finish. What will you do about this, and by when?');
  });
});

/* Changed (Msingi R6-5): the pass that swapped "she" for a name is gone, so a customer's name can no longer be taken for a person; the
   model writes the name itself. What is checked now is that the sentence it wrote reaches Mercy whole. */
describe('a customer\'s name is never taken for a person (item 31)', () => {
  it('"Esther makes the decision" reaches Mercy as written, never "Fresh"', () => {
    const said = 'So Esther at Kawangware Fresh has a budget of KES 15,000 for 3 units, and Esther makes the decision. What is the next step with Esther, and by when?';
    const r = screen(said, KNOWN, 'Mercy', []);
    expect(r.text).not.toMatch(/\bFresh makes\b|\bwith Fresh\b|\bif Fresh\b/);
    expect(r.text).toMatch(/Esther makes the decision/);
  });
});

import { theClassifierPrompt } from './which-situation-this-is';

/* D-312A: "Halima from Safi Cleaners offered us a one-time deep clean ... so I can say yes or no" was read as "Get a new project off to a
   good start". The reading is told, as a rule, that an offer to say yes or no to is checking an agreement, with no kind of work. */
describe('an offer the lead has to say yes or no to', () => {
  it('is read as checking an agreement, whatever the work offered', () => {
    const prompt = theClassifierPrompt('Halima from Safi Cleaners offered us a one-time deep clean of the carpets. I need her price by Friday so I can say yes or no.');
    expect(prompt).toContain('an offer, a quote, a proposal or terms from somebody that the lead has to say yes or no to, or sign, is CONTRACT_REVIEW');
    expect(prompt).toContain('so it has no kind of work.');
  });
});

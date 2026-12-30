import { theLastLineOfSetup } from './setup-is-the-first-check-in';
import { HOW_SETUP_ENDS } from '../conversation/a-short-day';

/* D-343W, retest 8 web: Baraka set up Cape Town for Thabo to run. The chat said "I have set up" with nothing saved, asked again after
   "Yes, finish.", and closed on "Send the invitations when you are ready." above the panel's "It goes to Thabo to look over and confirm". */
describe('Baraka sets up a check-in for Thabo to run', () => {
  it('closes in the panel\'s words: it goes to Thabo', () => {
    expect(theLastLineOfSetup(false, 'Thabo Nkosi')).toBe('Send it to Thabo when you are ready. It goes to Thabo to look over and confirm, and nobody else is invited until Thabo does.');
    expect(theLastLineOfSetup(true, 'Thabo Nkosi')).toBe('Send it to Thabo when you are ready. It goes to Thabo to look over and confirm. An admin has to say yes too, and nobody else is invited until Thabo does.');
  });
  it('a check-in she runs herself still closes on the invitations', () => {
    expect(theLastLineOfSetup(false, null)).toBe('Send the invitations when you are ready.');
  });
  it('says back what it will set up as the offer, so "Yes, finish" finishes, and never says "I have set up" before anything is saved', () => {
    expect(HOW_SETUP_ENDS).toContain('offer to wrap up in your own words: say back in plain full sentences what you will set up');
    expect(HOW_SETUP_ENDS).toContain('Nothing is saved until they send it, so it is what you will set up, never "I have set up".');
    expect(HOW_SETUP_ENDS).toContain('or say they want to move on or finish ("Yes, finish", "wrap it up"), finish in one short sentence that asks nothing and write [[SESSION_COMPLETE]] at the very end, even if you have not said it back yet: what will be set up is beside the chat for them to read. Never ask again after that, and never offer anything new.');
  });
});

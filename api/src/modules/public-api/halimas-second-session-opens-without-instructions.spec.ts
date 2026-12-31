import { sessionHeader, theirFirstSession } from './a-whatsapp-message-is-routed';
import { asItReadsOnWhatsApp, THE_CHECK_IN_LINE } from '../conversation/the-opening-line';

/**
 * A SESSION OPENS WITH ITS NAME AND THE QUESTION, NOT WITH INSTRUCTIONS (channels month, run 11, R11-6). Halima's second session, her first on
 * WhatsApp, opened by teaching her "ask", "back" and "switch". Changed 31 December 2026: a first session taught them too, with "Reply END" under
 * them, before its question. People say these things in their own words now, so no session teaches them, and one line says what they can do.
 */
describe('what a check-in says on WhatsApp before its question', () => {
  it('its name, and one line in plain words, in a first session and in a later one', () => {
    for (const c of [{ label: 'Monday check-in', sessionNumber: 1 }, { label: 'Monday check-in', sessionNumber: 2 }]) {
      const read = asItReadsOnWhatsApp(`${sessionHeader(c)}\n\n${THE_CHECK_IN_LINE}\n\nWhat has the county said?`);
      expect(read).toBe(`This is ${c.sessionNumber === 1 ? 'the first session' : 'session 2'} of your check-in for "Monday check-in".\n\nYou can stop at any time, or ask me something else, in your own words.\n\nWhat has the county said?`);
    }
    expect(theirFirstSession({ sessionNumber: 2 })).toBe(false);
  });
});

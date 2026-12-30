import { theConversationSoFar } from './the-conversation-so-far';
import { A_CORRECTION_IS_NOT_A_SCOLDING } from './prompt-library';

/**
 * THE MODEL IS GIVEN THE CONVERSATION, NOT ITS OWN OLD WORDING (29 October 2026). "Understood. We can leave that there." came back twice
 * in the re-check: the prompt quoted it as a thing never to say, and a fixed line of ours stays in a session's history to be copied.
 */
describe('what the model is given of the conversation so far', () => {
  const turns = [
    { role: 'AI', content: 'This takes about ten minutes. What moved on Kilele Hotel since Friday?' },
    { role: 'PERSON', content: 'They paid for the 12 units.' },
    { role: 'AI', content: 'Thank you, that is noted. What shows the payment?' },
    { role: 'PERSON', content: 'The M-Pesa code is TKL8M2QX4P.' },
    { role: 'AI', content: 'Good. When is the next delivery?' },
    { role: 'PERSON', content: 'Next Tuesday.' },
    { role: 'AI', content: 'Who will take it? And what does the customer still need?' },
  ];

  it('keeps every word of theirs, and our last two turns as written', () => {
    const h = theConversationSoFar(turns);
    expect(h.filter((t) => t.role === 'user').map((t) => t.content)).toEqual(['They paid for the 12 units.', 'The M-Pesa code is TKL8M2QX4P.', 'Next Tuesday.']);
    expect(h[4].content).toBe('Good. When is the next delivery?');
    expect(h[6].content).toBe('Who will take it? And what does the customer still need?');
  });

  it('gives an older turn of ours only as the question it asked', () => {
    const h = theConversationSoFar(turns);
    expect(h[0].content).toBe('What moved on Kilele Hotel since Friday?');
    expect(h[2].content).toBe('What shows the payment?');
  });

  it('the instruction on corrections quotes no words not to say', () => {
    expect(A_CORRECTION_IS_NOT_A_SCOLDING).not.toMatch(/leave that there/i);
  });
});

/* THE CLOSING WARNING IS THE CLOCK'S, NOT A TURN (channels month, run 11, R11-19): Zawadi's courier question stays the last thing asked. */
describe('the closing warning is left out of what the model is given', () => {
  it('her figure follows the courier question, not the warning', () => {
    const { THE_WARNING_TURN } = require('../whatsapp/a-check-in-left-halfway');
    const h = theConversationSoFar([
      { role: 'PERSON', content: 'All fine, nothing big this week.' },
      { role: 'AI', content: 'The courier invoice has been with Mr Sankale for two weeks. What have you done so far to get it back?' },
      { role: 'AI', content: THE_WARNING_TURN },
      { role: 'PERSON', content: 'KES 74,200. Mostly fuel and the borehole pump service.' },
    ]);
    expect(h.map((t) => t.content)).not.toContain(THE_WARNING_TURN);
    expect(h[h.length - 2]).toEqual({ role: 'assistant', content: 'The courier invoice has been with Mr Sankale for two weeks. What have you done so far to get it back?' });
  });
});

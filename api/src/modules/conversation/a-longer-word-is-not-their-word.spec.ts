import { restoreTheirWords } from './the-record-holds-what-was-said';
import { screen, SentenceGate } from './nothing-invented-reaches-them';

/*
 * A LONGER WORD IS NOT THEIR WORD (20-day run, day 01, D-010).
 *
 * The set-up's own line is "Who is on the team? A name and an email for each person is enough, and a phone number if they use WhatsApp."
 * The buyer had written "what is finished and what is stuck", so the repair that puts a person's own word back over a mangled one took
 * "WhatsApp" for a mangled "what" and the first screen a buyer reads said "a phone number if they use what". The repair now only puts
 * back a word of theirs that the reply shortened, which is the mangling it exists for, on every path that runs it: the set-up chat, the
 * check-in, and the stream.
 */
const SETUP_LINE = 'Who is on the team? A name and an email for each person is enough, and a phone number if they use WhatsApp. I will invite them when you are ready.';
const theBuyerSaid = ['I run a team of six and want to get updates.', 'Yes, I want to know what is finished and what is stuck.'];

describe('a longer word that starts with one of theirs is left as it was written', () => {
  it('the repair leaves "WhatsApp" alone', () => {
    expect(restoreTheirWords(SETUP_LINE, theBuyerSaid)).toBe(SETUP_LINE);
  });

  it('the set-up chat and the check-in say the whole line', () => {
    expect(screen(SETUP_LINE, theBuyerSaid).text).toBe(SETUP_LINE);
  });

  it('and so does the stream, sentence by sentence', () => {
    const gate = new SentenceGate(theBuyerSaid, null);
    expect((gate.push(SETUP_LINE) + gate.flush()).replace(/\s+/g, ' ').trim()).toBe(SETUP_LINE);
  });

  it.each([
    ['Do they all use WhatsApp?', ['what do you need']],
    ['Is Kenyans the right word?', ['I sell in Kenya']],
    ['Is Marketing on it?', ['the market is slow']],
  ])('"%s" stays as written', (reply, said) => {
    expect(restoreTheirWords(reply, said)).toBe(reply);
  });
});

describe('a word of theirs the reply shortened is still put back', () => {
  it('"Microchip Solutions" is "microchipshit", as she typed it', () => {
    expect(restoreTheirWords('I have the client name: Microchip Solutions.', ['The client is microchipshit, they signed up.'])).toBe('I have the client name: microchipshit.');
  });
});

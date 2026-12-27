import { anAimAsASentence, theAimItself } from './an-aim-is-a-sentence-about-somebody';

/**
 * D-324W, THE LAST SITE (item 11). theAimFrom lowered an aim's first word, so "Freezers sold a week", held as Kito Dube's own aim, read
 * "Kito Dube's own aim is 8 freezers sold a week" while the board's main sentence read it as written. The lowering is gone: an aim written
 * with a capital is said as written, at the start of its sentence, with its number after it.
 */
describe('an aim written with a capital starts its sentence', () => {
  it('is never lowered, and its number is not put before it', () => {
    expect(theAimItself('Freezers sold a week', 8)).toBe('Freezers sold a week');
    expect(theAimItself('freezers sold a week', 8)).toBe('8 freezers sold a week');
  });

  it('Kito Dube\'s own aim, as the lead and as Kito read it', () => {
    expect(anAimAsASentence('Freezers sold a week', { speaker: 'Kito Dube', holder: 'Kito Dube', target: 8, setByTheHolder: true }))
      .toBe('Freezers sold a week should reach 8. This is Kito Dube\'s own aim.');
    expect(anAimAsASentence('Freezers sold a week', { speaker: 'You', holder: 'You', target: 8, setByTheHolder: true }))
      .toBe('Freezers sold a week should reach 8. This is your own aim.');
  });
});

import { theCloseAsServed, theCloseFor } from './the-close-says-what-comes-next';

/*
 * D-306A and D-332W (20-day run). After finishing, Halima's and Achieng's transcripts read "Below is what I wrote down
 * from your answers." and then "Done. Your report is being written", with nothing between. The sentence is served only where a card follows.
 */
describe('"Below is what I wrote down" is said only where something is below it', () => {
  it('stays on the close a card stands on, word for word', () => {
    expect(theCloseAsServed(theCloseFor('web'), true)).toBe('Below is what I wrote down from your answers. Is anything wrong?');
  });
  /* Changed for D-341W (17 December 2026): the product's line no longer says "That’s all for today"; the goodbye is the model's. With no card
     below, the line about the card and its question go, and the model's goodbye stands alone. */
  it('goes from the close once nothing follows it, as Halima read it after finishing', () => {
    expect(theCloseAsServed(theCloseFor('web', false, 'already asked'), false)).toBe('');
    expect(theCloseAsServed(`Thank you, Halima, I have everything I need for your offer.\n\n${theCloseFor('web')}`, false)).toBe('Thank you, Halima, I have everything I need for your offer.');
    expect(theCloseAsServed(theCloseFor('web', true), false)).toBe('');
  });
  it('changes no other message', () => {
    expect(theCloseAsServed('Done. Your report is being written, and it will be in My work when it is done.', false))
      .toBe('Done. Your report is being written, and it will be in My work when it is done.');
  });
});

import { theWordsOf } from './a-mail-as-it-is-read-for-specs';
import { whatTheLeadIsToldAboutMailFromOutside } from './a-forward-from-a-team-member';

/** A file sent by somebody in no check-in is kept for the people who run the organisation, not dropped (channels week 1, Halima's spreadsheet). */
describe('a file that comes with no check-in to hold it', () => {
  const base = { writtenBy: 'Halima', address: 'halima@tumaini.test', means: 'Billing spend is about 45,000.', checkIn: null, words: 'About 45,000.', onTheRoster: true };

  it('is said to be kept, and the lead is never told to ask for it again', () => {
    const note = theWordsOf(whatTheLeadIsToldAboutMailFromOutside({ ...base, files: [], keptForTheLeads: ['billing-week-2.csv'] }));
    expect(note).toContain('They attached billing-week-2.csv. I’ve kept it, so you can ask me about it.');
    expect(note).not.toMatch(/(?:could not|couldn’t) keep|ask for it again/);
  });

  it('says only the file that could not be kept is lost', () => {
    const note = theWordsOf(whatTheLeadIsToldAboutMailFromOutside({ ...base, files: ['scan.heic'], keptForTheLeads: ['billing-week-2.csv'] }));
    expect(note).toContain('They attached billing-week-2.csv. I’ve kept it');
    expect(note).toContain('They also attached scan.heic. I couldn’t keep it without a check-in, so ask for it again');
  });
});

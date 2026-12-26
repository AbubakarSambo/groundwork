import { whatTheLeadIsToldAboutMailFromOutside } from './a-forward-from-a-team-member';

/** A file sent by somebody in no check-in is kept for the people who run the organisation, not dropped (channels week 1, Halima's spreadsheet). */
describe('a file that comes with no check-in to hold it', () => {
  const base = { first: 'Amani', writtenBy: 'Halima', address: 'halima@tumaini.test', means: 'Billing spend is about 45,000.', checkIn: null, words: 'About 45,000.', onTheRoster: true };

  it('is said to be kept, and the lead is never told to ask for it again', () => {
    const note = whatTheLeadIsToldAboutMailFromOutside({ ...base, files: [], keptForTheLeads: ['billing-week-2.csv'] });
    expect(note).toContain('I have kept billing-week-2.csv, which came with it, so you can ask me about it.');
    expect(note).not.toContain('could not keep');
  });

  it('says only the file that could not be kept is lost', () => {
    const note = whatTheLeadIsToldAboutMailFromOutside({ ...base, files: ['scan.heic'], keptForTheLeads: ['billing-week-2.csv'] });
    expect(note).toContain('I have kept billing-week-2.csv');
    expect(note).toContain('It came with scan.heic, which I could not keep without a check-in');
  });
});

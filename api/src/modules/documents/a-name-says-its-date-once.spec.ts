import { aDocumentsName } from './a-documents-name';

/*
 * A DOCUMENT'S NAME SAYS ITS DATE ONCE (channels month, run 9, R9-33). Zawadi emailed her sheet on 12 February and read "I got your spend sheet
 * for 8 to 12 February 2027, 12 February, which totals KES 142,800". A name that already holds its own dates is not given the day it came.
 */
/* Changed 23 December 2026 (one-source plan, step 1): a name is said exactly as the reading wrote it, its case never guessed, so these
   fixtures give it as a reading writes a thing said with "the". What they check, the date said once, is unchanged. */
describe('a document named by what it is says its date once', () => {
  const sentBy = { participantId: 'p-zawadi', name: 'Zawadi Achieng' };
  const sentOn = new Date('2027-02-12T12:30:00Z');

  it('Zawadi reads her spend sheet named by its own week, with no second date', () => {
    expect(aDocumentsName({ fileName: 'kijani-spend-12-feb.csv', called: 'spend sheet for 8 to 12 February 2027', sentBy, sentOn }, { participantId: 'p-zawadi' }, 'Africa/Nairobi'))
      .toBe('your spend sheet for 8 to 12 February 2027');
  });

  it('her lead reads the same name with her first name, and still no second date', () => {
    expect(aDocumentsName({ fileName: 'kijani-spend-12-feb.csv', called: 'spend sheet for 8 to 12 February 2027', sentBy, sentOn }, { participantId: 'p-lead' }, 'Africa/Nairobi'))
      .toBe("Zawadi's spend sheet for 8 to 12 February 2027");
  });

  it('a name with no date of its own keeps the day it came', () => {
    expect(aDocumentsName({ fileName: 'image-wamid.in.f377295b3b194180.jpeg', called: 'photo of the 029 certificate', sentBy, sentOn }, { participantId: 'p-lead' }, 'Africa/Nairobi'))
      .toBe("Zawadi's photo of the 029 certificate, 12 February");
  });
});

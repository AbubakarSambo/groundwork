import { aSentence, byWhen, theContextWeHave, inTheMiddle } from './what-a-document-holds';
import { aDateItGives } from './a-document-read-item-by-item';

/** B-014: faults in the words said back after reading a plan, as a lead reads them. */
describe('what is said back after a plan is read', () => {
  it('never makes the first-person "I" small, and does not wrap a sentence that is already one', () => {
    expect(aSentence('I will keep this on record as the source for the sales team\'s structure and targets.')).toBe('I will keep this on record as the source for the sales team\'s structure and targets.');
    expect(aSentence('A Q4 sales target sheet')).toBe('It looks like a Q4 sales target sheet.');
    expect(aSentence('OKR sheet for the coast team')).toBe('It looks like OKR sheet for the coast team.');
  });
  it('says how often a number is meant, not "by each week"', () => {
    expect(byWhen('each week')).toBe(' each week');
    expect(byWhen('every Friday')).toBe(' every Friday');
    expect(byWhen('by 9 October')).toBe(' by 9 October');
    expect(byWhen(null)).toBe('');
  });
  it('writes a name from the document in the middle of a sentence with a small first letter only where it is "The"', () => {
    expect(inTheMiddle('The new stock system goes live in the four depots')).toBe('the new stock system goes live in the four depots');
    expect(inTheMiddle('Kilifi opening')).toBe('Kilifi opening');
    /* "The date it sets for ..." went with the field-by-field read-back (Halden round 3, group 8, R5, R31). On the upload page's list a date is its own words. */
    expect(aDateItGives({ what: 'Date of draft', when: '22 October 2026' })).toBe('Date of draft is 22 October 2026.');
  });
  /*
   * CHANGED IN HALDEN ROUND 3, GROUP 8 (R5, R20, R31): the say-back no longer reads its dates back one by one, and the file is named by
   * what it is, who sent it and the day, never by its stored file name. The numbers waiting on a yes are still said, word for word.
   */
  it('reads a whole say-back with all three fixed', () => {
    const held: any = {
      fileName: 'plan.txt', whatItIs: 'I will keep this on record as the source for the sales team\'s targets.',
      called: 'sales plan for the coast', sentBy: { participantId: 'p-wairimu', name: 'Wairimu Njoroge' }, sentOn: '2026-10-05T09:00:00Z',
      forOnePerson: [{ who: 'Amani Wekesa', what: 'new shops', target: 15, by: 'each week' }], forEverybody: [], unmatched: [],
      dates: [{ what: 'The new stock system goes live', when: 'by the end of the quarter' }],
    };
    expect(theContextWeHave(held)).toBe([
      "Here is what I took from Wairimu's sales plan for the coast, 5 October. I will keep this on record as the source for the sales team's targets.",
      '',
      "Amani Wekesa's target for new shops is 15 each week.",
    ].join('\n'));
    /* To Wairimu herself, it is her own file. */
    expect(theContextWeHave(held, { reader: { participantId: 'p-wairimu' } })).toMatch(/^Here is what I took from your sales plan for the coast, 5 October\./);
  });
});

describe('B-014: a limit never has a capital in the middle of its sentence', () => {
  it('Wairimu\'s discount ceiling', () => {
    const { theContextWeHave } = require('./what-a-document-holds');
    const said: string = theContextWeHave({ fileName: 'Coast sales plan', forEverybody: [{ what: 'Discount ceiling', target: 5, kind: 'not to exceed' }], forOnePerson: [], dates: [], unmatched: [] } as any);
    expect(said).toContain('Discount ceiling must stay at or under 5 for everyone in this check-in.');
    expect(said).not.toContain('check-in, Discount');
  });
});

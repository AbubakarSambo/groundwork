import { readFileSync } from 'fs';
import { join } from 'path';
import { theMaterialAsText } from './the-assessment';

/**
 * A PROMISE IS READ BY WHAT IT MEANS, NOT ONLY ITS WORDS (20-day run, retest 19, D-02-R14-07; fix plan 19, Y4).
 *
 * In the cold room check-in Wairimu answered "Will you tell Achieng the genset service date?" with "I'll tell her myself." In D2U2 she said
 * "The genset service by Powerline was Tuesday the 12th, I've sent Achieng that date." Her promise was given to D2U2's read, as it should
 * be, but only as "I'll tell her myself.", so the read could not tell what "her" and "it" were, put it down as not mentioned, and the
 * settling (which reads the read) settled 0. The promise's clear action ("Tell Achieng the date of the Powerline genset service") is on the
 * row; the read is now given it beside her words.
 */
describe('an open promise from another check-in is given to the read with what it means', () => {
  const material = (action: string | null) => theMaterialAsText({
    who: 'Wairimu', isTheLead: false, checkIn: 'D2U2', givenRole: null, priorities: [],
    turns: [{ role: 'person', content: "The genset service by Powerline was Tuesday the 12th, I've sent Achieng that date.", n: 1 }],
    setup: null, draft: { claims: [], lines: [] }, previous: null,
    openPromises: [{ id: '6eb3697c', text: "I'll tell her myself.", action, whenSaid: null, saidOn: '2027-01-16' }],
  });

  it('says what "her" and "it" were, from the promise as a clear action', () => {
    expect(material('Tell Achieng the date of the Powerline genset service')).toContain(
      "[c:6eb3697c] I'll tell her myself. (meaning: Tell Achieng the date of the Powerline genset service) (said on 2027-01-16)",
    );
  });

  it('gives her words alone where no clear action was written', () => {
    expect(material(null)).toContain("[c:6eb3697c] I'll tell her myself. (said on 2027-01-16)");
  });

  it('the read asks for each open promise\'s clear action', () => {
    const src = readFileSync(join(__dirname, 'assess-the-conversation.ts'), 'utf8');
    const query = src.slice(src.indexOf('const openPromises = '), src.indexOf('const openPromises = ') + 500);
    expect(query).toContain('action: true');
  });
});

import { withNoPastQuestionAboutADayToCome } from './a-day-to-come-is-never-asked-about-as-past';
import { aDayIsNamedRight } from './a-day-is-named-right';

/**
 * A QUOTATION HOLDS ONLY THEIR WORDS (20-day run, retest 3, D-02-R3-01). Achieng's check-in opened, on Friday 15 January:
 *   You wrote on Friday 15 January, "Musa sent the renewal papers to the insurer on Wednesday 20 January, we are waiting on the new certificate."
 * She wrote "on Wednesday", meaning the 13th. Another line of hers named a Wednesday still to come, and the step that dates a weekday still
 * to come dated every Wednesday in the turn, inside her quotation marks too. What she reads in quotation marks is now what she wrote.
 */
const SHE_WROTE = 'Musa sent the renewal papers to the insurer on Wednesday, we are waiting on the new certificate. Hamid has 38 containers sealed now.';
const EARLIER = [
  { content: SHE_WROTE, at: '2027-01-14T21:00:45.445Z' },
  { content: 'Wairimu will send the reefer log on Wednesday.', at: '2027-01-14T21:00:45.445Z' },
];
const OPENING = 'You wrote on Friday 15 January, “Musa sent the renewal papers to the insurer on Wednesday, we are waiting on the new certificate.” Where does yard overtime stand this week against the 900 dollars a week limit?';
const FRIDAY = new Date('2027-01-14T23:01:22.449Z');

describe('what Achieng reads in quotation marks', () => {
  it('is her words as she wrote them, with no date added', () => {
    expect(withNoPastQuestionAboutADayToCome(OPENING, EARLIER, FRIDAY).text).toBe(OPENING);
  });
  it('a Wednesday still to come outside her quotation marks is still said with its date', () => {
    const r = withNoPastQuestionAboutADayToCome(`${OPENING} Wairimu said she will send the reefer log on Wednesday.`, EARLIER, FRIDAY);
    expect(r.text).toBe(`${OPENING} Wairimu said she will send the reefer log on Wednesday 20 January.`);
  });
  it('a weekday inside quotation marks is never put right either, outside it is', () => {
    const now = new Date('2026-10-13T09:00:00Z');
    expect(aDayIsNamedRight('You wrote, "I called him yesterday, Friday." What did he say yesterday, Tuesday?', now).text)
      .toBe('You wrote, "I called him yesterday, Friday." What did he say yesterday, Monday?');
  });
});

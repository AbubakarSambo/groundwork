import { theSameDayMessage } from './a-risk-told-the-same-day';
import { theNextSummarySaid } from '../grounds/which-days-this-team-works';

/**
 * THE NEXT SUMMARY'S DAY IS THE SCHEDULE'S (the 21 December demo run, F5.E5). On Friday a message said "before tomorrow's summary" when
 * Hajiya Fatima's next summary was Monday's. The day is read from the days her morning summary goes (aMorningSummaryGoesOn), the rule the
 * daily summary is sent by, so the words and the sending agree. When anything is sent is unchanged.
 */
describe('the next summary is named from the schedule', () => {
  const friday = new Date('2027-01-08T13:00:00Z');
  const lagos = 'Africa/Lagos';
  it('on a Friday, with a Monday-to-Friday check-in, it is Monday\'s summary', () => {
    expect(theNextSummarySaid(friday, [{ workingDays: [1, 2, 3, 4, 5] }], lagos)).toBe("Monday's summary");
    const read = theSameDayMessage('Fatima', [{ text: 'The demurrage on the Apapa containers rises from tomorrow. Pay it today.' } as any], 'http://localhost/board', false, theNextSummarySaid(friday, [{ workingDays: null }], lagos));
    console.log(`HAJIYA FATIMA READS ON FRIDAY\n${read}`);
    expect(read.split('\n')[0]).toBe("Fatima, this needs you today, before Monday's summary.");
  });

  it('midweek, or where a check-in works Saturdays, it is tomorrow\'s', () => {
    expect(theNextSummarySaid(new Date('2027-01-06T13:00:00Z'), [{ workingDays: null }], lagos)).toBe("tomorrow's summary");
    expect(theNextSummarySaid(friday, [{ workingDays: [1, 2, 3, 4, 5] }, { workingDays: [1, 2, 3, 4, 5, 6] }], lagos)).toBe("tomorrow's summary");
  });
});

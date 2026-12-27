import { readHours, hoursSaidBack } from './hours-said-in-chat';
import { anHoursRequest } from './a-request-in-words';

/**
 * A CORRECTION OF HOURS IS READ AS ONE ENTRY, AND THE APPROVER READS EACH CLIENT'S HOURS (retest 26, D-15-R25-01, D-15-R25-02).
 *
 * Nia logged 1 hour 45 minutes on Ashanti Cocoa Exporters, then said "should be 1 hour 15, not 1 hour 45" and was asked "Which project or
 * client was 1 hour on?": the two amounts were read as two entries. By email the correction went to the reader of check-ins and she read
 * "I do not have any Ashanti time for today". Lydia, asked for Nia's hours by client, read "the record does not show the split".
 */
const CLIENTS = ['Volta Cement Ltd', 'Ashanti Cocoa Exporters', 'Lumen Telecom Ghana', 'Coastal Fisheries Cooperative'];
const TODAY = new Date('2027-01-21T16:45:00Z');

describe('Nia corrects the Ashanti hours she gave today', () => {
  it('in Ask, the model\'s time and the time it replaces make one entry, said back as a change', () => {
    const read = readHours('My Ashanti Cocoa hours for today should be 1 hour 15, not 1 hour 45. Please change that entry.', CLIENTS, TODAY, 1.25, 1.75);
    expect(read).toEqual({ kind: 'ok', said: { onDay: '2027-01-21', entries: [{ client: 'Ashanti Cocoa Exporters', hours: 1.25 }] } });
    expect(hoursSaidBack({ ...(read as any).said, replacesHours: 1.75 }, 'Lydia'))
      .toBe('Shall I change the 1 hour 45 minutes on Ashanti Cocoa Exporters for Thursday 21 January to 1 hour 15 minutes and send it to Lydia to approve?');
  });

  it('by email, in words, the same', () => {
    const read = readHours('Apologies, I counted wrong. The Ashanti time today was one hour fifteen, not one forty-five. Can you correct it?', CLIENTS, TODAY, 1.25, 1.75);
    expect(read).toEqual({ kind: 'ok', said: { onDay: '2027-01-21', entries: [{ client: 'Ashanti Cocoa Exporters', hours: 1.25 }] } });
  });

  /* Retest 29, D-15-R29-01: she was asked "Which project or client?" and "Which day was that?" about the entry logged a minute before. */
  it('naming neither client nor day, the entry it corrects gives both', () => {
    const read = readHours('Sorry, the Volta sampling was forty minutes, not fifty-five. Please correct it.', CLIENTS, TODAY, 40 / 60, 55 / 60, { client: 'Volta Cement Ltd', onDay: '2027-01-21' });
    expect(hoursSaidBack({ ...(read as any).said, replacesHours: 55 / 60 }, 'Lydia'))
      .toBe('Shall I change the 55 minutes on Volta Cement Ltd for Thursday 21 January to 40 minutes and send it to Lydia to approve?');
  });
});

describe('Lydia reads what Nia sent for today, by client', () => {
  it('says each client\'s hours, not only the total', () => {
    const r = anHoursRequest('u-nia', '2027-01-18', 'Nia', { 'Ashanti Cocoa Exporters': 105, 'Lumen Telecom Ghana': 270 }, 375, ['2027-01-21']);
    expect(r.thing).toBe('the 6 hours 15 minutes Nia sent, 1 hour 45 minutes on Ashanti Cocoa Exporters and 4 hours 30 minutes on Lumen Telecom Ghana, for Thursday 21 January');
  });
  /* Fix round 27, AE (D-15-R27-01): Lydia read "8.4 hours ... 1.3 hours on Ashanti ... 7.2 hours on Lumen". Each part and the total are said exactly, so they add up. */
  it('says the parts and the total so that they add up', () => {
    const r = anHoursRequest('u-nia', '2027-01-18', 'Nia', { 'Ashanti Cocoa Exporters': 75, 'Lumen Telecom Ghana': 430 }, 505, ['2027-01-21']);
    expect(r.thing).toBe('the 8 hours 25 minutes Nia sent, 1 hour 15 minutes on Ashanti Cocoa Exporters and 7 hours 10 minutes on Lumen Telecom Ghana, for Thursday 21 January');
  });
});

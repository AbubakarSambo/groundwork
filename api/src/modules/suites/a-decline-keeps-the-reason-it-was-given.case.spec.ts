import { theDraftAsChecked, READ_THE_REQUEST_PROMPT } from '../assistant/a-request-read-by-the-model';

/* Changed in fix round 31 (D-13-R31-01): the reason is the model's reading of why, no longer the words after a comma or "because". Clare's
   "not the 16th of April, with Brian away too I can't spare you that Friday. Please decline it." was told to the person whole, her instruction to
   Groundwork with it. What is checked here is what the rules keep of the model's reading, and that the reading is asked for only the reason. */
/** B-022: the reason Grace gave when declining on WhatsApp was dropped, so Zawadi was told no and not why. */
describe('the reason given with a decline', () => {
  it('keeps the reason the model read, as the person who asked will read it', () => {
    expect(theDraftAsChecked({ decision: 'decline', reason: 'With Brian away too I cannot spare you that Friday.' }, new Date('2027-04-01T09:00:00Z')).reason).toBe('With Brian away too I cannot spare you that Friday');
  });
  it('invents none where none was read', () => {
    expect(theDraftAsChecked({ decision: 'decline' }, new Date('2027-04-01T09:00:00Z')).reason).toBeUndefined();
    expect(theDraftAsChecked({ decision: 'decline', reason: '  ' }, new Date('2027-04-01T09:00:00Z')).reason).toBeUndefined();
  });
  it('asks the model for the reason alone, never what they tell Groundwork to do', () => {
    expect(READ_THE_REQUEST_PROMPT).toContain('- reason: when they decline a request, why, in their own words, as the person who asked will read it. Only the reason: never what they tell you to do ("please decline it", "tell him")');
  });
});

import { readLeaveDates } from './leave-said-in-chat';
import { A_YES } from '../public-api/a-whatsapp-message-is-routed';

/** B-124: "from Monday 19 October to Friday 23 October" was read as the one day, and "Yes please" was not a yes. */
describe('a range of days with the weekday said', () => {
  const today = new Date('2026-10-07T09:00:00Z');
  it('is the whole range', () => {
    expect(readLeaveDates("I need to take leave from Monday 19 October to Friday 23 October for my sister's wedding.", today)).toEqual({ startsOn: '2026-10-19', endsOn: '2026-10-23' });
    expect(readLeaveDates('I need leave from 19 October to Friday 23 October', today)).toEqual({ startsOn: '2026-10-19', endsOn: '2026-10-23' });
    expect(readLeaveDates('I need leave Monday 19 October - Friday 23 October', today)).toEqual({ startsOn: '2026-10-19', endsOn: '2026-10-23' });
  });
  it('still reads one day and plain ranges', () => {
    expect(readLeaveDates('I need leave on Monday 19 October', today)).toEqual({ startsOn: '2026-10-19', endsOn: '2026-10-19' });
    expect(readLeaveDates('I need leave 19 to 23 October', today)).toEqual({ startsOn: '2026-10-19', endsOn: '2026-10-23' });
  });
  it.each(['Yes please', 'yes please!', 'Yes', 'ok', 'sure thanks', 'go ahead'])('%s is a yes', (t) => expect(A_YES.test(t)).toBe(true));
  it.each(['no', 'yes but not Friday'])('%s is not', (t) => expect(A_YES.test(t)).toBe(false));
});

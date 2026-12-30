import 'reflect-metadata';
import { GroundsCron, THE_MORNING_JOBS } from '../grounds/grounds.cron';
import { ARequestWaitsTooLongCron, PASSED_ON_AT } from '../suites/a-request-waits-too-long.cron';

/**
 * WHEN IN THE MORNING THE LEAD'S NUDGE GOES (decision 120, found on the test bed, 8 October).
 *
 * The first version went at seven, first of all. A lead with something outstanding is told something every day, so it took her one message of the day every day,
 * and the messages that come once or once a week (the test check-in that moves on, the follow-up after a report, what Groundwork is doing while people have not
 * started, who has gone quiet) were refused each morning and never went. It now goes after them, and before the reminders, which it has always been ahead of.
 * It must also go after the requests that waited too long have been passed on, so the count it gives is the true one (B-121).
 *
 * Changed (Msingi round 7, R7-a): the hours are now where each organisation is, in one table (THE_MORNING_JOBS), not fixed crons in Lagos. The order these tests
 * protect is the same, and now holds in every organisation's own morning, Nairobi's and London's alike.
 */
const job = (method: string) => THE_MORNING_JOBS.find((j) => j.method === method)!;
const minute = (at: string) => { const [h, m] = at.split(':').map(Number); return h * 60 + m; };
const ranks = (method: string) => THE_MORNING_JOBS.indexOf(job(method));

describe('the lead\'s daily nudge in the morning', () => {
  it('is a job that runs every day, at nine where the organisation is', () => {
    expect(job('sendTheLeadsDailyNudgesInner')).toMatchObject({ at: '09:00' });
    expect(job('sendTheLeadsDailyNudgesInner').days).toBeUndefined();
  });

  it.each([
    'sendHeresWhatIsNewInner', 'sendTheTestCheckInMessagesInner', 'sendTheReportFollowUpsInner', 'sendWhoHasGoneQuietInner', 'sendWhatGroundworkIsDoingInner',
  ])('goes after %s, which would otherwise never be told', (method) => {
    expect(minute(job(method).at)).toBeLessThan(minute(job('sendTheLeadsDailyNudgesInner').at));
    expect(ranks(method)).toBeLessThan(ranks('sendTheLeadsDailyNudgesInner'));
  });

  it('goes before the WhatsApp reminders', () => {
    expect(minute(job('sendTheLeadsDailyNudgesInner').at)).toBeLessThan(minute(job('sendWhatsAppRemindersInner').at));
  });

  /* Changed (Msingi round 7, R7-a): the pass-on runs at seven where each organisation is (the hour it had in Lagos), through the same per-organisation clock. */
  it('goes after the requests that waited too long have been passed on, at seven where the organisation is', () => {
    expect(minute(PASSED_ON_AT)).toBeLessThan(minute(job('sendTheLeadsDailyNudgesInner').at));
  });

  it('is still called by its old name by the journeys, and runs the one morning job', () => {
    expect(typeof (GroundsCron.prototype as any).sendTheLeadsDailySummariesInner).toBe('function');
    expect((GroundsCron.prototype as any).sendTheLeadsDailySummaries).toBeUndefined();
  });

  it('every job in the table is a sweep the cron has', () => {
    for (const j of THE_MORNING_JOBS) expect(typeof (GroundsCron.prototype as any)[j.method]).toBe('function');
  });
});

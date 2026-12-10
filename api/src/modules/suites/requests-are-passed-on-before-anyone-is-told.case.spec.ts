import 'reflect-metadata';
import { ARequestWaitsTooLongCron, PASSED_ON_AT } from './a-request-waits-too-long.cron';
import { TheApproversSummaryCron, APPROVERS_TOLD_AT } from './the-approvers-summary.cron';

/**
 * B-121: a lead at Baobab was written to twice in the same minute with two numbers. The morning
 * message about what waits ran at 07:30 Lagos and said "One request is waiting for you"; thirty
 * minutes of the clock later the job that passes on what has waited too long gave her 171 more and
 * told her again: "172 requests are waiting for you". The requests are now passed on first, so the
 * one morning message carries the true number, and the second job has nothing new to say.
 */
/* Changed (Msingi round 7, R7-a): both jobs now run through the one per-organisation clock (common/at-each-organisations-own-hour.ts), each at
   the local hour it always had in Lagos, so the order is read from those hours, not from two Lagos cron times. */
const minute = (at: string) => { const [h, m] = at.split(':').map(Number); return h * 60 + m; };
const cronOf = (target: any, method: string): string =>
  String(Reflect.getMetadata('SCHEDULER_CRON_TIME', target.prototype[method]) ?? Reflect.getMetadata('SCHEDULE_CRON_OPTIONS', target.prototype[method])?.cronTime ?? '');

describe('the order of the two jobs that tell an approver what waits', () => {
  it('passes the requests on before the morning message is sent, at the hours they always had, wherever the organisation is', () => {
    expect(PASSED_ON_AT).toBe('07:00');
    expect(APPROVERS_TOLD_AT).toBe('07:30');
    expect(minute(PASSED_ON_AT)).toBeLessThan(minute(APPROVERS_TOLD_AT));
    expect(cronOf(ARequestWaitsTooLongCron, 'passOnTheRequestsThatWaitTooLong')).toBe('*/5 * * * *');
    expect(cronOf(TheApproversSummaryCron, 'tellApproversWhatWaits')).toBe('*/5 * * * *');
  });
});

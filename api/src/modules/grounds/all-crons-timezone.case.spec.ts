import 'reflect-metadata';
import { CodeExpiryScheduler } from '../billing/code-expiry.scheduler';
import { EntryCron } from '../entry/entry.cron';
import { PatternsCron } from '../patterns/patterns.cron';
import { RemindService } from '../conversation/remind.service';
import { ReportsService } from '../reports/reports.service';
import { ApiWatchCron } from '../public-api/api-watch.cron';
import { AuthCron } from '../auth/auth.cron';
import { AnthropicService } from '../conversation/anthropic.service';
import { BillingService } from '../billing/billing.service';

/**
 * Follow-up to grounds.cron.ts's cron-timezone.spec.ts: the same implicit-
 * timezone gap existed on every @Cron in the app, not just grounds.cron.ts -
 * six more jobs across five other modules. Locks that all of them are now
 * explicitly pinned to UTC, reading the real @nestjs/schedule metadata
 * (SCHEDULE_CRON_OPTIONS), not source text.
 */

const SCHEDULE_CRON_OPTIONS = 'SCHEDULE_CRON_OPTIONS';

function cronOptionsFor(proto: any, methodName: string) {
  return Reflect.getMetadata(SCHEDULE_CRON_OPTIONS, proto[methodName]);
}

describe('every remaining @Cron job across the app is pinned to UTC', () => {
  it.each([
    ['CodeExpiryScheduler', CodeExpiryScheduler.prototype, 'handleCodeExpiryReminders', '0 0 * * *'], // EVERY_DAY_AT_MIDNIGHT
    ['EntryCron', EntryCron.prototype, 'purgeAbandonedDrafts', '0 03 * * *'], // EVERY_DAY_AT_3AM
    ['PatternsCron', PatternsCron.prototype, 'sweep', '0 02 * * *'], // EVERY_DAY_AT_2AM
    ['RemindService', RemindService.prototype, 'sendScheduledNudgesAtEachOrganisationsHour', '*/5 * * * *'], // the nudges go at nine where each organisation is (R7-a)
    ['ReportsService', ReportsService.prototype, 'weeklyOutcomeLearningReport', '0 8 * * 1'],
    ['ApiWatchCron', ApiWatchCron.prototype, 'pruneIdempotencyRecords', '0 1 * * *'],
    ['AuthCron', AuthCron.prototype, 'pruneOAuthExchangeCodes', '0 4 * * *'],
    ['AnthropicService', AnthropicService.prototype, 'probeTheEngine', '*/5 * * * *'],
    ['BillingService', BillingService.prototype, 'retryStripeEventsWeCouldNotHandle', '15 * * * *'],
  ])('%s.%s is pinned to UTC', (_className, proto, methodName, expectedCronTime) => {
    const opts = cronOptionsFor(proto, methodName as string);
    expect(opts).toBeDefined();
    expect(opts.cronTime).toBe(expectedCronTime);
    expect(opts.timeZone).toBe('UTC');
  });
});

import { Injectable, Logger } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { PrismaService } from '../prisma/prisma.service';
import { runEachJobAtEachOrganisationsHour } from '../../common/at-each-organisations-own-hour';
import { ARequestToldOnWhatsApp } from './a-request-told-on-whatsapp.service';


/** The hour, where each organisation is, that approvers are told what waits for them: the hour it always had in Lagos. */
export const APPROVERS_TOLD_AT = '07:30';

/**
 * ONCE A DAY, EACH APPROVER IS TOLD WHAT WAITS FOR THEM, ONCE (suites at scale; the-approvals-summary.ts).
 *
 * Half past seven in the morning where the organisation is, the hour it has always had, after the requests that waited too long are passed
 * on at seven. It goes before the lead's daily nudge at nine, which also counts what waits for a lead to approve; a lead is sent one routine
 * message a day, so on a day this one reaches a lead first, it is that lead's message. Only what has not been said to the person yet is counted as new. Once across every copy of the API
 * (decision 74, item 7), so nobody is written to twice.
 */
@Injectable()
export class TheApproversSummaryCron {
  private readonly logger = new Logger(TheApproversSummaryCron.name);

  constructor(private readonly prisma: PrismaService, private readonly told: ARequestToldOnWhatsApp) {}

  /* Half past seven where each organisation is, the hour it always had in Lagos (Msingi round 7, R7-a), by the one way a morning job runs
     (common/at-each-organisations-own-hour.ts), once a day for each organisation across every copy of the API. */
  @Cron('*/5 * * * *', { timeZone: 'UTC' })
  async tellApproversWhatWaits(now: Date = new Date()) {
    await runEachJobAtEachOrganisationsHour(this.prisma, [{ name: 'tell-approvers-what-waits', at: APPROVERS_TOLD_AT, run: () => this.tellNow() }], now)
      .catch((err: any) => this.logger.warn(`Could not run the approvers' morning: ${err?.message ?? err}`));
  }

  /** The work itself, without the once-a-day claim, for the spec. */
  async tellNow(now: Date = new Date()): Promise<{ whatsapp: number; email: number; held: number }> {
    const done = await this.told.theMorningSweep(now).catch((err: any) => { this.logger.warn(`Could not tell approvers what waits for them: ${err?.message}`); return { whatsapp: 0, email: 0, held: 0 }; });
    await this.told.theDirectionSweep(now).catch((err: any) => this.logger.warn(`Could not tell the heads of teams that the direction waits for them: ${err?.message}`));
    if (done.whatsapp || done.email) this.logger.log(`Approvers told what waits for them: ${done.whatsapp} on WhatsApp, ${done.email} by email.`);
    return done;
  }
}

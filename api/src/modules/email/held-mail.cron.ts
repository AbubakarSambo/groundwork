import { Injectable, Logger } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { PrismaService, CronLock } from '../prisma/prisma.service';
import { EmailService } from './email.service';
import { theQuietHoursNow } from '../../common/the-clock';

/**
 * A MAIL HELD FOR QUIET HOURS IS SENT WHEN ITS MOMENT COMES. The other half of nothing-lands-at-3am:
 * without this, honouring quiet hours for every sender would silently delete mail at scale. Every
 * fifteen minutes, whatever is due goes, oldest first, and is marked sent so it goes once.
 */
@Injectable()
export class HeldMailCron {
  private readonly logger = new Logger(HeldMailCron.name);

  constructor(private readonly prisma: PrismaService, private readonly email: EmailService) {}

  @Cron('*/15 * * * *', { timeZone: 'UTC' })
  async sendWhatIsDue() {
    await this.prisma.withAdvisoryLock(CronLock.HELD_MAIL, async () => {
      /* Due by its moment, or held for quiet hours and no longer quiet: the person's hours and zone are read as they are now, so widening them lets it go. */
      const candidates = await this.prisma.scheduledEmail.findMany({
        where: { sentAt: null, OR: [{ notBefore: { lte: theQuietHoursNow() } }, { context: { path: ['heldFor'], equals: 'quiet-hours' } }] },
        orderBy: { notBefore: 'asc' },
        take: 200,
      });
      const due: typeof candidates = [];
      for (const row of candidates) {
        if (row.notBefore.getTime() <= theQuietHoursNow().getTime() || await this.email.mayGoNow(row.toAddress)) due.push(row);
      }
      /*
       * WHAT IS HELD FOR ONE PERSON GOES AS ONE MAIL (recording 18, F5.E5; the email side of what WhatsApp does since 89dd2060b). Hajiya
       * Fatima's two "Your team has all checked in" mails, one for each of her check-ins, were held for the night and went at the same
       * moment as two mails. Each row is still claimed and decided on its own; the ones that go to one address go together.
       */
      const forEach = new Map<string, typeof due>();
      for (const row of due) forEach.set(row.toAddress.trim().toLowerCase(), [...(forEach.get(row.toAddress.trim().toLowerCase()) ?? []), row]);
      for (const rows of forEach.values()) {
        const taken: typeof rows = [];
        for (const row of rows) {
          /*
           * CLAIMED BEFORE IT IS SENT, SO ONE HELD MAIL IS ONE DECISION (messages test, 19 October, finding 3). On Thursday 15 October
           * the held "Three of four people have checked in for the third check-in on "Sales team, Q4", and here is what is new" reached
           * Grace half an hour after her WhatsApp summary, while a row for the same email said "suppressed": two runs read the same
           * row before either marked it, one sent it and the other then found her day's message gone. The row is now taken first, by
           * the one run that marks it, and only that run asks the day's rules, at the moment of sending, and sends or holds it back.
           */
          const claimed = await this.prisma.scheduledEmail.updateMany({ where: { id: row.id, sentAt: null }, data: { sentAt: new Date() } }).catch(() => ({ count: 0 }));
          if (!claimed?.count) continue;
          taken.push(row);
        }
        if (!taken.length) continue;
        try {
          await this.email.deliverHeld(taken);
        } catch (err: any) {
          /* Not sent: let go of them, so the next run tries again. */
          await this.prisma.scheduledEmail.updateMany({ where: { id: { in: taken.map((r) => r.id) } }, data: { sentAt: null } }).catch(() => undefined);
          this.logger.error(`Held mail to ${taken[0].toAddress} could not be sent: ${err?.message}`);
        }
      }
      if (due.length) this.logger.log(`Sent ${due.length} held mail(s).`);
    });
  }
}

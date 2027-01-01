import { Injectable, Optional } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { theQuietHoursNow } from '../../common/the-clock';
import { PrismaService, CronLock } from '../prisma/prisma.service';
import { EmailService } from '../email/email.service';
import { WhatsAppService } from './whatsapp.service';
import { sendTheRemindersDue } from '../assistant/a-reminder-they-asked-for';

/** Every five minutes, the reminders people asked for whose moment has come (assistant/a-reminder-they-asked-for.ts). */
@Injectable()
export class TheRemindersGoOutCron {
  constructor(private readonly prisma: PrismaService, private readonly whatsapp: WhatsAppService, @Optional() private readonly email?: EmailService) {}

  @Cron('*/5 * * * *', { timeZone: 'UTC' })
  async sendWhatIsDue(now: Date = theQuietHoursNow()): Promise<void> {
    await this.prisma.withAdvisoryLock(CronLock.REMINDERS, async () => {
      await sendTheRemindersDue({ prisma: this.prisma, whatsapp: this.whatsapp as any, email: (this.email ?? {}) as any, frontendUrl: '' }, now);
    });
  }
}

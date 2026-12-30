import { button, headline, quoted, say, type AWrittenEmail } from '../email/the-email-parts';
import { Injectable, Logger } from '@nestjs/common';
import { OnEvent } from '@nestjs/event-emitter';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../prisma/prisma.service';
import { EmailService } from '../email/email.service';
import { GroundworkEvents, OrgSignedUpEvent, ApiAccessAskedEvent, CallAskedEvent } from '../../common/events';
import { isOneOfUs, recipients, theBackOfficeRoster, RosterAccount, WHAT_A_CALL_IS_ABOUT } from './the-team-is-told';

/**
 * THE TEAM IS TOLD. Three events, one mail each, to everybody on the back-office roster. Recipients
 * are read from the roster on every event, so connecting an account is enough to start receiving
 * them. Best-effort throughout: nothing a customer does waits on our own mail.
 */
@Injectable()
export class TheTeamIsToldService {
  private readonly logger = new Logger(TheTeamIsToldService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly email: EmailService,
    private readonly config: ConfigService,
  ) {}

  private roster(): Promise<RosterAccount[]> {
    return theBackOfficeRoster(this.prisma);
  }

  private app(path: string) {
    return `${(this.config.get<string>('resend.frontendUrl') ?? '').replace(/\/$/, '')}${path}`;
  }

  private async tell(mail: AWrittenEmail, roster?: RosterAccount[]) {
    const to = recipients(roster ?? (await this.roster()));
    if (!to.length) { this.logger.warn(`Nobody on the back-office roster has an account; "${mail.subject}" told nobody.`); return; }
    for (const address of to) await this.email.sendTeamAlert(address, mail);
    this.logger.log(`"${mail.subject}" told ${to.length} on the back office.`);
  }

  @OnEvent(GroundworkEvents.ORG_SIGNED_UP)
  async onOrgSignedUp(e: OrgSignedUpEvent) {
    try {
      const roster = await this.roster();
      if (isOneOfUs({ id: e.organizationId, adminEmail: e.adminEmail }, roster)) return;
      await this.tell({
        subject: `New organisation: ${e.organizationName}`,
        html: headline(`${e.organizationName} signed up`) + say(`Opened by ${e.adminEmail}.`) + button(this.app('/admin'), 'See organisations'),
      }, roster);
    } catch (err: any) { this.logger.warn(`org.signedUp alert failed: ${err?.message}`); }
  }

  @OnEvent(GroundworkEvents.API_ACCESS_ASKED)
  async onApiAccessAsked(e: ApiAccessAskedEvent) {
    try {
      const [org, who] = await Promise.all([
        this.prisma.organization.findUnique({ where: { id: e.organizationId }, select: { name: true } }),
        this.prisma.user.findUnique({ where: { id: e.askedByUserId }, select: { email: true } }),
      ]);
      const said = `${org?.name ?? 'An organisation'} wants API access`;
      await this.tell({ subject: said, html: headline(said) + quoted(e.whatFor, who?.email) + button(this.app('/admin/api-access'), 'Decide') });
    } catch (err: any) { this.logger.warn(`apiAccess.asked alert failed: ${err?.message}`); }
  }

  @OnEvent(GroundworkEvents.CALL_ASKED)
  async onCallAsked(e: CallAskedEvent) {
    try {
      /* A public request has no account or organisation row to read; it names itself. */
      const [org, who] = await Promise.all([
        e.organizationId ? this.prisma.organization.findUnique({ where: { id: e.organizationId }, select: { name: true } }) : null,
        e.askedByUserId ? this.prisma.user.findUnique({ where: { id: e.askedByUserId }, select: { email: true, firstName: true } }) : null,
      ]);
      const orgName = org?.name ?? e.requester?.orgName ?? 'An organisation';
      const about = WHAT_A_CALL_IS_ABOUT[e.subject] ?? e.subject.toLowerCase();
      const first = (who?.firstName ?? e.requester?.name ?? '').trim().split(/\s+/)[0];
      const address = who?.email ?? e.requester?.email ?? null;
      const whose = [first ? `${first}, ${orgName}` : orgName, address].filter(Boolean).join('. ');
      await this.tell({
        subject: `${orgName} wants ${about}`,
        html: headline(`${first || 'Somebody'} wants ${about}`) + (e.note ? quoted(e.note, whose) : say(`${whose}.`)) + button(this.app('/ops/requests'), 'See requests'),
      });
    } catch (err: any) { this.logger.warn(`call.asked alert failed: ${err?.message}`); }
  }
}

import type { DeliveryContext } from './delivery.service';
import type { WhoseEmail } from './the-email-parts';
import { theAssistantsAddress, whichOrganisationWasWrittenTo } from './the-assistants-address';
import { theOrganisationAMailIsAbout } from './the-organisation-a-mail-is-about';
import { theShortName } from '../assistant/ask-name';
import { theLogoAddress } from '../organisation/the-organisations-logo';

/**
 * WHOSE EMAIL IT IS: THE ONE PLACE THE SENDER'S NAME, THE LOGO AND THE REPLY ADDRESS ARE DECIDED (Hafsah, 30 December 2026).
 *
 * An email about the team's work is from the organisation's assistant, "Ask Kijani Cooling", with that organisation's logo and name on top.
 * An email about signing in, a plan, a payment or Groundwork itself is from Groundwork, with Groundwork's mark. Which one it is belongs to the
 * kind of email (its sender), never to whether an organisation could be found: a failed look-up says "Your assistant", never "Groundwork".
 * The sending address never changes.
 */
export const FROM_GROUNDWORK: ReadonlySet<string> = new Set([
  'sendVerificationEmail', 'sendMagicLinkEmail', 'sendSignInLinkEmail', 'sendAddPasswordEmail', 'sendPasswordResetEmail', 'sendAdminOtp',
  'sendCoachRequestReceived',
  'sendFreeMonthEndsSoon', 'sendGroundworkPausesSoon', 'sendPaymentRequestEmail', 'sendParticipantBlockedNudge', 'sendPaymentFailed',
  'sendSubscriptionPaymentFailed', 'sendBillingChangeNotification', 'sendRecordPortabilityNotice', 'sendSubscriptionConfirmed',
  'sendSubscriptionCancelled', 'sendSubscriptionRenewal', 'sendApproachingSessionLimit', 'sendMemberCapWarning', 'sendCareFeeConfirmation',
  'sendContributorCode', 'sendCodeExpiryReminder',
  'sendApiAccessApproved', 'sendApiAccessDeclined', 'sendApiAccessWithdrawn', 'sendWebhookEndpointDying',
  'sendTeamAlert', 'sendTheDailyDeliveryAlert', 'sendTheDailyUsageSummary',
]);

/** The organisation an email is from, as its door needs it. */
export interface TheOrganisation { id: string; name: string | null; slug: string; logoKey: string | null }

/** With no organisation's own name to say. */
const NO_NAME_YET = 'Your assistant';

/**
 * "Ask Kijani Cooling". The name as an email program shows it: the marks a name was typed with by mistake ("GW Admin+@") are left out, and an
 * organisation with no name of its own yet is "Your assistant". In the app the assistant keeps its name (askName).
 */
export function theAssistantsNameInAnEmail(organisationName?: string | null): string {
  const said = (theShortName(organisationName) ?? '')
    .replace(/[^\p{L}\p{M}\p{N}\s&'’.,-]/gu, ' ').replace(/\s+/g, ' ')
    .replace(/^[\s&'’.,-]+|[\s&'’,-]+$/g, '');
  return said ? `Ask ${said}` : NO_NAME_YET;
}

/** The check-in an email's own button opens, by its id or by the id of a session on it. */
const OPENS = /\/(grounds|checkin)\/([A-Za-z0-9-]{8,})/;

/**
 * The organisation this email is about: the one its replies reach, else the one its sender named, else the one whose page its button opens,
 * else the one the reader belongs to. The button is read before the reader, because somebody can belong to two organisations.
 */
export async function theOrganisationItIsFrom(prisma: any, mail: { to: string; html: string; replyTo?: string | null }, context?: DeliveryContext): Promise<TheOrganisation | null> {
  const select = { id: true, name: true, slug: true, logoKey: true };
  const read = async (where: Record<string, unknown>) => (await Promise.resolve(prisma?.organization?.findFirst?.({ where, select })).catch(() => null)) ?? null;
  const slug = whichOrganisationWasWrittenTo(mail.replyTo);
  if (slug) { const org = await read({ slug }); if (org) return org; }
  if (context?.organizationId) { const org = await read({ id: context.organizationId }); if (org) return org; }
  let about: DeliveryContext | undefined = context;
  if (!context?.groundId && !context?.participantId) {
    const [, page, id] = OPENS.exec(mail.html) ?? [];
    const groundId = page === 'grounds' ? id
      : page ? (await Promise.resolve(prisma?.checkIn?.findUnique?.({ where: { id }, select: { groundId: true } })).catch(() => null))?.groundId : undefined;
    if (groundId) about = { kind: 'OTHER', groundId };
  }
  const id = await theOrganisationAMailIsAbout(prisma, mail.to, about);
  return id ? read({ id }) : null;
}

export interface WhoItIsFrom {
  organisation: TheOrganisation | null;
  /** The name and address in the From line. */
  from: string;
  /** What is on top of the page. */
  top: WhoseEmail;
  /** Where a reply goes: the organisation's assistant. Null for Groundwork's own emails. */
  replyTo: string | null;
}

export async function whoItIsFrom(
  prisma: any,
  the: { configuredFrom: string; frontendUrl: string; publicApiUrl?: string | null },
  mail: { to: string; html: string; replyTo?: string | null },
  context?: DeliveryContext,
  sender?: string,
): Promise<WhoItIsFrom> {
  if (sender && FROM_GROUNDWORK.has(sender)) {
    return { organisation: null, from: the.configuredFrom, top: { from: 'groundwork', markUrl: `${the.frontendUrl.replace(/\/$/, '')}/groundwork-mark.png` }, replyTo: null };
  }
  const organisation = await theOrganisationItIsFrom(prisma, mail, context).catch(() => null);
  const name = theAssistantsNameInAnEmail(organisation?.name);
  const address = (the.configuredFrom.match(/<([^>]+)>\s*$/)?.[1] ?? the.configuredFrom).trim();
  return {
    organisation,
    from: `${/[",;:<>@[\]\\.]/.test(name) ? JSON.stringify(name) : name} <${address}>`,
    top: { from: 'organisation', name, logoUrl: organisation ? theLogoAddress(organisation, the.publicApiUrl) : null },
    replyTo: organisation?.slug ? theAssistantsAddress(organisation) : null,
  };
}

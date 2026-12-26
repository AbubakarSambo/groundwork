/**
 * THE ADDRESS AN ORGANISATION'S TEAM WRITES TO, AND THE ONE PLACE IT IS DECIDED.
 *
 * Every organisation's assistant has one address, `assistant+<organisation slug>@<domain>`, on the
 * product's own domain (myground.work). Nothing else builds it, reads it or compares against it:
 * the Reply-To on our own mail, the route that recognises incoming mail, and the local test
 * injector all ask here. If the shape ever changes, it changes in this file.
 *
 * `hello@myground.work` is NOT one of these. It is the company's own inbox for prospects, who have
 * not agreed to be read by anything, and it keeps its own path (a-message-sent-to-us.ts).
 */

import type { DeliveryContext } from './delivery.service';
import { isAMadeUpWorkspaceName, theNameAfterAsk } from '../assistant/ask-name';

const DEFAULT_DOMAIN = 'myground.work';
const LOCAL_PART = 'assistant';
/* A slug is lower-case letters, digits and hyphens (Organization.slug). Anything else is not ours. */
const SLUG = /^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?$/;

type Env = Record<string, string | undefined>;

/** The domain mail to an assistant arrives on. Configurable only so a local run can use its own. */
export function theAssistantMailDomain(env: Env = process.env): string {
  return (env.ASSISTANT_MAIL_DOMAIN || DEFAULT_DOMAIN).trim().toLowerCase();
}

/** The address a team member writes to, and the Reply-To of the mail we send them. */
export function theAssistantsAddress(organisation: { slug: string }, env: Env = process.env): string {
  return `${LOCAL_PART}+${organisation.slug.toLowerCase()}@${theAssistantMailDomain(env)}`;
}

/**
 * Which organisation an incoming address means, by slug, or null when it is not an assistant's
 * address at all (hello@, another domain, a lookalike domain, a plus-tag of something else).
 * Nothing is looked up here: the slug still has to belong to a real organisation.
 */
export function whichOrganisationWasWrittenTo(address: string | null | undefined, env: Env = process.env): string | null {
  const raw = (address ?? '').trim().toLowerCase();
  const angled = raw.match(/<([^>]+)>\s*$/);
  const bare = (angled ? angled[1] : raw).trim();
  const at = bare.lastIndexOf('@');
  if (at < 0) return null;
  const local = bare.slice(0, at);
  const domain = bare.slice(at + 1);
  if (domain !== theAssistantMailDomain(env)) return null;
  const prefix = `${LOCAL_PART}+`;
  if (!local.startsWith(prefix)) return null;
  const slug = local.slice(prefix.length);
  return SLUG.test(slug) ? slug : null;
}

/**
 * GROUNDWORK'S OWN ADDRESS, WITH NO ORGANISATION IN IT: `assistant@<domain>`, the email twin of Groundwork's WhatsApp number (sign-up by
 * chat, 11 December 2026). Somebody with no account writes here first; somebody with one reaches their own organisation's assistant.
 * hello@ stays the company's own inbox.
 */
export function theAssistantItself(env: Env = process.env): string {
  return `${LOCAL_PART}@${theAssistantMailDomain(env)}`;
}

/** Whether an address is Groundwork's own (theAssistantItself), in any of the forms mail carries it. */
export function isTheAssistantItself(address: string | null | undefined, env: Env = process.env): boolean {
  const raw = (address ?? '').trim().toLowerCase();
  const angled = raw.match(/<([^>]+)>\s*$/);
  return (angled ? angled[1] : raw).trim() === theAssistantItself(env);
}

/** The first of the addresses a message was sent to that is an assistant's, so a message copied to several people is still found. */
export function whichOrganisationAmongThese(addresses: Array<string | null | undefined>, env: Env = process.env): { slug: string | null; address: string } | null {
  for (const a of addresses) {
    const slug = whichOrganisationWasWrittenTo(a, env);
    if (slug) return { slug, address: String(a).trim().toLowerCase() };
  }
  /* Written to Groundwork itself rather than to an organisation's assistant: the slug is worked out from who wrote. */
  for (const a of addresses) if (isTheAssistantItself(a, env)) return { slug: null, address: theAssistantItself(env) };
  return null;
}

/**
 * The assistant address of the organisation a reminder or an invitation belongs to, or null for everything else (sign-in links, lead
 * invitations, billing). Read here, beside the address itself, so the email copy file holds copy and no lookups.
 */
export async function theAssistantTheyCanReplyTo(prisma: any, context?: DeliveryContext): Promise<string | null> {
  if (!context || (context.kind !== 'REMINDER' && context.kind !== 'PARTICIPANT_INVITE')) return null;
  try {
    const found = context.participantId
      ? await prisma.groundParticipant.findUnique({ where: { id: context.participantId }, select: { ground: { select: { organization: { select: { slug: true } } } } } })
      : context.groundId
        ? await prisma.ground.findUnique({ where: { id: context.groundId }, select: { organization: { select: { slug: true } } } })
        : null;
    const slug: string | undefined = (found?.ground ?? found)?.organization?.slug;
    return slug ? theAssistantsAddress({ slug }) : null;
  } catch {
    return null;
  }
}

/**
 * WHO A MAIL IS FROM, AS THE READER SEES IT (the 21 December demo run, round 6 group C item 2). Every mail said "Groundwork" as its sender while
 * everything in it spoke as the organisation's assistant, "Ask Halden Abuja". The name is the assistant's (askName's short name, theNameAfterAsk),
 * for the organisation the mail is about: the one its Reply-To reaches, else the check-in or place it is for, else the reader's own organisation.
 * Where no organisation is known (a sign-in link to somebody new), the configured sender stays. The address never changes.
 */
export async function whoAMailIsFrom(
  prisma: any,
  configured: string,
  mail: { to: string; replyTo?: string | null },
  context?: DeliveryContext,
): Promise<string> {
  const address = (configured.match(/<([^>]+)>\s*$/)?.[1] ?? configured).trim();
  try {
    const slug = whichOrganisationWasWrittenTo(mail.replyTo);
    const org: { name: string | null } | null =
      (slug ? await prisma.organization.findFirst({ where: { slug }, select: { name: true } }) : null)
      ?? (context?.participantId ? (await prisma.groundParticipant.findUnique({ where: { id: context.participantId }, select: { ground: { select: { organization: { select: { name: true } } } } } }))?.ground?.organization : null)
      ?? (context?.groundId ? (await prisma.ground.findUnique({ where: { id: context.groundId }, select: { organization: { select: { name: true } } } }))?.organization : null)
      ?? (await prisma.user.findFirst({ where: { email: { equals: mail.to.trim(), mode: 'insensitive' } }, select: { organization: { select: { name: true } } } }))?.organization
      ?? null;
    const named = org?.name && !isAMadeUpWorkspaceName(org.name) ? `Ask ${theNameAfterAsk(org.name)}` : null;
    return named ? `${/[",;:<>@[\]\\]/.test(named) ? JSON.stringify(named) : named} <${address}>` : configured;
  } catch {
    return configured;
  }
}

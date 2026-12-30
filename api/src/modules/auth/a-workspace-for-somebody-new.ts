/**
 * A WORKSPACE FOR SOMEBODY NEW, MADE THE ONE WAY (chat is king, step 2: sign-up by chat; the channels evaluation, 11 December 2026).
 *
 * Somebody who has never used Groundwork wrote on WhatsApp or by email, talked it through, and wants to start. They get what the web's
 * sign-up gives: their own organisation, themselves as its first admin (who cannot be removed by the people they let in), and the
 * signed-up event that starts the free trial and tells our team. Nothing about them is added to any organisation that already exists:
 * a number or address nobody has linked never acts inside somebody else's record (Hafsah, 3 November 2026).
 *
 * BOTH WAYS TO REACH THEM (Hafsah, 11 December 2026: "People must have both emails and WhatsApp even if signing up via WhatsApp. And they
 * may need to verify their email if an admin, since they create the account."). The first conversation asks for whichever of the two
 * they did not write from, so the workspace is made with their real address and their number, and the number is set the way Settings
 * sets it. Their address is not proved by the chat, so a link goes to it (aLinkToConfirmTheirAddress), the same kind of link the web's
 * sign-in sends; opening it marks the address confirmed (AuthService.verifyEmail). Until then nothing goes from them to anybody else's
 * inbox or number (grounds/invitations-wait-for-their-address.ts).
 */
import * as crypto from 'crypto';
import { TokenType } from '@prisma/client';
import { theFirstAdminHoldsIt } from '../users/the-person-who-set-this-up';
import { GroundworkEvents } from '../../common/events';
import { hashed } from './a-token-is-stored-as-its-hash';
import { expiresAtFor } from './how-long-a-link-lasts';

/** A slug no organisation has yet, from a name. The one maker of slugs for new organisations. */
export async function aUniqueSlug(prisma: any, name: string): Promise<string> {
  const baseSlug = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '') || 'workspace';
  let slug = baseSlug;
  let counter = 2;
  while (await prisma.organization.findUnique({ where: { slug } })) slug = `${baseSlug}-${counter++}`;
  return slug;
}

export { anAddressForANumberOnly } from '../entry/an-unclaimed-address';

export interface SomebodyNew {
  /** Their first name and surname as they gave them; the first word is the first name. */
  name: string;
  /** The organisation they named, or none when it is for their own work. */
  organisationName?: string | null;
  /** Their WhatsApp number and their email address. The first conversation does not start without both. */
  phone: string;
  email: string;
}

export async function aWorkspaceForSomebodyNew(
  prisma: any,
  events: { emit: (event: string, payload: any) => unknown } | null | undefined,
  who: SomebodyNew,
): Promise<{ organizationId: string; userId: string; organisationName: string }> {
  const words = who.name.replace(/\s+/g, ' ').trim().split(' ').filter(Boolean);
  const firstName = (words[0] ?? '').slice(0, 40);
  const lastName = words.slice(1).join(' ').slice(0, 100);
  const email = who.email.trim().toLowerCase();
  const organisationName = (who.organisationName ?? '').trim() || `${firstName || 'My'}'s workspace`;
  const slug = await aUniqueSlug(prisma, organisationName);
  const made = await prisma.$transaction(async (tx: any) => {
    /* Made up when no organisation name was given (D-008). */
    const org = await tx.organization.create({ data: { name: organisationName, slug, email, nameMadeUp: !(who.organisationName ?? '').trim() } });
    const user = await tx.user.create({
      data: { organizationId: org.id, email, firstName, lastName, role: 'ADMIN', isEmailVerified: false },
    });
    await theFirstAdminHoldsIt(tx, org.id, user.id);
    return { organizationId: org.id, userId: user.id };
  });
  try {
    events?.emit(GroundworkEvents.ORG_SIGNED_UP, { organizationId: made.organizationId, organizationName: organisationName, adminEmail: email });
  } catch {
    /* The trial and our team's note follow the event; a failed emit leaves the account working. */
  }
  return { ...made, organisationName };
}

/**
 * A LINK TO CONFIRM THE ADDRESS IS THEIRS, the web's own kind (an EMAIL_VERIFICATION token, stored as its hash, opened by
 * AuthService.verifyEmail, which marks the address confirmed). Sent only when no live link is waiting already, so asking twice in a
 * minute does not kill the first link. Returns whether one went now.
 */
export async function aLinkToConfirmTheirAddress(
  prisma: any,
  mailer: { sendVerificationEmail(email: string, firstName: string, token: string): Promise<void> },
  user: { id: string; email: string; firstName: string },
): Promise<boolean> {
  const live = await prisma.emailVerificationToken.findFirst({
    where: { userId: user.id, type: TokenType.EMAIL_VERIFICATION, usedAt: null, expiresAt: { gt: new Date() } },
    select: { id: true },
  });
  if (live) return false;
  const token = crypto.randomBytes(32).toString('hex');
  await prisma.emailVerificationToken.create({
    data: { userId: user.id, token: hashed(token), type: TokenType.EMAIL_VERIFICATION, expiresAt: expiresAtFor('verify an address') },
  });
  await mailer.sendVerificationEmail(user.email, user.firstName, token);
  return true;
}

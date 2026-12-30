/**
 * INVITATIONS WAIT FOR THE ADMIN'S ADDRESS TO BE CONFIRMED (Hafsah, 11 December 2026: "they may need to verify their email if an admin,
 * since they create the account").
 *
 * WHY A HOLD, AND ONLY THIS ONE. On the web nobody unconfirmed can invite anybody: the sign-up makes nothing until the link is opened
 * (AuthService.register parks it in pendingSignup), and the sign-in refuses an address that is not confirmed. Somebody who signs up by
 * chat has their workspace made at once so they can carry on talking, but the address they typed is not proved. So they keep talking and
 * setting up by chat, and what goes from them to other people's inboxes and numbers, the invitations and the WhatsApp openings, waits.
 * Each person is on the check-in, written exactly as an invitation held for an admin's approval is (invitedAt and notifiedAt empty), and
 * the moment the link is opened, every one of them goes (GroundsService.sendWhatWaitedForTheirAddress). Nothing else is held.
 */
import { aLinkToConfirmTheirAddress } from '../auth/a-workspace-for-somebody-new';

/** An admin whose own address is not confirmed yet. Somebody a lead or admin added, who has not opened their invitation, is not held. */
export function theirAddressWaits(user: { role?: string | null; isEmailVerified?: boolean | null } | null | undefined): boolean {
  return !!user && user.role === 'ADMIN' && user.isEmailVerified === false;
}

/** What the admin reads when they add somebody before confirming. */
export const THE_INVITATIONS_WAIT = (email: string, name: string | null) =>
  `Nobody is invited until you confirm your email address. I sent a link to ${email} to confirm it. Open it, and ${name ? `${name.trim().split(/\s+/)[0]}'s invitation goes` : 'the invitations waiting go'} at once.`;

/**
 * The sentence, and a fresh link when the last one has run out or was never sent (aLinkToConfirmTheirAddress sends one only when none is
 * live), so "I sent a link" is always true.
 */
export async function theInvitationsWaitFor(
  prisma: any,
  mailer: { sendVerificationEmail(email: string, firstName: string, token: string): Promise<void> },
  admin: { id: string; email: string; firstName: string },
  name: string | null,
): Promise<string> {
  await aLinkToConfirmTheirAddress(prisma, mailer, admin).catch(() => false);
  return THE_INVITATIONS_WAIT(admin.email, name);
}

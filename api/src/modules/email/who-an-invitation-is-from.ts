import { theAssistantsAddress } from './the-assistants-address';
import type { WhatTheyHold } from './the-direct-words';
import { whatTheyHoldHere } from '../grounds/the-lead-adds-a-whatsapp-number';

/**
 * WHO AN INVITATION TO AN ORGANISATION IS FROM, AND WHERE A REPLY GOES (the 19 December demo run, F1.6, F5.D3), read once for every door that
 * invites somebody to an organisation: the inviter's first name, and the organisation's assistant address, so "reply to this email" is true.
 * Given who is invited, also what they hold there (whatTheyHoldHere, the reader the WhatsApp welcome uses), so the email welcome says what they
 * will be asked about: it never read it, so the stock keeper was told only "when there is something for you to answer" (the 20 December demo
 * run, F5.D3).
 */
export async function whoAnInvitationIsFrom(prisma: any, organizationId: string | null | undefined, byUserId: string | null | undefined, toUserId?: string | null): Promise<{ from: string | null; replyTo: string | null; organizationId: string | null; holds: WhatTheyHold | null }> {
  const [inviter, org, holds]: any[] = await Promise.all([
    byUserId ? Promise.resolve(prisma.user?.findUnique?.({ where: { id: byUserId }, select: { firstName: true } })).catch(() => null) : null,
    organizationId ? Promise.resolve(prisma.organization?.findUnique?.({ where: { id: organizationId }, select: { slug: true } })).catch(() => null) : null,
    organizationId && toUserId ? whatTheyHoldHere(prisma, organizationId, toUserId).catch(() => null) : null,
  ]);
  return { from: inviter?.firstName?.trim() || null, replyTo: org?.slug ? theAssistantsAddress({ slug: org.slug }) : null, holds: holds ?? null, organizationId: organizationId ?? null };
}

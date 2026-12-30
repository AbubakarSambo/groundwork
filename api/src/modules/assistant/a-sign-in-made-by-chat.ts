/**
 * A SIGN-IN MADE IN THE CONVERSATION FOR SOMEBODY ALREADY ON THE LIST (channels month, run 10, R10-2; docs/chat-is-king.md: everything,
 * sign-up included, is done by talking).
 *
 * Faith was on Tumaini's list from Amani's naming, with no sign-in, and asked to use Groundwork for her own team. Members may set up check-ins,
 * but a check-in belongs to a sign-in. She was told to be added on People and to ask again. Now Groundwork makes her sign-in here, by the one
 * rule for anybody an admin did not add (theirPlaceHereOnceAdded): she is in at once with no seat, and an admin is asked to let her in, which
 * they can answer in chat as on People. Her address is not proved by the chat, so a link goes to it (aLinkToConfirmTheirAddress, the 11 December
 * decision). Her roster entry becomes hers, with her number on her sign-in.
 */
import { button, headline, rows, say, type AWrittenEmail } from '../email/the-email-parts';
import { theirPlaceHereOnceAdded } from '../participants/a-guest-is-a-guest-from-the-moment-they-are-added';
import { aLinkToConfirmTheirAddress } from '../auth/a-workspace-for-somebody-new';

/** The kind of the step that waits for their email address, when the list has none for them. */
export const A_SIGN_IN_WAITS_FOR_AN_ADDRESS_KIND = 'a_sign_in_waits_for_an_address';

/** An email address as they typed it, or null. An address is a fixed form, so it is read as one. */
export function theAddressIn(message: string): string | null {
  return /[^\s@<>(),;:"]+@[^\s@<>(),;:"]+\.[a-z]{2,}/i.exec(message)?.[0]?.toLowerCase() ?? null;
}

/** Asked when the list has no address for them. */
export function whatIsYourAddress(does: string): string {
  return `Yes, you can ${does} here. It needs your own sign-in to Groundwork, which I can make for you now. What is your email address?`;
}

/** What they read once it is made: the address, the link, and who has to let them in. */
export function aSignInMadeSaid(input: { email: string; letIn: boolean; admin: string | null; organisation: string }): string {
  const made = `I have made your own sign-in to Groundwork with ${input.email}, and sent a link there to confirm the address is yours.`;
  if (!input.letIn) return made;
  return `${made} I have asked ${input.admin ?? 'the admins'} to let you into ${input.organisation}.`;
}

/** What each admin reads: who is waiting, why, and how to answer by chat (Ask decides a seat as People's "Let them in" does). */
export function aSignInToLetInSaid(input: { name: string; does: string }): AWrittenEmail {
  const first = input.name.split(' ')[0];
  return {
    subject: `${first} is waiting for you to let them in`,
    html: headline(`Let ${first} in?`) + rows([{ icon: input.name, title: input.name, line: `They asked me to ${input.does}.` }])
      + say(`${first} can’t start until an admin lets them in. You can also reply “let ${first} in”.`)
      + button(`${(process.env.FRONTEND_URL || '').replace(/\/$/, '')}/org/members`, 'See who is waiting'),
  };
}

export async function aSignInMadeByChat(
  prisma: any,
  mailer: { sendVerificationEmail(email: string, firstName: string, token: string): Promise<void> },
  organizationId: string,
  person: { id: string; displayName: string | null; phone: string | null },
  email: string,
): Promise<{ userId: string; letIn: boolean } | null> {
  const placed = await theirPlaceHereOnceAdded(prisma, organizationId, email, { name: person.displayName, byAnAdmin: false, addedBy: null, groundId: null });
  const user: any = await prisma.user.findUnique({ where: { email }, select: { id: true, email: true, firstName: true, phoneNumber: true } });
  if (!user) return null;
  if (person.phone && !user.phoneNumber) await prisma.user.update({ where: { id: user.id }, data: { phoneNumber: person.phone } }).catch(() => undefined);
  await prisma.person.updateMany({ where: { id: person.id, linkedUserId: null }, data: { linkedUserId: user.id, email } });
  await aLinkToConfirmTheirAddress(prisma, mailer, user).catch(() => false);
  return { userId: user.id, letIn: placed === 'waiting for a yes' };
}

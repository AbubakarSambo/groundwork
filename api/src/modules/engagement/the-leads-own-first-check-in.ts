import { button, headline, quoted, say, type AWrittenEmail } from '../email/the-email-parts';
import { isNotLetInYet } from '../grounds/who-an-admin-did-not-let-in';
/**
 * THE LEAD WHO MADE A CHECK-IN AND ADDED NOBODY (decision 109; spec sections 4 and 10; section 36, journey 1).
 *
 * Until now the lead was chased about her own check-in the way an invited person is ("Your check-in is waiting"), as if somebody else had asked
 * her. When nobody else is in it, she is sent this instead: it starts from what she set it up for, says she does not need to configure anything
 * else, and asks for the one next step, three people. It never says "invitation" or "complete your setup".
 */
export const LEADS_FIRST_SENDER = 'sendLeadFirstCheckIn';

export function theLeadsFirstWords(label: string, brief: string | null | undefined, link: string): AWrittenEmail {
  /* Her own words, cut to the first sentence: a long brief said back in full reads as a quotation of her. */
  const first = (brief ?? '').trim().replace(/\s+/g, ' ').split(/(?<=[.!?])\s+/)[0]?.replace(/[.!?]+$/, '').trim() ?? '';
  return {
    subject: `${label} is waiting for people`,
    html: headline(`Nobody else is in ${label} yet`) + (first ? quoted(`${first}.`, 'What you wrote when you set it up') : '') + say('Add 3 people to start. I’ll do the rest.') + button(link, 'Add people'),
  };
}

/** Whether anybody besides the lead can answer in this check-in: not managing only, and let in. */
export function nobodyElseIsIn(
  everyone: { id?: string; userId: string | null; managingOnly?: boolean | null; notLetIn?: boolean }[],
  leadUserId: string | null,
): boolean {
  /* Let in, by the rows the one reader at the door marked (group C third review). */
  return !everyone.some((p) => p.userId !== leadUserId && !p.managingOnly && !isNotLetInYet(p));
}

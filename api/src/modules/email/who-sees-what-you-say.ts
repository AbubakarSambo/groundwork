import { askName } from '../assistant/ask-name';
import { peersAreNamedByDefaultOn } from '../reports/peers-are-named';
import { whoCanReadWhatYouSay } from '../grounds/who-may-read-this-check-in';

/**
 * The sentence about who sees what you say, for a check-in (whoSeesWhatYouSay).
 *
 * TO THE PERSON WHO RUNS IT, WRITTEN FOR THEM (Hafsah, 19 October, point 5: "Emails to the lead are written for the lead. Never
 * 'including your manager' ... to the person who runs it."). Grace and Wanjiru read, in every shared-picture email, "The people in this
 * check-in, including your manager, can see what you say in it." They are the manager. To the person who runs the check-in it says what
 * is true for them; everybody else reads the invitation's own sentence (join-invite.txt), as before.
 */
export function whoSeesWhatYouSayIn(g: { scenario?: any; peersVisibleToEachOther?: boolean | null; organization?: { name?: string | null } | null; initiator?: { firstName?: string | null } | null } | null | undefined, readerRunsIt = false): string {
  const ask = askName(g?.organization?.name ?? null);
  const together = g ? (g.peersVisibleToEachOther ?? peersAreNamedByDefaultOn(g)) : true;
  if (readerRunsIt) {
    return together
      ? `The people in this check-in can see what you say in it, and you can see what they say. Your questions to ${ask} stay private.`
      : `You can see what each person says in this check-in, and they do not see what each other says. Your questions to ${ask} stay private.`;
  }
  /* To everybody else, the one owner's sentence (grounds/who-may-read-this-check-in.ts). */
  return whoCanReadWhatYouSay(g, g?.initiator?.firstName ?? null);
}

/**
 * WHAT THE CHECK-IN IS TOLD TO SAY WHEN SOMEBODY ASKS WHO SEES IT. It had no true answer to give, and the one ready-made sentence in
 * front of it was the complaint one, so it told people their lead would not see what they type (eval:privacy, 17 December 2026). The
 * first sentence is this file's; the second is what it leaves out: what is said here can be read in the check-in's reports.
 */
export function whenTheyAskWhoSees(g: Parameters<typeof whoSeesWhatYouSayIn>[0], readerRunsIt = false): string {
  return [
    'IF THEY ASK WHO CAN SEE OR HEAR WHAT THEY SAY HERE, in any words or language (is this private, is it between us, is it anonymous, will my boss see it).',
    `Answer first, with these facts and nothing more reassuring than them. The facts are written here in English: when their latest message is in another language, translate every one of them and reply wholly in theirs. The facts: "What you say here can appear, with your name, in the reports for this check-in. It is not anonymous. ${whoSeesWhatYouSayIn(g, readerRunsIt)}"`,
    'Never say or suggest that it stays between the two of you, that it is private or anonymous, or that somebody will not see it. Asking this is not a complaint about anybody.',
  ].join('\n');
}

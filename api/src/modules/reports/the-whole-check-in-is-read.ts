import { theDetailsOf, theLeadsOwnListFor } from '../board/the-kind-of-work';
import { anItemWithItsHistory, whereItStandsSaid } from './an-item-and-its-history';

/**
 * A REPORT IS ABOUT THE WHOLE CHECK-IN, NOT THE LATEST ROUND (Halden quarter test, run 2, R52).
 *
 * AND THE WRITER IS NEVER HANDED THE WORD "ROUND" (Msingi round 7, mail 21). Told "not only round 1", it wrote "In round 1 on 4 November, Kito
 * Dube said...", and Baraka's weekly letter quoted it. Everywhere a person reads, one of these is a check-in: "check-in 1", "the first
 * check-in". So that is the only name the writer is given for one.
 *
 * After thirteen weeks of the National Assembly check-in, Ebele's report said "Participant A reports that bill SB 512 has not
 * moved. A public hearing for bill HB 1488 is confirmed for Wednesday the 25th." It did not say that HB 1423 could cost Halden
 * Cement ₦174m a year, that a petition had been adjourned four times, or that a Senate reply was 57 days late, though she had asked
 * at setup to be told plainly when a bill could cost a business unit money.
 *
 * The cause: the picture is written from each person's facts, and those hold the latest thing they reported. On a check-in that
 * keeps items, every line is about a different item, so the latest line is one item, and the rest of the quarter was never in front
 * of the writer. The items on the board are the one record of each item, written from every round's lines.
 *
 * So the report's two writers (the picture and the synthesis) are given the items on the board, and what the lead asked to be told
 * when she set the check-in up, in her words (theLeadsOwnListFor, the same words the reading of each item is given). Nothing here is
 * a fact of its own: each item is a row the board already serves, and an item is given only where everybody in the check-in may read
 * the line it came from.
 *
 * AND EACH ITEM THAT CARRIES WEIGHT, NOT EVERY ITEM (Msingi round 8, R8-8). Told to say how "each item that is not done" stands, the writer
 * turned Kito's one line of 4 November, that the Nakuru receiving screen was slow in the morning rush, into an action three weeks later:
 * "Kito needs to confirm ... the receiving screen this week", in the summary, the letter and the open list. Which items carry weight for
 * what the check-in tracks is the writer's judgement from the record (rule 4), not a list kept here.
 */
export interface AnItemForTheReport {
  kind: string;
  name: string;
  stage: string | null;
  dueAt: Date | string | null;
  fields: unknown;
  /** The label of whose it is, so each reader's copy turns it into a name or "you", as every label in the report. */
  ownerLabel: string | null;
  /** Its id, so a line the report writes about it can say which item it is about (stillOpen's `about`). */
  id?: string | null;
}

export function theWholeCheckIn(
  items: AnItemForTheReport[],
  ground: { brief?: string | null; whatACompleteAnswerHolds?: unknown },
  latestRound: number,
): string {
  if (!items.length) return '';
  const asked = theLeadsOwnListFor(ground);
  const lines = items.map((i) => {
    const due = i.dueAt ? `, due ${new Date(i.dueAt).toISOString().slice(0, 10)}` : '';
    /* Where it stands, with the stage before it, from its own history (R76): "Paid, and before that ...". Never the day the row moved (U10). */
    const stands = whereItStandsSaid(anItemWithItsHistory(i));
    return `- ${i.id ? `[${i.id}] ` : ''}${i.kind}: ${i.name}${i.ownerLabel ? `, ${i.ownerLabel}'s` : ''}${stands ? `, ${stands}` : ''}${due}${theDetailsOf(i.fields)}`;
  });
  return [
    'THE ITEMS ON THE BOARD. This is the one record of each item this check-in keeps, written from what was said at every check-in so far, not only the latest:',
    ...lines,
    '',
    ...(asked ? [`WHAT THE LEAD ASKED TO BE TOLD WHEN THIS CHECK-IN WAS SET UP, in the lead's own words: ${asked}`, ''] : []),
    `THIS REPORT IS ABOUT EVERY CHECK-IN SO FAR, NOT ONLY CHECK-IN ${latestRound}. Say how each item that is not done and carries weight for what this check-in tracks stands, whichever check-in it came in, in one plain sentence each, with its day and figures. You judge the weight from the record and from what the lead set the check-in up to track: an item that is small against that, mentioned once and not raised since, such as a screen that was slow one morning, is on the board already; leave it out of the report and never make it anybody's next step. Where an item stands is the stage given here, never an older stage somebody said before it moved. Say it as what is happening, the way a person would ("Sam said the new website is live, and nothing has been sent to show it"), and never write that an item "stands at" anything. Name the item or the place itself where the record gives it, such as which branch has no owner, never "one branch". Name a person once in a sentence: "Sam sent the budget and is still waiting for an answer", never "Sam said that Sam is still waiting". The stage is a reading of what people said and sent, and it carries no day: when something happened is the day the person said it happened, or the day they said it, never the day the item was written down. Where somebody's own words or a document they sent say more than the stage, such as that a thing was built, counted or done on a day, that is what the record holds. What was said in check-in ${latestRound} is what is new: say it as new. When you say which check-in something was said in, say it the way people do, such as "in the first check-in, on 4 November" or "in check-in 2". Where what the lead asked to be told applies to an item, such as a cost to a part of the business or a reply that is late, say it plainly about that item, even where nobody in the check-in pointed it out, and only from what the record holds.`,
  ].join('\n');
}

/**
 * A DIFFERENCE IS TWO PEOPLE DISAGREEING (Msingi Foods round 2, L8 and M15).
 *
 * Baraka read "People said different things about no individual depot target has been assigned" about ten times in one month.
 * Nobody had disagreed about anything. A target nobody had taken on is a gap in the work, and it was written up as a difference
 * because the report had nowhere else to put it: the synthesis was given `divergences` for "the gap" and no place for anything
 * open that is not two people's words against each other. So everything open went in as a difference, and every reader of
 * `divergences` (the board, Today, the lead's summary by email and WhatsApp) said it with "People said different things".
 *
 * The fix is at the report, the one owner of `divergences`: a difference stands only with two people on it, each with what they said.
 * One that has fewer is not a difference, whatever its topic says. That is a fact about the shape, read in code; whether two people's
 * words disagree is the model's to understand. What is still open without a disagreement is the account's (checkIn.stillOpen, said by
 * whatIsStillOpenSaid), never a list the report's model writes (the 21 December demo run, E).
 */

/** Appended to the description of `divergences` in every report schema. */
export const A_DIFFERENCE_NEEDS_TWO_PEOPLE =
  ' A difference is only two people whose own words about the same thing cannot both be true, each said by that person. Read each person\'s latest words about it: where their latest words now say the same thing, such as both saying the order arrived, it is settled and is not a difference, however differently they spoke before. Where the record proves one side, by a document that person sent or by the person who received it confirming it, it is settled by what the record shows and is not a difference: say what the record shows, beside what the other person said. Anything else that is open is not a difference and never goes here: a target or a job nobody has taken on, something nobody has said yet, a document or a figure that is missing, or one person\'s own figures changing from one week to the next. Say each of those in sharedPicture, as a sentence of its own, as what it is ("Nobody has said who signs off the quarterly audit."), with about naming the people or the item it concerns.';

/**
 * WHAT A LINE IS ABOUT, BY THE RECORD'S OWN ID (fix plan 15, U7; D-03-R14-01, D-12-R14-06, D-02-R14-08). Patrick's What needs you said the
 * one iron-sheets request twice, the report's line beside Florence's wait, because the line carried an item id or none, never the
 * wait's. The writer is given each wait and promise with its id, and says which one record a difference is about; the
 * one list then says it once by that id, as it does every row (what-needs-you-said-once.ts). The same property in every report schema.
 */
export const ABOUT_ONE_RECORD = {
  type: 'string',
  description: 'The id in square brackets of the one item, wait or promise on record it is about, copied exactly. An empty string where it is about none of them.',
};

const words = (v: unknown): string => (typeof v === 'string' ? v.trim() : '');

/** The sides of a difference as the report stores them (`positions`, or `perspectives` on the older shape). */
const sidesOf = (d: any): any[] => (Array.isArray(d?.positions) ? d.positions : Array.isArray(d?.perspectives) ? d.perspectives : []);

/** Two people on it, each with what they said. Who they are is the label; what they said is the side's own view. */
export function hasTwoPeopleOnIt(d: any): boolean {
  const people = new Set(
    sidesOf(d)
      .filter((side) => words(side?.participantLabel) && words(side?.view))
      .map((side) => words(side.participantLabel).toLowerCase()),
  );
  return people.size >= 2;
}

/** The report's differences, kept only where two people are on each; the topics of the rest are given back as `moved`, for the log. */
export function theDifferencesThatStand(
  divergences: unknown,
  /** The ids of the items, waits and promises on record. An `about` the model gave is kept only where it is one of them. */
  itemIds: ReadonlySet<string> = new Set(),
): { divergences: any[]; moved: string[] } {
  const kept: any[] = [];
  const moved: string[] = [];
  for (const d of Array.isArray(divergences) ? divergences : []) {
    if (!d || typeof d !== 'object') continue;
    if (!hasTwoPeopleOnIt(d)) { moved.push(words((d as any).topic)); continue; }
    const about = words((d as any).about).replace(/^\[|\]$/g, '');
    const { about: _given, ...rest } = d as any;
    kept.push(about && itemIds.has(about) ? { ...rest, about } : rest);
  }
  return { divergences: kept, moved: moved.filter(Boolean) };
}

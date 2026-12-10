/**
 * A DIFFERENCE IS TWO PEOPLE DISAGREEING (Msingi Foods round 2, L8 and M15).
 *
 * Baraka read "People said different things about no individual depot target has been assigned" about ten times in one month.
 * Nobody had disagreed about anything. A target nobody had taken on is a gap in the work, and it was written up as a difference
 * because the report had nowhere else to put it: the synthesis was given `divergences` for "the gap" and no place for anything
 * open that is not two people's words against each other. So everything open went in as a difference, and every reader of
 * `divergences` (the board, Today, the lead's summary by email and WhatsApp) said it with "People said different things".
 *
 * The fix is at the report, the one owner of `divergences`:
 *   - the model is given a place for what is open without a disagreement (`stillOpen`), and writes each as what it is, in one
 *     plain sentence of its own ("Nobody has taken on the target of twelve site visits yet.");
 *   - a difference stands only with two people on it, each with what they said. One that has fewer is not a difference, whatever
 *     its topic says, and is kept in `stillOpen` in its own sentence. That is a fact about the shape, read in code; whether two
 *     people's words disagree is the model's to understand.
 */

/** What is open in the work without two people disagreeing about it, said as what it is. */
export interface SomethingStillOpen {
  /** One plain, full sentence that says what it is: "Nobody has taken on the target of twelve site visits yet." */
  says: string;
  /**
   * The item on the board it is about, by its id, where it is about one and that id is on record (Msingi round 8, R7-4). Today says
   * one thing once by the record it is about; a still-open line with no id said the cold room again beside its risk.
   */
  about?: string;
  /** What would close it, in one short sentence, or nothing. */
  settledBy?: string;
  /**
   * Whether the lead is needed for it, as the model judged it from the record (Msingi Foods round 6, A8). False keeps it on the board's
   * own list and off what needs the lead on Today, the morning and the weekly letter. A report written before the field reads as true.
   */
  needsTheLead?: boolean;
}

/**
 * THE LEAD IS NEEDED ONLY WHERE THE MODEL SAID SO (Msingi Foods round 6, A8). Baraka's Today listed "Nakuru's receiving screen lags
 * during busy mornings" among the things that needed him, when the depot's supervisor was handling it: every still-open line became a
 * "needs you" line, because nothing asked whether the lead was needed. The report's writer now says so for each one, and every reader
 * of what needs the lead reads it here. Only an explicit false leaves a line out, so a report stored before the field reads as before.
 */
export const theLeadIsNeeded = (o: unknown): boolean => !(o && typeof o === 'object' && (o as any).needsTheLead === false);

const AND_THE_REST_GOES_TO_STILL_OPEN =
  ' A difference is only two people whose own words about the same thing cannot both be true, each said by that person. Read each person\'s latest words about it: where their latest words now say the same thing, such as both saying the order arrived, it is settled and is not a difference, however differently they spoke before. Anything else that is open is not a difference and never goes here: a target or a job nobody has taken on, something nobody has said yet, a document or a figure that is missing, or one person\'s own figures changing from one week to the next. Write each of those in stillOpen, as what it is.';

/** Appended to the description of `divergences` in every report schema. */
export const A_DIFFERENCE_NEEDS_TWO_PEOPLE = AND_THE_REST_GOES_TO_STILL_OPEN;

/** The schema property for `stillOpen`, the same in every report schema. */
export const STILL_OPEN_SCHEMA = {
  type: 'array',
  items: {
    type: 'object',
    properties: {
      says: {
        type: 'string',
        description:
          'One plain, full sentence that says what is open, as what it is. "Nobody has taken on the target of twelve site visits yet." "Nobody has said who signs off the quarterly audit." Never "people said different things", because nobody disagreed. Name the thing, never blame a person. What the lead asked each check-in to give is what a full answer holds where there is something of that kind to give: an answer with nothing of a kind to give (no incident report, because nothing went wrong that week) lacks nothing, so it is never open and never written as somebody who has not stated or not sent something.',
      },
      about: {
        type: 'string',
        description: 'The id in square brackets of the item on the board it is about, copied exactly, where it is about one item. An empty string where it is about no one item.',
      },
      settledBy: {
        type: 'string',
        /* A whole sentence that says who (Msingi round 8, R8-13): "Say who takes the site visits on." taught "Assign the remaining depot and attach proof.", which Baraka read in his weekly letter with nobody in it. */
        description: 'What would close it, in one whole sentence a person could act on today, that says who does it, with their label after "for", for example "The next step is for the initiator to say who takes the site visits on." Never an order with nobody in it ("Assign the remaining site and attach proof."), never a piece that starts with "For", and a day in full ("Friday 4 December", never "4 Dec"). An empty string where the record points at nothing.',
      },
      needsTheLead: {
        type: 'boolean',
        description:
          'Whether the person who runs this check-in must deal with it. True only where they must decide or act themselves, or where money, a date that matters, or a rule they set is at stake. False for a small thing that the person already handling it can settle on their own. A false one stays on the board and is not put in front of the lead as something that needs them.',
      },
    },
    required: ['says', 'needsTheLead'],
  },
  description:
    'What is still open in the work that is NOT two people disagreeing: a target or a job nobody has taken on, something nobody has said, a document or figure that is missing, one person\'s own figures that changed. Each is said as what it is, never as a difference. Empty array if there is nothing like this.',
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

/**
 * The report's differences, kept only where two people are on each, and what is open without a disagreement, each in its own
 * sentence. What the model already put in `stillOpen` comes first; a "difference" with fewer than two people on it follows, said
 * by its own topic sentence.
 */
export function whatIsADifferenceAndWhatIsStillOpen(
  divergences: unknown,
  stillOpen: unknown,
  /** The ids of the items on record. An `about` the model gave is kept only where it is one of them; with none given, none is kept. */
  itemIds: ReadonlySet<string> = new Set(),
): { divergences: any[]; stillOpen: SomethingStillOpen[]; moved: string[] } {
  const kept: any[] = [];
  const moved: string[] = [];
  const open: SomethingStillOpen[] = [];
  const add = (says: string, settledBy: string, needsTheLead?: unknown, about?: string) => {
    const s = says.replace(/\s+/g, ' ').trim();
    if (!s) return;
    const sentence = /[.!?]$/.test(s) ? s : `${s}.`;
    const key = sentence.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
    if (open.some((o) => o.says.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim() === key)) return;
    open.push({ says: `${sentence.charAt(0).toUpperCase()}${sentence.slice(1)}`, ...(settledBy ? { settledBy } : {}), ...(typeof needsTheLead === 'boolean' ? { needsTheLead } : {}), ...(about && itemIds.has(about) ? { about } : {}) });
  };
  for (const o of Array.isArray(stillOpen) ? stillOpen : []) {
    if (typeof o === 'string') add(o, '');
    else add(words((o as any)?.says), words((o as any)?.settledBy), (o as any)?.needsTheLead, words((o as any)?.about).replace(/^\[|\]$/g, ''));
  }
  for (const d of Array.isArray(divergences) ? divergences : []) {
    if (!d || typeof d !== 'object') continue;
    if (hasTwoPeopleOnIt(d)) {
      kept.push(d);
      continue;
    }
    moved.push(words((d as any).topic));
    add(words((d as any).topic), words((d as any).settledBy));
  }
  return { divergences: kept, stillOpen: open, moved: moved.filter(Boolean) };
}

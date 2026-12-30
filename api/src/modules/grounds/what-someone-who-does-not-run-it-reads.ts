import { theirOwnFirstNameAsYour, withoutTheSetupAnswers, withoutAPromiseOfWhoSees } from './what-a-participant-is-told-about-this';

/**
 * WHAT SOMEBODY WHO DOES NOT RUN A CHECK-IN READS ABOUT WHAT IT IS FOR (U.7 third review).
 *
 * One rule for every route that serves a check-in. The check-in's own read (GET /grounds/:id) gave a
 * participant the version everyone reads; the list (GET /grounds) spread the raw brief to them. Read
 * live as Aisha, the person on probation: "...Asked what the questions should focus on, Wanjiru Lead
 * said “Aisha is often late with stock counts”." That is the lead's instruction to Groundwork about
 * her, and it was sitting in the list's payload.
 *
 * What they read is the short version Groundwork writes for the people in the check-in, which the lead
 * confirms before it is kept. Never the brief (decision 75, item 13, below).
 */
/* The cut lives beside theSituationIn now, so the situation is never read with the setup answers
   still in it, whichever route asks (request 41). Re-exported here for the callers that import it. */
export { withoutTheSetupAnswers };

/*
 * DECISION 75, ITEM 13: AND NEVER THE LEAD'S BRIEF ITSELF. Where the short version is missing, the brief's own
 * situation sentences used to stand in. They are the lead's words to the product, and Hafsah decided on 2 October
 * that the brief is never quoted into a participant's check-in. So nothing stands in: the person reads the short
 * version the lead confirmed, or nothing about it, and the goals they may see come separately.
 */
export function whatSomeoneWhoDoesNotRunItReads(
  g: { brief?: string | null; toldToParticipants?: string | null; scenario?: string | null },
  /** Who is reading, where the route knows: the lead's own line about them is never served to them (R9-8, below). */
  reader?: { firstName?: string | null; lastName?: string | null } | null,
): string | null {
  /* On a team update the lead's one line IS the question the team is sent, so it is theirs to read, but never the lead's setup answers after it. */
  const told = withoutAPromiseOfWhoSees(g.toldToParticipants);
  if (g.scenario === 'TEAM_UPDATES') return told || unlessItIsAboutTheReader(withoutTheSetupAnswers(g.brief), reader);
  return told || null;
}

/**
 * THE ONE LINE ABOUT A CHECK-IN IN A MAIL, FOR EACH READER (Msingi round 7, mails 6, 25 and 26). Whoever runs it reads the brief's own line,
 * without the setup answers after it; everybody else reads what they are served about it (above). The invitation and the all-in mail read it
 * here, so the lead's setup words never reach a person who was asked.
 */
export function theLineAboutItFor(g: { brief?: string | null; toldToParticipants?: string | null; scenario?: string | null }, runsIt: boolean): string | null {
  return runsIt ? withoutTheSetupAnswers(g.brief) || null : whatSomeoneWhoDoesNotRunItReads(g);
}

/**
 * A LINE ABOUT THE READER IS NOT SERVED TO THE READER (Msingi round 9, R9-8). Where the short version is missing on a team update, the
 * lead's own line stands in, and Fatuma's invitation and her report mail said "Fatuma Bello sends the depots' weekly spend and her sheet
 * every Friday." to Fatuma. "Fatuma's" is said as "your"; a line that still names the reader is the lead's sentence about them, and turning
 * it into "you" would mean rewriting its verbs and pronouns, so it is left out and the caller says what it says without one.
 * Somebody else with the same first name ("Fatuma Said") is not the reader.
 */
export function unlessItIsAboutTheReader(line: string | null | undefined, reader: { firstName?: string | null; lastName?: string | null } | null | undefined): string | null {
  const text = (line ?? '').trim();
  const first = (reader?.firstName ?? '').trim();
  if (!text || first.length < 2) return text || null;
  const asYour = theirOwnFirstNameAsYour(text, first);
  const esc = (t: string) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const last = (reader?.lastName ?? '').trim();
  const names = new RegExp(`(?<![\\p{L}])${esc(first)}(?:\\s+${last ? esc(last) : '(?!)'}(?![\\p{L}])|(?![\\p{L}])(?!\\s+\\p{Lu}))`, 'u');
  return names.test(asYour) ? null : asYour;
}

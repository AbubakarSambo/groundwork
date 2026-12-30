/**
 * KEEPING WHAT THE REPORT SAID AT THE END OF EACH ROUND.
 *
 * The live `Report` is one row and every round rewrites it, so at day 90 there is one picture and
 * no way to know what the day-14 one said - or that it ever said anything different. A ninety-day
 * account was being re-derived from transcripts rather than read back from the record.
 *
 * This decides two things and touches nothing: whether a completed round is worth keeping, and
 * whether what arrives is a new round or an amendment to one already kept.
 */

export interface RoundPicture {
  sharedPicture: string;
  /** The picture as the writer wrote it, its facts pointers filled as the round stood (one-source plan, step 4, part 6). Null before parts. */
  sharedPictureParts?: unknown[] | null;
  agreements: unknown;
  divergences: unknown;
  centralQuestion: string;
}

export interface Kept extends RoundPicture {
  round: number;
  takenAt: Date;
  amendedAt: Date | null;
}

export type Decision =
  | { keep: false; because: string }
  | { keep: true; as: 'new' }
  | { keep: true; as: 'amendment'; note: string };

/**
 * A ROUND WITH NOTHING IN IT IS NOT A ROUND.
 *
 * A synthesis can complete with an empty picture - one party in, the other silent, the model
 * correctly refusing to invent the missing half. Keeping that as the permanent account of a round
 * would put "nothing was established" in somebody's record for a fortnight where the truth is that
 * the round had not finished.
 */
/*
 * AND A ROUND IS NOT AMENDED WITH WORDS SAID AFTER THE NEXT CHECK-IN OPENED (Msingi round 8, U-B and N-E).
 *
 * Every report write was kept on the highest round everybody had finished, whatever its words. So until the last person finished
 * check-in 2, every write - with Imani's 11 November words in it - amended round 1, and Baraka's "Over time" read "At the end of check-in
 * 1, on 5 November, people saw one thing differently. In the week of 9 November ..."; round 2 then took the 18 November words and round 3
 * the 25 November ones, so the disagreement sat in check-ins 1 and 2 and check-in 3 read settled. When words were said is the day of
 * the line (whenALineWasSaid); words said once the next check-in had opened belong to that check-in, which is kept when it is finished.
 */
export function decide(now: RoundPicture, kept: Kept | null, when: { newestSaid?: Date | null; nextOpenedAt?: Date | null; takenAt?: Date | null } = {}): Decision {
  if (!now.sharedPicture?.trim()) return { keep: false, because: 'the round produced no picture' };
  /* Asked before a round is first kept as well as before it is amended (D-147): a round first kept once the next check-in had words in it
     took them, and Achieng's "At the end of check-in 1, on 14 December" read the 31 December vessel and 4 January. */
  if (when.newestSaid && when.nextOpenedAt && when.newestSaid.getTime() >= when.nextOpenedAt.getTime()) {
    return { keep: false, because: 'it holds words said after the next check-in opened' };
  }
  if (!kept) return { keep: true, as: 'new' };

  /*
   * NOTHING CHANGED, SO NOTHING IS MARKED. Synthesis runs on every check-in completion, and a
   * round that is re-synthesised without changing must not collect a trail of amendments saying
   * it was touched. "Amended" has to mean something when a reader sees it.
   */
  /* Its answers changing is a change: a round that took more answers is taken again at its new last answer, whatever the picture says
     (retest 21, D-08-R20-01: R9-08's round 1 stayed taken at Neema's answer of 17 January after six more answers came into it). */
  const answersMoved = !!when.takenAt && new Date(kept.takenAt).getTime() !== when.takenAt.getTime();
  if (same(now, kept) && !answersMoved) return { keep: false, because: 'nothing about this round changed' };

  return { keep: true, as: 'amendment', note: whatChanged(now, kept) };
}

/*
 * THE PICTURE IS THE SAME WHEN THE WRITER WROTE THE SAME (one-source plan, step 4, part 6). A picture kept as parts reads its facts as the
 * round stood, so a fact that moved since is not a change to the round: its words are compared, never the facts filled into them.
 */
const thePicture = (r: RoundPicture) => (Array.isArray(r.sharedPictureParts) && r.sharedPictureParts.length ? JSON.stringify(r.sharedPictureParts) : r.sharedPicture.trim());

function same(a: RoundPicture, b: RoundPicture): boolean {
  return thePicture(a) === thePicture(b)
    && a.centralQuestion.trim() === b.centralQuestion.trim()
    && JSON.stringify(a.agreements ?? null) === JSON.stringify(b.agreements ?? null)
    && JSON.stringify(a.divergences ?? null) === JSON.stringify(b.divergences ?? null);
}

/**
 * WHAT CHANGED, IN WORDS A PERSON READS.
 *
 * Named parts rather than a diff. Somebody opening a round they read a fortnight ago wants to know
 * that the account of the disagreement moved - not which characters differ.
 *
 * It never says WHY. The cause is a late correction somebody made in their own check-in, and this
 * has no way to know which, so it says what and leaves the rest alone.
 */
/**
 * What a round written again says about why: only what is true of every rewrite. It said "Updated after somebody added to or corrected their
 * own check-in." after a share that nobody corrected (retest 20, D-12-R20-03), and this has no way to know the cause.
 */
export const AN_UPDATE = 'Updated after this check-in closed.';

function whatChanged(now: RoundPicture, kept: Kept): string {
  const moved: string[] = [];
  if (thePicture(now) !== thePicture(kept)) moved.push('the summary');
  if (JSON.stringify(now.agreements ?? null) !== JSON.stringify(kept.agreements ?? null)) moved.push('what was agreed');
  if (JSON.stringify(now.divergences ?? null) !== JSON.stringify(kept.divergences ?? null)) moved.push('where what people said differed');
  if (now.centralQuestion.trim() !== kept.centralQuestion.trim()) moved.push('the question it left open');

  if (!moved.length) return AN_UPDATE;
  const list = moved.length > 1
    ? `${moved.slice(0, -1).join(', ')} and ${moved[moved.length - 1]}`
    : moved[0];

  return `${AN_UPDATE} ${moved.length > 1 ? 'The parts that changed were' : 'The part that changed was'} ${list}.`;
}

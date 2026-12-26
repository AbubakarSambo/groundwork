/**
 * "AND CONFIRM THE NEW NUMBERS WITH AMIR."
 *
 * Off a live second check-in. She said "I will speak to Rita on Thursday and confirm the new numbers
 * with Amir", and the extractor did the right thing by making two commitments of it, because they
 * are two. It kept the conjunction on the front of the second one, so the lead's report carried a
 * line starting "and", under a heading, with nothing in front of it.
 *
 * Splitting a sentence in two is the extractor's job and this does not touch it. What this does is
 * take the join off the front of the half that got it: a word whose only job was to attach this
 * clause to the one before it, in a place where the one before it is not.
 *
 * NOT A REWRITE. Her words are the point of a record entry and every other word of them stays
 * exactly as she said it. Only a leading conjunction goes, and only when the rest is still a
 * sentence worth reading on its own.
 */

/** The joins that get left behind. Not "if"/"when"/"because": those open a clause that means something. */
const A_JOIN_LEFT_BEHIND = /^(?:and|but|so|then|also|plus|or)\b[\s,]*/i;

/** Short enough to be the join and nothing else, which is not an entry at all. */
const THERE_IS_NOTHING_LEFT = 3;

export function theLineWithoutItsDanglingJoin(text: string, readFrom?: { typed: readonly string[]; otherLines: readonly string[] }): string {
  const trimmed = (text ?? '').trim();
  const m = A_JOIN_LEFT_BEHIND.exec(trimmed);
  if (!m) return trimmed;

  const rest = trimmed.slice(m[0].length).trim();
  /* "And." or "So," on its own: leave it exactly as it came rather than store an empty entry. */
  if (rest.length < THERE_IS_NOTHING_LEFT) return trimmed;

  /*
   * A JOIN IS LEFT BEHIND ONLY WHERE A SENTENCE OF THEIRS WAS SPLIT (D-03-R5-02). Brian wrote "Hi Patrick, so far 5 of the 14 fridges are
   * in", and his line was stored as "Far 5 of the 14 fridges are in": "so" was his own word, not a join, because nothing kept was split off
   * before it. Where what they typed is known, the join goes only when the words just before it in their message end another line that is
   * kept; otherwise the line keeps every word, with only its first letter made a capital.
   */
  if (readFrom && !aLineEndsJustBefore(trimmed, readFrom.typed, readFrom.otherLines)) return trimmed.charAt(0).toUpperCase() + trimmed.slice(1);

  /* A sentence starts with a capital. Only the first letter is touched, so "iPhone" stays put. */
  return rest.charAt(0).toUpperCase() + rest.slice(1);
}

const plain = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();

/** Whether, in what they typed, the words just before this line are the end of another line that is kept. */
function aLineEndsJustBefore(line: string, typed: readonly string[], otherLines: readonly string[]): boolean {
  const theLine = plain(line);
  const ends = otherLines.map(plain).filter((o) => o && o !== theLine);
  for (const message of typed.map(plain)) {
    const at = theLine ? message.indexOf(theLine) : -1;
    if (at <= 0) continue;
    const before = message.slice(0, at).trim();
    if (ends.some((o) => before.endsWith(o))) return true;
  }
  return false;
}

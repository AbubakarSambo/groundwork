/**
 * A SENTENCE AS A ROW (Hafsah, 25 October: "Each row: one line of title, at most one line of detail"). A title that would run past one
 * line is split at its first natural break after the fourth word: a second sentence, or a clause that starts ", because" or ", since".
 * Never at ", which": read as "it", it made "It are needed to finish both pages" of ", which are needed" on Amani's Today (Y5, D-08-R19-02),
 * since what "which" stands for, and whether it is one thing or several, is not in the words after it. Never at ", and", ", so" or ", but": what follows them often has no subject of its own, and Zainab's Today read
 * "Failed a third time by Monday 28 December ..." on a line of its own (day 1 retest 4, D-122). The title keeps the person, the action
 * and its object; the rest becomes the detail, so no name, number or day is lost. A title that already fits, or one with a detail of
 * its own, or one with no such break, is left as it is. Never at a bare "since", "because" or "which" with no comma before it either: "since"
 * there is often a preposition, and Zainab's Today read "...and nothing on the record." over "Since Monday 4 January 2027 shows any
 * deliveries ..." (day 1 retest 6, D-122). A comma is what says a new clause starts.
 */
const ONE_LINE = 64;

export function aSentenceAsARow(title: string, detail?: string | null): { title: string; detail?: string } {
  const t = (title ?? '').trim();
  if (detail || t.length <= ONE_LINE) return detail ? { title: t, detail } : { title: t };
  const m = /^(.{20,}?[a-z0-9)”’])(?:\.\s+(?=[A-Z])|,\s+(?=(?:because|since)\b))(.+)$/.exec(t);
  if (!m) return { title: t };
  const head = m[1].replace(/[,;]$/, '');
  const rest = m[2];
  return { title: /[.!?]$/.test(head) ? head : `${head}.`, detail: `${rest.charAt(0).toUpperCase()}${rest.slice(1)}` };
}

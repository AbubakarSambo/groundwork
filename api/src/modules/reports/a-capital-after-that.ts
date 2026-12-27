/**
 * A CAPITAL AFTER "THAT" IS ONLY THE START OF THE WORDS SOMEBODY SAID (D-239).
 *
 * The model joins what a person said after "reported that" and keeps their capital: "Participant A reported that The Tana
 * cleared". A word after "that " is made lower case where the same text also writes it in lower case, so it is an ordinary word
 * ("the"), and is left alone otherwise, so a name ("that Musa booked") stays as written. Applied to every line of a report as it
 * is served, so reports already stored read right too.
 */
export function aCapitalAfterThat<T>(value: T): T {
  const fix = (s: string): string => s.replace(/\bthat (\p{Lu}\p{Ll}+)\b/gu, (whole, word: string) =>
    new RegExp(`(?<![.!?]\\s)\\b${word.toLowerCase()}\\b`, 'u').test(s) ? `that ${word.toLowerCase()}` : whole);
  const walk = (v: any): any => {
    if (typeof v === 'string') return v.includes('that ') ? fix(v) : v;
    if (Array.isArray(v)) return v.map(walk);
    if (v && typeof v === 'object' && !(v instanceof Date)) return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, walk(x)]));
    return v;
  };
  return walk(value);
}

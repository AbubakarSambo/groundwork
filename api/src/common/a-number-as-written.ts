/**
 * ONE NUMBER, AS PEOPLE WRITE IT, IN ONE PLACE (R12-21).
 *
 * A number is a run of digits, or digits grouped in thousands with commas ("3,050,000"). A comma between two runs of digits that are not
 * thousands is a break, as in a sheet's row ("1840000,1010000,200000,3050000"): read as one number, every amount in a CSV was lost. Some seventy
 * readers each wrote their own (`\d[\d,]*`, `\d[\d,.]*`), so a sheet's row was one number to all of them; Ask's figure check flagged every sum worked out
 * from a sheet as made up (run 12, m-halima-6). Every reader of a number in text builds on this shape, and only this one.
 *
 * Decimals, units, currencies and scales ("k", "million") are each reader's own, written around it.
 */
export const A_NUMBER = String.raw`(?:\d{1,3}(?:,\d{3})+(?!\d)|\d+)`;

const EVERY_NUMBER = new RegExp(String.raw`${A_NUMBER}(?:\.\d+)?`, 'g');

/** Every number in a text, as digits with their decimals and no commas: "KES 3,050,000 and 16.5" is ["3050000", "16.5"]. */
export function theNumbersIn(text: unknown): string[] {
  return (String(text ?? '').match(EVERY_NUMBER) ?? []).map((n) => n.replace(/,/g, ''));
}

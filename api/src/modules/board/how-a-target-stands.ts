/**
 * HOW A TARGET STANDS, IN ONE SENTENCE (20-day run, day 02, D-247W): "0 so far. The limit is 2,000." for a limit not to go over, and "3 of 40." for an aim. The board's screens say it with client/src/lib/how-a-target-stands.ts, the same
 * rule; My work, which the server words, reads this. My work read "0 of 2000" and "0 of 2" for Achieng's fuel and clearance limits.
 */
export const isALimit = (o: { direction?: string | null } | null | undefined): boolean => !!o && o.direction === 'LIMIT';

export function howATargetStands(o: { count?: number | null; target: number; direction?: string | null; reported?: boolean | null }): string {
  const say = (n: number) => Number(n).toLocaleString('en-GB');
  const count = say(Number(o.count ?? 0));
  /* Nobody has reported against it: its 0 is not a count (D-322W), the same as the board's screens (client/src/lib/how-a-target-stands.ts). */
  if (o.reported === false) return isALimit(o) ? `The limit is ${say(o.target)}. Nothing has been reported yet.` : 'Nothing has been reported yet.';
  return isALimit(o) ? `${count} so far. The limit is ${say(o.target)}.` : `${count} of ${say(o.target)}.`;
}

/**
 * WHAT HAPPENED, AS THE CONSOLE'S RECENT ACTIVITY SAYS IT (20-day run, day 01, D-016 and D-028).
 *
 * The feed showed its codes ("GROUND CREATED", "CHECKIN COMPLETED"), two words for one thing beside counts that already say "Check-ins
 * created" and "Times people checked in". Each event is said here, once, as a sentence in those same words, and the screen shows it.
 */
export type WhatHappened = 'checkin_completed' | 'ground_created' | 'ground_resolved';

export function whatHappenedSaid(type: WhatHappened, label: string, organisation: string | null | undefined): string {
  const at = organisation?.trim() ? ` at ${organisation.trim()}` : '';
  const it = `“${label?.trim() || 'a check-in with no name'}”`;
  if (type === 'checkin_completed') return `Somebody${at} checked in on ${it}.`;
  if (type === 'ground_created') return `The check-in ${it} was created${at}.`;
  return `The check-in ${it}${at} came to an end.`;
}

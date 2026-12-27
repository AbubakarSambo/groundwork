import { theAccountsGiven, theRoundsTheyGaveAnAccountIn, whoGaveAnAccount, type TheRound } from '../grounds/this-sessions-count';
import { whenTheyAnswered } from '../board/a-day-they-checked-in';

/**
 * THE SESSIONS HELD, AND WHO ANSWERED EACH, AS A FACT FOR THE JUDGEMENT (final real-model check, follow-up 2). Grace ran a daily check-in and
 * answered all three of its sessions; the judgement, told only her promise of "daily check-ins", wrote that she had not held them. This is
 * the record's own count: how many sessions have been answered, on which days, and how many each person answered. Labels only, no names.
 *
 * READ FROM THE ROUND OWNER (D-12-R14-03). It counted COMPLETED rows itself, so Peter Langat's session, finished and then opened again for
 * his emailed checklists, was left out: "Peter answered 0 of the 1 check-in held on Sunday 17 January 2027", while the board, the weekly
 * report and Ask said he had answered on 15 January. Who answered each round is the round's own (theRoundOn, whoGaveAnAccount, by the one
 * rule isAnAccountGiven), in the team's numbering, and a round is held on the day of its first answer (whenTheyAnswered), the board's day.
 */
export function theSessionsHeld(
  round: Pick<TheRound, 'bySession' | 'rows'> | null | undefined,
  people: readonly { participantId: string; who: string }[],
  zone = 'Africa/Nairobi',
): string {
  const sessions = Object.values(round?.bySession ?? {}).filter((s) => whoGaveAnAccount(s).length).map((s) => s.sessionNumber).sort((a, b) => a - b);
  if (!sessions.length) return '';
  const given = theAccountsGiven(round);
  const day = (d: Date) => new Intl.DateTimeFormat('en-GB', { timeZone: zone, weekday: 'long', day: 'numeric', month: 'long' }).format(d);
  const firstDay = (n: number) => given.filter((c) => c.sessionNumber === n).map((c) => whenTheyAnswered(c)).filter((d): d is Date => !!d).sort((a, b) => a.getTime() - b.getTime())[0];
  const lines = sessions.map((n) => { const d = firstDay(n); return `  Check-in ${n} was held${d ? ` on ${day(d)}` : ''}.`; });
  /* Only the people the round counts: a lead who checks in when they choose is not on a round they did not answer (decision 133). */
  const counted = new Set(sessions.flatMap((n) => round?.bySession?.[n]?.onTheCheckIn ?? []));
  const each = people.filter((p) => counted.has(p.participantId)).map((p) => `  ${p.who} answered ${theRoundsTheyGaveAnAccountIn(round, p.participantId).length} of the ${sessions.length} check-ins.`);
  return [`THE Check-ins HELD, read from the record. ${sessions.length} ${sessions.length === 1 ? 'check-in has' : 'check-ins have'} been held. Never say a check-in or a check-in was not held when it is here, and say who did not answer only from these counts.`, ...lines, ...each].join('\n');
}

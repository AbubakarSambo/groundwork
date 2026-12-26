import { theQuietHoursNow } from '../../common/the-clock';
import { howOftenItRuns, theTimeACheckInOpens, THE_TIME_IT_OPENS } from '../grounds/the-check-ins-own-schedule';
import { A_CHECK_IN_TAKES } from '../../common/how-long-a-check-in-takes';
import { theLastDayOf } from '../grounds/when-the-clock-starts';
import { aDayInItsZone } from '../board/a-day-said-in-full';
import { theOrganisationsZone } from '../../common/the-organisations-own-day';
/**
 * HOW OFTEN A CHECK-IN ASKS, IN ONE PLAIN SENTENCE, for the invitation (A3, #/join/invite).
 *
 * The prototype says "About two minutes each weekday, from 4pm, on what moved with your deals." This says the rhythm, the hour it
 * opens where it opens at a set hour, and the check-in's name, all from what setup holds, and nothing it would have to guess (see
 * whenItAsks). It mirrors the scheduler's fields and is never a promise of a date.
 */
export type ACadence = 'DAILY' | 'WEEKLY' | 'FORTNIGHTLY' | 'MONTHLY' | 'SEQUENTIAL' | 'ONE_TIME';

/* How long a check-in takes, from its one owner (common/how-long-a-check-in-takes.ts). */
const ABOUT = A_CHECK_IN_TAKES;

/** "8am", "12pm", "4pm". */
const anHour = (t: { hour: number; minute: number }) => `${t.hour % 12 === 0 ? 12 : t.hour % 12}${t.minute ? `:${String(t.minute).padStart(2, '0')}` : ''}${t.hour < 12 ? 'am' : 'pm'}`;

/**
 * THE INVITATION'S "FROM 4PM" AND TOPIC (Hafsah, 3 November 2026, word for word: "'From 4pm' and the topic in the invitation come from
 * what setup already holds: the check-in's opening time and its name or purpose. If either isn't set, leave it out; don't guess.") The
 * opening time is the schedule's own (theTimeACheckInOpens), said only where a check-in opens at a set hour; the topic is the check-in's
 * name. "It asks about Deal progress every weekday, Monday to Friday, from 8am, and takes about ten minutes."
 */
export function whenItAsks(g: {
  cadence: ACadence | string;
  cadenceAnchorDay?: number | null;
  cadenceDays?: number[] | null;
  workingDays?: number[] | null;
  /** Its own time of day, "HH:MM" (Ground.opensAt); null is 8 in the morning. */
  opensAt?: string | null;
  leadFirstName?: string | null;
  /** The check-in's name, as the topic. Left out where there is none. */
  label?: string | null;
  /** For how long, where the reader is told it here: its last day, or "ended" where it runs until whoever runs it ends it. A page that shows
      the end beside this leaves it out. */
  until?: Date | 'ended' | null;
  /** Its first day, where the reader is told it here and it is still to come: the start the lead was shown at set-up (D-187, D-213). */
  starts?: Date | null;
  timeZone?: string;
}): string {
  const lead = (g.leadFirstName ?? '').trim();
  const time = theTimeACheckInOpens(String(g.cadence), g.opensAt);
  const from = time == null ? '' : `, from ${anHour(time)}`;
  const until = g.until === 'ended' ? `, until ${lead || 'the person who runs it'} ends it`
    : g.until ? `, ${g.cadence === 'ONE_TIME' ? 'closing' : 'until'} ${aDayInItsZone(g.until, g.timeZone ?? 'Africa/Lagos', g.cadence === 'ONE_TIME')}` : '';
  const starts = g.starts ? `, starting on ${aDayInItsZone(g.starts, g.timeZone ?? 'Africa/Lagos', true)}` : '';
  /*
   * ONE FULL SENTENCE (the 21 December demo run, F4.D3). It was the pieces of one, "About ten minutes every weekday, Monday to Friday, from 8am,
   * until Fatima ends it, for Federal requests.", and every welcome, invitation and email read it as a clipped half line. The same facts, as a
   * sentence: what it asks about, how often, from when, until when, and how long it takes.
   */
  const topic = g.label?.trim() ? ` about ${g.label.trim().replace(/[.\s]+$/, '')}` : '';
  const takes = `, and takes ${ABOUT.charAt(0).toLowerCase()}${ABOUT.slice(1)}`;
  const said = (rhythm: string) => `It asks${topic}${rhythm ? ` ${rhythm}` : ''}${from}${starts}${until}${takes}.`;
  /* How often, in the one wording every page reads (howOftenItRuns, staging check S18). */
  if (g.cadence === 'SEQUENTIAL') return said(lead ? `each time ${lead} checks in` : 'each time the person who runs it checks in');
  if (g.cadence === 'ONE_TIME') return `It asks${topic} once${starts}${g.until === 'ended' ? '' : until}${takes}.`;
  return said(howOftenItRuns(g));
}

/**
 * HOW OFTEN AND FOR HOW LONG, FOR AN EMAIL ABOUT ONE CHECK-IN (D-104). The lead named to run it and the people invited to it were not told
 * either. Read from the check-in itself, in the invitation page's words, with its last day in the organisation's own zone.
 */
export async function theScheduleOfACheckIn(prisma: any, groundId: string | null | undefined): Promise<string | null> {
  if (!groundId) return null;
  const g = await Promise.resolve().then(() => prisma.ground.findUnique({
    where: { id: groundId },
    select: { organizationId: true, cadence: true, cadenceAnchorDay: true, ...THE_TIME_IT_OPENS, cadenceDays: true, workingDays: true, label: true,
      createdAt: true, startsAt: true, endsAt: true, timelineDays: true, runsUntilEnded: true, initiator: { select: { firstName: true } } },
  })).catch(() => null);
  if (!g?.cadence) return null;
  const last = g.runsUntilEnded || (!g.endsAt && !g.timelineDays) ? 'ended' : theLastDayOf(g);
  const timeZone = (await Promise.resolve().then(() => theOrganisationsZone(prisma, g.organizationId)).catch(() => null)) || 'Africa/Lagos';
  /* Its first day, while it is still to come: the people invited before it starts read when it starts (D-187: "every Friday, until 22 April", no start). */
  const starts = await theFirstDayItAsks(prisma, groundId, g.startsAt);
  return whenItAsks({ ...g, opensAt: (g as any).opensAt ?? null, leadFirstName: g.initiator?.firstName ?? null, until: last, starts, timeZone });
}

/**
 * THE DAY IT FIRST ASKS ANYBODY, WHILE THAT IS STILL TO COME (D-246M). The invitation read the start only from a start the lead typed, so
 * D2T Field plan, set "every Tuesday" with no start said, was invited with no first day while Patrick was told Tuesday 19 January. The first
 * day is the day its first check-in opens, the row the scheduler opens (availableFrom), as Ask reads it; the typed start where no row is made
 * yet. Null once it has begun: then it asks now.
 */
export async function theFirstDayItAsks(prisma: any, groundId: string | null | undefined, startsAt?: Date | string | null, now: Date = theQuietHoursNow()): Promise<Date | null> {
  if (!groundId) return null;
  const first: any = await Promise.resolve().then(() => prisma.checkIn?.findFirst?.({ where: { groundId, isSetup: false }, orderBy: [{ sessionNumber: 'asc' }, { availableFrom: 'asc' }], select: { availableFrom: true } })).catch(() => null);
  const day = first?.availableFrom ? new Date(first.availableFrom) : startsAt ? new Date(startsAt) : null;
  return day && day.getTime() > now.getTime() ? day : null;
}

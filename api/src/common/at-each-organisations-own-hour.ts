import { AsyncLocalStorage } from 'async_hooks';
import { onceAcrossCopies } from '../modules/prisma/once-across-copies';
import { everyRowAPageAtATime } from '../modules/whatsapp/every-row-a-page-at-a-time';
import { inTheOrganisationsDay, theOrganisationsZone, THE_PRODUCTS_OWN_ZONE } from './the-organisations-own-day';

/**
 * EVERY MORNING MESSAGE GOES AT ITS HOUR WHERE THE ORGANISATION IS (Msingi round 7, R7-a).
 *
 * The missed check-ins, the lead's nine o'clock nudge, the weekly insights, the follow-up after a report, who has gone quiet, the
 * morning reminders and the weekly letters each ran once, at a fixed hour in Lagos, for every organisation at once. Msingi is in
 * Nairobi, two hours ahead: its lead's "nine o'clock" nudge reached her at eleven, and an organisation in London had it at eight.
 *
 * Now there is one way a morning job runs. A job is said once, with its hour as the organisation reads a clock ("09:00") and the days
 * it goes. Every five minutes each organisation's own time is read (`theOrganisationsZone`, the one source the board and the letters
 * read), and a job whose hour has come there runs for that organisation alone, inside its own day, once for that day across every
 * copy of the API. A server that was down catches up within three hours, never in the night.
 *
 * WHAT "FOR THAT ORGANISATION ALONE" MEANS. A sweep chooses its rows with `inThisRunsOrganisation()`: the organisation this run is for,
 * or every organisation when nothing set one (a test, the test bed calling a sweep by name), as before.
 */
export interface AJobAtTheOrganisationsHour {
  /** The job's name, as the record of runs keeps it. */
  name: string;
  /** Its hour as the organisation reads a clock, "HH:MM". */
  at: string;
  /** The days it goes, 0 for Sunday to 6 for Saturday. Every day when left out. */
  days?: number[];
  run: () => Promise<unknown>;
}

/** How late a job may still go after its hour, for a server that was down at the time. */
export const IT_MAY_STILL_GO_FOR_MINUTES = 180;

const theRunsOrganisation = new AsyncLocalStorage<string>();

/** The part of a sweep's `where` that keeps it to the organisation this run is for; nothing when the run is for every organisation. */
export function inThisRunsOrganisation(): { organizationId?: string } {
  const id = theRunsOrganisation.getStore();
  return id ? { organizationId: id } : {};
}

/** The organisation's wall clock: its date, weekday and minute of the day. */
export function theClockThere(now: Date, zone: string): { day: string; weekday: number; minute: number } {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat('en-GB', { timeZone: zone, year: 'numeric', month: '2-digit', day: '2-digit', weekday: 'short', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })
      .formatToParts(now).map((p) => [p.type, p.value]),
  );
  const weekday = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(parts.weekday);
  return { day: `${parts.year}-${parts.month}-${parts.day}`, weekday, minute: Number(parts.hour) * 60 + Number(parts.minute) };
}

const minuteOf = (at: string) => { const [h, m] = at.split(':').map(Number); return h * 60 + m; };

/**
 * Runs each job whose hour has come where each organisation is. The jobs are run in the order given, so a job said first goes first
 * in every organisation. Returns what ran, as "job|organisation".
 */
export async function runEachJobAtEachOrganisationsHour(
  prisma: any,
  jobs: AJobAtTheOrganisationsHour[],
  now: Date = new Date(),
  /** Only these organisations, where a job is about a few (the ones that switched a suite on); every organisation when left out. */
  only?: string[],
): Promise<string[]> {
  const organisations: { id: string }[] = only
    ? [...new Set(only)].map((id) => ({ id }))
    : await everyRowAPageAtATime((page: any) => prisma.organization.findMany({ select: { id: true }, ...page }), 1000);
  const ran: string[] = [];
  for (const org of organisations) {
    const zone = (await theOrganisationsZone(prisma, org.id).catch(() => null)) ?? THE_PRODUCTS_OWN_ZONE;
    const there = theClockThere(now, zone);
    for (const job of jobs) {
      if (job.days && !job.days.includes(there.weekday)) continue;
      const since = there.minute - minuteOf(job.at);
      if (since < 0 || since >= IT_MAY_STILL_GO_FOR_MINUTES) continue;
      const went = await onceAcrossCopies(prisma, `${job.name}|${org.id}`, there.day, () =>
        theRunsOrganisation.run(org.id, () => inTheOrganisationsDay(zone, () => job.run())),
      ).catch(() => false);
      if (went) ran.push(`${job.name}|${org.id}`);
    }
  }
  return ran;
}

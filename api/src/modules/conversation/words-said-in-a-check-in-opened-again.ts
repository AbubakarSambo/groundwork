import { CheckInStatus, TurnRole } from '@prisma/client';
import type { TheAssessment } from './the-assessment';

/**
 * WORDS SAID IN A CHECK-IN OPENED AGAIN REACH THE RECORD ONCE THE PERSON HAS GONE QUIET (Msingi round 7, R7-14; findings U1 and N6).
 *
 * Lerato's stock check-in closed on Wednesday 4 November. On Monday 9 November she wrote "Kisumu stock count done and loaded into Ledgerline
 * on Saturday", which went into the same check-in, opened again for the rest of its period (grounds/the-session-for-a-day.ts). The record, and
 * through it the waits, the promises, the board's items, the risks, the report and the lead's morning, was written only when a check-in closed,
 * and hers closed again only on 10 November, after Baraka's morning was written. So he read "no update has come in since it was reported on
 * 4 November", about a count she had said was done the day before.
 *
 * Hafsah, 8 December: "do whats best for the client". A check-in opened again has already been finished once: its record is there, and what
 * is said in it now adds to that record. It is read again, by the same one path a close uses (assessAndThenRead), once the person has been
 * quiet for READ_AGAIN_AFTER_QUIET_MS, and not after each message: reading it after each message ran a whole close per message (the read,
 * the readers, the report written again), which six messages a minute apart made six times (tester, 8 December). The half-hourly sweep that
 * already closes quiet check-ins (grounds.cron.ts) runs it, so the quiet is counted on the product's clock, the clock the test bed moves.
 *
 * ONE OWNER OF THE MOMENT. Nothing new is stored: the moment is the person's last message in it plus the quiet, and whether it is still owed is
 * whether the check-in's last read holds every message they sent, by turn id. A read the model could not give still holds every message (the
 * assessment keeps each one whole) and is owed through writeOrOwe: the owed pass tries it again on its own timetable, so the sweep does not.
 */
export const READ_AGAIN_AFTER_QUIET_MS = 10 * 60 * 1000;

/**
 * THE WINDOW IN WHICH THE SWEEP READS IT: from READ_AGAIN_AFTER_QUIET_MS to READ_AGAIN_UNTIL_MS after their last message, so at most two
 * half-hourly sweeps try (R7-14, reviewer). A read that threw and kept nothing would otherwise be tried by every sweep until the twelve-hour
 * close, about twenty-two times, each owing another write; and every sweep would fetch every turn of every check-in opened again. Past the
 * window, the clock's own close after twelve quiet hours reads whatever is still not read, as it always did: that is the backstop.
 */
export const READ_AGAIN_UNTIL_MS = 70 * 60 * 1000;

/**
 * At most THE_MOST_ONE_SWEEP_READS check-ins read by one sweep, the longest quiet first, and none started once THE_SWEEPS_BUDGET_MS has passed:
 * the sweep runs inside its lock. The rest are read by the next sweep, while they are still in the window.
 */
export const THE_MOST_ONE_SWEEP_READS = 10;
export const THE_SWEEPS_BUDGET_MS = 5 * 60 * 1000;

/** Whether a check-in whose person last wrote at `last` is in the sweep's window at `now`. */
export const inTheWindow = (last: Date, now: Date): boolean =>
  now.getTime() - last.getTime() >= READ_AGAIN_AFTER_QUIET_MS && now.getTime() - last.getTime() <= READ_AGAIN_UNTIL_MS;

/** The sweep's question to the database: check-ins opened again whose person's last message is inside the window at `now`. */
export const theOnesInTheWindow = (now: Date) => ({
  ...A_CHECK_IN_OPENED_AGAIN,
  turns: {
    some: { role: TurnRole.PERSON, createdAt: { gte: new Date(now.getTime() - READ_AGAIN_UNTIL_MS), lte: new Date(now.getTime() - READ_AGAIN_AFTER_QUIET_MS) } },
    none: { role: TurnRole.PERSON, createdAt: { gt: new Date(now.getTime() - READ_AGAIN_AFTER_QUIET_MS) } },
  },
});

/** A check-in finished once and taking words again: under way, with its first close still stamped. */
export const A_CHECK_IN_OPENED_AGAIN = { status: CheckInStatus.IN_PROGRESS, completedAt: { not: null } } as const;

/** How the check-in's last read says it ended, kept when it is read again: it was finished once, and taking words again does not change how. */
export function howItEndedBefore(a: TheAssessment | null): 'finished by the person' | 'closed by the clock' | null {
  const how = a?.about?.howItEnded;
  if (how === 'declined' || how === 'setup saved') return null;
  return how === 'closed by the clock' ? 'closed by the clock' : 'finished by the person';
}

async function theirMessages(prisma: any, checkInId: string): Promise<{ id: string; createdAt: Date }[]> {
  const theirs: { id: string; content: string | null; createdAt: Date }[] = (await Promise.resolve(prisma?.conversationTurn?.findMany?.({
    where: { checkInId, role: TurnRole.PERSON },
    select: { id: true, content: true, createdAt: true },
  })).catch(() => [])) ?? [];
  return theirs.filter((t) => String(t.content ?? '').trim()).map((t) => ({ id: t.id, createdAt: new Date(t.createdAt) }));
}

/**
 * Whether they said something the check-in's last read did not take in: a message of theirs, with words, that is not among the messages it
 * read. By turn id, never by words. `aFailedReadCounts`: a read the model could not give still names every message it was given; the sweep
 * counts it as read (the owed pass tries it again), and a close reads it again as it always has.
 */
export async function somethingTheySaidIsNotReadYet(prisma: any, checkInId: string, a: TheAssessment | null, o: { aFailedReadCounts?: boolean } = {}): Promise<boolean> {
  const said = await theirMessages(prisma, checkInId);
  if (!said.length) return false;
  if (!a || (a.measure?.modelFailed && !o.aFailedReadCounts)) return true;
  const read = new Set((a.messages ?? []).map((m) => m.turnId).filter(Boolean));
  return said.some((t) => !read.has(t.id));
}

/** When they last wrote in it. Null when they have said nothing in it. */
export async function theirLastMessageAt(prisma: any, checkInId: string): Promise<Date | null> {
  const said = await theirMessages(prisma, checkInId);
  return said.length ? new Date(Math.max(...said.map((t) => t.createdAt.getTime()))) : null;
}

/** How long a read of a check-in waits for the one before it, at most. A model call that never answers must not hold a close for ever. */
export const THE_LONGEST_WAIT_MS = 5 * 60 * 1000;

/** The check-ins being read now, by id. */
const underway = new Map<string, Promise<unknown>>();

/**
 * One at a time for a check-in opened again: the sweep's read and its close. Each waits for the one before it, so the second reads the lines
 * the first wrote and writes none again; but never longer than `longestWaitMs`, after which it goes ahead (and the writer's own check, that a
 * line already on the record is not written again, still holds). Only these two use it: a first close, a decline, setup's save and the owed
 * pass read as they always have, behind nothing.
 */
export function oneAtATimeFor<T>(checkInId: string, work: () => Promise<T>, longestWaitMs: number = THE_LONGEST_WAIT_MS): Promise<T> {
  const before = underway.get(checkInId);
  let timer: ReturnType<typeof setTimeout> | null = null;
  const waited = before
    ? Promise.race([before.catch(() => undefined), new Promise<void>((ok) => { timer = setTimeout(ok, longestWaitMs); })]).finally(() => { if (timer) clearTimeout(timer); })
    : Promise.resolve();
  const mine = waited.then(work);
  underway.set(checkInId, mine);
  const done = () => { if (underway.get(checkInId) === mine) underway.delete(checkInId); };
  mine.then(done, done);
  return mine;
}

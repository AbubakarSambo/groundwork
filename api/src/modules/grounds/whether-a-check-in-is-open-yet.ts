/**
 * WHETHER A CHECK-IN IS OPEN YET, BY THE SERVER'S CLOCK, SAID ONCE (20-day run, day 01, D-066).
 *
 * Thabo opened his check-in tab at 11:19 on Monday 11 January and read "Your next check-in opens on Monday 11 January at 8am." and,
 * on the board, "Check-in 5 opens on 11 January.", while Today said his check-in was open. Today asks the server; the check-in tab,
 * the board and the end of a check-in each compared the row's opening time with the browser's own clock. Two owners of one fact, and
 * a browser's clock is not the organisation's. The server says it for every row it serves, and the pages read it.
 *
 * A row opens later only while it has not started and its opening time is still to come. A started row is open whatever its time says
 * (that time gates a check-in nobody has started), and a row with no opening time is not waiting for one.
 */
export function itOpensLater(row: { status?: string | null; availableFrom?: Date | string | null }, now: Date = new Date()): boolean {
  if (row.status !== 'NOT_STARTED' || !row.availableFrom) return false;
  const opens = new Date(row.availableFrom).getTime();
  return Number.isFinite(opens) && opens > now.getTime();
}

/** Each row as served, with whether it opens later. */
export function withWhetherEachOpensLater<T extends { status?: string | null; availableFrom?: Date | string | null }>(rows: T[], now: Date = new Date()): (T & { opensLater: boolean })[] {
  return (rows ?? []).map((r) => ({ ...r, opensLater: itOpensLater(r, now) }));
}

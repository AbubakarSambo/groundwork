/**
 * SHARING A REPORT IS A JOB THE SERVER FINISHES (25 December 2026).
 *
 * The report is written again first where the record has moved, which took about six minutes on the test server, and all of it happened
 * inside the lead's press. Leaving the page lost sight of it, a second press ran it a second time, and a restart stopped it half way.
 *
 * A press is now kept as one row for each check-in number (`report_shares`), and the server works through it. While it is being worked on a
 * second press starts nothing. A share whose server stopped is taken up again within a quarter of an hour. This file holds the rules and the
 * sentences; ReportsService does the work.
 */

/** A share being worked on says so every minute. One that has not for this long was left by a server that stopped, and is taken up again. */
export const A_SHARE_LEFT_BEHIND_AFTER_MS = 5 * 60 * 1000;
export const A_SHARE_SAYS_IT_IS_WORKED_ON_EVERY_MS = 60 * 1000;

/** The shares still to finish that nobody is working on. */
export const aShareNobodyIsWorkingOn = (now: Date) => ({
  finishedAt: null,
  failedAt: null,
  OR: [{ workingAt: null }, { workingAt: { lt: new Date(now.getTime() - A_SHARE_LEFT_BEHIND_AFTER_MS) } }],
});

export type WhoWasTold = { sent: number; failed: number; alreadyTold: number; notAsked: number };
export type AShare = { finishedAt: Date | null; failedAt: Date | null; sharedAs: string | null; told: unknown };

export type HowTheShareIsGoing = WhoWasTold & {
  sessionNumber: number;
  /** What the page shows: 'NOT_SHARED' is a report nobody has pressed Share on and whose time has not come. */
  state: 'NOT_SHARED' | 'SHARING' | 'SHARED' | 'FAILED';
  sharedAs: 'NAMED' | 'ANONYMOUS';
  says: string;
};

/** How a check-in's share is going: the press's own row where there is one, or whether the check-in is shared (its set time shares it too). */
export function howTheShareIsGoing(sessionNumber: number, share: AShare | null, released: boolean): HowTheShareIsGoing {
  const state = share?.failedAt ? 'FAILED' : share && !share.finishedAt ? 'SHARING' : released ? 'SHARED' : 'NOT_SHARED';
  const report = `The report of check-in ${sessionNumber}`;
  const says = {
    SHARING: `${report} is being shared. You can leave this page and it will still be shared.`,
    SHARED: `${report} is shared with the team.`,
    FAILED: released
      ? `${report} is shared, but not everybody could be told. Press Share to try again.`
      : `${report} was not shared, because something went wrong on our side. Press Share to try again.`,
    NOT_SHARED: `${report} is not shared yet.`,
  }[state];
  const told = (share?.told ?? {}) as Partial<WhoWasTold>;
  return {
    sessionNumber, state, says,
    sharedAs: share?.sharedAs === 'ANONYMOUS' ? 'ANONYMOUS' : 'NAMED',
    sent: told.sent ?? 0, failed: told.failed ?? 0, alreadyTold: told.alreadyTold ?? 0, notAsked: told.notAsked ?? 0,
  };
}

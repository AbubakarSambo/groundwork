import { theReportTheyRead } from './the-assessment';
import { theReadIsStillToCome } from './the-read-is-owed';
/**
 * WHERE A SESSION'S OWN REPORT STANDS.
 *
 * `CheckIn.sessionReport` is written only by the sign-in-free entry chat, when somebody finishes and makes an account. A session run
 * while signed in never writes it, and no background job writes it afterwards. So a finished session with `report: null` is not being
 * written: it will never come. The screen polled for it forever and said it was still being written. The reply now says which of the
 * three it is, in a full sentence, so no page has to guess.
 */
export type TheStateOfASessionReport = 'ready' | 'open' | 'being-read' | 'not-kept';

export function whereASessionsReportStands(input: { report: unknown; finishedAt: Date | null; readIsStillToCome?: boolean; /** Their own report is kept and drawn beside this ("Here is what you shared"). */ theirOwnReportIsKept?: boolean }): { state: TheStateOfASessionReport; says: string } {
  /* A report that is kept and drawn below is a report that was kept: "No report was kept" above "Here is what you shared" was both at once (run 9). */
  if (input.report || (input.finishedAt && input.theirOwnReportIsKept)) return { state: 'ready', says: 'This is the report this check-in ended on.' };
  if (!input.finishedAt) return { state: 'open', says: 'This check-in is still open, so it has no report of its own yet.' };
  /* A read that failed is still owed and will land: that is "not read yet", never "not kept" (the read is tried again by the scheduled pass). */
  if (input.readIsStillToCome) return { state: 'being-read', says: 'Groundwork is still working out the report for this check-in. What you said is below, and the report will appear here when it is ready.' };
  /* "No report was kept" was said straight after Amani finished, and her report then appeared on the same tab (release test, 21 November
     2026, bug 15): the end of a check-in writes it a little later. Nothing here can know it will never come, so it says only what is true now. */
  return { state: 'not-kept', says: 'There is no report for this check-in yet. What you said is below.' };
}

/**
 * THEIR OWN REPORT IS KEPT FOR THIS CHECK-IN, NOT AN EARLIER ONE (D-255A, day 01 retest 14). The person's own report is one column on
 * their row (soloArtifact), rewritten as each check-in ends. Read as "kept" for any check-in, it made check-in 5 ready as soon as it was
 * finished, from check-in 4's report: Pieter's board said "Your own report is ready now" for fifteen minutes, and the link showed check-in
 * 4's text. It is this check-in's only where it was written at or after this check-in finished.
 */
export function theirOwnReportIsForThisCheckIn(participant: { soloArtifact?: string | null; soloArtifactAt?: Date | string | null } | null | undefined, finishedAt: Date | string | null | undefined): boolean {
  if (!participant?.soloArtifact || !participant.soloArtifactAt || !finishedAt) return false;
  return new Date(participant.soloArtifactAt as any).getTime() >= new Date(finishedAt as any).getTime();
}

/**
 * WHICH OF THESE CHECK-INS HAVE THEIR REPORT READY, BY THE SAME STATE THE END OF A CHECK-IN READS (D-255A). The board said "Your own
 * report is ready now" and You listed "Your report ... Read it" as soon as the check-in was finished, for about ten minutes before the
 * report existed, while the link said "This check-in is still open". Every line that says a report is ready reads this, so it says so
 * only when `whereASessionsReportStands` does. Never throws: a check that cannot be made says not ready.
 */
export async function theCheckInsWhoseReportIsReady(prisma: any, checkInIds: string[]): Promise<Set<string>> {
  if (!checkInIds.length) return new Set();
  const rows: any[] = (await Promise.resolve(prisma?.checkIn?.findMany?.({
    where: { id: { in: checkInIds } },
    select: { id: true, sessionReport: true, writesOwed: true, completedAt: true, participant: { select: { soloArtifact: true, soloArtifactAt: true } } },
  })).catch(() => [])) ?? [];
  const asked = new Set(checkInIds);
  return new Set(rows.filter((r) => asked.has(r.id) && whereASessionsReportStands({
    report: theReportTheyRead(r.sessionReport) ?? null,
    finishedAt: r.completedAt ?? null,
    readIsStillToCome: theReadIsStillToCome(r),
    theirOwnReportIsKept: theirOwnReportIsForThisCheckIn(r.participant, r.completedAt),
  }).state === 'ready').map((r) => r.id));
}

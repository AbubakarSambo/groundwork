/**
 * A REPORT IS WRITTEN AGAIN WHEN SOMETHING NEW COMES IN, AND ONLY THEN (Halden round 3, group 15; R75, decision 7).
 *
 * The hourly catch-up compared how many people had answered with how many the report was built from. On the IDEC check-in the same people
 * kept answering and kept sending documents, so the count never moved and the report the lead read after 14 November was the report of
 * 14 November. A count of people is not what is new. What is new is a line on the record or a document that came in after the report was
 * written: the report is written again when its check-in's newest record entry or newest document is later than the report.
 *
 * Opening a report never writes it (opening-a-report-asks-no-model.spec.ts); this is read by the hourly catch-up only. A report written
 * before `builtAt` existed is left alone, as the answer count left its own null alone: read by when it last changed, every old report
 * with a line after its last change would be written again at once on the first hour after a deploy. Its next synthesis sets `builtAt`.
 */
import { CheckInStatus, GroundStatus } from '@prisma/client';
import { theAssessmentIn } from '../conversation/the-assessment';
import { NOT_A_QUIET_CLOSE } from '../grounds/an-answer-includes-a-refusal';

export interface AReportToCatchUp { groundId: string; builtAt: Date | null }

/** The day the report was last written from the record, or null for one written before that was kept. */
export const whenItWasWritten = (r: AReportToCatchUp): Date | null => r.builtAt ?? null;

/** The lines a report is written from: those of everybody still in the check-in. The catch-up asks only about these. */
export const theLinesAReportReads = (groundId: string) => ({ participant: { groundId, leftAt: null } });

/**
 * WHEN WHAT A REWRITE READ CAME IN (Msingi round 7, R7-13): the newest of its lines, the close of their check-ins, its documents and
 * the assessments of the finished check-ins it read, read together. `builtAt` was the moment a rewrite started, and the documents were
 * read minutes later, so a document filed seconds after the start was in the report and still newer than it, and the catch-up wrote the
 * report again. Anything a rewrite did not read came in after its read, so it is newer than this; anything it read is not. With nothing
 * read, the moment of the read.
 *
 * A finished check-in's lines are written from its assessment, so an assessment ready before the read is a check-in the rewrite read,
 * lines or none (Msingi round 9, R9-11). One ready after the read was not read, and is newer than this.
 */
export function whenWhatItReadCameIn(
  lines: { createdAt?: Date | string | null; checkIn?: { completedAt?: Date | string | null } | null }[],
  documents: { createdAt?: Date | string | null }[],
  readAt: Date,
  checkIns: { sessionReport?: unknown }[] = [],
): Date {
  const times = [
    ...lines.flatMap((l) => [l.createdAt, l.checkIn?.completedAt]),
    ...documents.map((d) => d.createdAt),
  ].map((t) => (t ? new Date(t).getTime() : NaN)).filter((t) => Number.isFinite(t));
  const assessed = checkIns.map((c) => whenItsAssessmentWasReady(c.sessionReport)?.getTime() ?? NaN).filter((t) => Number.isFinite(t) && t <= readAt.getTime());
  const all = [...times, ...assessed];
  return all.length ? new Date(Math.max(...all)) : readAt;
}

/** When a finished check-in's assessment was ready, from its column: the moment its lines were there to be read. Null while it is not. */
export function whenItsAssessmentWasReady(column: unknown): Date | null {
  const at = theAssessmentIn(column)?.measure?.readyAt;
  const t = at ? new Date(at) : null;
  return t && Number.isFinite(t.getTime()) ? t : null;
}

/** The finished check-ins whose answers a report reads: everybody still in the check-in, a session the clock closed with nothing said left out. */
export const theAnswersAReportReads = (groundId: string, sessionNumber?: number) => ({
  groundId, isSetup: false, status: CheckInStatus.COMPLETED, participant: { leftAt: null }, AND: [NOT_A_QUIET_CLOSE],
  ...(sessionNumber != null ? { sessionNumber } : {}),
});

/**
 * THE ANSWERS OF A SESSION ITS REPORT HAS NOT READ (Msingi round 9, R9-11). Kito and Tobi were told at 08:51 that session 2's report
 * "found nothing that people see differently"; 38 minutes later Baraka, Imani and Lerato were told the same report "found one difference
 * still open". The report had been shared before the last answers were read into it, and the guard counted only new lines, which a
 * check-in's close does not write until its assessment is ready. A session's report is shared only once it holds every answer of the
 * session, read from the report's own stamp: every finished check-in's assessment ready, and ready before what the report read came in.
 *
 * `beingRead` is answers whose assessment is not ready yet: their own finish asks for the report again once it is. `cameInAfter` is
 * answers ready after the report was written: writing it again reads them. A report written before `builtAt` was kept holds nothing back.
 */
export async function theAnswersItHasNotRead(db: any, r: AReportToCatchUp, sessionNumber: number): Promise<{ beingRead: number; cameInAfter: number }> {
  const since = whenItWasWritten(r);
  if (!since) return { beingRead: 0, cameInAfter: 0 };
  const rows: { sessionReport?: unknown }[] = (await Promise.resolve(db.checkIn?.findMany?.({ where: theAnswersAReportReads(r.groundId, sessionNumber), select: { sessionReport: true } })).catch(() => [])) ?? [];
  let beingRead = 0;
  let cameInAfter = 0;
  for (const row of rows) {
    const ready = whenItsAssessmentWasReady(row.sessionReport);
    if (!ready) beingRead += 1;
    else if (ready.getTime() > since.getTime()) cameInAfter += 1;
  }
  return { beingRead, cameInAfter };
}

/** True when the check-in holds a record entry or a document that came in after the report was written. */
export async function somethingNewCameIn(db: any, r: AReportToCatchUp): Promise<boolean> {
  const since = whenItWasWritten(r);
  if (!since) return false;
  const [line, document] = await Promise.all([
    /* A line's createdAt is when it was said, not when it was written (whenItWasSaid): a check-in's lines are written when it closes, so a
       check-in closed after the report holds lines the report has not read, however early they were said. */
    Promise.resolve(db.recordEntry?.findFirst?.({ where: { ...theLinesAReportReads(r.groundId), OR: [{ createdAt: { gt: since } }, { checkIn: { completedAt: { gt: since } } }] }, select: { id: true } })).catch(() => null),
    Promise.resolve(db.groundDocument?.findFirst?.({ where: { groundId: r.groundId, createdAt: { gt: since } }, select: { id: true } })).catch(() => null),
  ]);
  return !!line || !!document;
}

/** The running check-ins whose report is older than the newest thing on their record, in the order the reports were read. */
export async function theReportsBehindTheRecord(db: any, take = 200): Promise<string[]> {
  const reports: AReportToCatchUp[] = (await db.report.findMany({
    where: { ground: { status: { notIn: [GroundStatus.CLOSED, GroundStatus.RESOLVED] } } },
    select: { groundId: true, builtAt: true },
    take,
  })) ?? [];
  const out: string[] = [];
  for (const r of reports) if (await somethingNewCameIn(db, r)) out.push(r.groundId);
  return out;
}

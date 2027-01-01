/**
 * WHAT A REPORT HAS READ OF THE ANSWERS (Halden round 3, group 15; R75; Msingi round 9, R9-11).
 *
 * Whether a report is behind the record is the record-changed event's, by the story's fingerprint (account/the-record-changed.ts, one-source
 * plan, step 3): the hourly catch-up and its comparison of six kinds of timestamp with the report's are gone. What stays here is what a
 * share and the board ask of the report's own stamp (`builtAt`, when it read the record): which answers it has not read yet.
 */
import { theWritesOwedIn } from '../conversation/a-write-is-owed-until-it-lands';
import { theAnswersStillBeingRead } from '../conversation/the-read-is-owed';
import { CheckInStatus } from '@prisma/client';
import { theAssessmentIn } from '../conversation/the-assessment';
import { NOT_A_QUIET_CLOSE } from '../grounds/an-answer-includes-a-refusal';

/** A report and when it read the record (`builtAt`), or null for one written before that was kept. */
export interface AReportToCatchUp { groundId: string; builtAt: Date | null; builtFromAnswers?: number | null }

/** The lines a report is written from: those of everybody still in the check-in. */
export const theLinesAReportReads = (groundId: string) => ({ participant: { groundId, leftAt: null } });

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
 * `beingRead` is answers Groundwork is still reading, by the read's one owner (conversation/the-read-is-owed.ts, theAnswersStillBeingRead):
 * their own finish asks for the report again once they are read. `cameInAfter` is answers read and not said ready before the report was
 * written: writing it again reads them. An answer whose assessment the model could not give is owed (a-write-is-owed-until-it-lands.ts) and
 * holds nobody's share: when it lands, its ready time is newer than the report, which is written again then (R9-11's other window,
 * 11 December 2026). A report written before `builtAt` was kept holds nothing back.
 *
 * `owed` counts those answers, so a reader that says what the report found can tell it has not read them (recording 18, F2.5). Tunde's
 * check-in 2 closed while the model was out, its read owed; the share went ahead, as it should, and his close message said the report
 * found the spare parts still waiting on the Ministry since 14 October, beside the risk that said them done on his word since Tuesday.
 */
export async function theAnswersItHasNotRead(db: any, r: AReportToCatchUp, sessionNumber?: number, now: Date = new Date()): Promise<{ beingRead: number; cameInAfter: number; owed: number }> {
  const since = r.builtAt ?? null;
  if (!since) return { beingRead: 0, cameInAfter: 0, owed: 0 };
  const rows: { id?: string; completedAt?: Date | string | null; sessionReport?: unknown; writesOwed?: unknown }[] = (await Promise.resolve(db.checkIn?.findMany?.({ where: theAnswersAReportReads(r.groundId, sessionNumber), select: { id: true, completedAt: true, sessionReport: true, writesOwed: true } })).catch(() => [])) ?? [];
  const stillBeingRead = new Set((await theAnswersStillBeingRead(db, r.groundId, null, now)).map((x) => x.checkInId).filter(Boolean));
  let beingRead = 0;
  let cameInAfter = 0;
  let owed = 0;
  for (const row of rows) {
    if (theWritesOwedIn(row.writesOwed).some((w) => w.step === 'the assessment')) { owed += 1; continue; }
    if (row.id && stillBeingRead.has(row.id)) { beingRead += 1; continue; }
    /* An answer with no ready time was given before those were kept: it came in when it closed, the rule whoTheStoryHasNotRead reads by.
       One with neither is still being taken in. */
    const cameIn = whenItsAssessmentWasReady(row.sessionReport) ?? row.completedAt;
    if (!cameIn || new Date(cameIn).getTime() > since.getTime()) cameInAfter += 1;
  }
  return { beingRead, cameInAfter, owed };
}

/** The answers of this session (of every session, given none) the report, as stored now, was not written from: the share and the close message ask this, and nothing else. */
export async function whatTheStoredReportHasNotReadOf(db: any, groundId: string, sessionNumber?: number): Promise<{ beingRead: number; cameInAfter: number; owed: number }> {
  const report = await Promise.resolve(db?.report?.findUnique?.({ where: { groundId }, select: { builtAt: true } })).catch(() => null);
  return theAnswersItHasNotRead(db, { groundId, builtAt: report?.builtAt ?? null }, sessionNumber);
}

/**
 * WHO ANSWERED AFTER THE STORY WAS WRITTEN (D-320A, day 01 retest, 17 December 2026). On Water points Grace finished check-in 5 at
 * 20:58; the board said "Grace Akello has checked in" beside the report's story, still the story written before her, which said it
 * had no reply from her. The story a board shows is the report's, and the report is written again once her assessment is ready. Until
 * then, the story has not read her answer. An answer has not been read when its assessment was ready after what the report read, or
 * when it is still being read (no ready time, nothing owed) and it closed after that. An answer with no ready time that closed before
 * the report was written is taken as read, so a stamp that was never written does not hold a board for ever. Returns the people
 * whose answer is not read yet, and everybody who has answered, read in the one query.
 *
 * AND AN ANSWER READY AFTER THE STORY IS BEING WRITTEN IN ONLY WHILE A WRITE IS OUT (D-02-R13-05, retest 13). On D2U2 Musa's assessment was
 * ready 41 seconds after the report had read the record, and the write it asked for failed ("could not be parsed"). Nothing was writing
 * the report, and Achieng's board said "The report is being written" for as long as nobody wrote it, beside the opening Wairimu read.
 * `aWriteIsOut` is the report service's own record of what is out or waiting (ReportsService.isBeingWritten), the one the report page's
 * line reads: with none out, the story is the report's own until the record-changed event writes it again (account/the-record-changed.ts).
 */
export async function whoTheStoryHasNotRead(db: any, r: AReportToCatchUp, aWriteIsOut: boolean): Promise<{ notRead: string[]; answered: string[] }> {
  const written = r.builtAt ?? null;
  const since = written ? new Date(written) : null;
  if (!since || !Number.isFinite(since.getTime())) return { notRead: [], answered: [] };
  const rows: { participantId: string; completedAt?: Date | string | null; sessionReport?: unknown; writesOwed?: unknown }[] =
    (await Promise.resolve(db.checkIn?.findMany?.({ where: theAnswersAReportReads(r.groundId), select: { participantId: true, completedAt: true, sessionReport: true, writesOwed: true } })).catch(() => [])) ?? [];
  const after = (t: Date | string | null | undefined) => !!t && new Date(t).getTime() > since.getTime();
  const notRead = [...new Set(rows.filter((row) => {
    const ready = whenItsAssessmentWasReady(row.sessionReport);
    /* A story written from nobody's answers has read none of them, whether or not a write is out. */
    if (ready) return (aWriteIsOut || r.builtFromAnswers === 0) && after(ready);
    if (theWritesOwedIn(row.writesOwed).some((w) => w.step === 'the assessment')) return false;
    /* A finish still being taken in: the status says finished before the end card sets its time (conversation itIsFinished, then
       completedAt), and that can take minutes. Grace answered Water points check-in 6 and for four minutes Harriet's board counted
       "2 of 3" but never said the story was being written, because a row with no time yet read as older than the report (D-320A,
       retest 17). */
    return !row.completedAt || after(row.completedAt);
  }).map((row) => row.participantId))];
  return { notRead, answered: [...new Set(rows.map((row) => row.participantId))] };
}

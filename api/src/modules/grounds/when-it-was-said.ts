import { isASessionOfTheirs } from './the-sessions-done';
import { theDayZone } from '../../common/the-organisations-own-day';

/**
 * WHEN SOMETHING WAS SAID, AS A PERSON READS IT (D-335W, retest 10; coordinator, 18 December). A line from one of the team's sessions is
 * cited by its number, "In check-in 2". A line from a check-in that is not one of the team's sessions, such as a lead's own extra one,
 * is cited by its day, "On 14 January", because its row's number is not the team's: Achieng read "In check-in 3, you said ..." on a
 * board whose header said "Check-in 1 of 11". The one place every citation of a check-in is worded.
 */
export interface ARowItWasSaidIn {
  participantId?: string | null;
  sessionNumber?: number | null;
  isSetup?: boolean | null;
  isSelfCorrection?: boolean | null;
  isClarification?: boolean | null;
  isPostSignOff?: boolean | null;
  optional?: boolean | null;
  completedAt?: Date | string | null;
  createdAt?: Date | string | null;
}

const aDay = (d: Date | string): string =>
  new Intl.DateTimeFormat('en-GB', { timeZone: theDayZone(), day: 'numeric', month: 'long' }).format(new Date(d));

/** "In check-in 2", or "On 14 January" for a row that is not one of the team's sessions. `rows` are the check-in's rows, to find the one. */
export function whenItWasSaid(n: number, participantId: string | null | undefined, rows: readonly ARowItWasSaidIn[] | null | undefined): string {
  const row = (rows ?? []).find((r) => r.sessionNumber === n && (!participantId || r.participantId === participantId));
  const at = row?.completedAt ?? row?.createdAt ?? null;
  if (row && !isASessionOfTheirs(row) && at) return `On ${aDay(at)}`;
  return `In check-in ${n}`;
}

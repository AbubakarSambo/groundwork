import { Cadence } from '@prisma/client';
import { inTheTeamsNumbering } from '../board/which-round-is-open';
import { THE_FIELDS_A_SESSION_IS_TOLD_BY } from './the-sessions-done';
import { whenTheNextSessionOpens, THE_TIME_IT_OPENS } from './the-check-ins-own-schedule';
import { checksInOnlyWhenTheyChoose } from './the-lead-checks-in-when-they-choose';
import { isShut } from './a-ground-that-has-ended';
import { whyItHasNotOpened } from '../board/one-count-for-the-sessions';
import { totalSessionsFor } from './session-count';
import { theOrganisationsZone, THE_PRODUCTS_OWN_ZONE } from '../../common/the-organisations-own-day';
/**
 * WHEN THE TEAM'S NEXT CHECK-IN OPENS, FROM THE SCHEDULE (fix plan 17, W4: D-03-R17-01). The board and the schedule said check-in 2 opens on
 * 29 January, read from the check-in rows' own `availableFrom`, while the risk writer worked "the Friday 22 January check-in" out for itself
 * from the words on record, and Ask repeated it. Writers are given this day as a fact, and never work one out.
 *
 * IN THE TEAM'S NUMBERING (retest 19, D-08-R17-02, D-08-R18-02). It is the earliest day after now that a session of the team's opens, among
 * the sessions nobody has begun (which-round-is-open.ts: begun once somebody started it or its day came). Read from every not-yet-started row,
 * R9-08's said 21 January, the day Saida's first row opens, though everybody else had answered check-in 1 early and the board said check-in 2
 * opens on 28 January: her row is in check-in 1, which has begun.
 */
export interface ACheckInOnTheSchedule {
  participantId?: string | null;
  sessionNumber: number;
  status?: string | null;
  availableFrom?: Date | string | null;
  completedAt?: Date | string | null;
  createdAt?: Date | string | null;
  isSetup?: boolean | null;
}

const at = (d: Date | string | null | undefined): number | null => {
  const t = d ? new Date(d as any).getTime() : NaN;
  return Number.isFinite(t) ? t : null;
};

export function theDayTheNextCheckInOpens(checkIns: ACheckInOnTheSchedule[], now: Date = new Date()): Date | null {
  const rows = inTheTeamsNumbering(checkIns.map((c) => ({ ...c, status: String(c.status ?? '') })) as any[]) as ACheckInOnTheSchedule[];
  const begun = new Set(rows.filter((r) => String(r.status).toUpperCase() !== 'NOT_STARTED' || (at(r.availableFrom) ?? Infinity) <= now.getTime()).map((r) => r.sessionNumber));
  const days = rows
    .filter((r) => !begun.has(r.sessionNumber))
    .map((r) => at(r.availableFrom))
    .filter((t): t is number => t != null && t > now.getTime())
    .sort((a, b) => a - b);
  return days.length ? new Date(days[0]) : null;
}

/**
 * AND WHERE NO SESSION IS MADE YET THAT OPENS LATER, THE DAY THE SCHEDULE OPENS THE NEXT ONE (the 21 December demo run, F2.9). A session's row is
 * written only when the one before completes, so after Patience moved "Federal requests" to Monday, Wednesday and Friday nothing said when Tunde
 * is next asked. The day is worked out from the latest session by the one rule that opens sessions (whenTheirNextCheckInWouldOpen, below), so
 * Ask's record, the risk writer and the reply to a schedule change read one day.
 */
export async function whenTheTeamsNextCheckInOpens(db: any, groundId: string, now: Date = new Date()): Promise<Date | null> {
  const rows: ACheckInOnTheSchedule[] = ((await Promise.resolve(db?.checkIn?.findMany?.({
    where: { groundId },
    select: { participantId: true, sessionNumber: true, status: true, availableFrom: true, completedAt: true, createdAt: true, isFinal: true, ...THE_FIELDS_A_SESSION_IS_TOLD_BY },
    orderBy: { availableFrom: 'asc' },
  })).catch(() => [])) ?? []) as ACheckInOnTheSchedule[];
  const ground = await Promise.resolve(db?.ground?.findUnique?.({
    where: { id: groundId },
    select: { organizationId: true, status: true, cadence: true, cadenceAnchorDay: true, cadenceDays: true, ...THE_TIME_IT_OPENS, workingDays: true, startsAt: true, createdAt: true, endsAt: true, timelineDays: true },
  })).catch(() => null);
  /* One nobody has accepted opens for nobody, whatever day its rows were set for (D-11-R30-01: "opens on Saturday 23 January" while it waited). */
  if (!ground || whyItHasNotOpened(ground.status)) return null;
  const made = theDayTheNextCheckInOpens(rows, now);
  if (made) return made;
  const latest = (inTheTeamsNumbering(rows.map((c) => ({ ...c, status: String(c.status ?? '') })) as any[]) as (ACheckInOnTheSchedule & { isFinal?: boolean | null })[])
    .sort((a, b) => b.sessionNumber - a.sessionNumber || (at(b.availableFrom ?? b.createdAt) ?? 0) - (at(a.availableFrom ?? a.createdAt) ?? 0))[0];
  if (!latest) return null;
  const zone = (await theOrganisationsZone(db, ground.organizationId).catch(() => null)) ?? THE_PRODUCTS_OWN_ZONE;
  const from = latest.availableFrom ?? latest.createdAt;
  return whenTheirNextCheckInWouldOpen(ground, null, { sessionNumber: latest.sessionNumber, isFinal: latest.isFinal ?? null, availableFrom: from ? new Date(from as any) : null }, zone, now);
}

/**
 * WHEN THEIR NEXT CHECK-IN OPENS, BEFORE IT EXISTS (sales-first.md, section 5: "Your next check-in opens
 * tomorrow at …" as one line on the card before they finish).
 *
 * The next session's row is only written when this one completes (ConversationService.ensureNextSession),
 * so the card shown just before "That's right, finish" had nothing to say. This reads the same schedule,
 * with the same reasons for there being no next one, without writing anything:
 *
 *   - the lead of a team checks in when they choose, so nothing is scheduled for them;
 *   - a check-in that has ended, nobody has accepted yet, is answered once, or waits for its lead (sequential), has no time;
 *   - the closing session, the last planned one, and one that would open on or after the end date have none.
 *
 * The time is the schedule's own: the check-in's own time of day (Ground.opensAt), else 8 in the morning, in the organisation's zone.
 */
export interface TheGroundsSchedule {
  status?: string | null;
  cadence?: Cadence | string | null;
  cadenceAnchorDay?: number | null;
  cadenceDays?: number[] | null;
  workingDays?: number[] | null;
  startsAt?: Date | null;
  createdAt?: Date | null;
  endsAt?: Date | null;
  timelineDays?: number | null;
  /** Who else answers in it (WHO_ELSE_ANSWERS). */
  participants?: any;
  /** Its own time of day, "HH:MM" (Ground.opensAt). */
  opensAt?: string | null;
}

export function whenTheirNextCheckInWouldOpen(
  ground: TheGroundsSchedule | null | undefined,
  them: { managingOnly?: boolean | null; partyType?: string | null } | null | undefined,
  thisOne: { sessionNumber: number; isFinal?: boolean | null; availableFrom?: Date | null; createdAt?: Date | null },
  zone: string | null,
  now: Date = new Date(),
): Date | null {
  if (!ground || checksInOnlyWhenTheyChoose(them as any, ground.participants)) return null;
  if (isShut(ground.status as any) || whyItHasNotOpened(ground.status)) return null;
  const cadence = (ground.cadence ?? Cadence.FORTNIGHTLY) as Cadence;
  if (cadence === Cadence.ONE_TIME || cadence === Cadence.SEQUENTIAL) return null;
  if (thisOne.isFinal) return null;
  const planned = totalSessionsFor(ground.timelineDays ?? null, cadence, ground.cadenceDays);
  if (planned != null && thisOne.sessionNumber >= planned) return null;
  const lastOpenedAt = thisOne.availableFrom ?? thisOne.createdAt ?? now;
  const opens = whenTheNextSessionOpens(
    {
      cadence,
      anchorDay: ground.cadenceAnchorDay ?? null,
      opensAt: ground.opensAt ?? null,
      days: ground.cadenceDays ?? null,
      workingDays: ground.workingDays ?? [],
      startedAt: ground.startsAt ?? ground.createdAt ?? lastOpenedAt,
      zone,
    },
    new Date(lastOpenedAt),
    now,
  );
  if (ground.endsAt && opens >= ground.endsAt) return null;
  return opens;
}

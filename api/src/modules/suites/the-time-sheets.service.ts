import { theProjectsTheyAreOn } from './a-request-to-spend-on-a-project';
import { BadRequestException, ForbiddenException, Injectable, NotFoundException, Optional } from '@nestjs/common';
import { readForWhom, theRuleFor } from './who-a-rule-is-for';
import { thePersonForRules } from './the-people-and-their-lines';
import { answersUnderTheQuestionsOwnIds } from './the-answers-under-the-questions-own-ids';
import { suiteOf } from './the-ten-suites';
import { thisSuiteIsOff } from './a-suite-that-is-off-says-what-to-do';
import { PrismaService } from '../prisma/prisma.service';
import { theirRosterEntries, theirRosterEntry } from './a-roster-entry-and-its-sign-in';
import { inTheLeadsTeam } from './a-leads-team';
import { whoApprovesFor } from './who-approves';
import { couldBeNamed, decidesIt, everyRuleIn, passWhatTheyAlreadyApproved, theStepsFor, whoComesNext, whoDecidesNow, type DecidesNow } from './who-may-decide';
import { whyPassOn } from './a-request-waits-too-long';
import { aRequestsHistory, recordIt } from './a-request-is-recorded';
import { ConflictException } from '@nestjs/common';
import type { PassedOn } from './the-leave-board.service';
import { ARequestToldOnWhatsApp } from './a-request-told-on-whatsapp.service';
import { anHoursRequest, whereItIsOnTheBoard, whereYourRequestIs, type WhereItStands } from './a-request-in-words';
import { firstNamesOf, readWorkflow, whoInWords, type AWorkflow } from './the-approval-steps';
import { saidAsADay } from './who-is-away';
import { readDuties } from './who-holds-each-duty';
import { theTimeRulesSaid, anyTimeRule, isAskedForHours, isBillable, lagosDay, lagosMonday, readTimeRules, stillNeedsHours, whereYouStand, theHoursRecordedSaid, aboveTheDaysLimit, isTheWeekLocked, WHO_SETS_TIME_RULES, theSameHoursAgain, theBillableHoursSaid, dayAsRead, type TimeRules } from './the-time-sheet-rules';
import { hoursAsRead } from './hours-said-in-chat';
import { draftTheWeek, readTheWeeksRecord, type AWeekDrafted } from './a-week-drafted-from-the-record';
import type { HoursTheySaid } from './hours-said-in-their-check-ins';
// eslint-disable-next-line @typescript-eslint/no-var-requires
import { xlsxOf, XLSX_TYPE } from '../files/one-builder-per-format';

/** The words the server says when it refuses, in plain full sentences. */
export const TIME_REFUSED = {
  notOn: thisSuiteIsOff('The time sheets suite'),
  onlyAdminsAndLeads: 'Only an admin or a lead can open this board.',
  notInIt: 'Only people in this organisation have time sheets here.',
  locked: `That week is locked. Ask ${WHO_SETS_TIME_RULES} to reopen it.`,
  notYours: 'Only the person who approves these hours can approve them.',
  nothingToApprove: 'There are no hours to approve for that week.',
  nothingToRead: 'There are no hours here for you to read for that week.',
  onlyAnAdmin: 'Only an admin can say what each client agreed.',
  notAClient: 'That is not one of the clients or projects on the list.',
  badHours: 'Give a day and between a quarter of an hour and 24 hours for it.',
  badAgreement: 'Each agreement needs a client on the list, the work, the hours, and whether they are for the whole job or each month.',
  onlyBilling: 'Only an admin, or whoever looks after finance, can take the billable hours away as a file.',
  badFormat: 'Ask for the file as csv or xlsx.',
  badRange: 'Give the first and last day as dates, such as 2026-09-01, with the first day not after the last.',
};

export interface Reader { userId: string; organizationId: string }
type Day = string;

export interface AWeek {
  weekOf: Day;
  /** The clients and projects with hours this week, in the order the admin listed them. */
  clients: string[];
  people: {
    personId: string; name: string; minutes: Record<string, number>; total: number; approved: boolean; mayApprove: boolean;
    /** Of the total, the minutes already approved (theApprovedEntries): hours added since wait on their own. 0 when none are. */ approvedMinutes: number;
    /** The days of this week that have hours, so a sentence can say which. */ days: Day[];
    /** Each of those days, with its minutes on each client, as the entries are kept, so Ask reads the hours of a day (fix round 28, BF). */ byDay: { day: Day; minutes: Record<string, number> }[];
    /** Where these hours are, in a full sentence for this reader: "Wairimu has approved these hours, and they are now waiting for you." */
    where: string;
  }[];
}

/** A week's row as kept: the last step's approval, and where the week is among the steps (decision 85, build step 4). */
type WeekRow = {
  userId: string; weekOf: Date; approvedMinutes: number | null; approvedById?: string | null;
  seenMinutes?: number | null; step?: number | null; escalatedTo?: number | null; approvedByIds?: string[] | null;
};

/** Where a week is: its step, how far it was passed on, who approved so far, and whether the last step approved this total. */
interface WeekState { step: number; escalatedTo: number; approvedByIds: string[]; approved: boolean }

/**
 * A week's state for its total now. Hours added or changed since the steps approved start it again at
 * the first step, as a changed week waited again before steps existed.
 */
export function weekStateOf(row: WeekRow | undefined, total: number): WeekState {
  const approved = !!row && total > 0 && row.approvedMinutes === total;
  if (row && row.seenMinutes != null && row.seenMinutes === total) {
    return { step: row.step ?? 0, escalatedTo: row.escalatedTo ?? 0, approvedByIds: row.approvedByIds ?? [], approved };
  }
  return { step: 0, escalatedTo: 0, approvedByIds: approved && row?.approvedById ? [row.approvedById] : [], approved };
}

/**
 * THE HOURS OF A WEEK THAT ARE APPROVED NOW (D-15-08, D-15-R1-02, 20-day run). Hours are only ever added, so the approved hours are the
 * week's entries made up to the moment of approval, when they add up to the total the approver saw. The one reading for the billing file
 * and for what is said to wait: Lydia was told all of Kofi's 9.1 hours waited while 7.1 of them were approved and in the file.
 */
export function theApprovedEntries<E extends { minutes: number; createdAt?: Date | null }>(row: { approvedMinutes?: number | null; approvedAt?: Date | null } | undefined, entries: E[]): E[] {
  if (!row?.approvedMinutes || !row.approvedAt) return [];
  const at = new Date(row.approvedAt).getTime();
  const then = entries.filter((e) => !e.createdAt || new Date(e.createdAt).getTime() <= at);
  return then.reduce((n, e) => n + e.minutes, 0) === row.approvedMinutes ? then : [];
}

export interface Agreement { client: string; work: string; hours: number; span: 'whole' | 'month'; usedMinutes: number }

const DAY = 86_400_000;
const dayOf = (d: Date): Day => d.toISOString().slice(0, 10);
const atMidnight = (d: Day) => new Date(`${d}T00:00:00.000Z`);
/** The Monday a day's week starts on. */
export function mondayOf(d: Date): Date {
  const m = atMidnight(dayOf(d));
  return new Date(m.getTime() - ((m.getUTCDay() + 6) % 7) * DAY);
}
const WEEKS_BACK = 8;

type Entry = { userId: string; client: string; onDay: Date; minutes: number };

/**
 * TIME SHEETS (E3, #/suite/time, U.17). HOURS ARE FOR BILLING ONLY (decisions rule 10). Nothing
 * outside the suites reads them, so they never reach a check-in, its record, its report, a signal or a
 * review; a test scans the code for it. Nothing here rates how much anybody works.
 *
 * WHO READS WHAT, decided here and never on the screen:
 *   - nobody, while the suite is off;
 *   - an admin reads everybody's hours, week by week, and the hours against what each client agreed;
 *   - a lead reads only their own team's hours (a-leads-team.ts), which is what they need to approve, and,
 *     since decision 93 (row 21), the hours against what each client agreed, which are the company's, not a person's;
 *   - whoever the rules name to approve somebody's hours (who-may-decide.ts) also reads that person's
 *     hours: a member who opens the board as an "approver" and reads
 *     nobody else's hours and no client's agreement;
 *   - each person reads only their own hours (`mine`);
 *   - a colleague and a guest are refused the board.
 * WHO APPROVES is the one approval resolver (who-may-decide.ts): the person's line manager in the staff directory, or an admin when there is none. A week is
 * approved with the total the approver saw; hours added later make it wait again.
 */
@Injectable()
export class TimeSheetsService {
  constructor(
    private readonly prisma: PrismaService,
    /* Tells the approver, and then the person, on WhatsApp (decision 82, item 1). Optional so a test built by hand still runs. */
    @Optional() private readonly told?: ARequestToldOnWhatsApp,
  ) {}

  async board(reader: Reader, today = new Date()): Promise<{ reader: 'admin' | 'lead' | 'approver'; thisWeek: Day; weeks: AWeek[]; agreements: Agreement[] | null }> {
    const answers = await this.suiteAnswers(reader.organizationId);
    const role = await this.roleOf(reader);
    /*
     * Whoever the rules name approves, whatever their role or team (who-may-decide.ts). A member the
     * rules could name opens the board as an approver and is served only the people whose hours wait
     * for them; any other member, and a guest, are refused, as before.
     */
    const asApprover = role !== 'ADMIN' && role !== 'LEAD';
    if (asApprover && !(role === 'MEMBER' && (await couldBeNamed(this.prisma, everyRuleIn(theStepsFor('time', answers)), reader.organizationId, { userId: reader.userId, role })))) {
      throw new ForbiddenException(TIME_REFUSED.onlyAdminsAndLeads);
    }

    const thisWeek = mondayOf(today);
    const from = new Date(thisWeek.getTime() - WEEKS_BACK * 7 * DAY);
    const entries = (await this.prisma.timeEntry.findMany({
      where: { organizationId: reader.organizationId, onDay: { gte: from } },
      select: { userId: true, client: true, onDay: true, minutes: true, createdAt: true },
    })) as (Entry & { createdAt?: Date | null })[];
    const people = await this.directory(reader.organizationId, entries.map((e) => e.userId));
    const teamOf = role === 'ADMIN' ? () => true : role === 'LEAD' ? await this.theLeadsTeam(reader, people) : () => false;

    const approvals = (await this.prisma.timeWeek.findMany({
      where: { organizationId: reader.organizationId, weekOf: { gte: from } },
      select: { userId: true, weekOf: true, approvedMinutes: true, approvedById: true, approvedAt: true, seenMinutes: true, step: true, escalatedTo: true, approvedByIds: true },
    })) as (WeekRow & { approvedAt?: Date | null })[];
    const rowOf = new Map(approvals.map((a) => [`${dayOf(a.weekOf)}|${a.userId}`, a]));
    const totals = new Map<string, number>();
    for (const e of entries) {
      const k = `${dayOf(mondayOf(e.onDay))}|${e.userId}`;
      totals.set(k, (totals.get(k) ?? 0) + e.minutes);
    }
    /*
     * A lead reads their own team's hours; anybody also reads each week of hours that waits for them to
     * approve, at the step it is on.
     */
    const approves = new Map<string, boolean>();
    const nowOf = new Map<string, { now: DecidesNow; state: WeekState }>();
    for (const [k, total] of totals) {
      const userId = k.split('|')[1];
      if (userId === reader.userId) continue;
      const state = weekStateOf(rowOf.get(k), total);
      const now = await this.now(reader.organizationId, userId, people, answers, state);
      nowOf.set(k, { now, state });
      approves.set(k, decidesIt(now.who, { userId: reader.userId, role }, userId));
    }
    const inScope = (e: Entry) => teamOf(e.userId) || approves.get(`${dayOf(mondayOf(e.onDay))}|${e.userId}`) === true;
    const mine = entries.filter((e) => e.userId !== reader.userId && inScope(e));
    const names = await this.names(mine.map((e) => e.userId));

    const byWeek = new Map<Day, (typeof mine)[number][]>();
    for (const e of mine) {
      const w = dayOf(mondayOf(e.onDay));
      byWeek.set(w, [...(byWeek.get(w) ?? []), e]);
    }
    const weeks: AWeek[] = [];
    for (const w of [...new Set([dayOf(thisWeek), ...byWeek.keys()])].sort()) {
      const es = byWeek.get(w) ?? [];
      const order = this.clientOrder(answers.clients, es);
      const rows: AWeek['people'] = [];
      for (const userId of [...new Set(es.map((e) => e.userId))]) {
        const theirs = es.filter((e) => e.userId === userId);
        const minutes: Record<string, number> = {};
        for (const c of order) minutes[c] = theirs.filter((e) => e.client === c).reduce((n, e) => n + e.minutes, 0);
        const total = theirs.reduce((n, e) => n + e.minutes, 0);
        const name = names.get(userId);
        if (!name) continue;
        const k = `${w}|${userId}`;
        const at = nowOf.get(k);
        const mayApprove = approves.get(k) === true;
        const approvedMinutes = at?.state.approved ? total : theApprovedEntries(rowOf.get(k), theirs).reduce((n, e) => n + e.minutes, 0);
        rows.push({
          personId: userId, name, minutes, total, approvedMinutes,
          days: [...new Set(theirs.map((e) => dayOf(e.onDay)))].sort(),
          byDay: [...new Set(theirs.map((e) => dayOf(e.onDay)))].sort().map((day) => ({ day, minutes: Object.fromEntries(order.map((c) => [c, theirs.filter((e) => e.client === c && dayOf(e.onDay) === day).reduce((n, e) => n + e.minutes, 0)]).filter(([, m]) => Number(m) > 0)) as Record<string, number> })),
          approved: at?.state.approved === true,
          mayApprove,
          where: at ? whereItIsOnTheBoard(await this.whereItStands(at.state, at.now, mayApprove, reader.userId), true) : '',
        });
      }
      rows.sort((a, b) => a.name.localeCompare(b.name));
      const current = w === dayOf(thisWeek);
      if (current || rows.some((r) => !r.approved)) weeks.push({ weekOf: w, clients: order, people: rows });
    }

    return {
      reader: role === 'ADMIN' ? 'admin' : role === 'LEAD' ? 'lead' : 'approver',
      thisWeek: dayOf(thisWeek), weeks, agreements: role === 'ADMIN' || role === 'LEAD' ? await this.agreements(reader.organizationId, today) : null,
    };
  }

  /**
   * The approver of the step a week is on approves it, with the total they saw. At a step that is not
   * the last, the week moves to the next step and whoever approves that one is told; the last step's
   * approval ends it, and then the person is told. Hours cannot be declined.
   */
  async approve(reader: Reader, personId: string, weekOf: Day, today = new Date(), how: { lean?: boolean } = {}) {
    const answers = await this.suiteAnswers(reader.organizationId);
    const role = await this.roleOf(reader);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(weekOf ?? '')) throw new BadRequestException(TIME_REFUSED.nothingToApprove);
    const monday = mondayOf(atMidnight(weekOf));
    const people = await this.directory(reader.organizationId, [personId]);
    const entries = await this.prisma.timeEntry.findMany({
      where: { organizationId: reader.organizationId, userId: personId, onDay: { gte: monday, lt: new Date(monday.getTime() + 7 * DAY) } },
      select: { minutes: true, client: true, onDay: true },
    });
    const total = entries.reduce((n, e) => n + e.minutes, 0);
    const state = weekStateOf(await this.weekRow(reader.organizationId, personId, monday), total);
    const now = await this.now(reader.organizationId, personId, people, answers, state);
    if (personId === reader.userId || !decidesIt(now.who, { userId: reader.userId, role }, personId)) throw new ForbiddenException(TIME_REFUSED.notYours);
    if (total === 0) throw new BadRequestException(TIME_REFUSED.nothingToApprove);
    const approvedByIds = [...state.approvedByIds, reader.userId];
    /* ONE ANSWER WINS (a-request-is-answered-once.ts): nothing is written or recorded until the write that keeps this answer has found the week where it was read. */
    const row = await this.weekRow(reader.organizationId, personId, monday);
    const decided = () => recordIt(this.prisma, { organizationId: reader.organizationId, suite: 'time', ref: `${personId}|${dayOf(monday)}`, kind: 'approved', byUserId: reader.userId, step: now.step, basis: { row: 'time_entries', minutes: total } });
    const key = { organizationId: reader.organizationId, userId: personId, weekOf: monday };
    let lastStep = now.step;
    let passed: { step: number; userId: string }[] = [];
    if (!now.last && !state.approved) {
      /* The next step, unless whoever approves it has already approved these hours: then that step is passed too (who-may-decide.ts). */
      const moved = await this.passOnFrom(reader.organizationId, personId, monday, people, answers, { step: now.step + 1, escalatedTo: 0 }, approvedByIds, total, false);
      if (!moved.done) {
        const next = { step: moved.where.step, escalatedTo: moved.where.escalatedTo, stepSince: new Date(), seenMinutes: total, approvedByIds };
        if (!(await this.keepIfUnchanged(row, key, { ...key, approvedMinutes: null, approvedById: null, approvedAt: null, ...next }, next))) throw await this.gotThereFirst(reader.organizationId, personId, monday, total, reader.userId);
        await decided();
        await this.recordPassed(reader.organizationId, personId, monday, moved.passed, total);
        await this.tellWhoApproves(reader.organizationId, personId, monday, entries as Entry[], { ...next, approved: false });
        return (how.lean ? undefined : await this.board(reader, today)) as Awaited<ReturnType<TimeSheetsService['board']>>;
      }
      lastStep = moved.where.step;
      passed = moved.passed;
    }
    if (!(await this.finish(row, reader.organizationId, personId, monday, entries as Entry[], total, reader.userId, lastStep, approvedByIds))) throw await this.gotThereFirst(reader.organizationId, personId, monday, total, reader.userId);
    await decided();
    await this.recordPassed(reader.organizationId, personId, monday, passed, total);
    await this.tellThePerson(reader.organizationId, personId, monday, entries as Entry[], reader.userId);
    return (how.lean ? undefined : await this.board(reader, today)) as Awaited<ReturnType<TimeSheetsService['board']>>;
  }

  /**
   * Keeps this answer only if the week is still where it was read: the same step, place in the step's list and totals, or still not
   * kept at all. True when it was kept. A test database without a conditional write keeps it as it always did.
   */
  private async keepIfUnchanged(row: WeekRow | undefined, key: { organizationId: string; userId: string; weekOf: Date }, create: Record<string, unknown>, update: Record<string, unknown>): Promise<boolean> {
    const table: any = this.prisma.timeWeek;
    const weekOf = { organizationId_userId_weekOf: key };
    if (!row) {
      if (typeof table.create !== 'function') { await table.upsert({ where: weekOf, create: create as never, update: update as never }); return true; }
      try { await table.create({ data: create }); return true; } catch (err: any) { if (err?.code === 'P2002') return false; throw err; }
    }
    if (typeof table.updateMany !== 'function') { await table.upsert({ where: weekOf, create: create as never, update: update as never }); return true; }
    const done = await table.updateMany({
      where: { ...key, step: row.step ?? 0, escalatedTo: row.escalatedTo ?? 0, approvedMinutes: row.approvedMinutes ?? null, seenMinutes: row.seenMinutes ?? null },
      data: update,
    });
    return typeof done?.count === 'number' ? done.count > 0 : true;
  }

  /** What the person who lost reads: who answered first, plainly. */
  private async gotThereFirst(organizationId: string, personId: string, monday: Date, total: number, readerUserId: string): Promise<ConflictException> {
    const row = await this.weekRow(organizationId, personId, monday);
    const done = !!row && row.approvedMinutes === total;
    const by = done ? row?.approvedById : (row?.approvedByIds ?? []).slice(-1)[0];
    const who = by && by !== readerUserId ? (await firstNamesOf(this.prisma, [by]))[0] : null;
    const name = who || 'Somebody else';
    return new ConflictException(done
      ? `${name} approved these hours a moment ago, so your answer was not kept.`
      : `${name} answered this step a moment ago, so your answer was not kept. The hours now wait for the next person.`);
  }

  private async recordPassed(organizationId: string, personId: string, monday: Date, passed: { step: number; userId: string }[], total: number): Promise<void> {
    for (const p of passed) {
      await recordIt(this.prisma, { organizationId, suite: 'time', ref: `${personId}|${dayOf(monday)}`, kind: 'passed', toUserId: p.userId, step: p.step, basis: { row: 'time_entries', minutes: total, alreadyApproved: true } });
    }
  }

  /** The last step approved these hours: kept if the week is still where it was read. True when it was kept; the caller tells the person. */
  private finish(row: WeekRow | undefined, organizationId: string, personId: string, monday: Date, entries: Entry[], total: number, byUserId: string, step: number, approvedByIds: string[]): Promise<boolean> {
    const key = { organizationId, userId: personId, weekOf: monday };
    return this.keepIfUnchanged(row, key,
      { ...key, approvedMinutes: total, approvedById: byUserId, seenMinutes: total, step, approvedByIds },
      { approvedMinutes: total, approvedById: byUserId, approvedAt: new Date(), seenMinutes: total, step, approvedByIds });
  }

  /**
   * Where a week goes from here: the step and rule given, passing each step whose approver has already
   * approved these hours at an earlier step, with "Omar had already approved these hours, so this step
   * was passed." kept in the record for each.
   */
  private async passOnFrom(organizationId: string, personId: string, monday: Date, people: Map<string, { department: string | null; managerExternalId: string | null }>, answers: { workflow?: AWorkflow }, from: { step: number; escalatedTo: number }, approvedByIds: string[], total: number, record = true) {
    const moved = await passWhatTheyAlreadyApproved(this.prisma, theStepsFor('time', answers), {
      organizationId, requesterUserId: personId, suite: 'time',
      managerExternalId: people.get(personId)?.managerExternalId ?? null, team: people.get(personId)?.department ?? null,
    }, from, approvedByIds);
    if (record) await this.recordPassed(organizationId, personId, monday, moved.passed, total);
    return moved;
  }

  /**
   * One week's record of who did what, in plain sentences (decision 85, build step 5), for the people
   * who may already read those hours: the person, an admin, a lead of their team, and whoever approves
   * them now. Anybody else is told there are no hours to read.
   */
  async history(reader: Reader, personId: string, weekOf: Day): Promise<{ said: string[] }> {
    const answers = await this.suiteAnswers(reader.organizationId);
    const role = await this.roleOf(reader);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(weekOf ?? '') || !role) throw new NotFoundException(TIME_REFUSED.nothingToRead);
    const monday = mondayOf(atMidnight(weekOf));
    const people = await this.directory(reader.organizationId, [personId]);
    let mayRead = personId === reader.userId || role === 'ADMIN' || (role === 'LEAD' && (await this.theLeadsTeam(reader, people))(personId));
    if (!mayRead) {
      const entries = await this.prisma.timeEntry.findMany({
        where: { organizationId: reader.organizationId, userId: personId, onDay: { gte: monday, lt: new Date(monday.getTime() + 7 * DAY) } },
        select: { minutes: true },
      });
      const total = entries.reduce((t, e) => t + e.minutes, 0);
      const state = weekStateOf(await this.weekRow(reader.organizationId, personId, monday), total);
      mayRead = total > 0 && !state.approved && decidesIt((await this.now(reader.organizationId, personId, people, answers, state)).who, { userId: reader.userId, role }, personId);
    }
    if (!mayRead) throw new NotFoundException(TIME_REFUSED.nothingToRead);
    return aRequestsHistory(this.prisma, reader.organizationId, 'time', `${personId}|${dayOf(monday)}`, reader.userId);
  }

  /** Who a week of hours waits for now, in words ("Omar in finance"), or null when it no longer waits. */
  async nowWaitingFor(organizationId: string, personId: string, weekOf: Day): Promise<string | null> {
    const answers = await this.suiteAnswers(organizationId);
    const monday = mondayOf(atMidnight(weekOf));
    const entries = await this.prisma.timeEntry.findMany({
      where: { organizationId, userId: personId, onDay: { gte: monday, lt: new Date(monday.getTime() + 7 * DAY) } },
      select: { minutes: true },
    });
    const total = entries.reduce((n, e) => n + e.minutes, 0);
    const state = weekStateOf(await this.weekRow(organizationId, personId, monday), total);
    if (!total || state.approved) return null;
    const now = await this.now(organizationId, personId, await this.directory(organizationId, [personId]), answers, state);
    return whoInWords(this.prisma, now.who, now.team);
  }

  /**
   * Once a day (a-request-waits-too-long.cron.ts): each week of hours that has waited the set number
   * of working days for one person, or whose approver is on approved leave today, moves to the next
   * rule on its step's list, and whoever that names is told. Nothing moves while the admin has set no
   * days. A week waits from when its last hours were sent, or from when it last moved.
   */
  async passOnWhatWaitsTooLong(organizationId: string, today = new Date()): Promise<PassedOn[]> {
    const answers = await this.suiteAnswers(organizationId).catch(() => null);
    if (!answers?.workflow?.escalateAfter) return [];
    const from = new Date(mondayOf(today).getTime() - WEEKS_BACK * 7 * DAY);
    const entries = (await this.prisma.timeEntry.findMany({
      where: { organizationId, onDay: { gte: from } },
      select: { userId: true, client: true, onDay: true, minutes: true, createdAt: true },
    })) as (Entry & { createdAt?: Date })[];
    if (!entries.length) return [];
    const rows = (await this.prisma.timeWeek.findMany({ where: { organizationId, weekOf: { gte: from } } })) as (WeekRow & { stepSince?: Date | null })[];
    const people = await this.directory(organizationId, entries.map((e) => e.userId));
    const byWeek = new Map<string, (Entry & { createdAt?: Date })[]>();
    for (const e of entries) {
      const k = `${dayOf(mondayOf(e.onDay))}|${e.userId}`;
      byWeek.set(k, [...(byWeek.get(k) ?? []), e]);
    }
    const out: PassedOn[] = [];
    for (const [k, es] of byWeek) {
      const [w, userId] = k.split('|');
      const total = es.reduce((t, e) => t + e.minutes, 0);
      const row = [...rows].reverse().find((r) => r.userId === userId && dayOf(new Date(r.weekOf)) === w);
      const state = weekStateOf(row, total);
      if (state.approved || !total) continue;
      const n = await whoComesNext(this.prisma, theStepsFor('time', answers), {
        organizationId, requesterUserId: userId, suite: 'time',
        managerExternalId: people.get(userId)?.managerExternalId ?? null, team: people.get(userId)?.department ?? null,
      }, state);
      if (!n) continue;
      const sent = es.map((e) => e.createdAt ?? e.onDay).reduce((a, b) => (a > b ? a : b));
      const since = (row && row.seenMinutes === total && row.stepSince) || sent;
      const why = await whyPassOn(this.prisma, organizationId, n.now, since, today, answers.workflow.escalateAfter);
      if (!why) continue;
      const monday = atMidnight(w);
      /* Passed to somebody who already approved these hours at an earlier step: that step is passed for them. */
      const after = await this.passOnFrom(organizationId, userId, monday, people, answers, { step: state.step, escalatedTo: n.next.at }, state.approvedByIds, total, false);
      const escalated = () => recordIt(this.prisma, {
        organizationId, suite: 'time', ref: k, kind: 'escalated', step: n.now.step, toUserId: n.next.who.kind === 'admin' ? null : n.next.who.userId,
        basis: { row: 'time_entries', minutes: total, fromUserId: n.now.who.kind === 'admin' ? null : n.now.who.userId, ...why },
      });
      const key = { organizationId, userId, weekOf: monday };
      if (after.done) {
        /* Written only if the week is still where it was read: an answer given a moment ago wins, and the clock passes nothing on. */
        if (!(await this.finish(row, organizationId, userId, monday, es, total, after.passed[after.passed.length - 1].userId, after.where.step, state.approvedByIds))) continue;
        await escalated();
        await this.recordPassed(organizationId, userId, monday, after.passed, total);
        await this.tellThePerson(organizationId, userId, monday, es, after.passed[after.passed.length - 1].userId);
        out.push({ ref: k, step: n.now.step, from: n.now.who, to: n.next.who, why });
        continue;
      }
      const moved = { step: after.passed.length ? after.where.step : state.step, escalatedTo: after.where.escalatedTo, stepSince: today, seenMinutes: total, approvedByIds: state.approvedByIds };
      if (!(await this.keepIfUnchanged(row, key, { ...key, approvedMinutes: null, approvedById: null, approvedAt: null, ...moved }, moved))) continue;
      await escalated();
      await this.recordPassed(organizationId, userId, monday, after.passed, total);
      await this.tellWhoApproves(organizationId, userId, monday, es, { ...state, step: moved.step, escalatedTo: moved.escalatedTo }, answers);
      out.push({ ref: k, step: n.now.step, from: n.now.who, to: n.next.who, why });
    }
    return out;
  }

  /** Whoever approves the step a week is on is told on WhatsApp (decision 82, item 1). */
  async tellWhoApproves(organizationId: string, personId: string, monday: Date, entries: { client: string; onDay: Date; minutes: number }[], state: WeekState, answers?: { clients: string[]; workflow?: AWorkflow }): Promise<void> {
    if (!this.told || !entries.length) return;
    try {
      const a = answers ?? (await this.suiteAnswers(organizationId));
      const now = await this.now(organizationId, personId, await this.directory(organizationId, [personId]), a, state);
      const first = await this.told.firstNameOf(personId);
      await this.told.waiting(organizationId, await this.told.approversOf(organizationId, now.who, personId), { ...this.inWords(personId, first, entries), ref: `${personId}|${dayOf(monday)}` });
    } catch { /* the hours stand */ }
  }

  /** The kept row of one person's week, read in code so a changed week is never missed. */
  private async weekRow(organizationId: string, userId: string, monday: Date): Promise<WeekRow | undefined> {
    const rows = (await this.prisma.timeWeek.findMany({ where: { organizationId, userId } }).catch(() => [])) as WeekRow[];
    return [...(rows ?? [])].reverse().find((r) => dayOf(new Date(r.weekOf)) === dayOf(monday));
  }

  /** Each person's own hours, week by week. Nobody else's. */
  async mine(reader: Reader, today = new Date()) {
    const answers = await this.suiteAnswers(reader.organizationId, reader.userId);
    const role = await this.roleOf(reader);
    if (!role || role === 'GUEST') throw new ForbiddenException(TIME_REFUSED.notInIt);
    const from = new Date(mondayOf(today).getTime() - WEEKS_BACK * 7 * DAY);
    const entries = (await this.prisma.timeEntry.findMany({
      where: { organizationId: reader.organizationId, userId: reader.userId, onDay: { gte: from } },
      select: { userId: true, client: true, onDay: true, minutes: true, createdAt: true },
    })) as (Entry & { createdAt?: Date | null })[];
    const approvals = (await this.prisma.timeWeek.findMany({
      where: { organizationId: reader.organizationId, userId: reader.userId, weekOf: { gte: from } },
      select: { userId: true, weekOf: true, approvedMinutes: true, approvedById: true, approvedAt: true, seenMinutes: true, step: true, escalatedTo: true, approvedByIds: true },
    })) as (WeekRow & { approvedAt?: Date | null })[];
    const people = await this.directory(reader.organizationId, [reader.userId]);
    const weeks: { weekOf: Day; minutes: Record<string, number>; total: number; approved: boolean; where: string }[] = [];
    for (const w of [...new Set(entries.map((e) => dayOf(mondayOf(e.onDay))))].sort().reverse()) {
      const es = entries.filter((e) => dayOf(mondayOf(e.onDay)) === w);
      const minutes: Record<string, number> = {};
      for (const c of this.clientOrder(answers.clients, es)) minutes[c] = es.filter((e) => e.client === c).reduce((n, e) => n + e.minutes, 0);
      const total = es.reduce((n, e) => n + e.minutes, 0);
      const row = [...approvals].reverse().find((a) => dayOf(new Date(a.weekOf)) === w);
      const state = weekStateOf(row, total);
      const now = state.approved ? null : await this.now(reader.organizationId, reader.userId, people, answers, state);
      /* Hours added to a week after it was approved: the approved ones are said as approved, only the rest wait (D-15-R1-02). */
      const approvedSoFar = state.approved ? 0 : theApprovedEntries(row, es).reduce((n, e) => n + e.minutes, 0);
      /* "Your hours for the week of Monday 28 September are approved by Wairimu and are now waiting for Omar in finance." */
      const where = approvedSoFar
        ? `${hoursAsRead(approvedSoFar / 60)} of your hours for the week of ${saidAsADay(w)} ${approvedSoFar === 60 ? 'is' : 'are'} approved. ${whereYourRequestIs(`The ${hoursAsRead((total - approvedSoFar) / 60)} you added after that`, await this.whereItStands(state, now, false, reader.userId), true)}`
        : whereYourRequestIs(`Your hours for the week of ${saidAsADay(w)}`, await this.whereItStands(state, now, false, reader.userId), true);
      weeks.push({ weekOf: w, minutes, total, approved: state.approved, where });
    }
    /* Where they stand against the time sheet rules (build step 11), for this person only. Null with no rules. */
    return { weeks, standing: (await this.standing(reader, today, role)).said };
  }

  /**
   * WHERE THE PERSON STANDS THIS WEEK against the time sheet rules (decision 85, build step 11), for
   * that person only: "You have recorded 31 hours this week. You still need 9 hours by Friday at
   * 17:00." Null when no rule is set, or the rules do not ask this person for a time sheet. Read by
   * `mine`, Today and Ask Groundwork. It says the hours they gave and what is asked, never how much
   * they work (decision 10).
   */
  async standing(reader: Reader, today = new Date(), knownRole?: string | null): Promise<{ said: string | null; stillNeeds: boolean; recorded: string; billable: string }> {
    await this.suiteAnswers(reader.organizationId);
    const monday = atMidnight(lagosMonday(today));
    const entries = await this.prisma.timeEntry.findMany({
      where: { organizationId: reader.organizationId, userId: reader.userId, onDay: { gte: monday, lt: new Date(monday.getTime() + 7 * DAY) } },
      select: { minutes: true, client: true, billable: true },
    }) as { minutes: number; client: string; billable?: boolean | null }[];
    const minutes = entries.reduce((n, e) => n + e.minutes, 0);
    const rules = await this.theirTimeRules(reader);
    /* How many are billable, by the rule billing reads, so Ask never says nothing about it has come to them (D-15-09, 20-day run). */
    const billable = theBillableHoursSaid(minutes, entries.filter((e) => isBillable(rules, e.client ?? '', e.billable)).reduce((n, e) => n + e.minutes, 0));
    /* What they gave this week is said even where no rule asks for hours: "how many hours did I do this week" has an answer (release test of 22 November 2026, #51). */
    const recorded = theHoursRecordedSaid(minutes);
    if (!anyTimeRule(rules)) return { said: null, stillNeeds: false, recorded, billable };
    const role = knownRole !== undefined ? knownRole : await this.roleOf(reader);
    const me = await theirRosterEntry(this.prisma, reader.organizationId, reader.userId, { department: true }).catch(() => null);
    if (!isAskedForHours(rules, { userId: reader.userId, team: (me?.department as string | null) ?? null, role })) return { said: null, stillNeeds: false, recorded, billable };
    return { said: whereYouStand(rules, minutes, today), stillNeeds: stillNeedsHours(rules, minutes), recorded, billable };
  }

  /**
   * WHAT ASK READS ABOUT HOURS, for this reader only (D-15-02, D-15-09, D-15-R1-02): the time sheet rules they work under, said by the
   * same function as the rules page (who reopens a locked week, what is billable, the day's limit; not who else keeps a time sheet), their
   * own hours this week and how many are billable, and where each of their own weeks stands, approved hours said as approved. What waits
   * for them to approve is read elsewhere (what-waits-for-you-to-decide.ts). Null when time sheets are off or not theirs.
   *
   * And the hours of each day they may read, their own and those on the board they read, as the entries are kept (fix round 28, BF:
   * D-15-R28-02). Lydia asked for Nia's hours today by client and read "The record does not show Nia's hours for today alone": Ask held
   * only each week's totals.
   */
  async whatAskReads(reader: Reader, today = new Date()): Promise<string | null> {
    let weeks: Awaited<ReturnType<TimeSheetsService['mine']>>['weeks'];
    try { weeks = (await this.mine(reader, today)).weeks; } catch { return null; }
    const theirs = (await this.board(reader, today).catch(() => null))?.weeks ?? [];
    const ownDays = await this.prisma.timeEntry.findMany({ where: { organizationId: reader.organizationId, userId: reader.userId, onDay: { gte: new Date(atMidnight(lagosMonday(today)).getTime() - 7 * DAY) } }, select: { onDay: true, client: true, minutes: true } }).catch(() => [] as { onDay: Date; client: string; minutes: number }[]);
    const aDay = (who: string, day: Day, minutes: Record<string, number>) => {
      const each = Object.entries(minutes).map(([c, m]) => `${hoursAsRead(m / 60)} on ${c}`);
      return `${who} on ${saidAsADay(day)} were ${each.length > 1 ? `${each.slice(0, -1).join(', ')} and ${each[each.length - 1]}` : each[0]}.`;
    };
    const own = [...new Set(ownDays.map((e) => dayOf(e.onDay)))].sort().map((day) => aDay('Your hours', day, ownDays.filter((e) => dayOf(e.onDay) === day).reduce((m, e) => ({ ...m, [e.client]: (m[e.client] ?? 0) + e.minutes }), {} as Record<string, number>)));
    const rules = await this.theirTimeRules(reader);
    const stand = await this.standing(reader, today);
    const lines = [
      ...theTimeRulesSaid(rules, null, () => null).slice(1),
      ...(rules.weekLocksOn ? [await this.whoReopensALockedWeek(reader)] : []),
      [stand.said ?? stand.recorded, stand.billable].filter(Boolean).join(' '),
      ...weeks.slice(0, 4).map((w) => w.where),
      ...own,
      ...theirs.flatMap((w) => w.people.flatMap((p) => p.byDay.map((d) => aDay(`${p.name}'s hours`, d.day, d.minutes)))),
    ];
    return lines.filter((l) => l?.trim()).join('\n');
  }

  /**
   * WHO CAN REOPEN A LOCKED WEEK, BY NAME, AND WHETHER THIS READER IS ONE (D-15-R4-02). Lydia, a lead and an approver, asked whether she could
   * reopen Kofi's week and read the rule in general, "only if you are an admin or look after finance", with nobody named. The same people the
   * reopening itself allows (an admin, or whoever holds the finance duty) are named here, from the memberships and the duties.
   */
  private async whoReopensALockedWeek(reader: Reader): Promise<string> {
    const [admins, duties] = await Promise.all([
      this.prisma.organizationMembership.findMany({ where: { organizationId: reader.organizationId, role: 'ADMIN' }, select: { userId: true, user: { select: { firstName: true, lastName: true } } } }).catch(() => []),
      readDuties(this.prisma, reader.organizationId).catch(() => ({} as { finance?: string | null })),
    ]);
    const names = new Map<string, string>((admins as any[]).map((m) => [m.userId, [m.user?.firstName, m.user?.lastName].filter(Boolean).join(' ').trim()]));
    if (duties.finance && !names.has(duties.finance)) {
      const u: any = await this.prisma.user.findUnique({ where: { id: duties.finance }, select: { firstName: true, lastName: true } }).catch(() => null);
      names.set(duties.finance, [u?.firstName, u?.lastName].filter(Boolean).join(' ').trim());
    }
    const others = [...names].filter(([id, n]) => id !== reader.userId && n).map(([, n]) => n);
    if (names.has(reader.userId)) return 'You can reopen a locked week yourself.';
    const either = others.length < 2 ? others.join('') : `${others.slice(0, -1).join(', ')} or ${others[others.length - 1]}`;
    return others.length ? `You cannot reopen a locked week yourself. ${either} can reopen it for you.` : 'You cannot reopen a locked week yourself.';
  }

  /** The time sheet rules as they hold for this person: the hours a week are theirs (who-a-rule-is-for.ts, `theRuleFor`). */
  private async theirTimeRules(reader: Reader): Promise<TimeRules> {
    const rules = await readTimeRules(this.prisma, reader.organizationId);
    const forWhom = await readForWhom(this.prisma, reader.organizationId);
    if (!forWhom['time.hoursAWeek']?.length) return rules;
    const hours = theRuleFor(await thePersonForRules(this.prisma, reader.organizationId, reader.userId), forWhom, 'time.hoursAWeek', rules.hoursAWeek);
    const out: TimeRules = { ...rules };
    if (hours) out.hoursAWeek = hours; else delete out.hoursAWeek;
    return out;
  }

  /**
   * THIS WEEK DRAFTED FROM THE PERSON'S OWN RECORD (decision 85, build step 11), for that person only:
   * their check-in sessions, kept commitments and the items they own that changed, matched to the
   * clients and projects on the list, with the hours they said in their check-ins (`theySaid`), and the hours asked a week shared out only where they said none. Reads, writes nothing:
   * only the person's yes in Ask Groundwork sends it (`record`). Never read for anything about the
   * person (decision 10). See a-week-drafted-from-the-record.ts.
   */
  async draftAWeek(reader: Reader, today = new Date(), theySaid: HoursTheySaid[] = []): Promise<AWeekDrafted> {
    const answers = await this.suiteAnswers(reader.organizationId, reader.userId);
    const role = await this.roleOf(reader);
    if (!role || role === 'GUEST') throw new ForbiddenException(TIME_REFUSED.notInIt);
    const rules = await this.theirTimeRules(reader);
    const me = await theirRosterEntry(this.prisma, reader.organizationId, reader.userId, { externalId: true }).catch(() => null);
    const monday = lagosMonday(today);
    /* The week before too: hours with no day go on the working days since their last time sheet. */
    const given = await this.prisma.timeEntry.findMany({
      where: { organizationId: reader.organizationId, userId: reader.userId, onDay: { gte: new Date(atMidnight(monday).getTime() - 7 * DAY), lt: new Date(atMidnight(monday).getTime() + 7 * DAY) } },
      select: { onDay: true, client: true },
    });
    const found = await readTheWeeksRecord(this.prisma, { organizationId: reader.organizationId, userId: reader.userId, externalId: (me?.externalId as string | null) ?? null, clients: answers.clients, now: today });
    return draftTheWeek(found, rules, new Set(given.map((g) => dayOf(g.onDay))), monday, theySaid, new Set(given.filter((g) => dayOf(g.onDay) >= monday).map((g) => g.client)));
  }

  /**
   * THE BILLABLE HOURS, AS A FILE FOR BILLING (decision 85, build step 11): every approved hour that is
   * billable, between two days (by default the last eight weeks up to today), one line for each person,
   * client or project and day, as CSV or Excel (the `xlsx` library the product already has). For an
   * admin, who already reads everybody's hours, and for whoever looks after finance. Only approved
   * weeks; billable as the person said of an entry, else as the rules say of its client, else every
   * hour. Each week in the file is recorded as exported. Never how much anybody works (decision 10).
   */
  async billingExport(reader: Reader, format: unknown, range: { from?: string | null; to?: string | null } = {}, today = new Date()): Promise<{ fileName: string; contentType: string; body: Buffer }> {
    const answers = await this.suiteAnswers(reader.organizationId);
    if (format !== 'csv' && format !== 'xlsx') throw new BadRequestException(TIME_REFUSED.badFormat);
    const role = await this.roleOf(reader);
    const duties = await readDuties(this.prisma, reader.organizationId).catch(() => ({} as { finance?: string | null }));
    if (role !== 'ADMIN' && !(role && role !== 'GUEST' && duties.finance === reader.userId)) throw new ForbiddenException(TIME_REFUSED.onlyBilling);
    const isDay = (x: unknown): x is string => typeof x === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(x) && !Number.isNaN(atMidnight(x).getTime());
    if ((range.from && !isDay(range.from)) || (range.to && !isDay(range.to))) throw new BadRequestException(TIME_REFUSED.badRange);
    const from = range.from ? atMidnight(range.from) : new Date(mondayOf(today).getTime() - WEEKS_BACK * 7 * DAY);
    const to = range.to ? atMidnight(range.to) : atMidnight(dayOf(today));
    if (from.getTime() > to.getTime()) throw new BadRequestException(TIME_REFUSED.badRange);
    const rules = await readTimeRules(this.prisma, reader.organizationId);

    const entries = (await this.prisma.timeEntry.findMany({
      where: { organizationId: reader.organizationId, onDay: { gte: mondayOf(from), lt: new Date(to.getTime() + DAY) } },
      select: { userId: true, client: true, onDay: true, minutes: true, billable: true, createdAt: true },
    })) as (Entry & { billable?: boolean | null; createdAt?: Date | null })[];
    const weeksRows = (await this.prisma.timeWeek.findMany({
      where: { organizationId: reader.organizationId, weekOf: { gte: mondayOf(from) } },
    })) as (WeekRow & { approvedAt?: Date | null })[];
    /* The approved hours are the ones that were there when they were approved (theApprovedEntries); hours added later wait for their own approval. */
    const weekKey = (e: { onDay: Date; userId: string }) => `${dayOf(mondayOf(e.onDay))}|${e.userId}`;
    const approvedRow = new Map<string, WeekRow & { approvedAt?: Date | null }>();
    const approvedEntries = new Set<(typeof entries)[number]>();
    for (const k of new Set(entries.map(weekKey))) {
      const [w, userId] = k.split('|');
      const row = [...weeksRows].reverse().find((r) => r.userId === userId && dayOf(new Date(r.weekOf)) === w);
      const then = theApprovedEntries(row, entries.filter((e) => weekKey(e) === k));
      if (!row || !then.length) continue;
      approvedRow.set(k, row);
      then.forEach((e) => approvedEntries.add(e));
    }
    const inFile = entries
      .filter((e) => e.onDay.getTime() >= from.getTime() && e.onDay.getTime() <= to.getTime())
      .filter((e) => approvedEntries.has(e))
      .filter((e) => isBillable(rules, e.client, e.billable));
    const names = await this.names([...inFile.map((e) => e.userId), ...[...approvedRow.values()].flatMap((r) => [...(r.approvedByIds ?? []), r.approvedById ?? ''].filter(Boolean))]);
    /* One line for each person, client or project and day. */
    const lines = new Map<string, { name: string; client: string; day: Day; minutes: number; weekOf: Day; userId: string }>();
    for (const e of inFile) {
      const k = `${e.userId}|${e.client}|${dayOf(e.onDay)}`;
      const l = lines.get(k);
      if (l) l.minutes += e.minutes;
      else lines.set(k, { name: names.get(e.userId) ?? '', client: e.client, day: dayOf(e.onDay), minutes: e.minutes, weekOf: dayOf(mondayOf(e.onDay)), userId: e.userId });
    }
    const order = (c: string) => { const i = answers.clients.indexOf(c); return i < 0 ? answers.clients.length : i; };
    const sorted = [...lines.values()].sort((a, b) => order(a.client) - order(b.client) || a.client.localeCompare(b.client) || a.day.localeCompare(b.day) || a.name.localeCompare(b.name));
    const header = ['Client or project', 'Person', 'Day', 'Hours', 'Week of', 'Approved by', 'Approved on'];
    const rows: (string | number)[][] = sorted.map((l) => {
      const r = approvedRow.get(`${l.weekOf}|${l.userId}`)!;
      const by = (r.approvedByIds?.length ? r.approvedByIds : [r.approvedById ?? '']).map((id) => names.get(id) ?? '').filter(Boolean).join(', ');
      return [l.client, l.name, l.day, Math.round((l.minutes / 60) * 100) / 100, l.weekOf, by, r.approvedAt ? dayOf(new Date(r.approvedAt)) : ''];
    });
    for (const k of new Set(sorted.map((l) => `${l.userId}|${l.weekOf}`))) {
      await recordIt(this.prisma, { organizationId: reader.organizationId, suite: 'time', ref: k, kind: 'exported', byUserId: reader.userId, basis: { row: 'time_entries', format } });
    }
    const all: (string | number)[][] = [header, ...rows];
    const stamp = `${dayOf(from)}-to-${dayOf(to)}`;
    if (format === 'csv') {
      const cell = (x: unknown) => { const t = String(x ?? ''); return /[",\n]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t; };
      return { fileName: `billable-hours-${stamp}.csv`, contentType: 'text/csv; charset=utf-8', body: Buffer.from(`${all.map((row) => row.map(cell).join(',')).join('\n')}\n`, 'utf8') };
    }
    /* The hours are totalled by a formula over the rows above it (one builder for every Excel file). */
    return { fileName: `billable-hours-${stamp}.xlsx`, contentType: XLSX_TYPE, body: xlsxOf([{ name: 'Billable hours', rows: all, totals: [header.indexOf('Hours')] }]) };
  }

  /**
   * For the engine's say-back (week 21): the clients and projects on the admin's list and the first
   * name of the person who would approve these hours (null when it is an admin). Reads no hours.
   */
/**
   * THE SAME HOURS TWICE, ONE TAKEN BACK ON THE PERSON'S OWN WORD (D-15-06, 20-day run): Kofi said his two identical 3-hour Volta entries
   * were one, and was asked for a timesheet or a message from Volta Cement. The record shows the duplicate, so no outside proof is asked:
   * one of two or more entries with the same client, day and hours is taken back, when the week is not locked and not yet approved.
   * Returns the sentence said to them, or null when there is no such duplicate.
   */
  async takeBackTheSameHoursAgain(reader: Reader, entry: { client: string; onDay: Day; hours: number }): Promise<string | null> {
    const minutes = Math.round((entry.hours ?? 0) * 60);
    const onDay = atMidnight(entry.onDay);
    const same = (await this.prisma.timeEntry.findMany({
      where: { organizationId: reader.organizationId, userId: reader.userId, onDay: { gte: onDay, lt: new Date(onDay.getTime() + DAY) }, minutes },
      select: { id: true, client: true, createdAt: true },
    }) as { id: string; client: string; createdAt: Date }[]).filter((e) => e.client.toLowerCase() === (entry.client ?? '').trim().toLowerCase());
    if (same.length < 2) return null;
    const rules = await readTimeRules(this.prisma, reader.organizationId).catch(() => ({} as TimeRules));
    const monday = mondayOf(onDay);
    if (isTheWeekLocked(rules, dayOf(monday), lagosDay(new Date()))) throw new BadRequestException(TIME_REFUSED.locked);
    const row = await this.weekRow(reader.organizationId, reader.userId, monday);
    const total = (await this.prisma.timeEntry.findMany({ where: { organizationId: reader.organizationId, userId: reader.userId, onDay: { gte: monday, lt: new Date(monday.getTime() + 7 * DAY) } }, select: { minutes: true } })).reduce((n: number, e: { minutes: number }) => n + e.minutes, 0);
    if (weekStateOf(row, total).approved) return null;
    const newest = [...same].filter((e) => !!e.id).sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())[0];
    if (!newest) return null;
    await this.prisma.timeEntry.deleteMany({ where: { id: newest.id, organizationId: reader.organizationId, userId: reader.userId } });
    return `I have taken off the second ${hoursAsRead(minutes / 60)} on ${same[0].client} on ${dayAsRead(dayOf(onDay))}, so it is counted once.`;
  }

    async forChat(organizationId: string, userId: string): Promise<{ clients: string[]; partners: Record<string, string>; approverFirstName: string | null; rules: TimeRules }> {
    const answers = await this.suiteAnswers(organizationId, userId);
    const role = await this.roleOf({ userId, organizationId });
    if (!role || role === 'GUEST') throw new ForbiddenException(TIME_REFUSED.notInIt);
    const who = await whoApprovesFor(this.prisma, { organizationId, personUserId: userId, suite: 'time' });
    /* The time sheet rules (build step 11), for billable or not in the say-back. Empty with none set. */
    return { clients: answers.clients, partners: answers.partners, approverFirstName: who.kind === 'admin' ? null : who.firstName, rules: await readTimeRules(this.prisma, organizationId) };
  }

  /**
   * Hours somebody gave, as the engine will record them once the person has confirmed them
   * (docs/requests-to-engine.md, request 22). There is no route: "There is no grid to fill in."
   */
  async record(organizationId: string, userId: string, entries: { client: string; onDay: Day; hours: number; billable?: boolean | null; replacesHours?: number | null }[], said: { proposalId?: string | null } = {}) {
    const answers = await this.suiteAnswers(organizationId, userId);
    const role = await this.roleOf({ userId, organizationId });
    if (!role || role === 'GUEST') throw new ForbiddenException(TIME_REFUSED.notInIt);
    const rows = (entries ?? []).map((e) => {
      const client = answers.clients.find((c) => c.toLowerCase() === (e.client ?? '').trim().toLowerCase());
      if (!client) throw new BadRequestException(TIME_REFUSED.notAClient);
      const minutes = Math.round((e.hours ?? 0) * 60);
      if (!/^\d{4}-\d{2}-\d{2}$/.test(e.onDay ?? '') || !(minutes >= 15 && minutes <= 24 * 60)) throw new BadRequestException(TIME_REFUSED.badHours);
      /* Billable or not only when the person said so of this entry (build step 11); otherwise it follows the rules. */
      return { organizationId, userId, client, onDay: atMidnight(e.onDay), minutes, ...(typeof e.billable === 'boolean' ? { billable: e.billable } : {}), replaces: e.replacesHours ? Math.round(e.replacesHours * 60) : null };
    });
    if (!rows.length) throw new BadRequestException(TIME_REFUSED.badHours);
    /* Release 9: a locked week takes no new hours; hours above the day's limit are kept and said as needing approval. */
    const rules = await readTimeRules(this.prisma, organizationId).catch(() => ({} as TimeRules));
    const today = lagosDay(new Date());
    if (rows.some((r) => isTheWeekLocked(rules, dayOf(mondayOf(r.onDay)), today))) throw new BadRequestException(TIME_REFUSED.locked);
    /*
     * A CORRECTION CHANGES THE ONE ENTRY IT CORRECTS AND KEEPS WHAT IT DOES NOT MENTION (fix round 25, I: D-15-R25-01). Nia's "two hours, not
     * two and a half" was kept as a second entry, so her day read 4 hours 30 minutes. The entry it corrects, the newest of theirs with that
     * client, day and time, takes the new time; with none, the hours are kept as given.
     */
    const kept: Omit<(typeof rows)[number], 'replaces'>[] = [];
    for (const { replaces, ...r } of rows) {
      const old = replaces ? await this.prisma.timeEntry.findFirst({ where: { organizationId, userId, client: r.client, onDay: r.onDay, minutes: replaces }, orderBy: { createdAt: 'desc' }, select: { id: true } }) : null;
      if (old) await this.prisma.timeEntry.update({ where: { id: old.id }, data: { minutes: r.minutes, ...('billable' in r ? { billable: r.billable } : {}) } });
      else kept.push(r);
    }
    const needsApproval = kept.length ? await this.whatNeedsSaying(organizationId, userId, kept, rules) : [];
    if (kept.length) await this.prisma.timeEntry.createMany({ data: kept });
    /* One record of who did what (decision 85, build step 5): sent, for each week, after the say-back and the yes when there was one. */
    for (const w of new Set(rows.map((r) => dayOf(mondayOf(r.onDay))))) {
      const minutes = rows.filter((r) => dayOf(mondayOf(r.onDay)) === w).reduce((t, r) => t + r.minutes, 0);
      await recordIt(this.prisma, { organizationId, suite: 'time', ref: `${userId}|${w}`, kind: 'asked', byUserId: userId, basis: { row: 'time_entries', minutes, ...(said.proposalId ? { proposalId: said.proposalId } : {}) } });
    }
    /* Whoever approves the first step is told on WhatsApp too (decision 82, item 1): changed hours start again there. */
    if (this.told) {
      try {
        const now = await this.now(organizationId, userId, await this.directory(organizationId, [userId]), answers, { step: 0, escalatedTo: 0 });
        const first = await this.told.firstNameOf(userId);
        const approvers = await this.told.approversOf(organizationId, now.who, userId);
        /* Each week is a request of its own, so it is told as one: 21 and 15 hours over two weeks were told as 36 hours in the first (the Busara recording). */
        for (const w of new Set(rows.map((r) => dayOf(mondayOf(r.onDay))))) await this.told.waiting(organizationId, approvers, this.inWords(userId, first, rows.filter((r) => dayOf(mondayOf(r.onDay)) === w)));
      } catch { /* the hours stand */ }
    }
    return { recorded: rows.length, ...(needsApproval.length ? { needsApproval } : {}) };
  }

  /**
   * What is said about hours before they are kept, and again once kept: the day's limit on the day's hours for each client or project,
   * with the hours already kept that day (D-15-07, 20-day run: 14 hours, then 13 more, went through with no word), and the same hours for
   * the same client on the same day again (D-15-06), so they can be taken back. One reading, for the say-back and for the write.
   */
  /**
   * What the say-back adds before the yes (D-15-07): the same sentences the write says once they are kept, so the person hears the day's
   * limit and the day's total before agreeing, not after. Reads, writes nothing. Empty with nothing to say or no time sheets for them.
   */
  /** The entry a correction changes: the newest of theirs with the time it replaces. Null with none. */
  async theEntryItCorrects(organizationId: string, userId: string, hours: number): Promise<{ client: string; onDay: Day } | null> {
    const e = await this.prisma.timeEntry.findFirst({ where: { organizationId, userId, minutes: Math.round(hours * 60) }, orderBy: { createdAt: 'desc' }, select: { client: true, onDay: true } });
    return e ? { client: e.client, onDay: dayOf(e.onDay) } : null;
  }

  async saidBeforeTheYes(organizationId: string, userId: string, said: { onDay: Day; entries: { client: string; hours: number; onDay?: Day }[] }): Promise<string[]> {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(said?.onDay ?? '') || !said.entries?.length) return [];
    const rules = await readTimeRules(this.prisma, organizationId).catch(() => ({} as TimeRules));
    const rows = said.entries.map((e) => ({ client: e.client, onDay: atMidnight(e.onDay ?? said.onDay), minutes: Math.round((e.hours ?? 0) * 60) }));
    return this.whatNeedsSaying(organizationId, userId, rows, rules).catch(() => []);
  }

  private async whatNeedsSaying(organizationId: string, userId: string, rows: { client: string; onDay: Date; minutes: number }[], rules: TimeRules): Promise<string[]> {
    const before = (await this.prisma.timeEntry.findMany({
      where: { organizationId, userId, onDay: { gte: new Date(Math.min(...rows.map((r) => r.onDay.getTime()))), lte: new Date(Math.max(...rows.map((r) => r.onDay.getTime()))) } },
      select: { client: true, onDay: true, minutes: true },
    }).catch(() => [])) as { client: string; onDay: Date; minutes: number }[];
    const dayTotals = new Map<string, { client: string; onDay: Day; minutes: number }>();
    for (const e of [...before, ...rows]) {
      const k = `${e.client}|${dayOf(e.onDay)}`;
      dayTotals.set(k, { client: e.client, onDay: dayOf(e.onDay), minutes: (dayTotals.get(k)?.minutes ?? 0) + e.minutes });
    }
    return [
      ...aboveTheDaysLimit(rules, [...dayTotals.values()].filter((d) => rows.some((r) => r.client === d.client && dayOf(r.onDay) === d.onDay)).map((d) => ({ client: d.client, onDay: d.onDay, hours: d.minutes / 60 }))),
      ...rows.filter((r) => before.some((b) => b.client === r.client && dayOf(b.onDay) === dayOf(r.onDay) && b.minutes === r.minutes))
        .map((r) => theSameHoursAgain(r.client, dayOf(r.onDay), r.minutes / 60)),
    ];
  }

  /** Hours as every reader reads them: how many, on which clients, for which day or week. Never how much somebody works. */
  private inWords(userId: string, firstName: string, es: { client: string; onDay: Date; minutes: number }[]) {
    const minutes: Record<string, number> = {};
    for (const e of es) minutes[e.client] = (minutes[e.client] ?? 0) + e.minutes;
    const days = [...new Set(es.map((e) => dayOf(e.onDay)))].sort();
    return anHoursRequest(userId, dayOf(mondayOf(es[0].onDay)), firstName, minutes, es.reduce((t, e) => t + e.minutes, 0), days);
  }

  /** The person whose week was approved is told, on WhatsApp (decision 82, item 1). True when it went. */
  async tellThePerson(organizationId: string, personId: string, monday: Date, entries: { client: string; onDay: Date; minutes: number }[], deciderUserId: string): Promise<boolean> {
    if (!this.told || !entries.length) return false;
    const first = await this.told.firstNameOf(personId);
    const r = this.inWords(personId, first, entries);
    return this.told.decided(organizationId, { ...r, what: r.what.replace(/^approval of /, ''), ref: `${personId}|${dayOf(monday)}` }, 'approved', deciderUserId).catch(() => false);
  }

  /** An admin says what each client agreed. It replaces the list. */
  async setAgreements(reader: Reader, list: unknown, today = new Date()) {
    const answers = await this.suiteAnswers(reader.organizationId);
    if ((await this.roleOf(reader)) !== 'ADMIN') throw new ForbiddenException(TIME_REFUSED.onlyAnAdmin);
    const items = Array.isArray(list) ? list : [];
    const rows = items.map((x: any) => {
      const client = answers.clients.find((c) => c.toLowerCase() === String(x?.client ?? '').trim().toLowerCase());
      const work = String(x?.work ?? '').trim();
      const hours = Number(x?.hours);
      if (!client || !work || work.length > 200 || !Number.isInteger(hours) || hours < 1 || hours > 100_000 || !['whole', 'month'].includes(x?.span)) {
        throw new BadRequestException(TIME_REFUSED.badAgreement);
      }
      return { organizationId: reader.organizationId, client, work, hours, span: x.span as string };
    });
    await this.prisma.$transaction([
      this.prisma.timeAgreement.deleteMany({ where: { organizationId: reader.organizationId } }),
      this.prisma.timeAgreement.createMany({ data: rows }),
    ]);
    return this.board(reader, today);
  }

  // ---------------------------------------------------------------------------------------------

  private async agreements(organizationId: string, today: Date): Promise<Agreement[]> {
    const list = await this.prisma.timeAgreement.findMany({ where: { organizationId }, orderBy: { createdAt: 'asc' } });
    if (!list.length) return [];
    const entries = await this.prisma.timeEntry.findMany({
      where: { organizationId, client: { in: [...new Set(list.map((a) => a.client))] } },
      select: { client: true, onDay: true, minutes: true },
    });
    const month = dayOf(today).slice(0, 7);
    return list.map((a) => ({
      client: a.client,
      work: a.work,
      hours: a.hours,
      span: a.span === 'month' ? 'month' : 'whole',
      usedMinutes: entries
        .filter((e) => e.client === a.client && (a.span !== 'month' || dayOf(e.onDay).slice(0, 7) === month))
        .reduce((n, e) => n + e.minutes, 0),
    }));
  }

  private clientOrder(listed: string[], es: { client: string }[]): string[] {
    const used = new Set(es.map((e) => e.client));
    return [...listed.filter((c) => used.has(c)), ...[...used].filter((c) => !listed.includes(c)).sort()];
  }

  /** The clients and projects on the suite, and, for one person, the running projects they are on themselves: a project set up later never waits for an admin to add it to a list. */
  private async suiteAnswers(organizationId: string, forUserId?: string): Promise<{ clients: string[]; partners: Record<string, string>; workflow?: AWorkflow }> {
    const suite = await this.prisma.organizationSuite.findUnique({
      where: { organizationId_suite: { organizationId, suite: 'time' } },
      select: { isOn: true, answers: true },
    });
    if (!suite?.isOn) throw new NotFoundException(TIME_REFUSED.notOn);
    const a = answersUnderTheQuestionsOwnIds(suiteOf('time')!, suite.answers) as Record<string, unknown>;
    const listed = Array.isArray(a.clients) ? a.clients.filter((c): c is string => typeof c === 'string') : [];
    const theirs = forUserId ? await theProjectsTheyAreOn(this.prisma, organizationId, forUserId) : [];
    return {
      clients: [...listed, ...theirs.map((p) => p.label).filter((p) => !listed.some((c) => c.toLowerCase() === p.toLowerCase()))],
      /* Which partner each project is for, so hours said by the partner's name are read as the project's (the Busara run, B3.5). */
      partners: Object.fromEntries(theirs.filter((p) => p.partner).map((p) => [p.label.toLowerCase(), p.partner!])),
      /* The steps an admin set (the-approval-steps.ts). None: one step, as before. */
      workflow: await readWorkflow(this.prisma, organizationId, 'time'),
    };
  }

  private async roleOf(reader: Reader): Promise<string | null> {
    const m = await this.prisma.organizationMembership.findUnique({
      where: { userId_organizationId: { userId: reader.userId, organizationId: reader.organizationId } },
      select: { role: true },
    });
    return m?.role ?? null;
  }

  private async directory(organizationId: string, userIds: string[]) {
    /* Linked entries, and entries matched to their sign-in by address (a-roster-entry-and-its-sign-in.ts). */
    const ps = await theirRosterEntries(this.prisma, organizationId, userIds, { externalId: true, department: true, managerExternalId: true });
    return new Map([...ps].map(([userId, p]) => [userId, { externalId: p.externalId as string, department: p.department as string | null, managerExternalId: p.managerExternalId as string | null }]));
  }

  /** Who approves this person's week now, from the step it is on, by the one approval resolver (who-may-decide.ts). */
  private now(organizationId: string, personId: string, people: Map<string, { department: string | null; managerExternalId: string | null }>, answers: { workflow?: AWorkflow }, state: { step: number; escalatedTo: number }): Promise<DecidesNow> {
    return whoDecidesNow(this.prisma, theStepsFor('time', answers), {
      organizationId, requesterUserId: personId, suite: 'time',
      managerExternalId: people.get(personId)?.managerExternalId ?? null, team: people.get(personId)?.department ?? null,
    }, state);
  }

  /** Who approved a week so far and who it waits for now, as names; "you" for the reader. */
  private async whereItStands(state: WeekState, now: DecidesNow | null, readerApproves: boolean, readerUserId: string): Promise<WhereItStands> {
    return {
      status: state.approved ? 'approved' : 'waiting',
      approvedBy: await firstNamesOf(this.prisma, state.approvedByIds, readerUserId),
      waitingFor: !state.approved && now ? (readerApproves ? 'you' : await whoInWords(this.prisma, now.who, now.team, readerUserId)) : null,
    };
  }

  private async theLeadsTeam(reader: Reader, people: Map<string, { externalId: string; department: string | null; managerExternalId: string | null }>) {
    const me = await theirRosterEntry(this.prisma, reader.organizationId, reader.userId, { externalId: true, department: true });
    return (userId: string) => {
      const p = people.get(userId);
      return !!me && !!p && inTheLeadsTeam(me, p);
    };
  }

  /** Full names, never an address. */
  private async names(userIds: string[]) {
    const ids = [...new Set(userIds)];
    const us = ids.length ? await this.prisma.user.findMany({ where: { id: { in: ids } }, select: { id: true, firstName: true, lastName: true } }) : [];
    return new Map(us.map((u) => [u.id, [u.firstName, u.lastName].filter(Boolean).join(' ').trim()]));
  }
}

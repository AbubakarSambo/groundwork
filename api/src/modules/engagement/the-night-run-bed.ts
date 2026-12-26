import * as RUN from './__fixtures__/night-run-2.json';
import { aLineAsWrittenToday, aCheckInAsReadToday } from '../board/the-persons-record-bed';

/**
 * THE SECOND NIGHT RUN, AS A DATABASE THE MORNING CAN READ (test data only).
 *
 * Drop Access (test) and Muchemi & Co (test), every row of the record as `gw_night_run2` held it on 20 October 2026, and each lead's
 * board as she was served it on Tuesday 20 October in the morning (`__fixtures__/night-run-2.json`). One check-in at a time, served by a
 * stand-in for the database that answers each read the morning makes. No model is called and nothing is written.
 */
export const N: any = (RUN as any).default ?? RUN;
export type AGroundOfTheRun = 'drop' | 'fees' | 'lit';

const DATE = /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d+)?Z$/;
const dated = (v: any): any => {
  if (Array.isArray(v)) return v.map(dated);
  if (v && typeof v === 'object') return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, k === 'fields' ? x : dated(x)]));
  return typeof v === 'string' && DATE.test(v) ? new Date(v) : v;
};

/* Inside NOT, as Prisma reads it: a list is none of them, a field the row does not hold is null, and every condition on a field holds. */
function matches(row: any, where: any, strict = false): boolean {
  if (!where) return true;
  return Object.entries(where).every(([k, w]: [string, any]) => {
    if (k === 'AND') return (w as any[]).every((x) => matches(row, x, strict));
    if (k === 'OR') return (w as any[]).some((x) => matches(row, x, strict));
    if (k === 'NOT') return !(Array.isArray(w) ? w : [w]).some((x) => matches(row, x, true));
    if (!(k in row) && !strict) return true;
    if (strict && w && typeof w === 'object' && !(w instanceof Date) && Object.keys(w).length > 1) return Object.entries(w).every(([op, x]) => matches(row, { [k]: { [op]: x } }, true));
    const v = row[k];
    if (w === null) return v === null || v === undefined;
    if (w instanceof Date) return v instanceof Date && v.getTime() === w.getTime();
    if (typeof w !== 'object') return v === w;
    if ('in' in w) return (w.in as any[]).includes(v);
    if ('notIn' in w) return !(w.notIn as any[]).includes(v);
    if ('not' in w) return w.not === null ? v !== null && v !== undefined : v !== w.not;
    /* As Prisma reads it, and as the other beds do: a line that stands proved is not one that "cannot be true". */
    if ('equals' in w) return v === w.equals;
    if ('gte' in w || 'lte' in w || 'gt' in w || 'lt' in w) {
      const n = v instanceof Date ? v.getTime() : v;
      const x = (y: any) => (y instanceof Date ? y.getTime() : y);
      return (w.gte === undefined || n >= x(w.gte)) && (w.lte === undefined || n <= x(w.lte)) && (w.gt === undefined || n > x(w.gt)) && (w.lt === undefined || n < x(w.lt));
    }
    return true;
  });
}
const table = (rows: any[]) => ({
  findMany: jest.fn(async (args: any = {}) => structuredClone(rows.filter((r) => matches(r, args?.where)))),
  findFirst: jest.fn(async (args: any = {}) => structuredClone(rows.find((r) => matches(r, args?.where)) ?? null)),
  findUnique: jest.fn(async (args: any = {}) => structuredClone(rows.find((r) => matches(r, args?.where)) ?? null)),
  count: jest.fn(async (args: any = {}) => rows.filter((r) => matches(r, args?.where)).length),
});

/** The lead's board as she was served it on Tuesday 20 October in the morning. */
export const theLeadsBoard = (g: AGroundOfTheRun): any => structuredClone(N.boards[g].board);

/** One check-in of the run as a database. `directMorning` is the organisation's switch; every other switch is as the run had it. */
export function theNightRunsDatabase(g: AGroundOfTheRun, opts: { directMorning?: boolean; judgements?: boolean } = {}) {
  const R = dated(N[g]);
  const ground = { ...R.ground, participants: R.participants, checkIns: R.checkIns };
  const org = { ...(N.org as any[]).find((o) => o.id === R.ground.organizationId), directMorningOn: opts.directMorning ?? false, personJudgementsOn: opts.judgements ?? true };
  const people = (id: string | null) => R.participants.find((p: any) => p.id === id) ?? null;
  const settings = new Map<string, any>();
  const waits = R.waits.map((w: any) => ({ ...w, fromParticipant: people(w.fromParticipantId), onParticipant: people(w.onParticipantId) }));
  return {
    organization: { findUnique: jest.fn(async () => structuredClone(org)), findMany: jest.fn(async () => [structuredClone(org)]) },
    ground: { findUnique: jest.fn(async () => structuredClone(ground)), findFirst: jest.fn(async () => structuredClone(ground)), findMany: jest.fn(async () => [structuredClone(ground)]) },
    groundParticipant: table(R.participants),
    /* Each check-in with the read the run held, as the other run beds carry it (fix round 26, cause P: a claim is the read's). */
    checkIn: table(R.checkIns.map((c: any) => aCheckInAsReadToday(c, R.lines))),
    recordEntry: table(R.lines.map(aLineAsWrittenToday)),
    groundDependency: table(waits),
    workItem: table(R.items),
    itemEvidence: table(R.evidence),
    groundDocument: table(R.documents),
    conversationTurn: table(R.turns),
    groundObjective: table(R.objectives),
    groundObjectiveSnapshot: table([]),
    personObjective: table(R.personObjectives),
    groundContextItem: table(R.contextItems),
    user: {
      findMany: jest.fn(async () => []),
      findUnique: jest.fn(async ({ where }: any = {}) => { const p = R.participants.find((x: any) => x.userId && x.userId === where?.id); return p ? { firstName: p.user?.firstName ?? null, email: p.user?.email ?? `${p.userId}@test`, phoneNumber: p.user?.phoneNumber ?? null, deletedAt: null, isActive: true } : null; }),
    },
    person: { findFirst: jest.fn(async () => null), findMany: jest.fn(async () => []) },
    /* What has been said once (a-message-sent-once), kept for the test. */
    platformSetting: {
      findUnique: jest.fn(async ({ where }: any) => (settings.has(where.key) ? { key: where.key, value: settings.get(where.key) } : null)),
      create: jest.fn(async ({ data }: any) => { settings.set(data.key, data.value); return data; }),
      update: jest.fn(async ({ where, data }: any) => { settings.set(where.key, data.value); return data; }),
    },
    scheduledEmail: { findFirst: jest.fn(async () => null) },
    notification: { findFirst: jest.fn(async () => null) },
    $queryRaw: jest.fn(async () => []),
  } as any;
}

/** The lead of a check-in of the run: her user id, and her first name. */
export const theLeadOf = (g: AGroundOfTheRun): { userId: string; firstName: string } => {
  const R = N[g];
  const p = R.participants.find((x: any) => x.userId === R.ground.initiatorId);
  return { userId: R.ground.initiatorId, firstName: p?.user?.firstName ?? '' };
};

/**
 * The same database, with each person's record kept as the run would have kept it (board/the-persons-record-bed.ts: rebuilt each evening
 * a check-in finished, and once more on Tuesday 20 October in the morning). Where judgements of a person are off, nothing is kept.
 */
export async function theNightRunsDatabaseWithRecords(g: AGroundOfTheRun, opts: { directMorning?: boolean; judgements?: boolean } = {}) {
  const { theRunRebuiltEachEvening, theRunAsADatabase, aPersonRecordTable } = await import('../board/the-persons-record-bed');
  const { rebuildThePersonsRecords } = await import('../board/the-persons-record-store');
  const table = opts.judgements === false ? aPersonRecordTable() : await theRunRebuiltEachEvening(g, rebuildThePersonsRecords);
  if (opts.judgements === false) await rebuildThePersonsRecords(theRunAsADatabase(g, { judgements: false, personRecord: table }), N[g].ground.id, new Date('2026-10-20T08:00:00Z'));
  /* The morning builds each person's record again before it reads it, so what a record is built from is the same rows here as each evening. */
  const { checkIn, groundCommitment, conversationTurn } = theRunAsADatabase(g);
  return { ...theNightRunsDatabase(g, opts), checkIn, groundCommitment, conversationTurn, personRecord: table };
}

/**
 * AND WHERE THE COACHING WAS SEEN NOT TO WORK. Since Halden round 3, group 14, a coaching line is given only once the thing is a pattern
 * (two different check-ins), so in this run Joseph is coached on Wednesday 14 October and Aisha on Monday 19 October, and no check-in
 * before Tuesday's morning shows whether it worked. The morning's "Your team:" part is about the people Groundwork could not move, so the
 * tests of that part mark each open coaching on proof as followed up and unchanged, as the next rebuild would after one more claim with
 * nothing on file. Everything else in the record is as the run kept it.
 */
export function whereTheCoachingWasSeenNotToWork<T extends { personRecord: any }>(db: T): T {
  for (const row of db.personRecord.rows ?? []) {
    row.coaching = (row.coaching ?? []).map((c: any) => (c.about === 'proof' && !c.done && !c.outcome
      ? { ...c, since: { good: 0, of: 1, sessions: [c.afterSession + 1] }, outcome: 'the same' }
      : c));
  }
  return db;
}

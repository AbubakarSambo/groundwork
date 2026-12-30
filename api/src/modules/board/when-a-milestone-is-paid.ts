/**
 * WHEN A MILESTONE IS PAID. The one place a payment's expected month is decided, and everything that says it reads it from here: the
 * collections board, the project board, the lead's morning and the cashflow report.
 *
 * The month is worked out from the milestone each time it is read and is never stored, so it cannot disagree with the project:
 *  - done: from the day it was done;
 *  - not done: from the day it is due, and once that day has passed, from today at the earliest;
 *  - and then the days the contract gives the client to pay, where the contract says.
 * What the contract planned is kept on the milestone when the contract is read (THE_CONTRACT), so a payment that moved is known to have moved.
 */
import { THE_FINISHED_STAGES, THE_PROJECT_KINDS } from './release-5-projects';
import { F, NOT_YET_RAISED, aDay } from './the-collections-record';
import { THE_CONTRACT } from './what-the-lead-set-stays-set';
import { theStagesKept } from './a-deals-stages-are-kept';
import { FROM_A_MILESTONE, theDayItWasRaised, theOrganisationsBills, whenItShouldBeRaised, type ABillToRead, type AMilestoneKept } from './raising-invoices-on-time';
import { anAmount } from './the-collections-board';

export { THE_CONTRACT };
export interface WhatTheContractSaid { planned?: string | null; paymentDays?: number | null; country?: string | null }

export interface AMilestoneToRead {
  id: string;
  name: string;
  stage?: string | null;
  dueAt?: Date | string | null;
  updatedAt?: Date | string | null;
  fields?: unknown;
}

export interface WhenItIsPaid {
  done: boolean;
  /** The day it was done, as YYYY-MM-DD; null while it is not. */
  doneOn: string | null;
  due: string | null;
  late: boolean;
  /** The day and the month (YYYY-MM) the payment is expected; null where nobody has said when the milestone is due. */
  expectedOn: string | null;
  expectedMonth: string | null;
  /** The month the contract planned it for. */
  plannedMonth: string | null;
  moved: boolean;
  /** Paid already: the milestone stands at Paid for. */
  paid: boolean;
}

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const asFields = (x: unknown): Record<string, any> => (x && typeof x === 'object' && !Array.isArray(x) ? (x as Record<string, any>) : {});
const dayOf = (v: unknown): string | null => { const d = v ? new Date(v as any) : null; return d && !Number.isNaN(d.getTime()) ? d.toISOString().slice(0, 10) : null; };
const plusDays = (day: string, n: number) => new Date(Date.parse(`${day}T12:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);

/** "March 2027" from "2027-03". */
export const aMonthInWords = (month: string): string => `${MONTHS[Number(month.slice(5, 7)) - 1]} ${month.slice(0, 4)}`;

/** The day it was done: the first day of the finished stage it now stands at, or the day somebody said it was accepted. */
function theDayItWasDone(m: AMilestoneToRead): string | null {
  if (!THE_FINISHED_STAGES.has(String(m.stage ?? ''))) return null;
  const said = aDay(asFields(m.fields)['Accepted on']);
  if (said) return said;
  let on: string | null = null;
  for (const s of theStagesKept(m.fields)) on = THE_FINISHED_STAGES.has(s.stage) ? on ?? dayOf(s.on) : null;
  return on ?? dayOf(m.updatedAt);
}

export function whenAMilestoneIsPaid(m: AMilestoneToRead, today: string): WhenItIsPaid {
  const f = asFields(m.fields);
  const contract = asFields(f[THE_CONTRACT]) as WhatTheContractSaid;
  const wait = Number(contract.paymentDays ?? 0) || 0;
  const done = THE_FINISHED_STAGES.has(String(m.stage ?? ''));
  const doneOn = theDayItWasDone(m);
  const due = dayOf(m.dueAt) ?? aDay(f.Due);
  const late = !done && !!due && due < today;
  const from = done ? doneOn ?? today : late ? today : due;
  const expectedOn = from ? plusDays(from, wait) : null;
  const planned = aDay(contract.planned) ?? due;
  const plannedMonth = planned ? plusDays(planned, wait).slice(0, 7) : null;
  const expectedMonth = expectedOn?.slice(0, 7) ?? null;
  return { done, doneOn, due, late, expectedOn, expectedMonth, plannedMonth, moved: !!expectedMonth && !!plannedMonth && expectedMonth !== plannedMonth, paid: m.stage === 'Paid for' };
}

/** "the inception report for Mastercard market study": a milestone named with its project, inside a sentence. */
export function aMilestoneNamed(name: string, project: string | null | undefined): string {
  const n = String(name ?? '').trim().replace(/[.]+$/, '').replace(/^(The|An?)\s/, (w) => w.toLowerCase());
  const p = String(project ?? '').trim();
  return p && !n.toLowerCase().includes(p.toLowerCase()) ? `${n} for ${p}` : n;
}

/** "1 of the project's 3 milestones is done." */
export const theProgressSaid = (done: number, of: number): string => {
  if (of === 1) return `The project's one milestone is ${done ? 'done' : 'not done yet'}.`;
  if (done === of) return `All ${of} of the project's milestones are done.`;
  return done ? `${done} of the project's ${of} milestones ${done === 1 ? 'is' : 'are'} done.` : `None of the project's ${of} milestones is done yet.`;
};

const A_MILESTONES_FIELDS = { id: true, groundId: true, name: true, stage: true, dueAt: true, updatedAt: true, fields: true };

/**
 * THE BILLS WITH THE MILESTONE EACH WAITS FOR, as it stands now. A bill keeps only which milestone it is for; whether that is done, since
 * when, the month its payment is expected and how far the project is are read from the project. A bill of no milestone is as it was.
 */
export async function withTheMilestoneEachIsFor<B extends { fields: Record<string, unknown> | null; stage: string | null }>(prisma: any, bills: B[], now: Date = new Date()): Promise<B[]> {
  const linkOf = (b: B) => asFields(b.fields)[FROM_A_MILESTONE] as AMilestoneKept | undefined;
  const ids = [...new Set(bills.map((b) => linkOf(b)?.milestoneId).filter((x): x is string => !!x))];
  if (!ids.length) return bills;
  const read = async (where: any) => ((await Promise.resolve(prisma?.workItem?.findMany?.({ where, select: A_MILESTONES_FIELDS })).catch(() => [])) ?? []) as any[];
  const theirs = await read({ id: { in: ids }, kind: 'milestone' });
  if (!theirs.length) return bills;
  const all = await read({ groundId: { in: [...new Set(theirs.map((m) => m.groundId))] }, kind: 'milestone' });
  const today = now.toISOString().slice(0, 10);
  return bills.map((b) => {
    const link = linkOf(b);
    const m = theirs.find((x) => x.id === link?.milestoneId);
    if (!link || !m) return b;
    const when = whenAMilestoneIsPaid(m, today);
    const inTheProject = all.filter((x) => x.groundId === m.groundId);
    const kept: AMilestoneKept = {
      ...link, day: when.doneOn, paymentDays: Number((asFields(asFields(m.fields)[THE_CONTRACT]) as WhatTheContractSaid).paymentDays ?? 0) || null, expectedMonth: when.expectedMonth, plannedMonth: when.plannedMonth,
      progress: theProgressSaid(inTheProject.filter((x) => THE_FINISHED_STAGES.has(String(x.stage ?? ''))).length, inTheProject.length),
    };
    const waits = !when.done && b.stage === NOT_YET_RAISED;
    return { ...b, fields: { ...asFields(b.fields), ...(waits ? { [F.dueWhen]: `${link.milestone} is done` } : {}), [FROM_A_MILESTONE]: kept } };
  });
}

/** A payment later than the contract planned, because its milestone is late or its day was moved. */
export interface APaymentThatMoved { milestoneId: string; groundId: string; text: string; /** For the milestone's own row on the project board. */ inShort: string }

/** The payments of these projects now expected in a later month than the contract planned, each in the words its reader is told. Not a done milestone's. */
export async function thePaymentsThatMoved(prisma: any, groundIds: string[], now: Date = new Date()): Promise<APaymentThatMoved[]> {
  if (!groundIds.length) return [];
  const milestones = ((await Promise.resolve(prisma?.workItem?.findMany?.({ where: { groundId: { in: groundIds }, kind: 'milestone' }, select: { ...A_MILESTONES_FIELDS, ground: { select: { label: true } } } })).catch(() => [])) ?? []) as any[];
  const today = now.toISOString().slice(0, 10);
  return milestones.flatMap((m) => {
    const when = whenAMilestoneIsPaid(m, today);
    const amount = String(asFields(m.fields).Amount ?? '').trim();
    if (!amount || when.done || !when.moved || when.expectedMonth! < when.plannedMonth!) return [];
    const now_ = `expected in ${aMonthInWords(when.expectedMonth!)} instead of ${aMonthInWords(when.plannedMonth!)}`;
    const named = aMilestoneNamed(m.name, m.ground?.label);
    const day = `${Number(when.due!.slice(8, 10))} ${MONTHS[Number(when.due!.slice(5, 7)) - 1]}`;
    return [{
      milestoneId: m.id, groundId: m.groundId, inShort: `Its payment is now ${now_}.`,
      text: `${named.charAt(0).toUpperCase()}${named.slice(1)} ${when.late ? `was due on ${day} and is not done yet` : `is now due on ${day}`}, so its payment of ${amount} is ${now_}.`,
    }];
  });
}

/** The same, for the person who brought the work in: whoever set the project up, or its lead where nobody else did. */
export async function theMovedPaymentsToTell(prisma: any, who: { organizationId: string; userId: string }, now: Date = new Date()): Promise<APaymentThatMoved[]> {
  const theirs = ((await Promise.resolve(prisma?.ground?.findMany?.({
    where: { organizationId: who.organizationId, kindOfWork: { in: [...THE_PROJECT_KINDS] }, closedAt: null, OR: [{ createdByUserId: who.userId }, { createdByUserId: null, initiatorId: who.userId }] },
    select: { id: true },
  })).catch(() => [])) ?? []) as any[];
  return thePaymentsThatMoved(prisma, theirs.map((g) => g.id), now);
}

/** One payment the organisation expects, and not yet paid. */
export interface APaymentExpected {
  billId: string | null;
  milestoneId: string | null;
  /** The project check-in it comes from, where it is a milestone's. */
  groundId: string | null;
  client: string;
  what: string;
  amount: { value: number; currency: string } | null;
  /** Null where nothing on record says when. */
  expectedOn: string | null;
  expectedMonth: string | null;
  plannedMonth: string | null;
  moved: boolean;
}

/**
 * EVERY PAYMENT THE ORGANISATION EXPECTS, WITH ITS MONTH: each unpaid bill, and each project milestone with money on it that has no bill yet.
 * A bill already sent is expected on the day the client promised, else the day it falls due, else the contract's days after it went out.
 * A payment whose day has passed is expected today at the earliest. For readers who may read the organisation's money; it checks no reader.
 */
export async function thePaymentsExpected(prisma: any, organizationId: string, now: Date = new Date()): Promise<APaymentExpected[]> {
  const today = now.toISOString().slice(0, 10);
  const bills = await theOrganisationsBills(prisma, organizationId, now);
  const grounds = ((await Promise.resolve(prisma?.ground?.findMany?.({ where: { organizationId, kindOfWork: { in: [...THE_PROJECT_KINDS] } }, select: { id: true, label: true, closedAt: true } })).catch(() => [])) ?? []) as any[];
  const milestones = grounds.length
    ? ((await Promise.resolve(prisma?.workItem?.findMany?.({ where: { groundId: { in: grounds.map((g) => g.id) }, kind: 'milestone' }, select: A_MILESTONES_FIELDS })).catch(() => [])) ?? []) as any[]
    : [];
  const out: APaymentExpected[] = [];
  const billed = new Set<string>();
  const add = (p: Omit<APaymentExpected, 'expectedMonth' | 'moved' | 'expectedOn'>, day: string | null) => {
    const expectedOn = day && day < today ? today : day;
    const expectedMonth = expectedOn?.slice(0, 7) ?? null;
    out.push({ ...p, expectedOn, expectedMonth, moved: !!expectedMonth && !!p.plannedMonth && expectedMonth !== p.plannedMonth });
  };
  for (const b of bills) {
    const f = asFields(b.fields);
    const m = milestones.find((x) => x.id === (f[FROM_A_MILESTONE] as AMilestoneKept | undefined)?.milestoneId);
    if (m) billed.add(m.id);
    if (b.stage === 'Paid') continue;
    const when = m ? whenAMilestoneIsPaid(m, today) : null;
    /* A project that closed before this milestone was done: its invoice will never go out. */
    if (m && !when!.done && b.stage === NOT_YET_RAISED && grounds.find((g) => g.id === m.groundId)?.closedAt) continue;
    add({
      billId: b.id, milestoneId: m?.id ?? null, groundId: m?.groundId ?? null,
      client: String(f[F.client] ?? '').trim() || b.name, what: m ? String(m.name).trim() : b.name,
      amount: anAmount(f[F.amount]), plannedMonth: when?.plannedMonth ?? null,
    }, theDayABillIsPaid(b, m, today) ?? when?.expectedOn ?? null);
  }
  for (const m of milestones) {
    const g = grounds.find((x) => x.id === m.groundId);
    const when = whenAMilestoneIsPaid(m, today);
    const f = asFields(m.fields);
    if (billed.has(m.id) || when.paid || !anAmount(f.Amount) || (g?.closedAt && !when.done)) continue;
    add({ billId: null, milestoneId: m.id, groundId: m.groundId, client: String(f.Client ?? g?.label ?? '').trim(), what: String(m.name).trim(), amount: anAmount(f.Amount), plannedMonth: when.plannedMonth }, when.expectedOn);
  }
  return out.sort((a, b) => String(a.expectedOn ?? '9999').localeCompare(String(b.expectedOn ?? '9999')));
}

/** The day a bill itself says it is paid; null for one that still waits for its milestone, or that says nothing. */
function theDayABillIsPaid(b: ABillToRead, m: AMilestoneToRead | undefined, today: string): string | null {
  const f = asFields(b.fields);
  const promised = aDay(f[F.promisedBy]);
  if (promised) return promised;
  if (m && b.stage === NOT_YET_RAISED) return null;
  const falls = aDay(f[F.fallsDue]) ?? dayOf(b.dueAt);
  if (falls) return falls;
  if (b.stage === NOT_YET_RAISED) return whenItShouldBeRaised(b, today)?.day ?? null;
  const raised = theDayItWasRaised(b);
  return raised ? plusDays(raised, Number((asFields(asFields(m?.fields)[THE_CONTRACT]) as WhatTheContractSaid).paymentDays ?? 0) || 0) : null;
}

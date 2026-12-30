import { THE_PROJECT_KINDS, theMilestones } from '../board/release-5-projects';
import { theProgressSaid, whenAMilestoneIsPaid } from '../board/when-a-milestone-is-paid';
import { anAmount, money } from '../board/the-collections-board';

/**
 * A REQUEST TO SPEND ON A PROJECT IS READ AGAINST THE PROJECT, for whoever decides it: how far the project is, what is approved to be spent on
 * it against its contract, and whether the spending is ahead of the work. Said with the request they already read, never to the person who asked.
 *
 * WHICH PROJECT, by a fixed rule and never a guess: the person who asked takes part in it or runs it, and what they said the money is for
 * (or its category) names it, by its own name or its client's. Where two fit, or none, nothing is said.
 *
 * AHEAD OF THE WORK: more is approved to be spent than the milestones done, and the one being worked on, bring in.
 */
export interface ASpendOnAProject { userId: string; amount: number; what: string; category?: string | null }

interface AProjectToRead { label: string; partner: string | null; names: string[]; people: Set<string>; milestones: any[] }

const words = (s: unknown) => ` ${String(s ?? '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim()} `;

/** The projects still running in the organisation, each with its people and the names it goes by. */
async function theProjectsRunning(prisma: any, organizationId: string): Promise<AProjectToRead[]> {
  const grounds = ((await Promise.resolve(prisma?.ground?.findMany?.({
    where: { organizationId, kindOfWork: { in: [...THE_PROJECT_KINDS] }, closedAt: null },
    select: { id: true, label: true, initiatorId: true, createdByUserId: true, participants: { where: { leftAt: null }, select: { userId: true } } },
  })).catch(() => [])) ?? []) as any[];
  if (!grounds.length) return [];
  const milestones = ((await Promise.resolve(prisma?.workItem?.findMany?.({ where: { groundId: { in: grounds.map((g) => g.id) }, kind: 'milestone' }, select: { id: true, kind: true, groundId: true, name: true, stage: true, dueAt: true, updatedAt: true, fields: true } })).catch(() => [])) ?? []) as any[];
  return grounds.map((g) => {
    const its = milestones.filter((m) => m.groundId === g.id);
    /* A client is often said by its first word ("Mastercard" for Mastercard Foundation), as a payment said elsewhere is matched. */
    const clients = its.map((m) => words((m.fields as any)?.Client).trim()).filter(Boolean);
    return {
      label: String(g.label ?? '').trim(),
      partner: its.map((m) => String((m.fields as any)?.Client ?? '').trim()).find(Boolean) ?? null,
      names: [...new Set([words(g.label).trim(), ...clients, ...clients.map((c) => c.split(' ')[0])])].filter((n) => n.length >= 4),
      people: new Set([g.initiatorId, g.createdByUserId, ...(g.participants ?? []).map((p: any) => p.userId)].filter(Boolean)),
      milestones: its,
    };
  });
}

/** The projects still running that this person runs or takes part in, by name and with the partner each is for: what they may give hours for besides the list on the suite. */
export async function theProjectsTheyAreOn(prisma: any, organizationId: string, userId: string): Promise<{ label: string; partner: string | null }[]> {
  return (await theProjectsRunning(prisma, organizationId)).filter((p) => p.label && p.people.has(userId)).map(({ label, partner }) => ({ label, partner }));
}

const theProjectItIsFor = (projects: AProjectToRead[], r: ASpendOnAProject): AProjectToRead | null => {
  const said = words(`${r.what} ${r.category ?? ''}`);
  const fit = projects.filter((p) => p.people.has(r.userId) && p.names.some((n) => said.includes(` ${n} `)));
  return fit.length === 1 ? fit[0] : null;
};

/** A reader of the organisation's projects, for one board or one message: what each request says of its project, or none. */
export async function whatRequestsSayOfTheirProject(prisma: any, organizationId: string, currency: string | null, now: Date = new Date()): Promise<(r: ASpendOnAProject) => string[]> {
  const projects = (await theProjectsRunning(prisma, organizationId)).filter((p) => p.milestones.length);
  if (!projects.length) return () => [];
  const approved = ((await Promise.resolve(prisma?.spendRequest?.findMany?.({ where: { organizationId, status: 'approved' }, select: { userId: true, amount: true, what: true, category: true } })).catch(() => [])) ?? []) as any[];
  const today = now.toISOString().slice(0, 10);
  return (r) => {
    const project = theProjectItIsFor(projects, r);
    if (!project) return [];
    const plan = theMilestones(project.milestones.map((m) => ({ ...m, due: m.dueAt ? new Date(m.dueAt).toISOString().slice(0, 10) : null })))
      .map((m: any) => ({ done: whenAMilestoneIsPaid(m, today).done, amount: anAmount(m.fields?.Amount) }));
    const out = [`This is for ${project.label}. ${theProgressSaid(plan.filter((m) => m.done).length, plan.length)}`];
    const priced = plan.filter((m) => m.amount);
    if (!priced.length) return out;
    const theirs = priced[0].amount!.currency;
    /* Two currencies are never compared: no rate is on record. */
    if (!currency || priced.some((m) => m.amount!.currency !== theirs) || theirs !== currency.toUpperCase()) {
      return [...out, `Its contract is in ${theirs}, so the money is not compared with it.`];
    }
    const sum = (xs: typeof priced) => xs.reduce((t, m) => t + m.amount!.value, 0);
    const contract = sum(priced);
    const spent = approved.filter((a) => theProjectItIsFor(projects, a) === project).reduce((t, a) => t + Number(a.amount), 0) + r.amount;
    const underWay = priced.find((m) => !m.done);
    const earned = sum(priced.filter((m) => m.done || m === underWay));
    out.push(spent > contract
      ? `With this request, ${money(spent, theirs)} is spent on it, which is ${money(spent - contract, theirs)} more than its whole contract of ${money(contract, theirs)}.`
      : `With this request, ${money(spent, theirs)} of its contract of ${money(contract, theirs)} is spent, and ${money(contract - spent, theirs)} is left.`);
    if (spent > earned && spent <= contract) out.push(`The spending is ahead of the work, because the milestones done and the one being worked on bring in ${money(earned, theirs)}.`);
    return out;
  };
}

/** Whether there is a request to spend on record at all: yes or no, and nothing about it (reports-on-request/the-cashflow-each-month.ts). */
export async function anybodyHasAskedToSpend(prisma: any, organizationId: string): Promise<boolean> {
  return !!(await Promise.resolve(prisma?.spendRequest?.findFirst?.({ where: { organizationId }, select: { id: true } })).catch(() => null));
}

/**
 * A SIGNED CONTRACT, SET UP AS ITS PROJECT (the Busara brief, item 6). "We signed with Savanna Trust", and the contract forwarded, become one
 * new check-in in the set-up by talking: its milestones with their days, each one's share of the contract, and an invoice waiting for each.
 *
 * The model reads the contract. The money is worked out here and never by the model: a figure counts only where it stands in the person's words
 * or the contract, the shares and the amounts are made from each other, and together they must come to the whole contract, or the set-up asks.
 * Nothing is written before the yes to the say-back, which names every milestone, its day, its share and its amount.
 */
import { THE_CONTRACT, aMilestoneNamed, aMonthInWords, whenAMilestoneIsPaid } from '../board/when-a-milestone-is-paid';
import { eachMilestoneHasItsInvoice, whereInvoicesWait } from '../board/release-5-projects';
import { FROM_A_MILESTONE, FROM_A_SALE, THE_PROJECT_OF_A_DEAL } from '../board/raising-invoices-on-time';
import { BILL, F, NOT_YET_RAISED } from '../board/the-collections-record';
import { withTheStageKept } from '../board/a-deals-stages-are-kept';
import { theSalesStages } from '../board/a-sales-aim-is-counted-from-the-deals';
import { theSameCustomer } from '../board/one-deal-per-customer';
import { money } from '../board/the-collections-board';
import { saidAsAList } from './what-a-new-check-in-would-be';

/** The currencies an amount on record can be read back in (anAmount, the-collections-board.ts). */
const CURRENCIES = ['KES', 'USD', 'NGN', 'UGX', 'TZS', 'GBP', 'EUR', 'ZAR', 'GHS', 'RWF'];

export interface AMilestoneInAContract { name: string; due?: string; share?: number; amount?: number }

export interface AContract {
  client?: string;
  country?: string;
  value?: number;
  currency?: string;
  /** The days the client has to pay an invoice, where the contract says. */
  paymentDays?: number;
  milestones: AMilestoneInAContract[];
  /** What else the yes will do, read for the say-back: where the invoices wait, and the deal it closes. */
  settles?: WhatItSettles;
}

export interface WhatItSettles { invoicesOn: string | null; deal: { name: string; wonAt: string } | null }

export const HOW_A_CONTRACT_IS_READ = 'only when a contract, a grant or a deal has been signed and they want its project set up, or they send the signed contract: client (who signed it with them), country (where the work is, if it says), value (the whole of what it is worth, as a number), currency, paymentDays (the days the client has to pay an invoice, if it says) and milestones, every milestone or deliverable the client pays for, in order, each with name (a few plain words, such as "the inception report"), due (its day as YYYY-MM-DD, worked out from the day the contract starts where it says "six weeks after signing"), share (its percentage of the contract, as a number) and amount (its amount, as a number). Give only what the contract or their words say: never work out a share or an amount yourself, and never guess a day. A payment on signing is a milestone too, due on the day it was signed. A milestone of the contract is never a target as well. A project needs nobody in it yet: whoever leads it adds them, so never ask who should be in it. Somebody they say will lead the project goes in lead, and it is weekly unless they say otherwise. When they say a deal is signed and have not sent the contract, ask them to forward it here. Never put the contract\'s money in the brief.';

export const A_CONTRACT_SCHEMA = {
  type: 'object',
  description: 'The signed contract this project comes from, only when there is one. Only what the contract or their words say.',
  properties: {
    client: { type: 'string', description: 'Who signed it with them.' },
    country: { type: 'string' },
    value: { type: 'number', description: 'What the whole contract is worth.' },
    currency: { type: 'string', enum: CURRENCIES },
    paymentDays: { type: 'integer', description: 'The days the client has to pay an invoice, only where it is said.' },
    milestones: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          name: { type: 'string', description: 'A few plain words, as it reads in a sentence, such as "the inception report".' },
          due: { type: 'string', description: 'The day it is due as YYYY-MM-DD.' },
          share: { type: 'number', description: 'Its percentage of the contract, only where it is said.' },
          amount: { type: 'number', description: 'Its amount of money, only where it is said.' },
        },
        required: ['name'],
      },
    },
  },
};

/** Every figure in some words, "KES 1,800,000", "6 million" and "30%" alike. */
function theFiguresIn(words: string): Set<number> {
  const out = new Set<number>();
  for (const m of words.matchAll(/(\d{1,3}(?:[,. ]\d{3})+(?!\d)|\d+)((?:\.\d+)?)\s*(k|thousand|m|mn|million|bn|billion)?\b/gi)) {
    const n = Number(`${m[1].replace(/[,. ]/g, '')}${m[2]}`);
    const by = /^(k|thousand)$/i.test(m[3] ?? '') ? 1e3 : /^(m|mn|million)$/i.test(m[3] ?? '') ? 1e6 : /^(bn|billion)$/i.test(m[3] ?? '') ? 1e9 : 1;
    out.add(n).add(Math.round(n * by * 100) / 100);
  }
  return out;
}

/** The contract as the model read it, with only the figures that stand in the person's own words or the contract's. */
export function theContractRead(raw: any, was: AContract | undefined, herWords: string): AContract | undefined {
  if (!raw || typeof raw !== 'object') return was;
  const said = theFiguresIn(herWords);
  const words = (v: unknown, most: number) => (typeof v === 'string' && v.trim() ? v.replace(/\s+/g, ' ').trim().slice(0, most) : undefined);
  const figure = (v: unknown) => (typeof v === 'number' && v > 0 && said.has(Math.round(v * 100) / 100) ? v : undefined);
  const aDay = (v: unknown) => (typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(v)) ? v : undefined);
  const given = <K extends string, V>(k: K, v: V | undefined) => (v === undefined ? {} : { [k]: v }) as { [P in K]?: V };
  const milestones = Array.isArray(raw.milestones)
    ? raw.milestones.filter((m: any) => words(m?.name, 160)).slice(0, 40).map((m: any): AMilestoneInAContract => ({
      name: words(m.name, 160)!.replace(/[.:]+$/, ''), ...given('due', aDay(m.due)), ...given('share', figure(m.share)), ...given('amount', figure(m.amount)),
    }))
    : was?.milestones ?? [];
  const c: AContract = {
    ...given('client', words(raw.client, 120) ?? was?.client), ...given('country', words(raw.country, 80) ?? was?.country),
    ...given('value', figure(raw.value) ?? was?.value), ...given('currency', CURRENCIES.includes(raw.currency) ? raw.currency as string : was?.currency),
    ...given('paymentDays', figure(raw.paymentDays) ?? was?.paymentDays), milestones,
  };
  return c.client || c.value || milestones.length ? c : was;
}

export interface AMilestonePaid { name: string; due: string; share: number; amount: number }

/**
 * Each milestone's amount and share, made from what the contract says. Shares give amounts, amounts give shares, and one milestone with neither
 * is what the others leave. `wrong` is what they come to where that is not the whole contract; both are null while a figure is still missing.
 */
function theSplit(c: AContract): { milestones: AMilestonePaid[] | null; wrong: number | null } {
  const none = { milestones: null, wrong: null };
  if (!c.value || !c.milestones.length) return none;
  const whole = c.value;
  const amounts = c.milestones.map((m) => m.amount ?? (m.share !== undefined ? Math.round((whole * m.share) / 100) : null));
  const unsaid = amounts.filter((a) => a === null).length;
  if (unsaid > 1) return none;
  const sum = (): number => amounts.reduce<number>((t, a) => t + (a ?? 0), 0);
  if (unsaid) { if (sum() >= whole) return { milestones: null, wrong: sum() }; amounts[amounts.indexOf(null)] = whole - sum(); }
  /* An amount and a share of the same milestone that say different money. */
  const apart = c.milestones.some((m) => m.amount !== undefined && m.share !== undefined && Math.abs(m.amount - (whole * m.share) / 100) > Math.max(1, whole / 200));
  const madeHere = c.milestones.map((m, i) => (m.amount === undefined ? i : -1)).filter((i) => i >= 0);
  const over = sum() - whole;
  if (apart || Math.abs(over) > madeHere.length) return { milestones: null, wrong: sum() };
  /* What rounding left goes on the last amount made here. */
  if (over) { const last = madeHere[madeHere.length - 1]; amounts[last] = (amounts[last] ?? 0) - over; }
  return { milestones: c.milestones.map((m, i) => ({ name: m.name, due: m.due ?? '', share: m.share ?? Math.round((amounts[i]! / whole) * 1000) / 10, amount: amounts[i]! })), wrong: null };
}

const inMoney = (c: AContract, n: number) => money(n, c.currency);

/** What the contract still needs before it can be said back, each as it reads after "I still need to know". */
export function whatTheContractStillNeeds(c: AContract): string[] {
  const of = c.client ? ` with ${c.client}` : '';
  if (!c.milestones.length) return [`what the signed contract${of} says, so please forward it here`];
  const out: string[] = [];
  if (!c.client) out.push('who the contract is with');
  if (!c.value) out.push(`what the whole contract${of} is worth, in figures`);
  if (!c.currency) out.push(`which currency the contract${of} is in`);
  const noDay = c.milestones.filter((m) => !m.due).map((m) => m.name);
  if (noDay.length) out.push(`the day ${saidAsAList(noDay)} ${noDay.length === 1 ? 'is' : 'are'} due`);
  if (c.value) {
    const { milestones, wrong } = theSplit(c);
    if (wrong !== null) out.push(`how the contract is split, because its milestones come to ${inMoney(c, wrong)} and the whole contract is ${inMoney(c, c.value)}`);
    else if (!milestones) out.push(`how much of the contract is paid for ${saidAsAList(c.milestones.filter((m) => m.share === undefined && m.amount === undefined).map((m) => m.name))}, in figures`);
  }
  return out;
}

const aDayWithItsYear = (day: string) => new Date(`${day}T12:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
const contractOf = (c: AContract, m: AMilestonePaid) => ({ planned: m.due, ...(c.paymentDays ? { paymentDays: c.paymentDays } : {}), ...(c.country ? { country: c.country } : {}) });

/** For the model: what the set-up holds of the contract. */
export function theContractSoFar(c: AContract): string {
  return `the signed contract with ${c.client ?? 'a client not said yet'}${c.country ? ` in ${c.country}` : ''}, worth ${c.value ? `${c.value} ${c.currency ?? ''}`.trim() : 'not said yet'}${c.paymentDays ? `, paid within ${c.paymentDays} days` : ''}, with these milestones: ${c.milestones.map((m) => `${m.name}${m.due ? `, due ${m.due}` : ''}${m.share !== undefined ? `, ${m.share}%` : ''}${m.amount !== undefined ? `, ${m.amount}` : ''}`).join('; ') || 'none yet'}`;
}

/** The contract said back: each milestone with its day, its share, its amount and the month it is paid, and what else the yes does. */
export function theContractSaidBack(c: AContract): string {
  const milestones = theSplit(c).milestones ?? [];
  const today = '0000-01-01';
  const each = milestones.map((m) => {
    const paid = whenAMilestoneIsPaid({ id: '', name: m.name, dueAt: m.due, fields: { [THE_CONTRACT]: contractOf(c, m) } }, today).expectedMonth;
    return `${m.name.charAt(0).toUpperCase()}${m.name.slice(1)} is due on ${aDayWithItsYear(m.due)}. It is ${m.share}% of the contract, ${inMoney(c, m.amount)}${paid ? `, expected in ${aMonthInWords(paid)}` : ''}.`;
  });
  return [
    `It is the project for your contract with ${c.client}${c.country ? ` in ${c.country}` : ''}, which is worth ${inMoney(c, c.value!)}.`,
    `Its board will track ${milestones.length === 1 ? 'this milestone' : `these ${milestones.length} milestones`}.`,
    ...each,
    ...(c.paymentDays ? [`${c.client} has ${c.paymentDays} days to pay each invoice.`] : []),
    c.settles?.invoicesOn
      ? `${milestones.length === 1 ? 'Its invoice waits' : 'An invoice for each one waits'} in "${c.settles.invoicesOn}" until the milestone is done.`
      : 'No invoices will wait for them yet, because there is no check-in here that collects what is owed.',
    ...(c.settles?.deal ? [`I will also move your deal ${c.settles.deal.name} to ${c.settles.deal.wonAt}.`] : []),
  ].join(' ');
}

/** The one open deal this contract closes: with the same customer, in a check-in this person runs or on their own name. None where it could be two. */
async function theDealItCloses(prisma: any, organizationId: string, userId: string, client: string | undefined): Promise<{ id: string; name: string; stage: string | null; fields: unknown; updatedAt: Date | null; wonAt: string } | null> {
  if (!client) return null;
  const deals = ((await Promise.resolve(prisma?.workItem?.findMany?.({
    where: { kind: 'deal', ground: { organizationId, closedAt: null, OR: [{ initiatorId: userId }, { participants: { some: { userId, leftAt: null } } }] } },
    select: { id: true, name: true, stage: true, fields: true, updatedAt: true, ownerParticipantId: true, ground: { select: { initiatorId: true, workStages: true, participants: { where: { userId }, select: { id: true } } } } },
  })).catch(() => [])) ?? []) as any[];
  const theirs = deals.filter((d) => theSameCustomer(d.name, client) && !(d.fields as any)?.[THE_PROJECT_OF_A_DEAL]
    && (d.ground?.initiatorId === userId || (d.ground?.participants ?? []).some((p: any) => p.id === d.ownerParticipantId)));
  if (theirs.length !== 1) return null;
  const d = theirs[0];
  return { id: d.id, name: d.name, stage: d.stage ?? null, fields: d.fields, updatedAt: d.updatedAt ?? null, wonAt: theSalesStages(d.ground?.workStages).slice(-1)[0] ?? 'Won' };
}

/** The days clients have to pay when a contract does not say, from the invoice policy an admin gave: one row beside the suites' answers. */
export const INVOICES_ROW = 'invoices';
export async function theUsualDaysToPay(prisma: any, organizationId: string): Promise<number | undefined> {
  const row = await Promise.resolve().then(() => prisma.organizationSuite.findUnique({ where: { organizationId_suite: { organizationId, suite: INVOICES_ROW } }, select: { answers: true } })).catch(() => null);
  const days = Number(row?.answers?.paymentDays);
  return Number.isInteger(days) && days > 0 ? days : undefined;
}
export async function keepTheUsualDaysToPay(prisma: any, organizationId: string, byUserId: string, paymentDays: number): Promise<void> {
  await prisma.organizationSuite.upsert({
    where: { organizationId_suite: { organizationId, suite: INVOICES_ROW } },
    create: { organizationId, suite: INVOICES_ROW, isOn: false, answers: { paymentDays }, changedById: byUserId },
    update: { answers: { paymentDays }, changedById: byUserId },
  });
}

/** What else the yes will do, for the say-back. */
export async function whatTheContractSettles(prisma: any, organizationId: string, userId: string, c: AContract): Promise<WhatItSettles> {
  const [waits, deal] = await Promise.all([whereInvoicesWait(prisma, organizationId), theDealItCloses(prisma, organizationId, userId, c.client)]);
  return { invoicesOn: waits?.label ?? null, deal: deal && deal.stage !== deal.wonAt ? { name: deal.name, wonAt: deal.wonAt } : null };
}

/** The client each check-in's work is for, by check-in, from the milestones its contract wrote. */
export async function theClientsOf(prisma: any, groundIds: string[]): Promise<Map<string, string>> {
  if (!groundIds.length) return new Map();
  const rows = ((await Promise.resolve().then(() => prisma.workItem.findMany({ where: { groundId: { in: groundIds }, kind: 'milestone' }, select: { groundId: true, fields: true } })).catch(() => [])) ?? []) as any[];
  return new Map(rows.filter((r) => String(r.fields?.Client ?? '').trim()).map((r) => [String(r.groundId), String(r.fields.Client).trim()]));
}

/**
 * ON THE YES, the project's milestones, an invoice waiting for each, and the deal won. The deal keeps which project it became, so its value is
 * never invoiced a second time whole. Returns what was written, said from that alone.
 */
export async function theContractIsOpened(prisma: any, who: { organizationId: string; userId: string; groundId: string; label: string }, c: AContract, now: Date = new Date()): Promise<string[]> {
  const milestones = theSplit(c).milestones ?? [];
  const deal = await theDealItCloses(prisma, who.organizationId, who.userId, c.client);
  /* Said signed in the sales check-in first, the deal already has an invoice waiting for all of it: that one becomes the first milestone's. */
  const bills = deal ? ((await Promise.resolve(prisma.workItem.findMany({ where: { ground: { organizationId: who.organizationId, scenario: 'COLLECTIONS' }, kind: BILL, stage: NOT_YET_RAISED }, select: { id: true, fields: true } })).catch(() => [])) ?? []) as any[] : [];
  let whole = bills.find((b) => b.fields?.[FROM_A_SALE]?.dealId === deal?.id) ?? null;
  let invoices = 0;
  for (const m of milestones) {
    const row = await prisma.workItem.create({ data: {
      groundId: who.groundId, kind: 'milestone', name: m.name, stage: 'Planned', dueAt: new Date(`${m.due}T00:00:00.000Z`),
      fields: { Share: `${m.share}%`, Amount: inMoney(c, m.amount), Client: c.client, [THE_CONTRACT]: contractOf(c, m) },
    } });
    if (!whole) continue;
    await prisma.workItem.update({ where: { id: whole.id }, data: { name: `${who.label}, ${m.name}`, fields: { [F.client]: c.client, [F.amount]: inMoney(c, m.amount), [FROM_A_MILESTONE]: { milestone: aMilestoneNamed(m.name, who.label), milestoneId: row.id } } } });
    whole = null;
    invoices += 1;
  }
  invoices += await eachMilestoneHasItsInvoice(prisma, who.groundId);
  const invoicesOn = invoices ? (await whereInvoicesWait(prisma, who.organizationId))?.label : null;
  if (deal) {
    const fields = deal.stage === deal.wonAt ? { ...(deal.fields as object ?? {}) } : withTheStageKept(deal.fields, deal.wonAt, now, 'board', { stage: deal.stage, since: deal.updatedAt });
    await prisma.workItem.update({ where: { id: deal.id }, data: { stage: deal.wonAt, fields: { ...fields, [THE_PROJECT_OF_A_DEAL]: who.groundId } } });
  }
  return [
    `Its board tracks ${milestones.length === 1 ? 'the milestone' : `the ${milestones.length} milestones`} of the contract.`,
    ...(invoicesOn ? [`${invoices === 1 ? 'The invoice for it waits' : `${invoices} invoices wait`} in "${invoicesOn}", and whoever runs it is told when each one is ready to go out.`] : []),
    ...(deal && deal.stage !== deal.wonAt ? [`Your deal ${deal.name} is now at ${deal.wonAt}.`] : []),
  ];
}

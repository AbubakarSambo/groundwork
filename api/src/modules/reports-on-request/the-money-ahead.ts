/**
 * THE MONEY AHEAD, FOR A CASHFLOW REPORT: the payments the organisation expects and when, the ones at risk, what it spent, and the deals its sales
 * boards count as likely. Only for whoever holds the chief executive or finance duty.
 *
 * Nothing is worked out twice and nothing is left to the model. When a payment is expected is thePaymentsExpected; whether a deal is likely is the
 * sales board's own group; the spending is finance's own totals. The tables are put into the report by code (writing-the-report.ts), so every figure
 * in them is the record's. A check-in the duty does not open (private, or about a person) gives nothing here: neither its bills nor its deals.
 */
import type { ASource } from './the-report-on-request';
import type { ATable } from './writing-the-report';
import { readsTheOrganisationByDuty } from '../suites/who-holds-each-duty';
import { readsByTheirDuty } from '../grounds/who-may-read-this-check-in';
import { SpendingForFinanceService } from '../suites/the-spending-for-finance.service';
import { inQuotes } from '../suites/a-question-about-a-request';
import { aMonthInWords, thePaymentsExpected } from '../board/when-a-milestone-is-paid';
import { F, NOT_YET_RAISED, aDay } from '../board/the-collections-record';
import { aDayInFull } from '../board/raising-invoices-on-time';
import { theMoneyOf } from '../board/a-sales-aim-is-counted-from-the-deals';
import { isASalesKind } from '../board/the-kind-of-work';

/** The sales board as this reader is served it (BoardService.get), which already refuses whoever may not read it. */
export interface ABoardToRead { get(groundId: string, userId: string, variant?: any, opts?: { mayWordNewLines?: boolean; now?: Date }): Promise<any> }

const NO_DATE = 'No date yet';
const n = (x: number) => Math.round(x).toLocaleString('en-US');
const dayOf = (v: unknown): string | null => { const d = v ? new Date(v as any) : null; return d && !Number.isNaN(d.getTime()) ? d.toISOString().slice(0, 10) : null; };
const monthSaid = (m: string | null) => (m ? aMonthInWords(m) : NO_DATE);

export async function theMoneyAhead(
  prisma: any, board: ABoardToRead | null | undefined,
  reader: { userId: string; organizationId: string }, a: { onWhatsApp: boolean; from: Date | null; to: Date | null; now: Date },
): Promise<ASource | null> {
  if (!(await readsTheOrganisationByDuty(prisma, reader.userId, reader.organizationId))) return null;
  const viewer = { userId: reader.userId, organizationId: reader.organizationId, readsByDuty: true };
  const grounds = ((((await prisma.ground.findMany({
    where: { organizationId: reader.organizationId },
    select: { id: true, organizationId: true, scenario: true, mode: true, status: true, initiatorId: true, kindOfWork: true, overWhatsApp: true, closedAt: true },
  })) ?? []) as any[])
    .filter((g) => g.initiatorId === reader.userId || readsByTheirDuty(viewer, g)))
    /* A check-in its lead keeps in the app is not read on WhatsApp. */
    .filter((g) => !a.onWhatsApp || g.overWhatsApp !== false);
  const readable = new Set(grounds.map((g) => g.id));
  const today = a.now.toISOString().slice(0, 10);

  const everyPayment = await thePaymentsExpected(prisma, reader.organizationId, a.now);
  const billIds = everyPayment.map((p) => p.billId).filter((x): x is string => !!x);
  const bills: any[] = billIds.length ? (await prisma.workItem.findMany({ where: { id: { in: billIds } }, select: { id: true, groundId: true, stage: true, dueAt: true, fields: true } })) ?? [] : [];
  const payments = everyPayment
    .map((p) => ({ ...p, bill: bills.find((b) => b.id === p.billId) ?? null }))
    /* A payment is read where its bill is kept, and where it has none yet, where its milestone is. */
    .filter((p) => readable.has(p.billId ? p.bill?.groundId : p.groundId));

  const atRisk = payments.flatMap((p) => {
    const f = (p.bill?.fields ?? {}) as Record<string, unknown>;
    const due = p.bill && p.bill.stage !== NOT_YET_RAISED ? aDay(f[F.promisedBy]) ?? aDay(f[F.fallsDue]) ?? dayOf(p.bill.dueAt) : null;
    const why = due && due < today ? `It was due on ${aDayInFull(due)} and has not been paid.`
      : p.moved && p.expectedMonth! > p.plannedMonth! ? `It was planned for ${aMonthInWords(p.plannedMonth!)} and is now expected in ${aMonthInWords(p.expectedMonth!)}.` : null;
    return why ? [{ ...p, why }] : [];
  });

  const likely: { name: string; month: string | null; money: { currency: string; amount: number } | null }[] = [];
  for (const g of board ? grounds.filter((x) => isASalesKind(x.kindOfWork) && !x.closedAt) : []) {
    const served = await board!.get(g.id, reader.userId, undefined, { mayWordNewLines: false, now: a.now }).catch(() => null);
    for (const r of ((served?.workRecords ?? []) as any[]).flatMap((s) => (s.rows ?? []) as any[])) {
      if (r.kind !== 'deal' || r.group !== 'likely') continue;
      const m = theMoneyOf(r.fields);
      /* The same currency an amount with none said is read in everywhere else (anAmount). */
      likely.push({ name: r.name, month: (r.buyingDate ?? r.due)?.slice(0, 7) ?? null, money: m ? { ...m, currency: m.currency || 'KES' } : null });
    }
  }

  const finance = new SpendingForFinanceService(prisma);
  const spending: (Awaited<ReturnType<SpendingForFinanceService['totals']>> & { declinedWhy: Awaited<ReturnType<SpendingForFinanceService['whyDeclined']>> })[] = [];
  const last = a.to && a.to < a.now ? a.to : a.now;
  for (let d = new Date(Date.UTC((a.from ?? last).getUTCFullYear(), (a.from ?? last).getUTCMonth(), 1)); d <= last && spending.length < 12; d = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 1))) {
    const month = d.toISOString().slice(0, 7);
    const t = await finance.totals(reader, month, a.now).catch(() => null);
    if (t) spending.push({ ...t, declinedWhy: t.all.declined.count ? await finance.whyDeclined(reader, month, a.now).catch(() => []) : [] });
  }

  if (!payments.length && !likely.length && !spending.some((t) => t.all.asked.count)) return null;

  /* Month by month, one row for each currency. */
  const byMonth = new Map<string, { month: string | null; currency: string; expected: number; likely: number }>();
  const add = (month: string | null, currency: string, what: 'expected' | 'likely', amount: number) => {
    const key = `${month ?? '9999-99'} ${currency}`;
    const row = byMonth.get(key) ?? { month, currency, expected: 0, likely: 0 };
    row[what] += amount;
    byMonth.set(key, row);
  };
  payments.forEach((p) => p.amount && add(p.expectedMonth, p.amount.currency, 'expected', p.amount.value));
  likely.forEach((l) => l.money && add(l.month, l.money.currency, 'likely', l.money.amount));
  const moneyRows = [...byMonth].sort(([x], [y]) => x.localeCompare(y)).map(([, r]) => r);
  /* A total is given only where every figure is in one currency. */
  const oneCurrency = (xs: string[]) => new Set(xs).size === 1;
  const amount = (m: { currency: string; value: number } | null) => (m ? [m.currency, n(m.value)] : ['', 'No amount on record']);

  const tables: Omit<ATable, 'sources'>[] = [];
  if (moneyRows.length) tables.push({ title: 'Money expected in each month', columns: ['Month', 'Currency', 'Payments expected', 'Likely deals'], rows: moneyRows.map((r) => [monthSaid(r.month), r.currency, n(r.expected), n(r.likely)]), ...(oneCurrency(moneyRows.map((r) => r.currency)) ? { totals: ['Payments expected', 'Likely deals'] } : {}) });
  if (payments.length) tables.push({ title: 'Each payment expected', columns: ['Client', 'What it is for', 'Currency', 'Amount', 'Expected in'], rows: payments.map((p) => [p.client, p.what, ...amount(p.amount), monthSaid(p.expectedMonth)]) });
  if (atRisk.length) tables.push({ title: 'Payments at risk', columns: ['Client', 'What it is for', 'Currency', 'Amount', 'Why'], rows: atRisk.map((p) => [p.client, p.what, ...amount(p.amount), p.why]) });
  if (spending.length) tables.push({ title: 'Spending', columns: ['Month', 'Currency', 'Approved', 'Paid', 'Still waiting for an answer', 'Declined'], rows: spending.map((t) => [t.monthSays, t.currency ?? '', n(t.all.approved.amount), n(t.all.paid.amount), n(t.all.waiting.amount), n(t.all.declined.amount)]) });
  const declined = spending.flatMap((t) => t.declinedWhy.map((x) => ({ ...x, month: t.monthSays })));
  if (declined.length) tables.push({ title: 'Why requests to spend were declined', columns: ['Month', 'Amount', 'The reason given'], rows: declined.map((x) => [x.month, x.amount, x.why ? inQuotes(x.why) : 'No reason was given']) });
  if (likely.length) tables.push({ title: 'Likely deals', columns: ['Deal', 'Currency', 'Amount', 'Likely to buy in'], rows: likely.map((l) => [l.name, ...amount(l.money && { currency: l.money.currency, value: l.money.amount }), monthSaid(l.month)]) });

  const text = [
    'The organisation\'s cashflow, from its own record: the payments expected and when, the payments at risk, what was spent, and the deals the sales boards count as likely. A likely deal is not signed, so its money is not certain, and it is never added to the payments expected.',
    payments.length ? '' : 'No payment is expected on the record.',
    atRisk.length ? '' : 'No payment is at risk on the record.',
    likely.length ? '' : 'No deal is likely on the sales boards.',
    ...(spending.length ? spending.map((t) => t.says) : ['No spending is kept on the record.']),
    ...declined.map((x) => (x.why ? `A request from staff to spend ${x.amount} in ${x.month} was declined, and the reason given was ${inQuotes(x.why)}` : `A request from staff to spend ${x.amount} in ${x.month} was declined, and no reason was given.`)),
    /* One update in three tied a declined 90,000 dollar request to a lost 90,000 dollar deal, and said the deal "may still be active". */
    declined.length ? 'A request to spend is the organisation\'s own money going out. It is never a sale, a deal or a payment from a client, so one for the same amount as a deal says nothing about that deal, and the two are never compared or joined.' : '',
    ...tables.map((t) => `${t.title}\n${t.columns.join(' | ')}\n${t.rows.map((r) => r.join(' | ')).join('\n')}`),
  ].filter(Boolean).join('\n');
  return { id: 'money', kind: 'money', name: 'the payments, spending and likely deals', label: 'the payments expected, the spending and the likely deals on record', text, tables };
}

/**
 * RELEASE 5, PROJECTS ("Plan and deliver a project"; release plan, Release 5; the Check-in Reports file's "A project", Mastercard market
 * study). One switch per organisation, `Organization.release5ProjectsOn`, off for every organisation. On, a check-in whose kind of work
 * is "a funded project" gets the project board: the plan (milestones, when each is due and what share of the contract it pays), money
 * in and out by month with the tightest month, the stakeholders and what each needs, what is coming up (the funder's next update, with a
 * brief drawn from the record, and the next milestone's invoice), and what is off track. Every line is read from the project's own
 * records (work items: milestone, money, stakeholder). Nothing is guessed; a part with no records says so.
 */
import { BILL, F, NOT_YET_RAISED } from './the-collections-record';
import { FROM_A_MILESTONE, type AMilestoneKept } from './raising-invoices-on-time';
import { aMilestoneNamed } from './when-a-milestone-is-paid';
import { MAY_MOVE_TO } from './what-the-lead-set-stays-set';
import { whatItCounts } from './a-target-said-again-is-that-target';

/** ALWAYS ON (Hafsah, 15 November 2026: everything has a board; reverses the October hide, decisions 88 and 91). The column is no longer read and nothing stored is changed. */
export async function theRelease5ProjectsIsOn(_prisma?: any, _organizationId?: string | null): Promise<boolean> {
  return true;
}

export const THE_PROJECT_KIND = 'a funded project';
/** The kinds of work that are projects: a funded project, and client delivery (Hafsah, 25 October: client delivery is a type of project). */
export const THE_PROJECT_KINDS: readonly string[] = [THE_PROJECT_KIND, 'client delivery'];
export const isAProject = (kind: string | null | undefined): boolean => THE_PROJECT_KINDS.includes(String(kind ?? ''));

/** Where a milestone is, after "It is": a state in its own word, and a stage the lead or the organisation named as the stage it is at. */
const A_STATE: ReadonlySet<string> = new Set(['Planned', 'Started', 'At risk', 'Delivered', 'Accepted', 'Paid for']);
const whereItIs = (m: Pick<ARecord, 'stage' | 'stageSays'>): string => (m.stageSays || A_STATE.has(String(m.stage)) ? lower(String(m.stageSays ?? m.stage)) : `at the ${lower(String(m.stage))} stage`);

export interface ARecord { id: string; kind: string; name: string; stage: string | null; owner?: string | null; keptBy?: string | null; due?: string | null; partOf?: string | null; stageSays?: string | null; standingUnread?: boolean; fields: Record<string, string> }
export interface ARow { id: string; title: string; says: string; tone: 'rec' | 'att' | 'act' | 'con' }
export interface AProjectBoard {
  plan: ARow[]
  money: { months: { month: string; says: string; tightest: boolean }[]; tightestSays: string | null; goals: string[] }
  stakeholders: ARow[]
  comingUp: (ARow & { brief?: string; rehearse?: boolean })[]
  offTrack: string[]
  offTrackSays: string
}

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const lower = (s: string) => s ? s.charAt(0).toLowerCase() + s.slice(1) : s;
const f = (r: ARecord, k: string) => String(r.fields?.[k] ?? '').trim();
/* A money record's month, only where it has one; a money record with none is named by its own name, never as a month (D-12-R14-07). */
const theMonthOf = (r: ARecord): string | null => (/^\d{4}-\d{2}/.test(f(r, 'Month')) ? MONTHS[Number(f(r, 'Month').slice(5, 7)) - 1] : null);
const iso = (v: string | null | undefined): string | null => { const s = String(v ?? '').trim(); return /^\d{4}-\d{2}-\d{2}/.test(s) ? s.slice(0, 10) : null; };
const dayAndMonth = (d: string) => `${Number(d.slice(8, 10))} ${MONTHS[Number(d.slice(5, 7)) - 1]}`;
const money = (n: number, cur: string) => `${cur} ${Math.round(Math.abs(n)).toLocaleString('en-GB')}`;
const amount = (s: string): number | null => { const m = s.replace(/,/g, '').match(/-?\d+(?:\.\d+)?/); return m ? Number(m[0]) : null; };
const currencyOf = (records: ARecord[]) => (records.map((r) => (f(r, 'In') + ' ' + f(r, 'Out')).match(/\b([A-Z]{3})\b/)?.[1]).find(Boolean)) ?? 'KES';
const daysBetween = (a: string, b: string) => Math.round((Date.parse(b) - Date.parse(a)) / 86_400_000);
/** The stages at which a milestone is finished: the one list every reader of a milestone's standing reads (fix plan 10, M2: D-08-R9-02). */
export const THE_FINISHED_STAGES: ReadonlySet<string> = new Set(['Delivered', 'Accepted', 'Paid for']);
const DONE = THE_FINISHED_STAGES;
const ACCEPTED = new Set(['Accepted', 'Paid for']);

/**
 * THE CHECK-IN'S GOALS ARE ITS MILESTONES WHERE NO RECORD NAMES THEM (20-day run, D-08-03 and D-07-04). Amani gave the Malindi rebrand three
 * dated deliverables with owners; set-up said "The board now tracks the 3 targets you gave" and the plan said "No milestones are on record
 * yet", because the plan read work records only. A goal with a day, or one that is a thing to deliver rather than a number, is a milestone
 * here, read from the goals this reader is already served; a goal a milestone record already names is not listed twice.
 */
export function theGoalsAsMilestones(records: ARecord[], goals: { id: string; name: string; target?: number | null; count?: number | null; direction?: string | null; dueOn?: Date | string | null; owner?: string | null; /** Its item is somebody's this reader does not read, so only the plan is said, never how it stands. */ standingUnread?: boolean }[]): ARecord[] {
  const squash = (x: unknown) => String(x ?? '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
  const dayOf = (d: unknown) => (d instanceof Date ? d.toISOString() : String(d ?? '')).slice(0, 10) || null;
  /* The same thing, due the same day, is one milestone however it was worded: "the logo" on record and the goal "Logo", both due on
     12 February, were listed twice under Every deadline (D-08-R4-02). */
  const milestones = records.filter((r) => r.kind === 'milestone').map((r) => ({ name: squash(r.name), day: dayOf(r.due ?? f(r, 'Due')) }));
  /* A milestone that takes its day from a goal is that goal on the plan: R8-03's "15 tanks" and the target "Rainwater tanks fixed at Kakumiro
     health centres", both due 26 March, were two milestones for one target (Y5, D-03-R19-01). */
  const partOf = new Set(records.filter((r) => r.kind === 'milestone' && r.partOf).map((r) => String(r.partOf)));
  const alreadyNamed = (g: { id: string; name: string; dueOn?: Date | string | null }) => {
    if (partOf.has(String(g.id))) return true;
    const name = squash(g.name);
    const day = dayOf(g.dueOn);
    return milestones.some((m) => m.name === name || (!!day && m.day === day && (m.name.endsWith(` ${name}`) || name.endsWith(` ${m.name}`))));
  };
  const asMilestones = goals
    .filter((g) => String(g.name ?? '').trim() && (g.dueOn || g.target == null) && !alreadyNamed(g))
    .map((g): ARecord => {
      const due = g.dueOn ? (g.dueOn instanceof Date ? g.dueOn.toISOString() : String(g.dueOn)).slice(0, 10) : null;
      const done = g.direction === 'DEADLINE' ? Number(g.count ?? 0) > 0 : typeof g.target === 'number' && g.target > 0 && Number(g.count ?? 0) >= g.target;
      return { id: `${A_GOAL}${g.id}`, kind: 'milestone', name: String(g.name).trim().replace(/[.]+$/, ''), stage: done ? 'Delivered' : null, owner: g.owner ?? null, due, fields: {}, ...(g.standingUnread ? { standingUnread: true } : {}) };
    });
  /* A planned item whose goal's number is reached is delivered, as the goal said of itself before it was an item. */
  const reached = new Set(goals.filter((g) => typeof g.target === 'number' && g.target > 0 && Number(g.count ?? 0) >= g.target).map((g) => String(g.id)));
  return [...records.map((r) => (r.partOf && reached.has(String(r.partOf)) && !DONE.has(String(r.stage)) ? { ...r, stage: 'Delivered' } : r)), ...asMilestones];
}

/**
 * A NUMBER THE WHOLE TEAM IS REACHING ("Participants, 180 by 10 December") is drawn at the top of the board with how far it has got (the
 * client's headlineTargets), so it is never also a milestone of the plan, which has no place for a count.
 */
export const aNumberTheTeamIsReaching = (o: { target?: number | null; direction?: string | null; ownerParticipantId?: string | null }): boolean =>
  !o.ownerParticipantId && typeof o.target === 'number' && o.target > 1 && o.direction !== 'DEADLINE';

/** The id a milestone read from a goal carries, so it is never taken for a work record. */
export const A_GOAL = 'goal-';

/**
 * AND EVERY DEADLINE READS THEM TOO (20-day run, D-08-R3-01). Amani's whole board said "Every deadline: No milestones have come up yet"
 * beside the plan's two dated milestones, because the deadline list read work records only. The goals read as milestones above are
 * served in the deadline list as well, beside the records, as rows nobody changes there: a goal is changed where goals are changed.
 */
export function everyDeadlineReadsTheGoals<S extends { section?: string; state?: string; rows?: any[] }>(sections: S[], milestones: ARecord[]): S[] {
  const goals = milestones.filter((m) => m.id.startsWith(A_GOAL));
  if (!goals.length) return sections;
  return sections.map((s) => (s?.section === 'Timeline' && Array.isArray(s.rows)
    ? { ...s, state: 'filled', rows: [...s.rows, ...goals.map((g) => ({ id: g.id, kind: g.kind, name: g.name, stage: g.stage, owner: g.owner ?? null, due: g.due ?? null, fields: {}, from: 'goal' as const }))] }
    : s));
}

/**
 * THE CHECK-IN'S MONEY TARGET, WHERE MONEY IS SHOWN (20-day run, D-08-R3-01). "Money in and out: Nothing about money is on record yet."
 * stood on Amani's board while the 380,000 shillings job was a target of the check-in, said back to her at set-up. A goal that counts
 * money (whatItCounts, the one reading of what a target counts) is said here in a sentence, with what is counted against it so far.
 */
export function theMoneyTargets(goals: { name: string; target?: number | null; count?: number | null; unit?: string | null }[]): string[] {
  return goals
    .filter((g) => typeof g.target === 'number' && g.target > 0 && String(g.name ?? '').trim() && whatItCounts(`${g.name} ${g.unit ?? ''}`).kind === 'money')
    .map((g) => {
      const unit = String(g.unit ?? '').trim();
      const sum = (n: number) => `${Math.round(n).toLocaleString('en-GB')}${unit ? ` ${unit}` : ''}`;
      const name = String(g.name).trim().replace(/[.]+$/, '');
      const counted = Number(g.count ?? 0) > 0 ? ` So far, ${sum(Number(g.count))} of it is on record.` : ' Nothing is counted against it yet.';
      return `The target for ${name} is ${sum(g.target as number)}.${counted}`;
    });
}

const isLate = (m: ARecord, due: string | null, today: string): boolean => !!due && due < today && !DONE.has(String(m.stage)) && !m.standingUnread;

/** The milestones in the order they are due. */
export function theMilestones(records: ARecord[]): ARecord[] {
  return records.filter((r) => r.kind === 'milestone').sort((a, b) => String(iso(a.due ?? f(a, 'Due')) ?? '9999').localeCompare(String(iso(b.due ?? f(b, 'Due')) ?? '9999')));
}

export function theProjectBoard(records: ARecord[], today: string, opts: { invoicesFollow?: boolean; financeName?: string | null; moneyTargets?: string[]; /** Where a milestone's payment moved from the month the contract planned, by the milestone's id, in a sentence. */ movedPayments?: ReadonlyMap<string, string>; /** Every milestone, before this reader's cut: a milestone's number is its place in the whole plan (D-08-R30-01). */ wholePlan?: ARecord[] } = {}): AProjectBoard {
  const milestones = theMilestones(records);
  const numberOf = new Map(theMilestones(opts.wholePlan ?? records).map((m, i) => [m.id, i + 1]));
  const no = (m: ARecord, i: number) => numberOf.get(m.id) ?? i + 1;
  const plan: ARow[] = milestones.map((m, i) => {
    const due = iso(m.due ?? f(m, 'Due'));
    const share = f(m, 'Share');
    const overdue = isLate(m, due, today);
    const parts = [
      /* Finished work says it is finished, and nothing of when it is due: "Nobody has said when it is due. It is delivered." (D-08-R9-02), and
         Chemka 1, inspected and passed, read "Due on 25 January" (D-12-R11-03). */
      DONE.has(String(m.stage)) ? '' : due ? `Due ${dayAndMonth(due)}.` : 'Nobody has said when it is due.',
      share ? `${share} of the contract is paid ${DONE.has(String(m.stage)) ? 'for it' : 'when it is done'}.` : '',
      /* A finished stage nobody has shown is said as said (stageSays, Y5: D-03-R19-03). */
      m.stage && m.stage !== 'Planned' ? `It is ${whereItIs(m)}${overdue ? ', and it is late' : ''}.` : overdue ? 'It is late.' : '',
      f(m, MAY_MOVE_TO) && !DONE.has(String(m.stage)) ? `It may move to ${f(m, MAY_MOVE_TO).replace(/[.]+$/, '')}.` : '',
      opts.movedPayments?.get(m.id) ?? '',
    ].filter(Boolean);
    return { id: m.id, title: `Milestone ${no(m, i)}, ${m.name}`, says: parts.join(' '), tone: overdue ? 'con' : ACCEPTED.has(String(m.stage)) ? 'rec' : m.stage === 'At risk' ? 'att' : 'act' };
  });

  /* Money in and out, month by month, and where the running total is lowest: the tightest month. */
  const { months, cur, lowest, lowestAt, tightestSays } = theTightestMonth(records);
  const moneyMonths = months.map((m, i) => {
    const said = [
      f(m, 'In for') ? `${f(m, 'In for')} comes in${f(m, 'In') ? `, ${money(amount(f(m, 'In')) ?? 0, cur)}` : ''}.` : '',
      f(m, 'Out for') ? `${f(m, 'Out for')} goes out${f(m, 'Out') ? `, ${money(amount(f(m, 'Out')) ?? 0, cur)}` : ''}.` : '',
    ].filter(Boolean).join(' ');
    /* "kiosk float. Nothing is on record for this month yet." read on S3-12: a money record with no month is named as itself (D-12-R14-07). */
    const month = theMonthOf(m);
    /* Where nobody gave money in or out by month, the amount is what the record kept on the item as said, the same detail the risk writer
       reads: S3-12's float said "No amount is on record for it yet" beside What needs you's 45,000 shillings (fix plan 16, V1, D-12-R16-02). */
    const asSaid = f(m, 'Amount');
    return { month: month ?? `${m.name.charAt(0).toUpperCase()}${m.name.slice(1)}`, says: said || (asSaid ? (/[.!?]$/.test(asSaid) ? asSaid : `${asSaid}.`) : month ? 'Nothing is on record for this month yet.' : 'No amount is on record for it yet.'), tightest: i === lowestAt };
  });

  const stakeholders: ARow[] = records.filter((r) => r.kind === 'stakeholder').map((s) => {
    /* The owner as the board serves them, whole: cutting it to the first word made a colleague with no name shown "A" ("A keeps in touch
       with them", D-331A, retest 17), and one person is called by one name on a page. The lead reading her own reads "You keep in touch
       with them" (D-08-R12-03). Who keeps in touch is the item's own owner (keptBy), the one a correction moves, never the speaker of the
       row's line (retest 21, D-08-R21-03: "Kamau Njoroge keeps in touch with them" after Amani said she does, and it was saved). */
    const owner = s.keptBy?.trim() || null;
    const needs = f(s, 'Needs');
    return {
      id: s.id,
      title: s.name,
      says: [owner ? `${owner} ${owner === 'You' ? 'keep' : 'keeps'} in touch with them.` : 'Nobody keeps in touch with them yet.', needs ? `They need ${lower(needs).replace(/[.]+$/, '')}.` : 'What they need is still to be learned.'].join(' '),
      tone: !owner || !needs ? 'att' : 'rec',
    };
  });

  const comingUp: AProjectBoard['comingUp'] = [];
  for (const s of records.filter((r) => r.kind === 'stakeholder')) {
    const next = iso(f(s, 'Next update'));
    if (!next || next < today) continue;
    const days = daysBetween(today, next);
    if (days > 31) continue;
    comingUp.push({
      id: `update-${s.id}`, title: `Update for ${s.name} ${days === 0 ? 'today' : days === 1 ? 'tomorrow' : `in ${days} days`}`,
      says: 'Groundwork has gathered what they asked last time and where the plan and the money stand, and drafted a brief.',
      tone: 'act', brief: theFundersBrief(records, s, today), rehearse: true,
    });
  }
  const nextMilestone = milestones.find((m) => !DONE.has(String(m.stage)));
  /* An invoice only where the record puts money on the milestone: "Write the copy, and its invoice" was said with no money or invoice on
     record (D-08-R2-01). */
  if (nextMilestone && opts.invoicesFollow && (f(nextMilestone, 'Share') || f(nextMilestone, 'Amount'))) {
    comingUp.push({
      id: `invoice-${nextMilestone.id}`, title: `${nextMilestone.name.charAt(0).toUpperCase()}${nextMilestone.name.slice(1)}, and its invoice`,
      says: `When it is done, ${opts.financeName ?? 'whoever raises invoices'} is told that its invoice is ready to go out.`, tone: 'act',
    });
  }

  /* What is off track is read from each milestone's own state, late or at risk, as the plan above says it: the pump board read "Nothing is off
     track." above two milestones at risk (D-12-R29-06). */
  const offTrack: string[] = [];
  for (const [i, m] of milestones.entries()) {
    const due = iso(m.due ?? f(m, 'Due'));
    if (isLate(m, due, today)) offTrack.push(`Milestone ${no(m, i)}, ${m.name}, was due on ${dayAndMonth(due!)} and is not delivered yet.`);
    else if (m.stage === 'At risk') offTrack.push(`Milestone ${no(m, i)}, ${m.name}, is ${lower(String(m.stageSays ?? m.stage))}.`);
  }
  if (tightestSays && lowest < 0) offTrack.push(tightestSays);
  /* A stakeholder is never called at risk because nobody has said who keeps in touch with them or what they need (N2: D-08-R11-06,
     D-03-R10-03): "Baraka ... could be at risk" and "head teacher could be at risk" were made from two empty details, about a photographer
     and a head teacher nobody said anything was wrong with. Their own row already says what is still to be learned. */
  return {
    plan, money: { months: moneyMonths, tightestSays, goals: opts.moneyTargets ?? [] }, stakeholders, comingUp, offTrack,
    offTrackSays: offTrack.length
      ? 'When the plan changes, the recovery goes through the same loop as any change of direction, so nobody is judged against the old plan.'
      : 'Nothing is off track. If a milestone slips or the money runs short, this shows what happened, the money gap and the stakeholders at risk.',
  };
}

/** Money in and out by month, and where the running total is lowest (the tightest month), with how short it is. */
function theTightestMonth(records: ARecord[]) {
  const months = records.filter((r) => r.kind === 'money').sort((a, b) => f(a, 'Month').localeCompare(f(b, 'Month')));
  const cur = currencyOf(months);
  let running = 0; let lowest = 0; let lowestAt = -1;
  months.forEach((m, i) => { running += (amount(f(m, 'In')) ?? 0) - (amount(f(m, 'Out')) ?? 0); if (running < lowest) { lowest = running; lowestAt = i; } });
  const tightestAt = lowestAt >= 0 ? theMonthOf(months[lowestAt]) : null;
  const tightestSays = tightestAt ? `The tightest month is ${tightestAt}, ${money(lowest, cur)} short if nothing else comes in by then.` : null;
  return { months, cur, lowest, lowestAt, tightestSays };
}

/**
 * THE FUNDER'S BRIEF, before each update ("Groundwork has gathered what they asked last time, and drafted a brief"). Drawn from the
 * record only, in plain sentences: what they asked last time, in their words; where each milestone stands; the money. No model writes it.
 */
export function theFundersBrief(records: ARecord[], s: ARecord, today: string): string {
  const asked = f(s, 'Asked last time');
  const lines: string[] = [`The update for ${s.name}.`];
  if (asked) lines.push(`Last time they asked: “${asked.replace(/[“”"]/g, '')}”`);
  const ms = theMilestones(records);
  for (const [i, m] of ms.entries()) {
    const due = iso(m.due ?? f(m, 'Due'));
    const late = !!due && due < today && !DONE.has(String(m.stage));
    lines.push(`Milestone ${i + 1}, ${m.name}, is ${whereItIs({ stage: m.stage ?? 'Planned' })}${due ? `, due ${dayAndMonth(due)}` : ''}${late ? ', and it is late' : ''}.`);
  }
  const tight = theTightestMonth(records).tightestSays;
  if (tight) lines.push(tight);
  const needs = f(s, 'Needs');
  if (needs) lines.push(`They need ${lower(needs).replace(/[.]+$/, '')}.`);
  return lines.join(' ');
}

/** The check-in where a project's invoices wait: the organisation's latest "Collect what's owed", with Releases 3 and 5 on. Null where there is none. */
export async function whereInvoicesWait(prisma: any, organizationId: string): Promise<{ id: string; label: string } | null> {
  const o = await Promise.resolve(prisma?.organization?.findUnique?.({ where: { id: organizationId }, select: { release3InvoicesOn: true, release5ProjectsOn: true } })).catch(() => null);
  if (o?.release3InvoicesOn !== true || o?.release5ProjectsOn !== true) return null;
  return ((await Promise.resolve(prisma?.ground?.findMany?.({ where: { organizationId, scenario: 'COLLECTIONS' }, select: { id: true, label: true }, orderBy: { createdAt: 'desc' }, take: 1 })).catch(() => [])) ?? [])[0] ?? null;
}

/**
 * EACH MILESTONE THE CONTRACT PAYS FOR HAS ITS INVOICE, WAITING FOR IT. With Release 5 and Release 3 on, a milestone with an amount on it
 * becomes, once, a bill at "Not yet raised" in the organisation's latest "Collect what's owed" check-in: that is the invoice schedule. The
 * bill keeps only which milestone it is for, so when it is ready and when it is paid are read from the project (when-a-milestone-is-paid).
 * A milestone with no amount on it has an invoice only once the client accepts it, as before.
 */
export async function eachMilestoneHasItsInvoice(prisma: any, groundId: string): Promise<number> {
  const g = await Promise.resolve(prisma?.ground?.findUnique?.({ where: { id: groundId }, select: { organizationId: true, scenario: true, kindOfWork: true, label: true } })).catch(() => null);
  if (!g?.organizationId || g.scenario === 'COLLECTIONS' || !isAProject(g.kindOfWork)) return 0;
  const target = await whereInvoicesWait(prisma, g.organizationId);
  if (!target) return 0;
  const milestones = ((await Promise.resolve(prisma?.workItem?.findMany?.({ where: { groundId, kind: 'milestone' }, select: { id: true, name: true, stage: true, fields: true }, orderBy: { dueAt: 'asc' } })).catch(() => [])) ?? []) as any[];
  const invoiced = milestones.filter((m) => m.stage === 'Accepted' || (m.stage !== 'Paid for' && amount(String((m.fields as any)?.Amount ?? '')) != null));
  if (!invoiced.length) return 0;
  const bills = ((await Promise.resolve(prisma?.workItem?.findMany?.({ where: { ground: { organizationId: g.organizationId, scenario: 'COLLECTIONS' }, kind: BILL }, select: { fields: true } })).catch(() => [])) ?? []) as any[];
  const already = new Set(bills.map((b) => String(((b.fields ?? {}) as any)[FROM_A_MILESTONE]?.milestoneId ?? '')).filter(Boolean));
  let wrote = 0;
  for (const m of invoiced.filter((x) => !already.has(x.id))) {
    const fields = (m.fields ?? {}) as Record<string, unknown>;
    const kept: AMilestoneKept = { milestone: aMilestoneNamed(m.name, g.label), milestoneId: m.id };
    const value = String(fields.Amount ?? '').trim();
    await prisma.workItem.create({
      data: { groundId: target.id, kind: BILL, name: `${String(g.label ?? 'Project')}, ${String(m.name ?? '').trim()}`, stage: NOT_YET_RAISED, fields: { [F.client]: String(fields.Client ?? g.label ?? '').trim(), ...(value ? { [F.amount]: value } : {}), [FROM_A_MILESTONE]: kept } },
    });
    wrote++;
  }
  return wrote;
}

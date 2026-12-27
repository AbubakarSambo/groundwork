import { theStageNamesFrom } from '../board/the-organisations-stage-names';
import { thePeopleNamed, thePersonNamed } from './the-role-map-said-in-chat';
import { theZoneNamed } from '../../common/a-time-zone-said-in-words';
import type { APersonHere } from '../suites/the-people-and-their-lines';
import type { Duties } from '../suites/who-holds-each-duty';
import { aStandInSaidBack, type AStandInsSuite } from '../suites/somebody-approves-in-their-place';
import { money } from '../suites/spend-said-in-chat';

/**
 * TEAMS, THE TIME ZONE AND A SENIOR PERSON WHO NEVER SIGNS IN, SET BY TALKING (20-day run day 01, D-019, D-020, D-021).
 *
 * Lerato wrote "We work on Nairobi time. Please set our time zone to Nairobi, and make two teams: Studio and Sales. Put Zawadi and Imani
 * in Studio." Ask had no way to set a team, a time zone or a senior person, so the time zone was refused, the teams were shrugged at with a
 * menu, and "Studio" became a check-in; her chair, Margaret, was put in that check-in and told nothing. Each of these is already a setting
 * with one writer: a person's team (UsersService.setWhereTheySit), the organisation's time zone (UsersService.setTheTimeZone) and a senior
 * person added by email and WhatsApp (ExecutiveOnboardingService.add, POST /executives). Ask now reaches each of them by the road reporting
 * lines already take: the model reads what was meant, the record checks it, it is said back, and it is done only on the admin's yes.
 *
 * The model works out what they mean; the record decides what is kept. Every person must be somebody here, the zone must be a real zone, and
 * an address or a number is kept only when it is in what they typed.
 *
 * WHO HOLDS A DUTY, AND WHO APPROVES WHILE SOMEBODY IS AWAY (20-day run day 01, D-030, D-041). "Tomas looks after finance for us. Please make
 * him the person who checks and approves spending." started setting up leave, and "Set Tomas Okello as the person who looks after finance"
 * became "Tomas Okello will be on the Finance team": the reading had no kind for a duty, so a duty read as a team. The duties already have one
 * writer, the one the Suites page's "Who looks after finance?" uses (SuitesService.setDuties), which only an admin may use; the reading now
 * names them, and a yes reaches that writer. "Brian should approve spending requests while I am away" was read by the spending steps' word
 * rules as an amount ("from 18") and answered "I could not tell who "spending requests while I am away" is". It is read here as somebody
 * standing in.
 *
 * A TEMPORARY APPROVER (Hafsah, 14 December 2026, replacing "Groundwork cannot do that yet"). The reading gives who stands in, for whom, and
 * the first and last day. It is said back, and on a yes the one writer (SuitesService.setStandIn) keeps it, which an admin may use for anybody
 * and anybody else only for themselves; the stand-in then approves only that person's steps, only on those days (who-may-decide.ts). Without
 * the days it asks for them and keeps nothing.
 */
export const AN_ARRANGEMENT_PROMPT_KEY = 'ask.read-an-arrangement';
export const AN_ARRANGEMENT_PROMPT = `An admin is telling Groundwork, their work assistant, how their organisation is arranged. Read their message and say what they want set. Give only what they plainly ask for; leave the rest out. News that somebody new is joining, or a question about how to help somebody settle in, asks for nothing to be set: leave everything out ("We're bringing in a new operations lead, Musa, and the team will report to him. How do I help him settle in?" sets nothing).

- teams: the teams or departments they name, each with the people they want on it, by the names they used. A team they name with nobody on it yet has an empty list of people. A team or a department is part of the organisation, never a check-in.
- timeZone: the place or time zone their organisation works in, as they said it ("Nairobi", "Africa/Lagos"), when they ask for it to be set or say what it is.
- seniorPerson: somebody senior, such as a chair, a director or a board member, whom they want added and who will not sign in, or who is already here and whose standing work they want set up. Give their first name, their last name, their email address and their WhatsApp number exactly as typed, and their role in their own words ("chair"). Leave out an address or a number they did not type. Set yearEndWork when what they want prepared for that person, in any words, is an account of the department's work over a year or part of one, or a list of the matters still open; and yearEndFor to the year it covers when they say it ("the 2026 year-end report" is 2026). Give as brief what they say that person wants from Groundwork, in their words, as the words that would follow "wants" ("the quarterly water points report"); leave it out when they say nothing of it. A principal, such as an MP, a minister or a chief executive the organisation works for, is a senior person too. When they name that person's assistant, PA or secretary, who may prepare or draft for them but not approve or sign, give the assistant as delegate, with their first name, last name and email address exactly as typed.
- duties: who holds a duty, by the name they used: finance (looks after finance, the money, checks and pays approved spending: "Tomas looks after finance", "make him the person who checks spending"), hr (looks after HR or people matters), chiefExecutive (the chief executive or managing director), departmentHead (heads a team, with the team) or budgetOwner (holds a team's budget, with the team). Looking after finance or HR is a duty, never a team: "Set Tomas as the person who looks after finance" is a duty, not the Finance team. Saying who does a kind of work so that Groundwork can ask them something, such as "Tomas does our finance" after "Ask finance every Friday", names who to ask and sets no duty.
- standIn: somebody who is to approve, decide or cover for another person while that person is away or on leave ("Brian should approve spending requests while I am away"). Give who is away and who stands in (write "me" for the person writing, in either), the kinds of request they named in steps (leave, spending, hours; leave steps out when they named no kind, such as "approvals"), the days as they said them, and the first and the last day as YYYY-MM-DD in from and until, worked out from today's date. Leave from and until out when they did not say which days.
- budgets: each team's budget for a month that they want set ("The Sales team's budget for this month is 30 million shillings"). Give the team, the whole amount as a plain number with every zero written out ("30 million" is 30000000, "2.5m" is 2500000, "800k" is 800000), and the month as YYYY-MM, worked out from today's date ("this month" is today's month, "February" is the next February). Saying who holds a team's budget is a duty, not a budget.
- stages: what they call the stages their projects go through, in the order they gave them, each name as they wrote it ("We call our project stages design, pilot and report" gives design, pilot, report). Leave it out when they name no stages.`;

export const AN_ARRANGEMENT_SCHEMA = {
  name: 'the_arrangement',
  description: 'The teams, time zone, senior person, duties, stand-in and team budgets the admin wants set.',
  input_schema: {
    type: 'object',
    properties: {
      teams: { type: 'array', items: { type: 'object', properties: { team: { type: 'string' }, people: { type: 'array', items: { type: 'string' } } }, required: ['team'] } },
      timeZone: { type: 'string' },
      seniorPerson: { type: 'object', properties: { firstName: { type: 'string' }, lastName: { type: 'string' }, email: { type: 'string' }, whatsapp: { type: 'string' }, role: { type: 'string' }, brief: { type: 'string' }, yearEndWork: { type: 'boolean' }, yearEndFor: { type: 'integer' }, delegate: { type: 'object', properties: { firstName: { type: 'string' }, lastName: { type: 'string' }, email: { type: 'string' } } } } },
      duties: { type: 'array', items: { type: 'object', properties: { duty: { type: 'string', enum: ['finance', 'hr', 'chiefExecutive', 'departmentHead', 'budgetOwner'] }, person: { type: 'string' }, team: { type: 'string' } }, required: ['duty', 'person'] } },
      standIn: { type: 'object', properties: { away: { type: 'string' }, standsIn: { type: 'string' }, steps: { type: 'array', items: { type: 'string', enum: ['leave', 'spending', 'hours'] } }, days: { type: 'string' }, from: { type: 'string' }, until: { type: 'string' } } },
      stages: { type: 'array', items: { type: 'string' } },
      budgets: { type: 'array', items: { type: 'object', properties: { team: { type: 'string' }, amount: { type: 'number' }, month: { type: 'string' } }, required: ['team', 'amount'] } },
    },
  },
};

export interface ATeamSaid { team: string; userIds: string[] }
export interface ASeniorPersonSaid { firstName: string; lastName: string; email: string; /** Somebody already here, named without an address: the address is the one her setup holds. */ userId?: string; whatsapp: string | null; role: string | null; /** What they said this person wants from Groundwork, in their words, kept as her starting brief (D-17-R3-01). */ brief?: string | null; /** Her year-end report and the register of outstanding matters were asked for (D-17-02). */ yearEndWork?: boolean; /** The year that work is for, as they said it (D-17-R26-02). */ yearEndFor?: number; /** Their assistant, who may act for them by reading what they may read, never deciding (D-17-02). Kept only with an address they typed. */ delegate?: { name: string; email: string } }
export type ADuty = 'finance' | 'hr' | 'chiefExecutive' | 'departmentHead' | 'budgetOwner';
export interface ADutySaid { duty: ADuty; userId: string; team: string | null }
/**
 * Somebody to approve in another person's place, on some days. `awayUserId` is null for the writer; `from` and `until` are YYYY-MM-DD, or
 * null when the days were not said, and then nothing can be kept until they are. `suites` is the kinds of request named, or null for all.
 */
export interface AStandInSaid { awayUserId: string | null; standInUserId: string; from: string | null; until: string | null; suites?: AStandInsSuite[] | null }
/** One team's budget for one month (TeamBudget, set by SpendingService.setBudget): `month` is YYYY-MM, or null for the month it is said in. */
export interface ABudgetSaid { team: string; amount: number; month: string | null; currency?: string | null }
export interface TheArrangementSaid {
  teams: ATeamSaid[];
  budgets?: ABudgetSaid[];
  duties?: ADutySaid[];
  standIn?: AStandInSaid | null;
  timeZone: string | null;
  seniorPerson: ASeniorPersonSaid | null;
  /** What they call the stages of their projects, in order (board/the-organisations-stage-names.ts). */
  stages?: string[];
  /** Names they gave for a team that are nobody here, said back so nothing is guessed. */
  nobodyHere: string[];
  /** A place they named that is no time zone. */
  notAZone: string | null;
}

const AN_ADDRESS = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

/** Each duty in words, as the Suites page asks it ("Who looks after finance?"), for "will ..." and "now ...". */
export const DUTY_NAMES: Record<ADuty, { will: (team: string | null) => string; now: (team: string | null) => string }> = {
  finance: { will: () => 'will look after finance', now: () => 'now looks after finance' },
  hr: { will: () => 'will look after HR', now: () => 'now looks after HR' },
  chiefExecutive: { will: () => 'will be the chief executive', now: () => 'is now the chief executive' },
  departmentHead: { will: (t) => `will head the ${t} team`, now: (t) => `now heads the ${t} team` },
  budgetOwner: { will: (t) => `will hold the ${t} team’s budget`, now: (t) => `now holds the ${t} team’s budget` },
};

/** The duty as the one writer takes it (SuitesService.setDuties): a whole-organisation duty by sign-in, a team duty by team. */
export function theDutyAsWritten(d: ADutySaid): Partial<Record<keyof Duties, unknown>> {
  if (d.duty === 'departmentHead') return { departmentHeads: { [d.team ?? '']: d.userId } };
  if (d.duty === 'budgetOwner') return { budgetOwners: { [d.team ?? '']: d.userId } };
  return { [d.duty]: d.userId };
}

/** Somebody standing in, said back: with the days, what it will do; without them, the question for the days. */
export function aStandInSaid(s: AStandInSaid, here: Pick<APersonHere, 'userId' | 'name'>[]): string {
  const standIn = nameOf(here, s.standInUserId);
  const away = s.awayUserId ? nameOf(here, s.awayUserId) : null;
  if (!s.from || !s.until) return `Which days should ${standIn} approve in ${away ? `${away}’s` : 'your'} place? Tell me again with the first and the last day, for example “${standIn.split(' ')[0]} approves in ${away ? `${away.split(' ')[0]}’s` : 'my'} place from 18 to 22 January.”`;
  return aStandInSaidBack({ standIn, away, from: s.from, until: s.until, suites: s.suites });
}
const A_DAY = /^\d{4}-\d{2}-\d{2}$/;
const digits = (s: string) => s.replace(/\D/g, '');

/** What the model said, checked against the record and against what they typed. Null when it says nothing to set. */
export function theArrangementChecked(raw: any, message: string, here: Pick<APersonHere, 'userId' | 'name' | 'firstName'>[], writerUserId: string | null = null): TheArrangementSaid | null {
  if (!raw || typeof raw !== 'object') return null;
  const nobodyHere: string[] = [];
  const teams: ATeamSaid[] = [];
  for (const t of Array.isArray(raw.teams) ? raw.teams : []) {
    const team = typeof t?.team === 'string' ? t.team.replace(/\s+/g, ' ').trim().replace(/\s+team$/i, '') : '';
    if (!team || team.length > 80) continue;
    const userIds: string[] = [];
    for (const name of Array.isArray(t.people) ? t.people : []) {
      if (typeof name !== 'string' || !name.trim()) continue;
      const id = thePersonNamed(name, here, writerUserId);
      if (id) { if (!userIds.includes(id)) userIds.push(id); } else nobodyHere.push(name.trim());
    }
    const same = teams.find((x) => x.team.toLowerCase() === team.toLowerCase());
    if (same) same.userIds.push(...userIds.filter((u) => !same.userIds.includes(u))); else teams.push({ team, userIds });
  }
  const saidZone = typeof raw.timeZone === 'string' && raw.timeZone.trim() ? raw.timeZone.trim() : null;
  const timeZone = saidZone ? theZoneNamed(saidZone) : null;
  const typed = message.toLowerCase();
  const p = raw.seniorPerson;
  const email = typeof p?.email === 'string' ? p.email.trim().toLowerCase() : '';
  const first = typeof p?.firstName === 'string' ? p.firstName.trim() : '';
  const whatsapp = typeof p?.whatsapp === 'string' && digits(p.whatsapp).length >= 7 && digits(message).includes(digits(p.whatsapp)) ? p.whatsapp.trim() : null;
  const dEmail = typeof p?.delegate?.email === 'string' ? p.delegate.email.trim().toLowerCase() : '';
  const dName = [p?.delegate?.firstName, p?.delegate?.lastName].filter((x: unknown) => typeof x === 'string' && x.trim()).map((x: string) => x.trim()).join(' ');
  const theirDelegate = dName && AN_ADDRESS.test(dEmail) && typed.includes(dEmail) && dEmail !== email ? { name: dName, email: dEmail } : null;
  /* Kept only with a name and an address they typed, the way she is introduced and known, or as somebody already here, whose address is the record's (D-17-R30-01). */
  const typedAddress = AN_ADDRESS.test(email) && typed.includes(email);
  const hereAlready = first && !typedAddress ? thePersonNamed(`${first} ${typeof p.lastName === 'string' ? p.lastName : ''}`.trim(), here) : null;
  const seniorPerson: ASeniorPersonSaid | null = first && (typedAddress || hereAlready)
    ? { firstName: first, lastName: typeof p.lastName === 'string' ? p.lastName.trim() : '', email: typedAddress ? email : '', ...(hereAlready ? { userId: hereAlready } : {}), whatsapp, role: typeof p.role === 'string' && p.role.trim() ? p.role.trim().toLowerCase() : null, ...(typeof p.brief === 'string' && p.brief.trim() ? { brief: p.brief.trim().replace(/[.\s]+$/, '') } : {}), ...(p.yearEndWork === true ? { yearEndWork: true, ...(Number.isInteger(p.yearEndFor) && p.yearEndFor >= 2000 && p.yearEndFor <= 2100 ? { yearEndFor: p.yearEndFor } : {}) } : {}), ...(theirDelegate ? { delegate: theirDelegate } : {}) }
    : null;
  const duties: ADutySaid[] = [];
  for (const d of Array.isArray(raw.duties) ? raw.duties : []) {
    if (!DUTY_NAMES[d?.duty as ADuty] || typeof d.person !== 'string' || !d.person.trim()) continue;
    const forATeam = d.duty === 'departmentHead' || d.duty === 'budgetOwner';
    const team = typeof d.team === 'string' && d.team.trim() ? d.team.replace(/\s+/g, ' ').trim().replace(/\s+team$/i, '') : null;
    const id = thePersonNamed(d.person, here, writerUserId);
    if (!id) { nobodyHere.push(d.person.trim()); continue; }
    if (forATeam && !team) continue;
    if (!duties.some((x) => x.duty === d.duty && x.team === team)) duties.push({ duty: d.duty, userId: id, team: forATeam ? team : null });
  }
  const st = raw.standIn;
  /* "me" is the writer, on either side: Kevin's "Can I cover Wanjiru's approvals" was refused as an arrangement only an admin sets (D-096). */
  const theWriter = (v: unknown) => typeof v === 'string' && /^(?:me|i|myself)$/i.test(v.trim());
  const standsIn = typeof st?.standsIn === 'string' && st.standsIn.trim() ? st.standsIn.trim() : '';
  const awaySaid = typeof st?.away === 'string' && st.away.trim() && !theWriter(st.away) ? st.away.trim() : null;
  const SUITE_OF: Record<string, AStandInsSuite> = { leave: 'leave', spending: 'spend', hours: 'time' };
  const suites = Array.isArray(st?.steps) ? [...new Set(st.steps.map((x: unknown) => SUITE_OF[String(x)]).filter(Boolean))] as AStandInsSuite[] : [];
  let standIn: AStandInSaid | null = null;
  if (standsIn) {
    const standInUserId = thePersonNamed(standsIn, here, writerUserId);
    const awayUserId = awaySaid ? thePersonNamed(awaySaid, here) : null;
    if (!standInUserId) nobodyHere.push(standsIn);
    if (awaySaid && !awayUserId) nobodyHere.push(awaySaid);
    const from = A_DAY.test(String(st.from ?? '')) ? String(st.from) : null;
    const until = A_DAY.test(String(st.until ?? '')) ? String(st.until) : from;
    if (standInUserId && (!awaySaid || awayUserId)) {
      standIn = { awayUserId: awayUserId && awayUserId !== writerUserId ? awayUserId : null, standInUserId, from: from && until && from <= until ? from : null, until: from && until && from <= until ? until : null, suites: suites.length && suites.length < 3 ? suites : null };
    }
  }
  /* A team's budget for a month, the whole amount as the model read it (D-14-02: "30 million shillings" was dropped, then answered "I cannot set a team's monthly budget here"). */
  const budgets: ABudgetSaid[] = [];
  for (const b of Array.isArray(raw.budgets) ? raw.budgets : []) {
    const team = typeof b?.team === 'string' ? b.team.replace(/\s+/g, ' ').trim().replace(/\s+team$/i, '') : '';
    const amount = typeof b?.amount === 'number' ? b.amount : Number(b?.amount);
    if (!team || !Number.isFinite(amount) || amount < 0 || amount > 1e12) continue;
    budgets.push({ team, amount, month: /^\d{4}-\d{2}$/.test(String(b.month ?? '')) ? String(b.month) : null });
  }
  const stages = theStageNamesFrom(raw.stages).filter((s) => typed.includes(s.toLowerCase()));
  if (!stages.length && !teams.length && !timeZone && !saidZone && !seniorPerson && !duties.length && !standIn && !budgets.length && !nobodyHere.length) return null;
  return { teams, timeZone, seniorPerson, nobodyHere: [...new Set(nobodyHere)], notAZone: saidZone && !timeZone ? saidZone : null, duties, standIn, budgets, ...(stages.length ? { stages } : {}) };
}

type Engine = { extract: (p: string, h: { role: 'user' | 'assistant'; content: string }[], t: any, o?: any) => Promise<any> };
type Prompts = { getActive: (key: string) => Promise<{ content: string } | null> } | null | undefined;

/** One fast reading of the message, then the record's check. Null when it names nothing to set, so the message is answered as before. */
export async function theArrangementSaid(engine: Engine, prompts: Prompts, message: string, here: Pick<APersonHere, 'userId' | 'name' | 'firstName'>[], writerUserId: string | null = null, today: Date = new Date()): Promise<TheArrangementSaid | null> {
  if (typeof engine?.extract !== 'function') return null;
  const version = await prompts?.getActive(AN_ARRANGEMENT_PROMPT_KEY).catch(() => null);
  const people = here.map((p) => p.name).filter(Boolean).slice(0, 300).join(', ');
  const day = new Intl.DateTimeFormat('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(today);
  const content = `Today is ${day} (${today.toISOString().slice(0, 10)}).\nThe people here: ${people || 'nobody yet'}.\nTheir message: ${String(message ?? '').slice(0, 2000)}`;
  const raw = await engine.extract(version?.content ?? AN_ARRANGEMENT_PROMPT, [{ role: 'user', content }], AN_ARRANGEMENT_SCHEMA, { fast: true }).catch(() => null);
  const a = theArrangementChecked(raw, message, here, writerUserId);
  /* A budget with no month said is for the month it is said in, fixed now, so a yes given later keeps the same month. */
  for (const b of a?.budgets ?? []) b.month ??= today.toISOString().slice(0, 7);
  return a;
}

const listed = (xs: string[]) => (xs.length < 2 ? xs.join('') : `${xs.slice(0, -1).join(', ')} and ${xs[xs.length - 1]}`);
const nameOf = (here: Pick<APersonHere, 'userId' | 'name'>[], id: string) => here.find((p) => p.userId === id)?.name || 'somebody';

/** Whether anything in it can be saved on a yes. */
export const somethingToSave = (a: TheArrangementSaid) => a.teams.some((t) => t.userIds.length) || !!a.timeZone || !!a.seniorPerson || !!a.duties?.length || !!(a.standIn?.from && a.standIn.until) || !!a.budgets?.length || !!a.stages?.length;

/** Whether all it asks is a stand-in for the writer themselves, which anybody here may name (SuitesService.setStandIn). */
export const onlyTheirOwnStandIn = (a: TheArrangementSaid) => !!a.standIn && !a.standIn.awayUserId && !a.teams.some((t) => t.userIds.length) && !a.timeZone && !a.seniorPerson && !a.duties?.length && !a.budgets?.length && !a.stages?.length;

/** The month of a budget in words: "January 2027", or "this month" when they did not say one. */
export const theBudgetsMonth = (month: string | null) => (month ? new Intl.DateTimeFormat('en-GB', { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(`${month}-01T00:00:00Z`)) : 'this month');
/** A budget in one sentence, before ("will be") or after ("is now"). */
export const aBudgetSaid = (b: ABudgetSaid, done: boolean) => `The ${b.team} team’s budget for ${theBudgetsMonth(b.month)} ${done ? 'is now' : 'will be'} ${money(b.currency ?? null, b.amount)}.`;

/** The stages of the organisation's projects in one sentence, before or after. */
export const theStagesSaid = (stages: string[], done: boolean) => `Your projects ${done ? 'now' : 'will'} go through these stages, ${listed(stages.map((s) => s.toLowerCase()))}. A piece of work can still be planned, at risk, delivered, accepted or paid for.`;

/** What it will do, said back before anything changes. */
export function theArrangementSaidBack(a: TheArrangementSaid, here: Pick<APersonHere, 'userId' | 'name'>[]): string {
  const lines: string[] = [];
  for (const t of a.teams.filter((x) => x.userIds.length)) {
    lines.push(`${listed(t.userIds.map((id) => nameOf(here, id)))} will be on the ${t.team} team.`);
  }
  const empty = a.teams.filter((x) => !x.userIds.length).map((x) => x.team);
  if (empty.length) lines.push(`A team shows under People once somebody is on it, so tell me who is on ${listed(empty)}.`);
  /* A name two people here share is said with both, never as somebody not found (D-13-R4-02). */
  const several = a.nobodyHere.map((n) => ({ n, who: thePeopleNamed(n, here) })).filter((x) => x.who.length > 1);
  for (const x of several) lines.push(`There are ${x.who.length === 2 ? 'two' : x.who.length} people here called ${x.n}, ${listed(x.who.map((p) => p.name))}, so I have left that name out. Tell me the full name and I will add it.`);
  const nobody = a.nobodyHere.filter((n) => !several.some((x) => x.n === n));
  if (nobody.length) lines.push(`I could not find ${listed(nobody)} among your people, so I have left ${nobody.length === 1 ? 'that name' : 'those names'} out.`);
  if (a.timeZone) lines.push(`Your organisation’s days will run on ${a.timeZone} time, so check-ins open, and reports and boards are dated, in it.`);
  if (a.notAZone) lines.push(`${a.notAZone} is not a time zone I know, so I have not changed it. Tell me the city, like Nairobi.`);
  if (a.seniorPerson) {
    const s = a.seniorPerson;
    const name = `${s.firstName} ${s.lastName}`.trim();
    const how = s.whatsapp ? `by email at ${s.email} and on WhatsApp at ${s.whatsapp}` : `by email at ${s.email}`;
    if (!s.userId) lines.push(`I will add ${name}${s.role ? `, your ${s.role},` : ''} as somebody who does not sign in, and introduce ${s.firstName} ${how}. When ${s.firstName} writes from that address${s.whatsapp ? ' or that number' : ''}, I will know who it is.`);
    /* What she wants is said back and kept as her starting brief, never dropped for who and the delegate (D-17-R3-01). */
    if (s.brief) lines.push(`I will keep that ${s.firstName} wants ${s.brief}.`);
    /* The year-end work she asked for is said back and started on her yes, never left out (D-17-02). */
    if (s.yearEndWork) lines.push(`I will ${s.userId ? '' : 'also '}start ${s.firstName}’s ${s.yearEndFor ? `${s.yearEndFor} ` : ''}year-end report and the register of outstanding matters.`);
    if (s.delegate) lines.push(`${s.delegate.name} will act for ${s.firstName} as ${s.firstName}’s assistant, reading and preparing what ${s.firstName} may read, but never approving or signing anything for ${s.firstName}.`);
  }
  for (const d of a.duties ?? []) {
    lines.push(`${nameOf(here, d.userId)} ${DUTY_NAMES[d.duty].will(d.team)}.${d.duty === 'finance' ? ' Whoever looks after finance checks each approved request to spend and marks it paid.' : ''}`);
  }
  if (a.standIn) lines.push(aStandInSaid(a.standIn, here));
  for (const b of a.budgets ?? []) lines.push(aBudgetSaid(b, false));
  if (a.stages?.length) lines.push(theStagesSaid(a.stages, false));
  if (somethingToSave(a)) lines.push('Shall I do this? Nothing changes until you say yes.');
  return lines.join(' ');
}

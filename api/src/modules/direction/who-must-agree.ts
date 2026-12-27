import { readDuties } from '../suites/who-holds-each-duty';
import { theTeamsHere } from '../suites/the-teams-here';
import { thePeopleHere, theHeadOfEachTeamFrom } from '../suites/the-people-and-their-lines';
import type { ATeamsPart } from './the-direction';

/**
 * WHO MUST AGREE TO THE DIRECTION, CHOSEN BY THE PERSON WHO SETS IT (D-07-05; Hafsah, 19 December: "whatever Thandiwe decides, ask her").
 *
 * The direction page counted the organisation's teams ("0 of 6 teams") over a list of check-ins, so the count and the list could not agree.
 * Now she is asked, and what she chooses is the one list: the head of each team she names, the lead of each check-in she names, or people
 * by name. The page, Today and Ask all read that list. This file holds what she may choose from, the choice made into entries, the model's
 * reading of her own words into a choice, and the sentences said back. It writes nothing.
 */

export interface TheChoices {
  teams: { team: string; headUserId: string | null; headName: string | null }[]
  checkIns: { groundId: string; label: string; leadUserId: string | null; leadName: string | null }[]
  people: { userId: string; name: string }[]
}
export interface AChoice { teams?: string[]; groundIds?: string[]; userIds?: string[] }

const nameOf = (u: { firstName?: string | null; lastName?: string | null } | null | undefined) => [u?.firstName, u?.lastName].filter(Boolean).join(' ').trim() || null;
const first = (n: string | null | undefined) => (n ?? '').trim().split(/\s+/)[0] || '';

/**
 * What the setter may choose from: the organisation's teams with whoever heads each, its running check-ins with their leads, and its people.
 * Whoever heads a team is the one the department-heads duty names, or else the one People shows at the top of the team (theHeadOfEachTeamFrom).
 * Whoever set the direction is never asked to agree to it (Hafsah's call made for the client, day 7 retest 11: Thandiwe was offered as head
 * of Department management), so she is not among the people, and a team she heads or a check-in she leads is not offered.
 */
export async function theChoices(prisma: any, organizationId: string, setBy: string | null = null): Promise<TheChoices> {
  const [memberships, grounds, duties, teams, here] = await Promise.all([
    Promise.resolve(prisma.organizationMembership.findMany({ where: { organizationId, role: { not: 'GUEST' }, user: { deletedAt: null, isActive: true } }, select: { userId: true, user: { select: { firstName: true, lastName: true } } } })).catch(() => []),
    Promise.resolve(prisma.ground.findMany({ where: { organizationId, status: { notIn: ['CLOSED', 'RESOLVED'] } }, select: { id: true, label: true, initiatorId: true }, orderBy: { label: 'asc' } })).catch(() => []),
    readDuties(prisma, organizationId).catch(() => ({} as any)),
    theTeamsHere(prisma, organizationId).catch(() => [] as string[]),
    thePeopleHere(prisma, organizationId).catch(() => []),
  ]);
  const onPeople = theHeadOfEachTeamFrom(here as any[]);
  const everyone = ((memberships ?? []) as any[]).map((m) => ({ userId: m.userId as string, name: nameOf(m.user) ?? '' })).filter((p) => p.name).sort((a, b) => a.name.localeCompare(b.name));
  const named = (id: string | null | undefined) => (id ? everyone.find((p) => p.userId === id)?.name ?? null : null);
  const notTheSetter = <T extends { headUserId?: string | null; leadUserId?: string | null; userId?: string }>(x: T) => !setBy || (x.headUserId ?? x.leadUserId ?? x.userId) !== setBy;
  return {
    teams: (teams as string[]).map((team) => { const head = [duties?.departmentHeads?.[team], onPeople.get(team)].find((id) => named(id)) ?? null; return { team, headUserId: named(head) ? head : null, headName: named(head) }; }).filter(notTheSetter),
    checkIns: ((grounds ?? []) as any[]).map((g) => ({ groundId: g.id, label: g.label, leadUserId: g.initiatorId ?? null, leadName: named(g.initiatorId) })).filter(notTheSetter),
    people: everyone.filter(notTheSetter),
  };
}

/**
 * HER CHOICE MADE INTO THE LIST. A team nobody heads cannot agree to anything, so it is not listed and is said back as missing; the same
 * for a check-in with no lead. What she does not name is not on the list. Approvals already given by the same person for the same thing
 * are kept, so changing who must agree never undoes an agreement.
 */
export function theListFrom(choices: TheChoices, chosen: AChoice, before: ATeamsPart[] = []): { list: ATeamsPart[]; nobodyHeads: string[]; dropped: ATeamsPart[]; added: ATeamsPart[] } {
  const kept = (key: string, leadUserId: string) => before.find((b) => (b.key ?? b.groundId) === key && b.leadUserId === leadUserId);
  /* What a person wrote in their own words is theirs, so it stays with them when what they agree for changes (D-07-R10-06): R06's and
     D2T's meanings were lost when Thandiwe named the team heads in place of the check-ins. An agreement is to one thing, so only that stays. */
  const theirWords = (leadUserId: string) => before.find((b) => b.leadUserId === leadUserId && b.means?.trim())?.means ?? null;
  const entry = (key: string, x: Omit<ATeamsPart, 'key' | 'approvedAt' | 'brief' | 'means'>): ATeamsPart => {
    const k = kept(key, x.leadUserId!);
    return { key, ...x, means: k?.means ?? theirWords(x.leadUserId!), approvedAt: k?.approvedAt ?? null, brief: k?.brief ?? null };
  };
  const list: ATeamsPart[] = [];
  const nobodyHeads: string[] = [];
  /* One entry for each person (D-07-R11-01): Nomvula named as head of Payroll and by name is one person asked once, never "2 people". */
  const add = (e: ATeamsPart) => { if (!list.some((t) => t.leadUserId === e.leadUserId)) list.push(e); };
  for (const t of choices.teams.filter((x) => chosen.teams?.includes(x.team))) {
    if (!t.headUserId) { nobodyHeads.push(t.team); continue; }
    add(entry(`team:${t.team}`, { for: 'team', team: t.team, groundId: null, leadUserId: t.headUserId, leadName: t.headName }));
  }
  for (const g of choices.checkIns.filter((x) => chosen.groundIds?.includes(x.groundId))) {
    if (!g.leadUserId) { nobodyHeads.push(g.label); continue; }
    add(entry(g.groundId, { for: 'checkIn', team: g.label, groundId: g.groundId, leadUserId: g.leadUserId, leadName: g.leadName }));
  }
  for (const p of choices.people.filter((x) => chosen.userIds?.includes(x.userId))) {
    add(entry(`person:${p.userId}`, { for: 'person', team: p.name, groundId: null, leadUserId: p.userId, leadName: p.name }));
  }
  const keys = new Set(list.map((t) => t.key));
  /* Somebody nobody on the list before was, so a change names who comes on as well as who goes (D-07-R12-01). A first list adds nobody. */
  const added = before.length ? list.filter((t) => !before.some((b) => b.leadUserId === t.leadUserId)) : [];
  return { list, nobodyHeads, dropped: before.filter((b) => !keys.has(b.key ?? b.groundId ?? '')), added };
}

/** The question, asked of the person who set the direction until she answers it. */
export const WHO_MUST_AGREE_QUESTION = 'Who needs to agree to what your new direction means for them? It can be the head of each team, the lead of each check-in, or people you name.';

/** What will be kept, said back before her yes, in full sentences, with what changes from the list kept before. */
export function theListSaidBack(list: ATeamsPart[], nobodyHeads: string[], dropped: ATeamsPart[] = [], added: ATeamsPart[] = []): string {
  const lines = list.map((t) => (t.for === 'team' ? `${t.leadName}, who heads ${t.team}` : t.for === 'checkIn' ? `${t.leadName}, who leads ${t.team}` : `${t.leadName}`));
  const missing = nobodyHeads.length ? ` Nobody heads ${nobodyHeads.join(' or ')} yet, so ${nobodyHeads.length === 1 ? 'it is' : 'they are'} left out until somebody does.` : '';
  /* An empty list is never offered to keep, and "each of them" is never said of nobody (D-07-R10-01). */
  if (!list.length) return `Nobody would be asked to agree to the direction.${missing} ${WHO_MUST_AGREE_QUESTION}`;
  /* One person is said by name, never "them" (D-07-R12-02). */
  const one = first(list[0].leadName ?? list[0].team);
  const said = list.length === 1 ? `${lines[0]}${list[0].for === 'person' ? '' : ','} must agree to what the direction means for ${list[0].for === 'person' ? `${one}'s own work` : list[0].team}.`
    : `These ${list.length} people must agree to what the direction means for them. ${lines.map((l) => `${l}.`).join(' ')}`;
  const changes = whatChanges(list, dropped, added);
  return [`${said}${missing}`, ...changes, `${list.length === 1 ? `${one} is asked on the Today page` : 'Each of them is asked on their Today page'}. Shall I keep this?`].join(' ');
}

/** What changes for each person when the list changes, in sentences: the say-back reads it before her yes, and the page after she keeps it. */
export function whatChanges(list: ATeamsPart[], dropped: ATeamsPart[], added: ATeamsPart[] = []): string[] {
  /* What changes is said for each person, not each entry (D-07-R11-04): Anika moving from her own entry to head of Receivables is still asked,
     so nothing is said of her; somebody who leaves the list is named, and an agreement that does not carry over is said before the yes. */
  const people = [...new Map(dropped.map((d) => [d.leadUserId ?? d.leadName ?? d.team, d])).values()];
  const comeOn = added.map((t) => `${t.leadName ?? t.team} is now asked to agree ${asWhat(t)}.`);
  return [...comeOn, ...people.map((d) => {
    const name = d.leadName ?? d.team;
    const was = dropped.filter((x) => (x.leadUserId ?? x.leadName ?? x.team) === (d.leadUserId ?? d.leadName ?? d.team));
    const agreed = was.find((x) => x.approvedAt);
    const now = list.find((t) => !!d.leadUserId && t.leadUserId === d.leadUserId);
    if (!now) return [`${name} is no longer asked to agree.`, agreed ? `${first(name)} had agreed already, and that agreement goes.` : was.some((x) => x.means?.trim()) ? `What ${first(name)} wrote goes too.` : ''].filter(Boolean).join(' ');
    if (agreed && !now.approvedAt) return `${name} agreed earlier ${forWhat(agreed)}. Now ${first(name)} is asked ${asWhat(now)}, so ${first(name)} needs to agree again.`;
    const words = was.find((x) => x.means?.trim() && x.means === now.means);
    return words ? `What ${first(name)} wrote ${forWhat(words)} is kept, now that ${first(name)} is asked ${asWhat(now)}.` : '';
  })].filter(Boolean);
}

/* Said of the person by what they are asked for, never with a pronoun the record does not give: "Now Sipho is asked by name", never "for their own work" (D-07-R12-02). */
const asWhat = (t: ATeamsPart) => (t.for === 'team' ? `as head of ${t.team}` : t.for === 'checkIn' ? `as lead of ${t.team}` : 'by name');
const forWhat = (t: ATeamsPart) => (t.for === 'person' ? `when ${first(t.leadName)} was asked by name` : `for ${t.team}`);

/** Once kept: what she reads, said from the list as stored. */
export function theListKept(list: ATeamsPart[]): string {
  if (!list.length) return 'I have kept it. Nobody is asked to agree to the direction.';
  const agreed = list.filter((t) => t.approvedAt).length;
  return `I have kept it. ${list.length === 1 ? `${first(list[0].leadName)} is` : `${list.length} people are`} asked to agree to what the direction means for them${agreed ? `, and ${agreed === 1 ? 'one has' : `${agreed} have`} agreed already` : ''}. You can change who must agree at any time by telling me.`;
}

/** The list as kept, as a choice: what a change to it starts from. */
export function theChoiceIn(list: ATeamsPart[]): AChoice {
  return {
    teams: list.filter((t) => t.for === 'team').map((t) => t.team),
    groundIds: list.filter((t) => (t.for ?? 'checkIn') === 'checkIn' && t.groundId).map((t) => t.groundId!),
    userIds: list.filter((t) => t.for === 'person' && t.leadUserId).map((t) => t.leadUserId!),
  };
}

/** Her words left the list as it was: what she reads, said from the list as kept. */
export function theListLeftAsItWas(list: ATeamsPart[]): string {
  return `All right. I have not changed who must agree. ${theListKept(list).replace(/^I have kept it\. /, '')}`;
}

/**
 * HER OWN WORDS READ INTO A CHOICE, BY THE MODEL (code-side words, no stored prompt). "Each department's manager", "the leads of the finance
 * check-ins", "Sipho and Riaan" are read against what exists here by meaning, and only what is listed may be named. She may be changing a list
 * already there (D-07-R11-01: "take me off it and put Lerato back", "everyone already on it stays, I only want Nomvula added"), so the model
 * is handed the list waiting for her yes and the list kept, and gives the whole list as it will be after her words; or that she wants it left
 * as it was (D-07-R11-03: "No. Forget it, leave the list exactly as it was").
 */
const WHO_MUST_AGREE_SYSTEM = 'The person who set their company\'s direction says who must agree to what it means for them. Read what they said against the lists below and give the whole list of who must agree as it will be after what they said. '
  + 'A department, a team, a unit or an area is a team: "each department\'s manager" or "every team head" means every team. A check-in is a regular update somebody runs: "each check-in\'s lead" means every check-in. '
  + 'People named by name are people. A person is on the list once: someone who heads a named team is not named again as a person. '
  + 'Where a list is already there, what they say may change it: someone taken off, someone added or put back, everyone else staying. Then start from the list waiting for their yes if there is one, otherwise the list kept now, and keep everyone they did not take off. Give a wholly new list only when they name one. '
  + 'When they want no change, and the list left as it was, set as_it_was to true. Name only numbers from the lists. When they name nothing you can find, give empty lists.';
const WHO_MUST_AGREE_TOOL = {
  name: 'who_must_agree',
  description: 'The whole list of who must agree after what they said, by their numbers in the lists.',
  input_schema: {
    type: 'object',
    properties: {
      teams: { type: 'array', items: { type: 'integer' }, description: 'The numbers of the teams whose heads must agree.' },
      checkIns: { type: 'array', items: { type: 'integer' }, description: 'The numbers of the check-ins whose leads must agree.' },
      people: { type: 'array', items: { type: 'integer' }, description: 'The numbers of the people named.' },
      as_it_was: { type: 'boolean', description: 'True when they want no change and the list left as it was.' },
    },
    required: ['teams', 'checkIns', 'people', 'as_it_was'],
  },
};

export type WhatSheSaid = { chosen: AChoice } | { asItWas: true }

export async function readWhoMustAgree(engine: { extract: (s: string, h: { role: 'user' | 'assistant'; content: string }[], t: any, o?: any) => Promise<any> }, said: string, choices: TheChoices, already: { kept?: ATeamsPart[]; waiting?: AChoice | null } = {}): Promise<WhatSheSaid | null> {
  const lists = [
    'Teams:', ...choices.teams.map((t, i) => `${i + 1}. ${t.team}${t.headName ? `, headed by ${t.headName}` : ', nobody heads it yet'}`),
    'Check-ins:', ...choices.checkIns.map((g, i) => `${i + 1}. ${g.label}${g.leadName ? `, led by ${g.leadName}` : ''}`),
    'People:', ...choices.people.map((p, i) => `${i + 1}. ${p.name}`),
  ].join('\n');
  const numbered = (c: AChoice) => [
    ...choices.teams.flatMap((t, i) => (c.teams?.includes(t.team) ? [`team ${i + 1} (${t.team}${t.headName ? `, ${t.headName}` : ''})`] : [])),
    ...choices.checkIns.flatMap((g, i) => (c.groundIds?.includes(g.groundId) ? [`check-in ${i + 1} (${g.label}${g.leadName ? `, ${g.leadName}` : ''})`] : [])),
    ...choices.people.flatMap((p, i) => (c.userIds?.includes(p.userId) ? [`person ${i + 1} (${p.name})`] : [])),
  ].join('; ') || 'nobody';
  const before = [
    already.kept ? `The list kept now: ${numbered(theChoiceIn(already.kept))}.` : 'No list is kept yet.',
    already.waiting ? `A changed list said back to them, waiting for their yes: ${numbered(already.waiting)}.` : '',
  ].filter(Boolean).join('\n');
  const raw = await engine.extract(WHO_MUST_AGREE_SYSTEM, [{ role: 'user', content: `${lists}\n\n${before}\n\nWhat they said: ${String(said ?? '').slice(0, 1000)}` }], WHO_MUST_AGREE_TOOL, { fast: true, temperature: 0 }).catch(() => null);
  if (!raw) return null;
  if (raw.as_it_was === true) return { asItWas: true };
  const pick = <T,>(xs: T[], ns: unknown) => (Array.isArray(ns) ? ns : []).filter((n): n is number => Number.isInteger(n) && n >= 1 && n <= xs.length).map((n) => xs[n - 1]);
  const chosen = { teams: pick(choices.teams, raw.teams).map((t) => t.team), groundIds: pick(choices.checkIns, raw.checkIns).map((g) => g.groundId), userIds: pick(choices.people, raw.people).map((p) => p.userId) };
  return chosen.teams.length || chosen.groundIds.length || chosen.userIds.length ? { chosen } : null;
}

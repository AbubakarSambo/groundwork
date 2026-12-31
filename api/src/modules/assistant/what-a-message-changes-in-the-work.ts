import { theyAreGivenTimeAway } from '../suites/time-away-given-by-their-manager';
import { theAccountOf, type TheAccount } from '../account/the-account';
import { thePromisesNow } from '../board/where-each-thing-stands-now';
import { theOrganisationsZone, THE_PRODUCTS_OWN_ZONE } from '../../common/the-organisations-own-day';
import { theDayIn } from '../grounds/when-a-handoff-is-due';
import { theRoundOn } from '../grounds/this-sessions-count';
import { aTimeSaid } from '../conversation/what-was-sent-through-groundwork';
import { withoutBankDetails } from '../documents/bank-details-are-never-kept';
import { sendTheSameDay } from '../engagement/a-risk-told-the-same-day';
import { whoIsAwayOn } from '../suites/who-is-away';
import { theChannel } from './a-check-in-kept-in-the-app-is-not-read-on-whatsapp';
import { aSentence, theMessageOffered, whoTheyCanCarryTo, type APersonToCarryTo, type TheCarryDoors } from './a-message-is-carried';
import { aWordOnTheWork, howTheWorkStands, theWorkAskedFor, type AnAsk, type HowItStands, type WorkAskedFor } from './the-work-asked-for';
import { WHAT_CHANGES_PROMPT, WHAT_CHANGES_PROMPT_KEY, WHAT_CHANGES_SCHEMA } from './what-a-message-changes-in-the-work.prompt';

/**
 * WHAT A MESSAGE CHANGES IN THE WORK (29 December 2026). One reading of a whole message beside the people, the work already asked for and what
 * the person said before, so a leader who thinks out loud gets organised work, and somebody who says how their work is going is heard.
 *
 * Before, each kind of thing had a road of its own or none: a request was a message sent and forgotten, "forget the exemption" was a message to
 * nobody, a rule or an idea was answered as if it were a question, and news from somebody with no check-in running was told that nobody was asking.
 * The model reads what is meant. What it lists is done by the code here, under four fixed rules: nothing goes to anybody before a yes, only the
 * person who asked for work, or who its doer reports to, changes or stops it, nobody who is away is written to, and time away is given only by somebody they report to.
 */
export const THEIRS = 'THEIRS';
export const OVERTAKEN = 'OLD';

const DAY = 86_400_000;
const dayOf = (v: unknown): Date | null => (typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(v)) ? new Date(`${v}T00:00:00.000Z`) : null);
const line = (t: unknown) => withoutBankDetails(String(t ?? '')).replace(/\s+/g, ' ').trim();
const at = <T>(xs: T[], n: unknown): T | null => (Number.isInteger(n) && (n as number) >= 1 && (n as number) <= xs.length ? xs[(n as number) - 1] : null);
const listed = (xs: string[]) => (xs.length <= 1 ? xs.join('') : `${xs.slice(0, -1).join(', ')} and ${xs[xs.length - 1]}`);
const daySaid = (d: Date) => d.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' });

/**
 * What this road last said asked them something of its own ("Who would you like to cover the urgent work?"), beside whether to send what it wrote.
 * What they say next is then read here first: "Yes, Grace can cover" had been taken for somebody to approve in the speaker's place.
 */
export const itAskedThemSomething = (last: { lane?: string | null; content?: string | null } | null | undefined): boolean =>
  last?.lane === 'a_message_carried' && String(last.content ?? '').replace(/Shall I send (?:it|these)\?/g, '').includes('?');

/** `asksTheRecord`: of the parts left, those the whole message shows to be questions of the record, so they are never read again on their own. */
export interface WhatItChanged { said: string; left: string[]; asksTheRecord: string[] }

export async function whatAMessageChanges(doors: TheCarryDoors, a: {
  organizationId: string; userId: string; message: string; parts?: string[]; now: Date;
  /** Said in a check-in, which answers it itself: only what it says about work they were asked to do is taken from it. */
  heardInACheckIn?: boolean;
}): Promise<WhatItChanged | null> {
  const { prisma, engine } = doors;
  const message = String(a.message ?? '').trim();
  if (!message || typeof engine?.extract !== 'function') return null;
  const me: any = await Promise.resolve(prisma.person?.findFirst?.({ where: { organizationId: a.organizationId, linkedUserId: a.userId, active: true }, select: { externalId: true, displayName: true, givenName: true, managerExternalId: true } })).catch(() => null);
  if (!me?.externalId) return null;
  const { people } = await whoTheyCanCarryTo(prisma, a.organizationId, a.userId);
  const roster: any[] = (await Promise.resolve(prisma.person.findMany({ where: { organizationId: a.organizationId, active: true }, select: { externalId: true, linkedUserId: true, email: true, displayName: true, title: true, managerExternalId: true } })).catch(() => [])) ?? [];
  const entryOf = (p: APersonToCarryTo) => roster.find((r) => (!!p.userId && r.linkedUserId === p.userId) || (!!p.email && r.email?.toLowerCase() === p.email.toLowerCase()));
  /* What they do, as they gave it when they joined (User.jobTitle, which is what every page shows), or as the roster has it. */
  const jobs: any[] = (await Promise.resolve(prisma.user?.findMany?.({ where: { id: { in: people.map((p) => p.userId).filter(Boolean) } }, select: { id: true, jobTitle: true } })).catch(() => [])) ?? [];
  const jobOf = (p: APersonToCarryTo): string => String(jobs.find((u) => u.id === p.userId)?.jobTitle || entryOf(p)?.title || '').trim();
  const nameOf = (externalId: string) => roster.find((r) => r.externalId === externalId)?.displayName ?? 'somebody';
  const firstOf = (externalId: string) => nameOf(externalId).split(/\s+/)[0];
  const reportsToMe = (p: APersonToCarryTo) => entryOf(p)?.managerExternalId === me.externalId;
  const work = await theWorkAskedFor(prisma, a.organizationId, { of: me.externalId, doers: a.heardInACheckIn ? [] : people.filter(reportsToMe).map((p) => entryOf(p)?.externalId).filter(Boolean), endedSince: new Date(a.now.getTime() - 7 * 86_400_000) });
  /* Whoever asked for it, or who the person doing it reports to. */
  const mayChange = (w: WorkAskedFor) => w.askedBy === me.externalId || roster.some((r) => r.externalId === w.doer && r.managerExternalId === me.externalId);
  if (a.heardInACheckIn && !work.some((w) => w.doer === me.externalId)) return null;
  if (!work.length && !people.length) return null;
  const away = await whoIsAwayOn(prisma, people.map((p) => p.userId).filter((x): x is string => !!x), a.organizationId, a.now).catch(() => new Map<string, string>());
  const kept: any[] = (await Promise.resolve(prisma.organizationMemory?.findMany?.({ where: { organizationId: a.organizationId, offeredById: a.userId, status: THEIRS }, orderBy: { offeredAt: 'desc' }, take: 30 })).catch(() => [])) ?? [];
  const turns: any[] = (await Promise.resolve(prisma.assistantTurn?.findMany?.({ where: { organizationId: a.organizationId, personExternalId: me.externalId }, orderBy: { createdAt: 'desc' }, take: 6, select: { role: true, content: true } })).catch(() => [])) ?? [];
  /* What the people the speaker manages track and have promised in check-ins the speaker runs, from the one account the board and Ask read, so whose
     work something is, which matter "the containers" are, and what needs cover, is seen wherever it was said. */
  const promised: string[] = [];
  const accounts = new Map<string, Promise<TheAccount | null>>();
  const rounds = new Map<string, Promise<Awaited<ReturnType<typeof theRoundOn>> | null>>();
  const theirs = people.filter((x) => x.userId);
  for (const p of a.heardInACheckIn ? [] : [...theirs.filter(reportsToMe), ...theirs.filter((x) => !reportsToMe(x))].slice(0, 12)) {
    const it: any = await Promise.resolve(prisma.groundParticipant?.findFirst?.({ where: { userId: p.userId, leftAt: null, ground: { organizationId: a.organizationId, initiatorId: a.userId } }, select: { id: true, groundId: true, ground: { select: { label: true } } } })).catch(() => null);
    if (!it) continue;
    /* Whether they have finished the check-in asked of them now, from the one count, so it is never guessed from what they said in it. */
    if (!rounds.has(it.groundId)) rounds.set(it.groundId, theRoundOn(prisma, it.groundId).catch(() => null));
    const round = await rounds.get(it.groundId);
    const now = round?.bySession[round.clock.currentSession];
    if (now?.notYet.includes(it.id)) promised.push(`- ${p.name} has ${now.started.includes(it.id) ? 'started and not finished' : 'not started'} the check-in "${it.ground?.label ?? ''}" asked of them now.`);
    if (!accounts.has(it.groundId)) accounts.set(it.groundId, theAccountOf(prisma, it.groundId, a.now).catch(() => null));
    for (const x of ((await accounts.get(it.groundId))?.items ?? []).filter((x) => x.ownerParticipantId === it.id && !x.isDone).slice(0, 8)) promised.push(`- ${p.name} tracks "${x.name}", which is ${x.standsSaid}.${x.dueSaid ? ` ${x.dueSaid}.` : ''}`);
    for (const c of await thePromisesNow<any>(prisma, { status: 'UNKNOWN', groundId: it.groundId, participantId: it.id } as any, { take: 6 }).catch(() => [])) promised.push(`- ${p.name}: ${c.text}${c.whenSaid ? ` (${c.whenSaid})` : ''}`);
  }
  const zone = (await theOrganisationsZone(prisma, a.organizationId).catch(() => null)) ?? THE_PRODUCTS_OWN_ZONE;
  const today = theDayIn(zone, a.now);
  const parts = a.parts?.length ? a.parts : [message];

  const content = [
    `Now: ${aTimeSaid(a.now, zone)} (${today.toISOString().slice(0, 10)}).`,
    `The speaker: ${me.displayName}${me.managerExternalId ? `, who reports to ${nameOf(me.managerExternalId)}` : ''}.`,
    '', 'The people they can write to through you:',
    ...people.map((p, i) => `${i + 1}. ${p.name}${jobOf(p) ? `, ${jobOf(p)}` : ''}. ${reportsToMe(p) ? 'Reports to the speaker.' : entryOf(p)?.externalId === me.managerExternalId ? 'The speaker reports to them.' : `Reports to ${entryOf(p)?.managerExternalId ? nameOf(entryOf(p).managerExternalId) : 'nobody on the list'}.`}${p.userId && away.has(p.userId) ? ` Away until ${away.get(p.userId)}.` : ''}`),
    '', 'Work asked for through you that is open, or that ended in the last week:',
    ...(work.length ? work.map((w, i) => `${i + 1}. ${w.what} Asked by ${w.askedBy === me.externalId ? 'the speaker' : nameOf(w.askedBy)} of ${w.doer === me.externalId ? 'the speaker' : nameOf(w.doer)} on ${aTimeSaid(w.askedOn, zone)}.${w.dueAt ? ` Due ${w.dueAt.toISOString().slice(0, 10)}.` : w.dueSaid ? ` Due ${w.dueSaid}.` : ''} It is ${howTheWorkStands(w, a.now)}.${mayChange(w) ? ' The speaker may change or stop it.' : ` Only ${nameOf(w.askedBy)} may change or stop it.`}${w.updates.length ? ` Said about it so far: ${w.updates.slice(-4).map((u) => u.says).join(' ')}` : ''}`) : ['None.']),
    ...(promised.length ? ['', 'What these people also have open from their check-ins, which has no number and is changed there:', ...promised] : []),
    '', 'What the speaker told you before that still stands:',
    ...(kept.length ? kept.map((k, i) => `${i + 1}. (${k.kind}) ${k.text}`) : ['Nothing.']),
    ...(turns.length ? ['', 'Said just before, oldest first:', ...turns.reverse().map((t) => `${t.role === 'person' ? 'The speaker' : 'You'}: ${String(t.content).replace(/\s+/g, ' ').slice(0, 500)}`)] : []),
    '', a.heardInACheckIn ? 'They wrote this in their check-in, which answers them itself. List only updates.' : 'Their message, in parts:',
    ...parts.map((p, i) => `${i + 1}. ${p}`),
    ...(parts.length > 1 || parts[0] !== message ? ['', `The whole of it, as they gave it: ${message}`] : []),
  ].join('\n');
  const version = await doors.prompts?.getActive(WHAT_CHANGES_PROMPT_KEY).catch(() => null);
  const read: any = await engine.extract(version?.content ?? WHAT_CHANGES_PROMPT, [{ role: 'user', content }], WHAT_CHANGES_SCHEMA, { fast: true, thinkingBudget: 2048 } as any).catch(() => null);
  if (!read) return null;
  const list = (x: unknown): any[] => (Array.isArray(x) ? x : []);
  const word = (says: string, stands?: HowItStands | null) => ({ on: a.now.toISOString(), by: me.externalId as string, says, ...(stands !== undefined ? { stands } : {}) });
  const said: string[] = [];

  /* What they say about work they were asked to do, or asked for. The person who asked is told now only what they need now; the rest they read when they ask. */
  const news = new Map<string, SomeNews[]>();
  for (const u of list(read.updates)) {
    const w = at(work, u?.work);
    const says = line(u?.says);
    if (!w || !says || (w.doer !== me.externalId && w.askedBy !== me.externalId)) continue;
    const stands = (WHAT_CHANGES_SCHEMA.input_schema.properties.updates as any).items.properties.stands.enum.includes(u.stands) ? (u.stands as HowItStands) : undefined;
    const done = stands === 'said_done';
    const over = done || stands === 'checked';
    await aWordOnTheWork(prisma, w, word(says, stands), { ...(over && !w.every ? { state: 'KEPT' as const } : {}), ...(u.waiting_on !== undefined ? { waitingOn: line(u.waiting_on) || null } : {}) });
    /* What is asked every day reaches them once, together, at the end of the day (the-work-is-followed-up.ts), unless it is stuck. */
    if (u.tell_asker === true && w.askedBy !== me.externalId && (!w.every || stands === 'stuck')) news.set(w.askedBy, [...(news.get(w.askedBy) ?? []), { w, says, done }]);
  }
  for (const [askedBy, about] of news) await theAskerIsTold(doors, a.organizationId, askedBy, about);
  if (a.heardInACheckIn) return null;

  /* What they stop, hold, take up again or move. Where somebody else had asked for it, they are told, because they are waiting for it. */
  const changedFor = new Map<string, SomeNews[]>();
  for (const c of list(read.changes)) {
    const w = at(work, c?.work);
    if (!w) continue;
    if (!mayChange(w)) { said.push(`${firstOf(w.askedBy)} asked ${w.doer === me.externalId ? 'you' : firstOf(w.doer)} for that work, so only ${firstOf(w.askedBy)} can change it, and I have left it as it is.`); continue; }
    const why = line(c.why);
    const moved = dayOf(c.due) ? daySaid(dayOf(c.due)!) : line(c.due_said);
    const did = c.does === 'stop' ? 'stopped this work' : c.does === 'hold' ? 'set this aside for now' : c.does === 'resume' ? 'asked for this to carry on' : c.does === 'move' && moved ? `moved this to ${moved}` : null;
    if (!did) continue;
    const says = `${firstOf(me.externalId)} ${did}.`;
    await aWordOnTheWork(prisma, w, { ...word(says, c.does === 'hold' ? 'on_hold' : c.does === 'resume' ? 'in_hand' : undefined), ...(why ? { why } : {}) },
      c.does === 'stop' ? { state: 'DROPPED' } : c.does === 'resume' ? { state: 'OPEN' } : c.does === 'move' ? { dueAt: dayOf(c.due), dueSaid: line(c.due_said) || null } : {});
    /* The change and never the reason: why is the speaker's to tell. */
    if (w.askedBy !== me.externalId) changedFor.set(w.askedBy, [...(changedFor.get(w.askedBy) ?? []), { w, says, done: false }]);
  }
  for (const [askedBy, about] of changedFor) {
    if (await theAskerIsTold(doors, a.organizationId, askedBy, about)) said.push(`${firstOf(askedBy)} had asked for ${about.length === 1 ? 'that' : 'some of that'}, so I have let ${firstOf(askedBy)} know.`);
  }

  /* What is worth keeping, as what it is, and theirs alone. */
  for (const k of list(read.keep)) {
    const says = line(k?.says);
    if (!says) continue;
    const overtaken = list(k.replaces).map((n) => at(kept, n)?.id).filter(Boolean);
    if (overtaken.length) await prisma.organizationMemory.updateMany({ where: { id: { in: overtaken } }, data: { status: OVERTAKEN } });
    await prisma.organizationMemory.create({ data: { organizationId: a.organizationId, kind: String(k.kind).slice(0, 16), text: says, status: THEIRS, offeredById: a.userId, keptById: a.userId, keptAt: a.now, offeredAt: a.now, sourceLine: `Said on ${aTimeSaid(a.now, zone)}` } });
  }

  /* Time away, given by somebody they report to. It is approved leave, so every reminder and check-in that asks who is away leaves them alone. */
  const gone = at(people, read.away?.person);
  if (gone?.userId && reportsToMe(gone)) {
    const cover = at(people, read.away.cover);
    const { until, isNew } = await theyAreGivenTimeAway(prisma, { organizationId: a.organizationId, userId: gone.userId, by: a.userId, from: dayOf(read.away.from) ?? today, until: dayOf(read.away.until), standInUserId: cover?.userId ?? null, now: a.now });
    away.set(gone.userId, until.toISOString().slice(0, 10));
    if (isNew) said.push(`${gone.first} is marked as away until ${daySaid(until)}${dayOf(read.away.until) ? '' : ', which you can change'}. I will not write to them, and their reminders and check-ins stop until then.`);
  }

  /* What others need to be told or asked, waiting for one yes. */
  const offered: string[] = [];
  const notWritten: string[] = [];
  const messages = list(read.messages).map((m) => ({ m, to: at(people, m?.to), words: line(m?.words) })).filter((x) => x.to && x.words);
  for (const { m, to, words } of messages) {
    /* The person who asked has just been told this, so it is not offered to them a second time. */
    if (news.has(entryOf(to!)?.externalId)) continue;
    if (to!.userId && away.has(to!.userId)) { notWritten.push(to!.first); continue; }
    const asks: AnAsk[] = list(m.asks).map((x) => ({ what: line(x?.what), due: dayOf(x?.due), dueSaid: line(x?.due_said) || null, every: reportsToMe(to!) && (x?.every === 'weekday' || x?.every === 'week') ? x.every : null })).filter((x) => x.what);
    const works = list(m.works).map((n) => at(work, n)).filter((w): w is WorkAskedFor => !!w && w.askedBy === me.externalId).map((w) => w.id);
    offered.push(await theMessageOffered(doors, { organizationId: a.organizationId, userId: a.userId, from: String(me.givenName || me.displayName).split(/\s+/)[0], to: to!, words, title: message, now: a.now, channel: theChannel(), asks, works }));
  }
  if (notWritten.length) said.push(`${listed(notWritten)} ${notWritten.length === 1 ? 'is' : 'are'} away, so I have not written to them.`);
  const wait = offered.length > 1 ? 'Shall I send these?' : offered.length ? 'Shall I send it?' : '';

  const covers = new Set(list(read.covers).filter((n) => at(parts, n)));
  const left = parts.filter((_, i) => !covers.has(i + 1));
  const asksTheRecord = list(read.asks_the_record).map((n) => at(parts, n)).filter((p): p is string => !!p && left.includes(p));
  const did = offered.length || said.length || list(read.updates).length || list(read.changes).length || list(read.keep).length || read.away?.person;
  if (!covers.size && !did) return null;
  /* One question once: where the reply already asks it, it is not asked again under it. */
  const question = String(read.reply ?? '').includes('?') ? '' : line(read.question);
  /* Where nothing in it is this road's to answer, the road that answers it speaks, and only what was done here is added. */
  const whole = [covers.size ? String(read.reply ?? '').trim() : '', ...said, ...offered, [question, wait].filter(Boolean).join(' ')].filter(Boolean).join('\n\n');
  return whole || left.length ? { said: withoutBankDetails(whole), left, asksTheRecord } : null;
}

interface SomeNews { w: WorkAskedFor; says: string; done: boolean }

/** The person who asked for the work is told what they need to know now, in one message whatever it is about, on the channel they use. */
async function theAskerIsTold(doors: TheCarryDoors, organizationId: string, askedBy: string, about: SomeNews[]): Promise<boolean> {
  const p: any = await Promise.resolve(doors.prisma.person?.findFirst?.({ where: { organizationId, externalId: askedBy, active: true }, select: { displayName: true, givenName: true, email: true, phone: true, linkedUserId: true } })).catch(() => null);
  if (!p) return false;
  const user: any = p.linkedUserId ? await Promise.resolve(doors.prisma.user?.findUnique?.({ where: { id: p.linkedUserId }, select: { phoneNumber: true, email: true } })).catch(() => null) : null;
  const asked = about.map((x) => aSentence(x.w.what));
  const says = [...new Set(about.map((x) => x.says))];
  const text = [
    `${String(p.givenName || p.displayName).split(/\s+/)[0]}, here is news on what you asked for.`,
    ...(says.length === 1 ? [asked.join('\n'), says[0]] : about.map((x, i) => `${asked[i]}\n${x.says}`)),
    ...(about.some((x) => x.done) ? ['I have not seen anything yet that shows it, beyond what they told me.'] : []),
  ].join('\n\n');
  const how = await sendTheSameDay(doors.send, { organizationId, phone: p.phone ?? user?.phoneNumber ?? null, email: p.email ?? user?.email ?? null, text, subject: 'News on something you asked for', link: null, linkLabel: null, kind: 'carried', mayGoToAPhone: true, emailWhenThePhoneHoldsIt: true, oneMessageKey: `work:${about.map((x) => `${x.w.id}:${x.w.updates.length}`).join(',')}` }).catch(() => undefined);
  return !!how?.went;
}

const KEPT_AS: Record<string, string> = {
  decision: 'Decided', rule: 'How you want things done', idea: 'An idea you have not decided, told to nobody', worry: 'A worry you told me, told to nobody', promise: 'To be done later',
};

/** What this person told Groundwork that is theirs, each said as what it is, for the one road that answers a question from the record. */
export async function whatTheyToldMe(prisma: any, a: { organizationId: string; userId: string }): Promise<string | null> {
  const rows: any[] = (await Promise.resolve(prisma.organizationMemory?.findMany?.({ where: { organizationId: a.organizationId, offeredById: a.userId, status: { in: [THEIRS, OVERTAKEN] } }, orderBy: { offeredAt: 'asc' }, take: 80 })).catch(() => [])) ?? [];
  if (!rows.length) return null;
  return ['WHAT YOU TOLD ME, which only you read. These are your own words, so when you ask who said one of them, the answer is that you told me, on the day given, and that nobody else has read it. An idea or a worry is never said as something decided:', ...rows.map((r) => `- ${KEPT_AS[r.kind] ?? 'Said'}: ${r.text} ${r.sourceLine}.${r.status === OVERTAKEN ? ' You changed this later, so it no longer stands.' : ''}`)].join('\n');
}

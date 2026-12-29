import type { PrismaService } from '../prisma/prisma.service';
import { theOrganisationsZone, THE_PRODUCTS_OWN_ZONE } from '../../common/the-organisations-own-day';
import { aTimeSaid } from '../conversation/what-was-sent-through-groundwork';
import { whoIsAwayOn } from '../suites/who-is-away';
import { withoutBankDetails } from '../documents/bank-details-are-never-kept';
import { addACommitment } from './a-commitment-has-one-writer';

/**
 * WORK ONE PERSON ASKED ANOTHER TO DO, KEPT UNTIL IT IS DONE (29 December 2026).
 *
 * A request passed on was finished the moment it was sent. Nothing held it afterwards: Halima's "find out why the exemption is late" went to
 * Tomas, and when he wrote back that the ministry wanted a drawing he was told nobody was asking about it. The message is the message; the work
 * is this. It is a Commitment like any other, on the list of the person doing it, with who asked for it and every word said about it since, so
 * their list, the reminders, the answer to "what have I asked people to do" and the account of a week all read one row.
 */
export type HowItStands = 'in_hand' | 'stuck' | 'on_hold' | 'said_done' | 'checked';
export const HOW_IT_STANDS: HowItStands[] = ['in_hand', 'stuck', 'on_hold', 'said_done', 'checked'];

/** `why` is the reason whoever changed it gave, which only they read: it is theirs to tell ("Tomas has had a loss"). */
export interface AWordOnIt { on: string; by: string; says: string; stands?: HowItStands | null; why?: string }

/** `every`: asked again each working day, or each week, by the person's own manager, until they stop it or set it aside. */
export type HowOften = 'weekday' | 'week';

export interface AnAsk { what: string; due: Date | null; dueSaid: string | null; every?: HowOften | null }

export interface WorkAskedFor {
  id: string; doer: string; askedBy: string; what: string; dueAt: Date | null; dueSaid: string | null;
  state: 'OPEN' | 'KEPT' | 'SLIPPED' | 'DROPPED'; stands: HowItStands | null; waitingOn: string | null; updates: AWordOnIt[]; askedOn: Date; lastFollowedUpAt: Date | null; every: HowOften | null;
}

export const ASKED = 'asked';

const clean = (t: unknown, most = 1500) => withoutBankDetails(String(t ?? '')).replace(/[ \t]+/g, ' ').trim().slice(0, most);

function asWork(r: any): WorkAskedFor {
  return {
    id: r.id, doer: r.personExternalId, askedBy: r.askedByExternalId, what: r.text, dueAt: r.dueAt ?? null, dueSaid: r.dueSaid ?? null, state: r.state,
    stands: r.stands ?? null, waitingOn: r.waitingOn ?? null, updates: Array.isArray(r.updates) ? r.updates : [], askedOn: new Date(r.statedAt), lastFollowedUpAt: r.lastFollowedUpAt ?? null, every: r.askedEvery ?? null,
  };
}

/** The work asked for in an organisation, oldest first: what one person asked for or was asked to do, and what these people were asked by anybody. */
export async function theWorkAskedFor(prisma: PrismaService, organizationId: string, where: { of?: string; doers?: string[]; openOnly?: boolean; endedSince?: Date }): Promise<WorkAskedFor[]> {
  const table = (prisma as any).commitment;
  const and = where.openOnly ? { state: 'OPEN' } : where.endedSince ? { OR: [{ state: 'OPEN' }, { resolvedAt: { gte: where.endedSince } }] } : {};
  const read = async (whose: Record<string, unknown>): Promise<any[]> => (await Promise.resolve(table?.findMany?.({ where: { organizationId, askedByExternalId: { not: null }, ...whose, ...and }, orderBy: { statedAt: 'asc' }, take: 200 })).catch(() => [])) ?? [];
  if (!where.of) return (await read(where.doers ? { personExternalId: { in: where.doers } } : {})).filter((r) => r?.askedByExternalId).map(asWork);
  /* Their own work, and somebody else's only where they are the one who asked for it: with nothing asked for, nobody else's rows are read at all. */
  const theyAsk = await Promise.resolve(table?.findFirst?.({ where: { organizationId, askedByExternalId: where.of }, select: { id: true } })).catch(() => null);
  const found = [...(await read({ personExternalId: where.of })), ...(theyAsk ? await read({ askedByExternalId: where.of }) : []), ...(where.doers?.length ? await read({ personExternalId: { in: where.doers } }) : [])];
  const rows = [...new Map(found.map((r) => [r.id, r])).values()].sort((x, y) => new Date(x.statedAt).getTime() - new Date(y.statedAt).getTime());
  return rows.filter((r) => r?.askedByExternalId).map(asWork);
}

/** Work somebody was asked to do, put on their list once the message asking for it has gone. */
export async function workIsAskedFor(prisma: PrismaService, a: { organizationId: string; askedBy: string; doer: string; asks: AnAsk[]; on: Date }): Promise<void> {
  for (const x of a.asks) {
    const what = clean(x.what, 500);
    if (!what) continue;
    await addACommitment(prisma, { organizationId: a.organizationId, personExternalId: a.doer, askedByExternalId: a.askedBy, text: what, dueSaid: x.dueSaid, dueAt: x.due, source: ASKED, statedAt: a.on, askedEvery: x.every ?? null });
  }
}

/** One word on a piece of work: what was said, by whom, and how it stands because of it. The words are added, never written over. */
export async function aWordOnTheWork(prisma: PrismaService, w: Pick<WorkAskedFor, 'id'>, word: AWordOnIt, change: { state?: WorkAskedFor['state']; waitingOn?: string | null; dueAt?: Date | null; dueSaid?: string | null; doer?: string; what?: string } = {}): Promise<void> {
  const row: any = await prisma.commitment.findUnique({ where: { id: w.id } });
  if (!row) return;
  const ends = change.state && change.state !== 'OPEN';
  await prisma.commitment.update({
    where: { id: w.id },
    data: {
      updates: [...(Array.isArray(row.updates) ? row.updates : []), { ...word, says: clean(word.says), ...(word.why ? { why: clean(word.why) } : {}) }] as any,
      ...(word.stands !== undefined ? { stands: word.stands } : {}),
      ...(change.state ? { state: change.state, resolvedAt: ends ? new Date(word.on) : null } : {}),
      ...(change.waitingOn !== undefined ? { waitingOn: change.waitingOn } : {}),
      ...(change.dueAt !== undefined ? { dueAt: change.dueAt, dueSaid: change.dueSaid ?? null } : {}),
      ...(change.doer ? { personExternalId: change.doer } : {}),
      ...(change.what ? { text: clean(change.what, 500) } : {}),
    } as any,
  });
}

const STANDS_SAID: Record<HowItStands, string> = {
  in_hand: 'being worked on', stuck: 'stuck', on_hold: 'on hold, so nobody is asked about it', said_done: 'done by their word only, with nothing seen that shows it', checked: 'done, and what they sent was read against what was asked for',
};

/** How one piece of work stands, in words a reader of the record is given. */
export function howTheWorkStands(w: WorkAskedFor, now: Date): string {
  if (w.state === 'DROPPED') return 'stopped, which is not a failure';
  if (w.state === 'KEPT') return STANDS_SAID[w.stands === 'checked' ? 'checked' : 'said_done'];
  const late = w.dueAt && w.stands !== 'on_hold' && w.dueAt.toISOString().slice(0, 10) < now.toISOString().slice(0, 10) ? ', and its day has passed' : '';
  return `${w.stands ? STANDS_SAID[w.stands] : 'open, and nothing has been said about it yet'}${w.waitingOn ? `, waiting on ${w.waitingOn}` : ''}${late}`;
}

/** Everything about the work this person asked for or was asked to do, for the one road that answers a question from the record. */
export async function theWorkAskedForInWords(prisma: PrismaService, a: { organizationId: string; who: string; now: Date; /** Only what this one person asked them for. */ askedBy?: string }): Promise<string | null> {
  const since = new Date(a.now.getTime() - 100 * 86_400_000);
  const all = (await theWorkAskedFor(prisma, a.organizationId, { of: a.who, endedSince: since })).filter((w) => !a.askedBy || (w.askedBy === a.askedBy && w.doer === a.who));
  if (!all.length) return null;
  const zone = (await theOrganisationsZone(prisma as any, a.organizationId).catch(() => null)) ?? THE_PRODUCTS_OWN_ZONE;
  const ids = [...new Set(all.flatMap((w) => [w.doer, w.askedBy, ...w.updates.map((u) => u.by)]))];
  const people: any[] = (await prisma.person.findMany({ where: { organizationId: a.organizationId, externalId: { in: ids } }, select: { externalId: true, displayName: true, linkedUserId: true } }).catch(() => [])) ?? [];
  const away = await whoIsAwayOn(prisma, people.map((p) => p.linkedUserId).filter(Boolean), a.organizationId, a.now).catch(() => new Map<string, string>());
  const nameOf = (id: string) => (id === a.who ? 'you' : id === 'groundwork' ? 'Groundwork' : people.find((p) => p.externalId === id)?.displayName ?? 'somebody');
  const line = (w: WorkAskedFor) => {
    const until = away.get(people.find((p) => p.externalId === w.doer)?.linkedUserId);
    return [
      `- ${w.what} Asked by ${nameOf(w.askedBy)} of ${nameOf(w.doer)} at ${aTimeSaid(w.askedOn, zone)}. ${w.dueAt || w.dueSaid ? `Due ${w.dueAt ? w.dueAt.toISOString().slice(0, 10) : w.dueSaid}.` : w.every ? `It is asked every ${w.every === 'week' ? 'week' : 'working day'}.` : 'No day was given for it.'} It is ${howTheWorkStands(w, a.now)}.${until && w.state === 'OPEN' && w.doer !== a.who ? ` ${nameOf(w.doer)} is away until ${until}.` : ''}`,
      ...w.updates.map((u) => `    ${nameOf(u.by)}, ${aTimeSaid(new Date(u.on), zone)}: ${u.says}${u.why && u.by === a.who ? ` ${u.why}` : ''}`),
    ].join('\n');
  };
  const mine = all.filter((w) => w.askedBy === a.who);
  const theirs = all.filter((w) => w.doer === a.who && w.askedBy !== a.who);
  return [
    ...(mine.length ? ['WHAT YOU ASKED PEOPLE TO DO, each with how it stands now and everything said about it since, in order. What somebody says they did is their word. It was received, confirmed or approved only where a line says who received, confirmed or approved it:', ...mine.map(line)] : []),
    ...(theirs.length ? ['WHAT YOU WERE ASKED TO DO, by whom, and how it stands now:', ...theirs.map(line)] : []),
  ].join('\n');
}

/**
 * WHAT SOMEBODY'S LEAVE TOUCHES (29 December 2026). "Who is going on leave, and will anything important be affected?" was answered with the days and
 * nothing about the work. Said from what this reader asked for themselves, and only for the people the answer about leave already names to them.
 */
export async function whatTheirLeaveTouches(prisma: PrismaService, a: { organizationId: string; userId: string; off: { name: string; startsOn: string; endsOn: string }[]; day: (d: Date) => string }): Promise<string> {
  const people: any[] = (await Promise.resolve(prisma.person?.findMany?.({ where: { organizationId: a.organizationId, active: true }, select: { externalId: true, linkedUserId: true, displayName: true, givenName: true } })).catch(() => [])) ?? [];
  const me = people.find((p) => p.linkedUserId === a.userId);
  if (!me || !a.off.length) return '';
  const work = (await theWorkAskedFor(prisma, a.organizationId, { of: me.externalId, openOnly: true })).filter((w) => w.askedBy === me.externalId && w.doer !== me.externalId && w.stands !== 'on_hold' && !w.every);
  const lines: string[] = [];
  for (const p of people) {
    /* A first name two people share is nobody's in particular. */
    const theirs = a.off.filter((o) => people.filter((x) => o.name === x.displayName || o.name === x.givenName).length === 1 && (o.name === p.displayName || o.name === p.givenName));
    if (!theirs.length || p === me) continue;
    const back = theirs.map((o) => o.endsOn).sort().pop()!;
    const open = work.filter((w) => w.doer === p.externalId && (!w.dueAt || w.dueAt.toISOString().slice(0, 10) <= back)).sort((x, y) => (x.dueAt?.getTime() ?? Infinity) - (y.dueAt?.getTime() ?? Infinity));
    for (const w of open.slice(0, 3)) lines.push(`${lines.length ? '' : 'Some of what you asked for is still open with them. '}${p.givenName || p.displayName} has this${w.dueAt ? `, due on ${a.day(w.dueAt)}` : ', with no day set'}. ${/[.!?]$/.test(w.what.trim()) ? w.what.trim() : `${w.what.trim()}.`}`);
  }
  return lines.join('\n');
}

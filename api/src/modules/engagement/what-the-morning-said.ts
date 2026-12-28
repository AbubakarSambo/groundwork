import { KEY } from './a-message-sent-once';
import { theAccountAndItsFiller, type APart } from '../account/the-facts-said';
import { theAccountOf, type TheAccount } from '../account/the-account';
import { howAnItemStands } from '../account/the-record-changed';
import { theRisksAsThisReaderReadsThem } from '../board/the-risk-writer';

/**
 * WHAT THE LEAD WAS TOLD, SO A MORNING GOES ONLY FOR WHAT IS NEW (release test, 22 November 2026, bug 34; the Busara run, B2.3).
 *
 * The morning was built each day from what is open now, so Wairimu read the same words four mornings running. It then left out a line said
 * word for word the day before; but a risk is written again each day in other words, so Jabari was told five days in a row that one proposal
 * was due on Monday 11 October. What was told is now kept by the thing and how it stood on the record, never by the words, and for as long as
 * it is open. A thing is said when it was never told, when it changed on the record since, on the day it is due, and once when that day has
 * passed. The rest is said in one sentence beside something new, so nothing is hidden, and is never a reason to write.
 */
const asSaid = (t: string) => String(t ?? '').toLowerCase().replace(/\s+/g, ' ').replace(/[.!?\s]+$/, '').trim();

/** The day's key for the direct morning, once a lead and a day. */
export const theDirectMorningsKey = (userId: string, day: string) => `direct-morning.${userId}.${day}`;

/**
 * THE LAST MORNING THAT WENT, from its own record of that day: the newest one up to today (or before it), not the calendar day before (the
 * recording: Monday's morning was read against Sunday, when nothing goes, so Friday's three things went again). Only a morning that
 * went keeps what it said (rememberWhatTheMorningSaid); a weighed day keeps nothing.
 */
async function theLastMorningThatWent(prisma: any, userId: string, today: string, todayToo: boolean): Promise<{ day: string; value: any } | null> {
  const prefix = KEY(theDirectMorningsKey(userId, ''));
  const upTo = KEY(theDirectMorningsKey(userId, today));
  const rows: any[] = (await Promise.resolve(prisma?.platformSetting?.findMany?.({
    where: { key: { startsWith: prefix, ...(todayToo ? { lte: upTo } : { lt: upTo }) } }, orderBy: { key: 'desc' }, take: 30,
  })).catch(() => [])) ?? [];
  const row = rows.find((r) => Array.isArray(r?.value?.said));
  return row ? { day: String(row.key).slice(prefix.length), value: row.value } : null;
}

/** One thing a morning may tell. */
export interface AThingToTell {
  /** The check-in whose record holds it. */
  groundId?: string | null;
  /** What it is: the ids of its records on the check-in's account ("risk:<item>" for a risk on an item, "person:<participant>" for somebody), or a name of its own. */
  is: string[];
  /** How it stands, where the account does not hold that. */
  stands?: string;
  /** The day that matters, where its record has no due day of its own. */
  dueOn?: string | null;
  /** Its words: what it is, only where nothing on the record names it. */
  text: string;
}

const asADay = (d: unknown): string | null => (d ? (d instanceof Date ? d.toISOString() : String(d)).slice(0, 10) : null);

/** How one record stands today: what is on it, and whether its day is still to come, is today, or has passed. */
function howItStands(a: TheAccount | null, id: string, t: AThingToTell, today: string): string {
  const bare = id.slice(id.indexOf(':') + 1);
  const item = a?.items.find((i) => i.id === bare);
  const wait = a?.waits.find((w) => w.id === bare);
  const promise = a?.promises.find((p) => p.id === bare);
  const person = id.startsWith('person:') ? a?.people.find((p) => p.participantId === bare) : null;
  const day = item?.due?.day ?? asADay(wait?.dueOn) ?? t.dueOn ?? null;
  return [
    item ? howAnItemStands(item, a!.wall.theLeadsParticipantId) : null,
    wait ? `${wait.open}` : null, promise?.status ?? null,
    person ? [person.checkIns.missed, person.promises.late.length, person.promises.notDone.length].join(',') : null,
    t.stands ?? null, day ? (day > today ? 'to come' : day === today ? 'today' : 'passed') : null,
  ].map((x) => x ?? '').join('|');
}

/** Something no morning has had to say for this long is over: if it comes back, it is new. */
const FORGOTTEN_AFTER_DAYS = 7;

/**
 * What of these the lead has not been told, or was told of when it stood otherwise. `keep` writes them all down as told, as they stand
 * now: once the message has gone, or on a morning with nothing new in it.
 */
export async function whatIsNewToTell(prisma: any, userId: string, things: readonly AThingToTell[], today: string, now: Date = new Date()): Promise<{ isNew: (t: AThingToTell) => boolean; keep: () => Promise<void> }> {
  const key = KEY(`told-to.${userId}`);
  const row = await Promise.resolve(prisma?.platformSetting?.findUnique?.({ where: { key } })).catch(() => null);
  const since = new Date(new Date(`${today}T12:00:00Z`).getTime() - FORGOTTEN_AFTER_DAYS * 86_400_000).toISOString().slice(0, 10);
  const told = Object.fromEntries(Object.entries(((row as any)?.value?.things ?? {}) as Record<string, { stood: string; on: string }>).filter(([, v]) => v.on >= since));
  const accounts = new Map<string, TheAccount | null>();
  for (const g of new Set(things.map((t) => t.groundId).filter((g): g is string => !!g))) accounts.set(g, await theAccountOf(prisma, g, now).catch(() => null));
  const each = (t: AThingToTell): [string, string][] => (t.is.length ? t.is : [asSaid(t.text)]).map((id) => [id, howItStands(accounts.get(t.groundId ?? '') ?? null, id, t, today)]);
  return {
    isNew: (t) => each(t).some(([id, stands]) => told[id]?.stood !== stands),
    keep: async () => {
      const kept = Object.fromEntries([...Object.entries(told), ...things.flatMap(each).map(([id, stood]) => [id, { stood, on: today }])]);
      const value = { at: now.toISOString(), things: kept };
      await Promise.resolve(row ? prisma?.platformSetting?.update?.({ where: { key }, data: { value, updatedBy: 'engagement' } }) : prisma?.platformSetting?.create?.({ data: { key, value, updatedBy: 'engagement' } })).catch(() => undefined);
    },
  };
}

/**
 * A NUMBERED THING, AS THE MORNING KEEPS IT (one-source plan, step 4, part 3): its number, its check-in, and the item or the wait it is
 * about, and the words she read, which say what the number is and never where it stands now: those were what stood when it went (the 21
 * December demo run, F5.E5: "has not arrived", a minute after the ministry had replied), so where it stands is said from the account when she
 * asks. A risk keeps that it is one (`risk`). Fatima's number 2 was "Demurrage on the two containers at Apapa Port starts on Friday 8
 * January", the risk on the spare parts IDEC; once the IDEC was said done that risk was no longer served, and Ask read her number 2 as the
 * IDEC (recordings 9 and 10, F4.E4). A thing the account holds no record of keeps only its words.
 */
export interface ANumberedThing { n: number; groundId: string; item?: string; wait?: string; risk?: true; words?: string }

/** A morning line's ref ("risk-<item>", "bill-<item>", "wait-<wait>") as the thing it numbers. */
export function aNumberedThing(n: number, groundId: string, ref: string | null | undefined, words: string): ANumberedThing {
  const m = /^(risk|item|bill|wait)-(.+)$/.exec(String(ref ?? ''));
  if (!m) return { n, groundId, words };
  return m[1] === 'wait' ? { n, groundId, wait: m[2], words } : { n, groundId, item: m[2], ...(m[1] === 'risk' ? { risk: true as const } : {}), words };
}

/**
 * Kept on the morning's own record of the day, beside what became of it. `numbered` is the things it numbered, in order (the 19 December
 * demo recording, issue 8): a reply with a number is read against them (theNumberedThingsSheWasSent).
 */
export async function rememberWhatTheMorningSaid(prisma: any, onceKey: string, lines: string[], numbered?: readonly ANumberedThing[]): Promise<void> {
  const key = KEY(onceKey);
  try {
    const row = await prisma.platformSetting.findUnique({ where: { key } });
    const value = { ...((row?.value as object) ?? { at: new Date().toISOString() }), said: lines.map(asSaid), ...(numbered?.length ? { numbered, sentAt: new Date().toISOString() } : {}) };
    if (row) await prisma.platformSetting.update({ where: { key }, data: { value, updatedBy: 'engagement' } });
    else await prisma.platformSetting.create({ data: { key, value, updatedBy: 'engagement' } });
  } catch { /* best effort: a morning that cannot remember says everything tomorrow, as before */ }
}

/**
 * "One thing from before is still open, and your board has it. The memo on the sugar bill is due on Friday 8 January.": how many, and what
 * each one is in its short form (its own `short`, else its first sentence). The count alone left Fatima asking which thing (the 21 December
 * demo run, F4.E4).
 */
export function stillOpenFromBefore(lines: readonly { text: string; short?: string }[], inWords: (n: number) => string): string | null {
  const n = lines.length;
  if (n <= 0) return null;
  const said = inWords(n);
  const what = lines.map((l) => {
    const one = String(l.short ?? '').trim() || String(l.text ?? '').trim().split(/(?<=[.!?])\s+/)[0];
    return /[.!?]$/.test(one) ? one : `${one}.`;
  });
  return [`${said.charAt(0).toUpperCase()}${said.slice(1)} ${n === 1 ? 'thing' : 'things'} from before ${n === 1 ? 'is' : 'are'} still open, and your board has ${n === 1 ? 'it' : 'them all'}.`, ...what].join(' ');
}

/**
 * THE NUMBERED THINGS HER LATEST MORNING SENT HER, today's or the last one that went before it (Friday's, on a Monday), from the morning's
 * own record: the one list a reply like "tell me more about number 2" points at, and when it was sent. A list kept before numbers kept their
 * record is read as its words. Null when her latest morning numbered nothing.
 */
export async function theNumberedThingsSheWasSent(prisma: any, userId: string, today: string): Promise<{ day: string; numbered: ANumberedThing[]; sentAt: string | null } | null> {
  const last = await theLastMorningThatWent(prisma, userId, today, true);
  const kept = last?.value?.numbered;
  if (!last || !Array.isArray(kept) || !kept.length) return null;
  const numbered = kept.map((x: any, i: number): ANumberedThing => (typeof x === 'string' ? { n: i + 1, groundId: '', words: x } : x));
  return { day: last.day, numbered, sentAt: typeof last.value?.sentAt === 'string' ? last.value.sentAt : null };
}

/**
 * EACH NUMBERED THING AS THE ACCOUNT HOLDS IT NOW, for whoever runs its check-in, in the one renderer's words: an item by its name, where it
 * stands and its due day, with its waits; a risk as the risk store says it now, then its item; a wait as the renderer says it, with where its
 * item stands. And whether it came to stand so after the morning was sent, from the item's own stages. A thing the account no longer holds
 * is said to be so; one kept as words, as it was.
 */
export async function theNumberedThingsAsTheyStandNow(prisma: any, sent: { numbered: readonly ANumberedThing[]; sentAt: string | null }, now: Date = new Date()): Promise<string[]> {
  const sentAt = sent.sentAt ? new Date(sent.sentAt).getTime() : NaN;
  const read = new Map<string, Awaited<ReturnType<typeof theAccountAndItsFiller>> | null>();
  const lead = { runsIt: true, participantId: null };
  const risks = new Map<string, Awaited<ReturnType<typeof theRisksAsThisReaderReadsThem>>>();
  for (const g of new Set(sent.numbered.filter((x) => x.groundId && (x.item || x.wait)).map((x) => x.groundId))) {
    read.set(g, await theAccountAndItsFiller(prisma, g, now).catch(() => null));
    if (sent.numbered.some((x) => x.risk && x.groundId === g)) risks.set(g, await theRisksAsThisReaderReadsThem(prisma, g, lead, now).catch(() => []));
  }
  return sent.numbered.map((x) => {
    const asSent = x.words ? `${x.n}. ${x.words}` : `${x.n}.`;
    if (!x.item && !x.wait) return asSent;
    const r = read.get(x.groundId);
    const w = x.wait ? r?.account.waits.find((y) => y.id === x.wait) : null;
    const itemId = x.item ?? w?.workItemId ?? null;
    const item = itemId ? r?.account.items.find((i) => i.id === itemId) ?? null : null;
    if (!r || (!item && !w)) return `${asSent} The record no longer holds what this was about.`;
    const risk = x.risk ? risks.get(x.groundId)?.find((y) => y.itemId === item?.id) : null;
    const theItem: APart[] = item ? [{ text: risk ? `${[x.words ? null : risk.risk.inShort, risk.text].filter(Boolean).join(' ')} It is a risk on ` : '' }, { fact: 'name', ref: item.id }, { text: risk ? ', which is ' : ' is ' }, { fact: 'stands', ref: item.id }, { text: '. ' }, { fact: 'due', ref: item.id }, { text: '. ' }] : [];
    const itsWaits: APart[] = (w ? [w] : item?.waits ?? []).flatMap((y): APart[] => [{ fact: 'wait', ref: y.id }, { text: '. ' }]);
    const moved = item?.stood.slice(-1)[0];
    const since = moved && Number.isFinite(sentAt) && new Date(moved.on).getTime() > sentAt
      ? ` It came to stand like this after the morning message was sent, ${moved.by === 'board' ? 'by a change on the board' : moved.by === 'document' ? 'from a document filed on it' : 'from what was said in a check-in'}.` : '';
    return `${asSent}${x.words ? ' Here is where it stands now, as the record holds it. ' : ' '}${r.fill(lead, [...(w ? itsWaits : theItem), ...(w ? theItem : itsWaits)])}${since}`;
  });
}

import { KEY } from './a-message-sent-once';
import { theAccountAndItsFiller, type APart } from '../account/the-facts-said';
import { theRisksAsThisReaderReadsThem } from '../board/the-risk-writer';

/**
 * WHAT YESTERDAY'S MORNING SAID, SO TODAY'S SAYS WHAT IS NEW (release test, 22 November 2026, bug 34).
 *
 * The lead's morning was built each day from what is open now and nothing else, so Wairimu read the same words four mornings running.
 * Each morning now keeps, on its own record of that day (the row that already says it went, a-message-sent-once.ts), the lines it said.
 * The next morning reads that record: a line said word for word yesterday is not said again, and how many of those are still open is
 * said in one sentence, so nothing is hidden and the board has them all. A line that changed (a new day late, a new number) is new.
 */
const asSaid = (t: string) => String(t ?? '').toLowerCase().replace(/\s+/g, ' ').replace(/[.!?\s]+$/, '').trim();

/** The day's key for the direct morning, once a lead and a day. */
export const theDirectMorningsKey = (userId: string, day: string) => `direct-morning.${userId}.${day}`;

/** The day before a YYYY-MM-DD day. */
export const theDayBefore = (day: string): string => new Date(new Date(`${day}T12:00:00Z`).getTime() - 86_400_000).toISOString().slice(0, 10);

/** The lines a morning said, as it said them, from its own record of that day. Empty when it said nothing or is not recorded. */
export async function whatTheMorningSaid(prisma: any, onceKey: string): Promise<Set<string>> {
  const row = await Promise.resolve(prisma?.platformSetting?.findUnique?.({ where: { key: KEY(onceKey) } })).catch(() => null);
  const said = (row as any)?.value?.said;
  return new Set(Array.isArray(said) ? said.map((s: unknown) => asSaid(String(s))) : []);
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

/** Whether this line was said, as it is now, by the morning before. */
export const saidYesterday = (yesterday: Set<string>, line: string): boolean => yesterday.has(asSaid(line));

/**
 * "One thing from yesterday is still open, and your board has it. The memo on the sugar bill is due on Friday 8 January.": how many, and what
 * each one is in its short form (its own `short`, else its first sentence). The count alone left Fatima asking which thing (the 21 December
 * demo run, F4.E4).
 */
export function stillOpenFromYesterday(lines: readonly { text: string; short?: string }[], inWords: (n: number) => string): string | null {
  const n = lines.length;
  if (n <= 0) return null;
  const said = inWords(n);
  const what = lines.map((l) => {
    const one = String(l.short ?? '').trim() || String(l.text ?? '').trim().split(/(?<=[.!?])\s+/)[0];
    return /[.!?]$/.test(one) ? one : `${one}.`;
  });
  return [`${said.charAt(0).toUpperCase()}${said.slice(1)} ${n === 1 ? 'thing' : 'things'} from yesterday ${n === 1 ? 'is' : 'are'} still open, and your board has ${n === 1 ? 'it' : 'them all'}.`, ...what].join(' ');
}

/**
 * THE NUMBERED THINGS HER LATEST MORNING SENT HER, today's or else the day before's, from the morning's own record: the one list a reply
 * like "tell me more about number 2" points at, and when it was sent. A list kept before numbers kept their record is read as its words.
 * Null when no morning she was sent numbered anything.
 */
export async function theNumberedThingsSheWasSent(prisma: any, keyOfTheDay: (day: string) => string, today: string): Promise<{ day: string; numbered: ANumberedThing[]; sentAt: string | null } | null> {
  for (const day of [today, theDayBefore(today)]) {
    const row = await Promise.resolve(prisma?.platformSetting?.findUnique?.({ where: { key: KEY(keyOfTheDay(day)) } })).catch(() => null);
    const v = (row as any)?.value;
    const kept = v?.numbered;
    if (Array.isArray(kept) && kept.length) {
      const numbered = kept.map((x: any, i: number): ANumberedThing => (typeof x === 'string' ? { n: i + 1, groundId: '', words: x } : x));
      return { day, numbered, sentAt: typeof v?.sentAt === 'string' ? v.sentAt : null };
    }
  }
  return null;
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
    const theItem: APart[] = item ? [{ text: risk ? `${[x.words ? null : risk.risk.inShort, risk.text].filter(Boolean).join(' ')} It is a risk on ` : '' }, { fact: 'name', ref: item.id }, { text: risk ? ', which is ' : ' is ' }, { fact: 'stands', ref: item.id }, { text: '. It ' }, { fact: 'due', ref: item.id }, { text: '. ' }] : [];
    const itsWaits: APart[] = (w ? [w] : item?.waits ?? []).flatMap((y): APart[] => [{ fact: 'wait', ref: y.id }, { text: '. ' }]);
    const moved = item?.stood.slice(-1)[0];
    const since = moved && Number.isFinite(sentAt) && new Date(moved.on).getTime() > sentAt
      ? ` It came to stand like this after the morning message was sent, ${moved.by === 'board' ? 'by a change on the board' : moved.by === 'document' ? 'from a document filed on it' : 'from what was said in a check-in'}.` : '';
    return `${asSent}${x.words ? ' Here is where it stands now, as the record holds it. ' : ' '}${r.fill(lead, [...(w ? itsWaits : theItem), ...(w ? theItem : itsWaits)])}${since}`;
  });
}

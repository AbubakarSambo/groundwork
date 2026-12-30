import { aNumber, button, circles, headline, list, quoted as inABlock, say, sayAll, section, small, type AWrittenEmail } from '../email/the-email-parts';
import type { DeliveryContext } from '../email/delivery.service';
import { mayBeQuoted, whatTheyNowSaySaid } from '../conversation/their-words-as-said';
import { thePromisesNow } from '../board/where-each-thing-stands-now';
import { waitingForAnAdminsYesIn } from '../participants/held-for-a-seat';
import { GroundStatus } from '@prisma/client';
import { theConfirmedWaits, whatTheyTriedInFull } from '../grounds/a-wait-is-the-speakers-account';
import { A_GROUND_NO_MESSAGE_IS_ABOUT } from '../grounds/a-ground-that-has-ended';
import { nameToCall, aNameToList } from './a-name-to-call-them';
import { aNumberInWords } from './a-number-in-words';
import { theEngagementMoment } from './the-engagement-release-moment';
import { thereIsASessionToCome } from './heres-what-is-new';
import { theOwnWeekOf, theOwnKept, theOwnKeptWords } from '../grounds/your-board';
import { whenItWas } from '../../common/a-date-reads-the-same-everywhere';
import { theOrganisationsZone } from '../../common/the-organisations-own-day';
import { everyRowAPageAtATime } from '../whatsapp/every-row-a-page-at-a-time';
import { inThisRunsOrganisation } from '../../common/at-each-organisations-own-hour';
import { cleanText } from '../reports/what-the-record-actually-holds';
import { theLinesThisReaderMayRead, thePerson, theirOwnLinesWhereverTheyAre } from '../conversation/who-may-read-a-line';
import { theOpenWaits } from '../account/a-wait-is-open';

/**
 * THE PARTICIPANT'S WEEK, BY EMAIL (decision 109; engagement spec section 25), FROM THEIR OWN YOU BOARD.
 *
 * What a person reads is only what is already theirs, each piece from where they already read it: what they said they would do and have kept (their
 * own record), what is still open from them, what they are waiting on (their own words), and what is waiting on them. The last is served by the You
 * board with its own naming rule: who asked is named only where the check-in lets its people see each other, or where the reader runs it, and
 * otherwise it says "somebody". Never a colleague's own commitment, sentence or number; never how anybody's answers were rated; never a label on
 * anybody. The subject says what happened to them, in counts, and carries no name.
 *
 * EXISTING CLIENTS ONLY GET BETTER (decision 109 item 2): a check-in that has stalled, ended or is held is left out of this, so nobody is written
 * to about one. If nothing useful is left, nothing is sent (spec 26).
 */
export const PARTICIPANT_WEEK_SENDER = 'sendYourWeek';

const TERMINAL: GroundStatus[] = A_GROUND_NO_MESSAGE_IS_ABOUT;
const cap = (t: string) => `${t.charAt(0).toUpperCase()}${t.slice(1)}`;
const listed = (xs: string[]) => (xs.length < 2 ? xs.join('') : `${xs.slice(0, -1).join(', ')} and ${xs[xs.length - 1]}`);
const trimmed = (t: string) => t.trim().replace(/[.!?]+$/, '');
const quoted = (xs: string[]) => xs.map((x) => `"${trimmed(x)}"`);
const thing = (n: number) => (n === 1 ? 'thing' : 'things');
/**
 * Who the person is waiting on, when it only says the thing again: "You are waiting for "who owns the distributor next step" from the person who owns the distributor
 * next step." (found on the test bed). When most of the words of the one are in the other, the "from" adds nothing and is left off.
 */
const WORDS_THAT_SAY_NOTHING = new Set(['the', 'a', 'an', 'of', 'to', 'for', 'from', 'who', 'person', 'someone', 'somebody', 'is', 'on', 'and', 'in', 'by', 'with']);
const wordsOf = (t: string) => new Set(t.toLowerCase().replace(/[^a-z0-9\s]/g, ' ').split(/\s+/).filter((w) => w && !WORDS_THAT_SAY_NOTHING.has(w)));
export function saysTheSameThing(what: string, from: string): boolean {
  const a = wordsOf(what);
  const b = wordsOf(from);
  if (!a.size || !b.size) return false;
  let shared = 0;
  for (const w of b) if (a.has(w)) shared += 1;
  return shared / b.size >= 0.6;
}

/*
 * A WAIT SAID TO THE PERSON WAITING IS IN THEIR OWN PERSON, AND SAID ONCE (messages test after the fixes, 19 October, finding 11; Hafsah,
 * 19 October, points 4 and 6). David Mwangi read, on Thursday 15 October, three waits that are one:
 *   You are waiting for "a clear role defined for the Jamii Clinics employment claim" from my supervisor.
 *   You are waiting for "the name of their supervisor".
 *   You are waiting for "a clear role for this claim".
 * "my supervisor" is his own word, read back to him as if it were ours, and "their supervisor" is his, said about him. He said "I don't
 * know who my supervisor is yet." Now he reads one line:
 *   You are waiting for "a clear role defined for the Jamii Clinics employment claim" from your supervisor, and for the name of your
 *   supervisor.
 * "my" in who they wait on is "your"; "their" in what they wait for is "your" only where their own words say "my" of the same thing. A
 * wait whose words are all in a fuller one, adding no name, is that wait; and the name of the very person a wait is on goes with it.
 */
export function inTheirOwnPerson(t: string, theirOwnWords: readonly string[], isWhoTheyWaitOn = false): string {
  const text = String(t ?? '');
  if (isWhoTheyWaitOn && /^\s*(?:my|mine)\s+/i.test(text)) return text.replace(/^\s*(?:my|mine)\s+/i, 'your ');
  return text.replace(/\btheir\s+([a-z][a-z-]*)/gi, (m, noun: string) => (theirOwnWords.some((l) => new RegExp(`\\bmy\\s+${noun}\\b`, 'i').test(l)) ? `your ${noun}` : m));
}
const A_NAME = /\b[A-Z][a-z]+/g;
const namesIn = (t: string) => (String(t ?? '').replace(/^\s*\S+/, '').match(A_NAME) ?? []).map((x) => x.toLowerCase());
export function theSameWaitOnce(waits: { what: string; from: string | null }[]): { what: string; from: string | null; andFor?: string }[] {
  const kept: { what: string; from: string | null; andFor?: string }[] = [];
  const fuller = (a: string, b: string) => wordsOf(a).size > wordsOf(b).size;
  /*
   * THE SAME THING FROM THE SAME PERSON IS ONE WAIT (messages test, fourth run). Mercy read "You are waiting for "the sample units he
   * promised" from Joseph." and "You are waiting for "the Tuskys Westgate samples" from Joseph.", one wait said on Monday and again on
   * Wednesday. Waits on the same person that share the thing's own word ("sample") are one; the one that names the customer is said.
   */
  const one = (w: string) => w.replace(/ies$/, 'y').replace(/([^s])s$/, '$1');
  const things = (t: string) => new Set([...wordsOf(t)].filter((w) => w.length >= 4 && !['promised', 'their', 'there', 'that', 'this', 'what', 'have'].includes(w)).map(one));
  const sameFromSameThing = (a: { what: string; from: string | null }, b: { what: string; from: string | null }) =>
    !!a.from && !!b.from && trimmed(a.from).toLowerCase() === trimmed(b.from).toLowerCase() && [...things(a.what)].some((w) => things(b.what).has(w));
  const naming = (t: string) => (String(t ?? '').match(A_NAME) ?? []).length;
  for (const d of waits) {
    const twice = kept.findIndex((k) => sameFromSameThing(k, d));
    if (twice >= 0) {
      const k = kept[twice];
      if (naming(d.what) > naming(k.what) || (naming(d.what) === naming(k.what) && fuller(d.what, k.what))) kept[twice] = { ...k, what: d.what };
      continue;
    }
    const same = kept.findIndex((k) => {
      const [long, short] = fuller(k.what, d.what) ? [k.what, d.what] : [d.what, k.what];
      const longWords = wordsOf(long);
      const adds = namesIn(short).filter((n) => !longWords.has(n));
      return !adds.length && saysTheSameThing(long, short);
    });
    if (same >= 0) {
      const k = kept[same];
      if (fuller(d.what, k.what)) kept[same] = { ...k, what: d.what, from: k.from ?? d.from };
      else if (!k.from && d.from) kept[same] = { ...k, from: d.from };
      continue;
    }
    kept.push({ ...d });
  }
  /* "the name of your supervisor" goes with the wait on "your supervisor". */
  const out: { what: string; from: string | null; andFor?: string }[] = [];
  for (const d of kept) {
    const m = /^\s*(?:the\s+)?name\s+of\s+(.+?)\s*$/i.exec(trimmed(d.what));
    const on = m ? kept.find((k) => k !== d && k.from && trimmed(k.from).toLowerCase() === m[1].toLowerCase()) : undefined;
    if (on && !on.andFor) { on.andFor = trimmed(d.what); continue; }
    out.push(d);
  }
  return out;
}

export interface TheirWeek {
  /** What they kept and settled in the last four weeks, in check-ins still going. */
  kept: { kept: number; of: number } | null;
  /** What they said they would do, still open, in their own words. */
  open: string[];
  /** The same, with the check-in and the day each was said, where known: each is then said on its own (messages test, 19 October, finding 14). */
  openSaid?: { text: string; checkIn: string; day: string | null; since?: WhatWasSaidSince; /** Their words, only where typed word for word. */ theirWords?: string }[];
  /** What they kept, in their own words, where the count can say which (finding 14: "You kept the one thing" said not which). */
  keptWhat?: string[];
  /**
   * THE DAY THE COUNT BEGINS, WHERE IT IS LESS THAN FOUR WEEKS AGO (engine test, Mercy's week of Thursday 15 October). "You kept two of the
   * three things you said you would do in the last four weeks" was read four days into her first check-in. Where the first of the
   * things counted was said less than four weeks ago, the count says since when ("since Monday 12 October").
   */
  keptSince?: string | null;
  /** Their own words in these check-ins, for "my" and "their" said back to them as "your". */
  theirOwnWords?: string[];
  /** What they are waiting on, in their own words, and from whom where they and the check-in let it be said. */
  waitingOn: { what: string; from: string | null }[];
  /** What waits on them, as the board serves it: who is null where the check-in does not let them see. */
  waitingOnYou: { who: string | null; what: string; checkIn: string }[];
  /**
   * WHAT SOMEBODY SAYS WAITS ON THEM, AND THEY HAVE NOT SAID SO (decision 137; decision 139, must-fix 4). Fatuma was emailed three weeks
   * running that Kevin was waiting for the final prices from her; she had sent them. A wait only the speaker claims is the speaker's account:
   * it is told to her as what they said, and never counted as a request waiting on her.
   */
  saidToWaitOnYou?: { who: string | null; what: string; checkIn: string; note?: string }[];
}

/** The line said since about a promise still open: who said it ("you", a first name, or "somebody in the check-in"), on which day, in their words. */
export interface WhatWasSaidSince { who: string; day: string | null; words: string; /** Quoted only where they typed it word for word (mayBeQuoted). */ saidWordForWord?: boolean }

/**
 * WHAT WAS SAID SINCE OF EACH OPEN PROMISE, FROM THE ONE LINE THE RECORD KEEPS ON IT (Msingi round 8, U-D). Imani read "Two things you said
 * you would do are still open" about her Kisumu report, sent on 18 November, and her Nakuru run, reported at 0.8 percent on 11 November. The
 * line that says where each promise stands is read by the model when the check-in's records are kept and kept on the promise
 * (`saidSinceEntryId`, board.listener readWhatWasSaidOfThePromises); the lead's board says it (3953070a4), and so does her own week now. It
 * settles nothing. Her own line is "you"; a colleague is named only where the check-in lets its people see each other. A line taken off the
 * record since is not said.
 */
export async function whatWasSaidSinceOf(
  prisma: any,
  board: { saidYoudDo?: { id?: string; text: string; checkIn: string; state?: string }[] } | null | undefined,
  open: { text: string; checkIn: string }[],
  ownParticipantIds: string[],
  zone?: string,
): Promise<Map<string, WhatWasSaidSince>> {
  const out = new Map<string, WhatWasSaidSince>();
  const key = (o: { text: string; checkIn: string }) => `${o.checkIn}|${o.text}`;
  const wanted = new Set(open.map(key));
  const idOf = new Map((board?.saidYoudDo ?? []).filter((s) => s?.id && wanted.has(key(s))).map((s) => [String(s.id), key(s)] as [string, string]));
  if (!idOf.size) return out;
  const promises: any[] = await thePromisesNow(prisma, { id: { in: [...idOf.keys()] }, status: 'UNKNOWN', saidSinceEntryId: { not: null } }, {
    select: { id: true, participantId: true, saidSinceEntryId: true, ground: { select: { peersVisibleToEachOther: true, whoSeesTargets: true } } },
  });
  if (!Array.isArray(promises) || !promises.length) return out;
  const lines: any[] = (await Promise.resolve(prisma.recordEntry?.findMany?.({
    /* Each line only where the person whose promise it is may read it (who-may-read-a-line.ts): never a line about a colleague. */
    where: { disputedAt: null, OR: promises.map((p) => ({ id: p.saidSinceEntryId, ...theLinesThisReaderMayRead(thePerson(p.participantId), p.ground?.whoSeesTargets) })) },
    select: { id: true, participantId: true, text: true, createdAt: true, saidWordForWord: true, participant: { select: { nameGiven: true, user: { select: { firstName: true, lastName: true } } } } },
  })).catch(() => [])) ?? [];
  for (const p of promises) {
    const line = (Array.isArray(lines) ? lines : []).find((l) => l.id === p.saidSinceEntryId);
    const words = line ? cleanText(String(line.text ?? '')).trim() : '';
    if (!words) continue;
    const named = p.ground?.peersVisibleToEachOther !== false ? nameToCall(line.participant) : null;
    const who = ownParticipantIds.includes(line.participantId) ? 'you' : named && aNameToList(named) ? named : 'somebody in the check-in';
    out.set(idOf.get(String(p.id))!, { who, day: line.createdAt ? whenItWas(new Date(line.createdAt), 'weekdayAndDay', zone) : null, words, saidWordForWord: line.saidWordForWord === true });
  }
  return out;
}

/** The day the first thing counted was said, where that is less than four weeks ago; otherwise null and the count says "in the last four weeks". */
export function theDayTheCountBegins(rows: readonly { createdAt?: Date | string | null }[], now: Date, zone?: string): string | null {
  const times = rows.map((r) => (r.createdAt ? new Date(r.createdAt).getTime() : NaN)).filter((t) => Number.isFinite(t));
  if (!times.length) return null;
  const first = Math.min(...times);
  if (now.getTime() - first >= 28 * 86_400_000) return null;
  return whenItWas(new Date(first), 'weekdayAndDay', zone);
}

const AT_MOST_OF_EACH = 3;
/** "The pricing sheet" inside a sentence: its opening little word is small, and a name keeps its capital. */
const inTheSentence = (t: string) => trimmed(t).replace(/^(?:The|A|An|My|Your|Their|His|Her|Our)\b/, (w) => w.toLowerCase());

/** The email, or null where nothing useful is left to say. Only they get it. */
export function theirWeekInWords(firstName: string | null | undefined, w: TheirWeek, link: string): AWrittenEmail | null {
  /* A kept count of nothing is not said: "You kept none of two" is a verdict, and the open things below it say what is true. */
  const kept = w.kept && w.kept.of > 0 && w.kept.kept > 0 ? w.kept : null;
  const open = (w.openSaid?.length ? w.openSaid : w.open.map((text) => ({ text, checkIn: '', day: null } as NonNullable<TheirWeek['openSaid']>[number]))).slice().reverse();
  /* One line for one thing waited for (finding 14: David read the same wait twice, once with "from the lawyers" and once without). */
  const waitedFor = new Map<string, { what: string; from: string | null }>();
  for (const d0 of w.waitingOn) {
    const d = { what: inTheirOwnPerson(d0.what, w.theirOwnWords ?? []), from: d0.from ? inTheirOwnPerson(d0.from, w.theirOwnWords ?? [], true) : d0.from };
    const key = trimmed(d.what).toLowerCase();
    const had = waitedFor.get(key);
    if (!had || (!had.from && d.from)) waitedFor.set(key, d);
  }
  const waits = theSameWaitOnce([...waitedFor.values()]);
  const claimed = w.saidToWaitOnYou ?? [];
  if (!kept && !open.length && !waits.length && !w.waitingOnYou.length) return null;
  const n = w.waitingOnYou.length;
  /* A promise somebody has said something about since is said with that line, never as still open with nothing said (U-D). */
  const quiet = open.filter((o) => !o.since);
  const spoken = open.filter((o) => !!o.since);
  const subject = kept ? (kept.kept === kept.of ? `You did ${kept.of === 1 ? 'the one thing' : `all ${kept.of} things`} you said you would` : `You did ${kept.kept} of the ${kept.of} things you said you would`)
    : n ? `${n} ${n === 1 ? 'person is' : 'people are'} waiting for something from you`.replace(/^\d+ people are/, 'People are').replace(/^1 person is/, 'Somebody is')
      : quiet.length ? `${quiet.length} ${thing(quiet.length)} you said you would do ${quiet.length === 1 ? 'is' : 'are'} still open`
      : spoken.length ? `What was said about ${spoken.length === 1 ? 'the thing' : `the ${spoken.length} things`} you said you would do`
        : `You are waiting for ${waits.length} ${thing(waits.length)}`;
  /* Their words quoted only where they typed them word for word; the record's sentence about it is said plainly (D-02-R26-04). */
  const anOpenOne = (o: NonNullable<TheirWeek['openSaid']>[number]) => {
    const where = o.checkIn ? `You said this${o.day ? ` on ${o.day}` : ''}, in ${o.checkIn}` : null;
    const words = o.theirWords ? `“${trimmed(o.theirWords)}.”` : `${cap(trimmed(o.text))}.`;
    const whoSaid = o.since ? `${o.since.day ? `On ${o.since.day}, ${o.since.who}` : `Since then, ${o.since.who}`} said` : '';
    const since = !o.since ? '' : mayBeQuoted(o.since.saidWordForWord) ? ` ${whoSaid} “${trimmed(o.since.words)}”.` : ` ${whatTheyNowSaySaid(whoSaid, o.since.words)}`;
    return inABlock(words, where ? `${where}.${since}`.replace(/\.$/, since ? '.' : '') : null);
  };
  const theOnes = (heading: string, them: typeof open) => (them.length ? section(heading) + them.slice(0, AT_MOST_OF_EACH).map(anOpenOne).join('') + (them.length > AT_MOST_OF_EACH ? say(`${them.length - AT_MOST_OF_EACH} more ${them.length === AT_MOST_OF_EACH + 1 ? 'is' : 'are'} on your page.`) : '') : '');
  return {
    subject,
    html: headline(`Your week${firstName?.trim() ? `, ${firstName.trim()}` : ''}`)
      + (kept ? aNumber({ colour: kept.kept === kept.of ? 'green' : 'blue', n: kept.kept, after: `of ${kept.of} ${thing(kept.of)} done`, below: w.keptSince ? `Since ${w.keptSince}.` : 'In the last four weeks.', picture: circles(kept.kept, kept.of) }) : '')
      + (kept && kept.kept <= AT_MOST_OF_EACH && (w.keptWhat ?? []).length === kept.kept ? list(w.keptWhat!.map((x) => `${cap(trimmed(x))}.`)) : '')
      + theOnes('Still open', quiet) + theOnes('What was said since', spoken)
      + (waits.length || n || claimed.length ? section('Waiting') + sayAll(
        ...waits.slice(0, 3).map((d) => `You’re waiting for ${inTheSentence(d.what)}${d.from && !saysTheSameThing(d.what, d.from) ? ` from ${d.from}` : ''}${d.andFor ? `, and for ${trimmed(d.andFor)}` : ''}.`),
        ...w.waitingOnYou.slice(0, 3).map((r) => `${cap(r.who ?? 'somebody')} ${r.who === 'you' ? 'are' : 'is'} waiting for ${inTheSentence(r.what)} from you.`),
        /* A wait only the speaker claims is told as what they said, never as a fact (decision 137). */
        ...claimed.slice(0, 3).map((r) => `${cap(r.who && r.who !== 'you' ? r.who : 'somebody')} says the work is waiting for ${inTheSentence(r.what)} from you. If it isn’t yours to give, say so in your check-in.${r.note ? ` ${r.note}` : ''}`),
      ) : '')
      + button(link, 'Open your page') + small('Only you get this email.'),
  };
}

/**
 * The sweep. Every person with a check-in still going gets at most one email, built from their own board. The sender decides whether it may go
 * (the opt-out, the one routine message a day, quiet hours). Returns how many were tried.
 */
export async function sendTheParticipantsWeeks(
  deps: {
    prisma: any;
    board: { forReader: (reader: { userId: string; email: string; organizationId: string; role: string }) => Promise<any> };
    email: { sendYourWeek: (to: string, mail: AWrittenEmail, context?: DeliveryContext) => Promise<unknown> };
    frontendUrl: string;
  },
  now: Date = new Date(),
): Promise<{ tried: number }> {
  const { prisma } = deps;
  /* WHAT IS REALLY STILL GOING (decision 109 item 2): an answer since the engagement messages began, or a session still to come. A check-in left
     open that nobody has answered since, and that has nothing more to come, is dead, and is never written about. Unreadable moment: nothing is sent. */
  let began: Date;
  try { began = await theEngagementMoment(prisma, now); } catch { return { tried: 0 }; }
  const rows: any[] = await everyRowAPageAtATime((page: any) => prisma.groundParticipant.findMany({
    where: { userId: { not: null }, managingOnly: false, ground: { status: { notIn: TERMINAL }, ...inThisRunsOrganisation() } },
    select: {
      id: true, userId: true, groundId: true, partyType: true,
      ground: { select: { label: true, initiatorId: true, report: { select: { releasedAt: true } }, runsUntilEnded: true, endsAt: true, timelineDays: true, createdAt: true } },
      checkIns: { where: { status: 'COMPLETED', completedAt: { gte: began } }, select: { id: true }, take: 1 },
    },
    orderBy: { id: 'asc' },
    ...page,
  }), 1000);
  const open = new Map<string, { labels: Set<string>; participantIds: string[]; groundIds: string[]; places: { participantId: string; runsIt: boolean }[] }>();
  for (const r of rows) {
    const stillGoing = (r.checkIns?.length ?? 0) > 0 || thereIsASessionToCome(r.ground, now);
    if (!stillGoing) continue;
    const o = open.get(r.userId) ?? { labels: new Set<string>(), participantIds: [], groundIds: [], places: [] };
    o.labels.add(r.ground.label);
    o.groundIds.push(r.groundId);
    o.participantIds.push(r.id);
    o.places.push({ participantId: r.id, runsIt: r.ground.initiatorId === r.userId });
    open.set(r.userId, o);
  }
  const link = `${(deps.frontendUrl || '').replace(/\/$/, '')}/you`;
  let tried = 0;
  for (const [userId, mine] of open) {
    try {
      const user = await prisma.user.findUnique({ where: { id: userId }, select: { email: true, firstName: true, role: true, organizationId: true, isActive: true, deletedAt: true } });
      if (!user?.email || user.deletedAt || user.isActive === false) continue;
      /* Nor anybody waiting for an admin's yes where their week is read, by the one reader of waiting (group C third review). */
      if (await waitingForAnAdminsYesIn(prisma, user.organizationId, userId)) continue;
      const board = await deps.board.forReader({ userId, email: user.email, organizationId: user.organizationId, role: user.role });
      const inOpen = (label: string) => mine.labels.has(label);
      /* What they are waiting on: their own handoffs, in their own words, in check-ins still going. Who they wait on is said only where they named a
         person who is somebody the check-in lets them see (peers visible), or in their own words for it. */
      const waits: any[] = await prisma.groundDependency.findMany({
        where: theOpenWaits({ fromParticipantId: { in: mine.participantIds } }),
        select: { what: true, onLabel: true, ground: { select: { label: true, peersVisibleToEachOther: true } }, onParticipant: { select: { nameGiven: true, user: { select: { firstName: true, lastName: true } } } } },
        orderBy: { createdAt: 'asc' },
      });
      /* What they kept, only from check-ins still going: their own settled commitments there, in the last four weeks. */
      /* Their own words, for "my supervisor" said back to them as "your supervisor". */
      const ownLines: any[] = await Promise.resolve(prisma.recordEntry?.findMany?.({ where: { disputedAt: null, ...theirOwnLinesWhereverTheyAre(mine.places) }, select: { text: true } }) ?? []).catch(() => []);
      const commitments: any[] = await thePromisesNow(prisma, { groundId: { in: mine.groundIds }, participantId: { in: mine.participantIds }, status: { in: ['DONE', 'NOT_DONE'] } }, {
        select: { status: true, createdAt: true, settledAt: true, text: true },
      });
      /* The day each open thing was said, in the organisation's own zone. */
      const zone = await theOrganisationsZone(prisma, user.organizationId).catch(() => null);
      const own = theOwnWeekOf(board);
      const since = await whatWasSaidSinceOf(prisma, board, own.open, mine.participantIds, zone ?? undefined);
      /* Which of the waits on them only the speaker claims: no promise of theirs in that check-in names it (decision 137). */
      const onThem: any[] = await Promise.resolve(prisma.groundDependency.findMany({
        where: theOpenWaits({ onParticipantId: { in: mine.participantIds } }),
        select: { id: true, groundId: true, onParticipantId: true, what: true, triedSaid: true, triedSaidAt: true, ground: { select: { label: true } } },
      })).catch(() => []);
      const confirmed = await theConfirmedWaits(prisma, Array.isArray(onThem) ? onThem : []);
      const onlyClaimed = new Map((Array.isArray(onThem) ? onThem : []).filter((d) => !confirmed.has(d.id)).map((d) => [`${d.ground?.label ?? ''}|${(d.what ?? '').trim().toLowerCase()}`, d] as [string, any]));
      const isOnlyClaimed = (i: { what: string; checkIn: string }) => onlyClaimed.has(`${i.checkIn}|${(i.what ?? '').trim().toLowerCase()}`);
      const askedOfThem = own.askedOfYou.filter((i) => inOpen(i.checkIn));
      const week: TheirWeek = {
        kept: theOwnKept(Array.isArray(commitments) ? commitments : [], now),
        open: own.open.filter((s) => inOpen(s.checkIn)).map((s) => s.text),
        openSaid: own.open.filter((s) => inOpen(s.checkIn)).map((s) => ({ text: s.text, checkIn: s.checkIn, ...(s.theirWords ? { theirWords: s.theirWords } : {}), day: s.saidAt ? whenItWas(s.saidAt, 'weekdayAndDay', zone ?? undefined) : null, ...(since.has(`${s.checkIn}|${s.text}`) ? { since: since.get(`${s.checkIn}|${s.text}`) } : {}) })),
        keptWhat: theOwnKeptWords(Array.isArray(commitments) ? commitments : [], now),
        keptSince: theDayTheCountBegins(Array.isArray(commitments) ? commitments : [], now, zone ?? undefined),
        waitingOn: waits.filter((d) => inOpen(d.ground?.label)).filter((d) => !!d.what?.trim()).map((d) => ({
          what: d.what,
          from: d.onLabel?.trim() || (d.ground?.peersVisibleToEachOther !== false ? (d.onParticipant && aNameToList(nameToCall(d.onParticipant)) ? nameToCall(d.onParticipant) : null) : null),
        })),
        waitingOnYou: askedOfThem.filter((i) => !isOnlyClaimed(i)),
        /* What was tried, said in full with its day or not at all (Drop Access run 1, item 18). */
        saidToWaitOnYou: askedOfThem.filter(isOnlyClaimed).map((i) => {
          const claim = onlyClaimed.get(`${i.checkIn}|${(i.what ?? '').trim().toLowerCase()}`);
          return { ...i, note: whatTheyTriedInFull(claim ?? {}, i.who) };
        }),
        theirOwnWords: (Array.isArray(ownLines) ? ownLines : []).map((l) => String(l?.text ?? '')).filter(Boolean),
      };
      const words = theirWeekInWords(user.firstName, week, link);
      if (!words) continue;
      await deps.email.sendYourWeek(user.email, words, { kind: 'OTHER', organizationId: user.organizationId });
      tried++;
    } catch {
      /* One person's email that could not be put together never stops the others. */
    }
  }
  return { tried };
}

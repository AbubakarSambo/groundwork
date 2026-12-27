/**
 * A READ THE MODEL COULD NOT GIVE IS "NOT READ YET", NEVER "NOTHING HERE" (fix plan 16 November, group 1).
 *
 * When the model's reading of a conversation fails, the assessment keeps every message whole and says so (`measure.modelFailed`), and the
 * check-in owes the read (`writesOwed`, a-write-is-owed-until-it-lands.ts) until the scheduled pass lands it. Before this, every page read
 * the empty sections as "nobody said anything": "Nobody sees anything differently", "No team target is on record yet", "No report was kept".
 * This is the one place that says whether a conversation's read is still to come. Pages ask here and say so in their own plain words;
 * none of them reads an empty section as an answer while it is true.
 */
import { TurnRole } from '@prisma/client';
import { Logger } from '@nestjs/common';
import { theAssessmentIn } from './the-assessment';
import { theWritesOwedIn } from './a-write-is-owed-until-it-lands';
import type { ALineSaid } from './the-lines-said';
import { SAID_AND_NOT_READ_YET } from './who-may-read-a-line';

/*
 * AND A READ THAT HAS NOT RUN YET IS STILL TO COME TOO (fix round 2, C1: D-12-05, D-320A, D-360W, D-01-R1-02, D-04-R1-02). Only a read that
 * had failed counted. A read that had not run yet, because the model was busy and the read was queued for ten minutes, counted as no read
 * at all, so with Hamisi's and Wairimu's answers in and no line written, Ask said "none of their answers have come through to you yet", the
 * board said "This side has not said how it reads the terms yet" and the API said "There are no answers to read yet." A check-in whose
 * person said something its last read does not hold (by turn id, as words-said-in-a-check-in-opened-again.ts reads it), or whose record is
 * still owed, is still to come, open or closed. A set-up's conversation and a correction of an earlier session are read by their own paths
 * and are not counted.
 */

/** A message of theirs, as the pages count it: only its id and whether it has words. */
export interface ATurnOfTheirs { id: string; content?: string | null }

/**
 * Whether they said something the stored read does not hold. An old read that kept no turn ids is taken as holding what it read.
 *
 * AND A READ IS OVER WHEN WHAT IS WRITTEN FROM IT IS WRITTEN (the 21 December demo run, F2.3). The assessment holding Tunde's words was
 * counted as the end of the read, and the board's items moved a minute and a half later. A read holds what was said once it is ready
 * (`measure.readyAt`, said once by theAssessmentIsReady after the record, the waits, the promises and the items are written). Only words
 * said in the last twelve hours are given here, so an assessment from before the stamp existed is never read as still in flight.
 */
function theTurnsNotInTheRead<T extends ATurnOfTheirs>(sessionReport: unknown, turns: T[] | undefined): T[] {
  const said = (turns ?? []).filter((t) => String(t.content ?? '').trim());
  const a = theAssessmentIn(sessionReport) as any;
  if (!said.length || !a || !a.measure?.readyAt) return said;
  const read = new Set(((a.messages ?? []) as { turnId?: string | null }[]).map((m) => m.turnId).filter(Boolean));
  if (!read.size && (a.messages ?? []).length) return [];
  return said.filter((t) => !read.has(t.id));
}
const somethingTheySaidIsNotInTheRead = (sessionReport: unknown, turns: ATurnOfTheirs[] | undefined): boolean => theTurnsNotInTheRead(sessionReport, turns).length > 0;

/*
 * AND WORDS IN A CHECK-IN OPENED AGAIN ARE NOT BEING READ UNTIL THEIR READ RUNS (20-day run, retest 9, D-12-R9-01). Peter emailed his checklists
 * again into his S3-12 check-in, finished on 14 January and taking words again for the rest of its period. Its record stands, and his new words
 * reach it only when the quiet sweep reads it (words-said-in-a-check-in-opened-again.ts), ten minutes to an hour later, or at the twelve-hour
 * close. Counted here as soon as they came, his row said "Peter Langat has answered, and Groundwork is reading the answers now" all evening and
 * Ask said his update was "still being read", though nothing was. That read now says it is under way while it runs (aReadIsUnderWay), so it is
 * counted then, and only then.
 */
const openedAgain = (row: { status?: unknown; completedAt?: unknown }): boolean => row.status === 'IN_PROGRESS' && !!row.completedAt;

/**
 * True while this check-in's conversation is not yet on the record: the read failed, the check-in still owes the read or the record, or
 * (when its person's turns are given) they said something its first read does not hold yet.
 */
export function theReadIsStillToCome(row: { writesOwed?: unknown; sessionReport?: unknown; turns?: ATurnOfTheirs[]; status?: unknown; completedAt?: unknown } | null | undefined): boolean {
  if (!row) return false;
  if (theWritesOwedIn(row.writesOwed).some((w) => w.step === 'the assessment' || w.step === 'the record')) return true;
  if (theAssessmentIn(row.sessionReport)?.measure?.modelFailed === true) return true;
  return row.turns !== undefined && !openedAgain(row) && somethingTheySaidIsNotInTheRead(row.sessionReport, row.turns);
}

/**
 * The check-ins whose reads are counted: answered or finished, never a set-up's conversation or a correction of an earlier session.
 * ANSWERED IS READ FROM THEIR TURNS, WHATEVER THE DOOR AND WHATEVER THE STATUS (D-01-R3-01). A check-in is marked finished as its closing
 * reply is sent and its end is stamped only once its read is written, minutes later. Counted only while in progress or once stamped, Grace's
 * four email answers fell between the two, and the board said "This side has not said how it reads the terms yet" for six minutes.
 */
const COUNTED = (groundId: string, participantId?: string | null, sessionNumber?: number | null) => ({
  groundId,
  ...(sessionNumber != null ? { sessionNumber } : {}),
  isSetup: false,
  isSelfCorrection: false,
  OR: [{ completedAt: { not: null } }, { turns: { some: { role: TurnRole.PERSON } } }],
  ...(participantId ? { participantId } : {}),
});

/** The check-ins on this check-in whose answers are not on the record yet, with who gave them. Never throws: none, when it cannot tell. */
/**
 * Words said more than this long ago that no read holds are not counted as being read: the clock's own close of a quiet check-in, after
 * twelve hours, reads whatever is left, and a page must never say "being read" for ever about a message no read will take.
 */
export const THE_LONGEST_A_READ_IS_AWAITED_MS = 12 * 60 * 60 * 1000;

/**
 * WHAT IS STILL BEING READ, IN THE ONE PLACE EVERY READER ASKS (20-day run, retest 8, D-12-R8-02 and D-03-R8-01). Three reads take minutes on
 * a slow model, and while each was out every page read the empty record as an answer. Peter emailed the signed checklists for Chemka 1 and
 * Chemka 3; for about twenty-five minutes Ask said "no signed inspection report or checklist has been sent" and the board asked him to send
 * them. Moses said 6 of the 15 tanks, and for seven minutes the board said he had reported none. Each reader had its own idea of being read
 * (the target card asked a marker of its own, Ask asked only the answers, the risk writer waited only for a document's first read).
 *
 * Now one state, here: a check-in whose answers are not on the record yet (read from the database, above), a check-in whose figures are
 * being read against the targets, and a document that came in and is not yet read against its sender's record. The last two are held in
 * this process, where the read runs: a read lost to a restart is not being read any more. The board's target card and person rows, What
 * needs you (the risk writer waits for the documents) and Ask all read this, and nothing else.
 */
export interface AReadUnderWay {
  groundId: string;
  participantId: string | null;
  /** The check-in whose figures are being read, for that kind of read. */
  checkInId?: string | null;
  /** The file's name, while the file's own read (what it holds) is under way. */
  document?: string | null;
  /** The file their lines are read against, once what it holds is on record: waited for like a document, never said as still being read. */
  against?: string | null;
}

const underWay = new Map<object, { read: AReadUnderWay; done: Promise<void>; since: number; over: () => void }>();

/**
 * NOTHING IS UNDER WAY FOR EVER (recording 21, F2.5A). A read under way holds the report's rewrite before a share: the rewrite is skipped
 * while any read on the check-in runs, and the next quarter hour's share asks again. Nothing ended a read that never said it was done, so on
 * National Assembly the share asked 114 times over 28 hours and the report of Ngozi's check-in 2 was never shared or mailed, while WhatsApp
 * told Fatima to read it. A read is let go once it has been under way this long by the API's clock (the moved clock on a test bed), said in
 * the log, so nothing waits on it after that. The read itself runs on; only its hold ends.
 */
export const A_READ_IS_LET_GO_AFTER_MS = 30 * 60 * 1000;
const logger = new Logger('TheReadIsOwed');
/* The timer, taken once when this loads, as conversation.service.ts takes its own: a test that stubs the global timers never stops a read being let go. */
const THE_CLOCK = { set: setTimeout, clear: clearTimeout };

/** This read is under way from now; the call returned says it is done. Calling it twice ends it once. */
export function aReadIsUnderWay(read: AReadUnderWay, letGoAfterMs: number = A_READ_IS_LET_GO_AFTER_MS): () => void {
  const key = {};
  let end!: () => void;
  const done = new Promise<void>((r) => { end = r; });
  const over = () => { THE_CLOCK.clear(timer); if (underWay.delete(key)) end(); };
  const timer = THE_CLOCK.set(() => letGo(key), letGoAfterMs);
  (timer as { unref?: () => void }).unref?.();
  underWay.set(key, { read, done, since: Date.now() - (A_READ_IS_LET_GO_AFTER_MS - letGoAfterMs), over });
  return over;
}

function letGo(key: object): void {
  const x = underWay.get(key);
  if (!x) return;
  const { read } = x;
  logger.warn(`A read on ${read.groundId}${read.checkInId ? `, check-in ${read.checkInId}` : ''}${read.document || read.against ? `, of "${read.document ?? read.against}"` : ''} was still under way after ${A_READ_IS_LET_GO_AFTER_MS / 60000} minutes, so nothing waits on it any more.`);
  x.over();
}

/** The reads under way, with every one past its limit let go first. */
function theReadsStillUnderWay() {
  const now = Date.now();
  for (const [key, x] of [...underWay]) if (now - x.since >= A_READ_IS_LET_GO_AFTER_MS) letGo(key);
  return [...underWay.values()];
}

/** How long a read of a check-in waits for the one before it, at most. A model call that never answers must not hold a close for ever. */
export const THE_LONGEST_WAIT_MS = 5 * 60 * 1000;

const theReadOfEachCheckIn = new Map<string, Promise<unknown>>();

/**
 * ONE READ OF A CHECK-IN AT A TIME (20-day run, retest 12, D-12-R12-04). Mercy's S3-12 check-in was read twice twenty seconds apart: the open
 * round's read and a second pass, each assessing the conversation and writing its record, so the second updated lines the first had already
 * deleted ("Record to update not found"). Two locks held some paths in line and the rest ran behind nothing.
 *
 * Every path that reads a check-in's conversation onto the record comes here: the close (by the person, the clock or a decline), set-up's
 * save, the owed pass, an answer taken by a session that finished before, the sweep's read of a check-in opened again, the open round's read,
 * and the end card's read at the close. A read asked for while another of the same check-in runs waits for it, then runs once, reading the
 * turns as they are then; none is dropped. It waits at most `longestWaitMs`, then goes ahead, and the record writer's own check, that a line
 * already on the record is not written again, still holds.
 */
export function oneReadAtATime<T>(checkInId: string, work: () => Promise<T>, longestWaitMs: number = THE_LONGEST_WAIT_MS): Promise<T> {
  const before = theReadOfEachCheckIn.get(checkInId);
  let timer: ReturnType<typeof setTimeout> | null = null;
  const waited = before
    ? Promise.race([before.catch(() => undefined), new Promise<void>((ok) => { timer = setTimeout(ok, longestWaitMs); })]).finally(() => { if (timer) clearTimeout(timer); })
    : Promise.resolve();
  const mine = waited.then(work);
  theReadOfEachCheckIn.set(checkInId, mine);
  const done = () => { if (theReadOfEachCheckIn.get(checkInId) === mine) theReadOfEachCheckIn.delete(checkInId); };
  mine.then(done, done);
  return mine;
}

/** The reads under way on this check-in, now. */
export function theReadsUnderWayOn(groundId: string): AReadUnderWay[] {
  return theReadsStillUnderWay().map((x) => x.read).filter((r) => r.groundId === groundId);
}

/**
 * WHETHER WHAT WAS SAID AT SET-UP IS STILL BEING READ ONTO THE RECORD, the one answer the board's "in a moment" line and its items' line both
 * read (recording 18, F4.F1.3: right after the save the board said "There are no items yet" while the three bills given at set-up were still
 * being read in). Only the set-up check-in of whoever runs it counts; none is no claim. Never throws.
 */
export async function theSetUpIsStillBeingRead(prisma: any, groundId: string, leadUserId: string | null): Promise<boolean> {
  if (!leadUserId) return false;
  const underWay = theReadsUnderWayOn(groundId).filter((r) => !!r.checkInId);
  if (!underWay.length) return false;
  const hers = await Promise.resolve().then(() => prisma?.checkIn?.findFirst?.({ where: { groundId, isSetup: true, participant: { userId: leadUserId } }, select: { id: true } })).catch(() => null);
  return !!hers && underWay.some((r) => r.checkInId === hers.id);
}

/**
 * WHEN EVERY DOCUMENT OF A CHECK-IN STILL BEING READ IS READ (channels month, run 11, R11-18). The risk writer waits here before it reads, so
 * what came together (an email and its letter) is read together, once, and a line a document proves is proved before What needs you is
 * written. Only documents: the figures' read itself waits for the risk writer, so waiting for it here would wait for ever. Never throws.
 */
export async function whenTheDocumentsBeingReadAreDone(groundId: string): Promise<void> {
  for (;;) {
    const still = theReadsStillUnderWay().filter((x) => x.read.groundId === groundId && (x.read.document || x.read.against)).map((x) => x.done);
    if (!still.length) return;
    await Promise.all(still);
  }
}

/** One check-in, or one person on it, while what they sent is not on the record yet: who, and the documents of theirs being read. */
export interface WhatIsStillBeingRead { checkInId: string | null; participantId: string; firstName: string | null; documents: string[] }

const aFirstName = (p: any): string | null => p?.user?.firstName ?? (p?.nameGiven ? String(p.nameGiven).split(/\s+/)[0] : null);

/*
 * ONE SESSION'S REPORT WAITS ONLY ON ITS OWN READS (recording 22, F5.E5A and F4.E4A). Abubakar opened check-in 1 of Federal requests on Monday,
 * three days after it closed, and two of its tiles said what people said was still being read: Tunde had answered check-in 2 that morning, and
 * the count was the whole check-in's. Given a session, only that session's check-ins and the reads under way on them are counted.
 */
export async function theAnswersStillBeingRead(prisma: any, groundId: string, participantId?: string | null, now: Date = new Date(), sessionNumber?: number | null): Promise<WhatIsStillBeingRead[]> {
  const rows: any[] = (await Promise.resolve(prisma?.checkIn?.findMany?.({
    where: COUNTED(groundId, participantId, sessionNumber),
    select: {
      id: true, participantId: true, writesOwed: true, sessionReport: true, status: true, completedAt: true,
      turns: { where: { role: TurnRole.PERSON, createdAt: { gte: new Date(now.getTime() - THE_LONGEST_A_READ_IS_AWAITED_MS) } }, select: { id: true, content: true } },
      participant: { select: { nameGiven: true, user: { select: { firstName: true } } } },
    },
  })).catch(() => [])) ?? [];
  const out: WhatIsStillBeingRead[] = rows.filter(theReadIsStillToCome).map((r) => ({ checkInId: r.id, participantId: r.participantId, firstName: aFirstName(r.participant), documents: [] }));
  const theSessions = sessionNumber != null
    ? new Set((((await Promise.resolve(prisma?.checkIn?.findMany?.({ where: { groundId, sessionNumber }, select: { id: true } })).catch(() => [])) ?? []) as any[]).map((c) => String(c.id)))
    : null;
  const here = theReadsUnderWayOn(groundId).filter((r) => r.participantId && (!participantId || r.participantId === participantId) && (!theSessions || (!!r.checkInId && theSessions.has(r.checkInId))));
  const toName = [...new Set(here.map((r) => r.participantId as string).filter((id) => !out.some((o) => o.participantId === id)))];
  const named: any[] = toName.length
    ? ((await Promise.resolve(prisma?.groundParticipant?.findMany?.({ where: { id: { in: toName } }, select: { id: true, nameGiven: true, user: { select: { firstName: true } } } })).catch(() => [])) ?? [])
    : [];
  for (const r of here) {
    let row = out.find((o) => o.participantId === r.participantId);
    if (!row) out.push(row = { checkInId: r.checkInId ?? null, participantId: r.participantId as string, firstName: aFirstName(named.find((p) => p.id === r.participantId)), documents: [] });
    if (r.document && !row.documents.includes(r.document)) row.documents.push(r.document);
  }
  return out;
}

/** How many conversations on this check-in are not on the record yet. Never throws: a count that cannot be made is no claim either way. */
export async function howManyReadsAreStillToCome(prisma: any, groundId: string, participantId?: string | null, sessionNumber?: number | null): Promise<number> {
  return (await theAnswersStillBeingRead(prisma, groundId, participantId, new Date(), sessionNumber)).length;
}

/**
 * WHO HAS ANSWERED, SAID WHILE THEIR ANSWERS ARE BEING READ (fix round 2, C1). The one sentence for it, for every page and for Ask, with
 * the names of the people the reader may see. "you" is the reader. Their words are never in it.
 */
export function theyHaveAnsweredAndItIsBeingRead(names: string[]): string | null {
  const who = [...new Set(names.map((n) => String(n ?? '').trim()).filter(Boolean))];
  if (!who.length) return null;
  const you = who.some((n) => n.toLowerCase() === 'you');
  const others = who.filter((n) => n.toLowerCase() !== 'you');
  if (you && !others.length) return 'You have answered, and Groundwork is reading your answers now. They will show here when it has.';
  const list = [...(you ? ['You'] : []), ...others];
  const joined = list.length === 1 ? list[0] : `${list.slice(0, -1).join(', ')} and ${list[list.length - 1]}`;
  const one = list.length === 1 && !you;
  return `${joined} ${one ? 'has' : 'have'} answered, and Groundwork is reading ${one ? 'the' : 'their'} answers now. They will show here when it has.`;
}

/**
 * The same, for a model that answers from the record (Ask): who has answered and is not on the record yet, so it never says nothing has
 * come in from them. Names and check-ins only, never their words.
 */
export function theAnswersBeingReadForTheModel(rows: { firstName: string | null; label?: string | null; documents?: string[] }[]): string {
  const named = rows.filter((r) => r.firstName);
  if (!named.length) return '';
  const sent = (r: { documents?: string[] }) => (r.documents?.length ? `, who sent ${r.documents.join(' and ')}, which is still being read against what they said` : '');
  return [
    'WHAT HAS COME IN AND IS STILL BEING READ. These people have answered or sent a document, and Groundwork is still reading it against the record. What they said is in the record you were given, as their own words; a document still being read is not:',
    ...named.map((r) => `- ${r.firstName}${r.label ? `, in ${r.label}` : ''}${sent(r)}`),
    'Never say that nothing has come in from them, that they have not answered, or that a document they sent has not been sent, and never ask for it again. Say plainly what they said, as their word. Never say that what they said is being read: only a document still being read is said as being read now, once, with that you can say what it shows once it is read.',
  ].join('\n');
}

/** What a person who has no number of their own on the board is told while their own read is still to come. */
export const YOUR_READ_IS_STILL_TO_COME = 'Groundwork is still working out your number from what you said, so it is not shown yet.';

/** The one sentence every page says while a read is still to come. */
export const THE_READ_IS_STILL_TO_COME = 'What people said is still being read, and this page will fill in once it has been.';

/**
 * WHAT PEOPLE SAID THAT NO READ HOLDS YET, AS THEIR OWN WORDS (the 21 December demo run, recording 9, F5.E5 and F5.E6). Hajiya Fatima asked
 * "Tell me more about number 2" a minute after Tunde wrote "Done. The ministry has replied on the packaging machinery." An answer waited up
 * to five minutes for the reads in flight to land, and his two reads ran back to back for seven, so it came six minutes late, after her next
 * question, and still without his words. The account now holds what was said that no read holds yet (theTurnsNotInTheRead, the one rule for
 * whether a read holds a message), as that person's words on the day they said them, so every reader has them the moment they are said
 * and nobody waits for a read. Only words of the last twelve hours: older ones the clock's close reads.
 */
export async function theWordsNoReadHoldsYet(prisma: any, groundId: string, now: Date = new Date()): Promise<ALineSaid[]> {
  const rows: any[] = (await Promise.resolve(prisma?.checkIn?.findMany?.({
    where: COUNTED(groundId),
    select: {
      id: true, participantId: true, sessionNumber: true, sessionReport: true,
      turns: { where: { createdAt: { gte: new Date(now.getTime() - THE_LONGEST_A_READ_IS_AWAITED_MS) } }, select: { id: true, role: true, content: true, createdAt: true }, orderBy: { createdAt: 'asc' } },
    },
  })).catch(() => [])) ?? [];
  const asked = (r: any, t: any) => (r.turns as any[]).filter((x) => x.role === TurnRole.AI && x.createdAt <= t.createdAt).pop()?.content ?? null;
  return rows.flatMap((r) => theTurnsNotInTheRead(r.sessionReport, (r.turns as (ATurnOfTheirs & { role?: string; createdAt: Date })[]).filter((t) => t.role !== TurnRole.AI)).map((t) => ({
    id: `turn-${t.id}`, participantId: r.participantId ?? null, text: String(t.content), type: SAID_AND_NOT_READ_YET, recallBased: null, saidWordForWord: true,
    createdAt: new Date(t.createdAt), checkInId: String(r.id), sessionNumber: r.sessionNumber ?? null, answering: asked(r, t),
  })));
}

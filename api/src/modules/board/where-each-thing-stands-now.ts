import { theDayItEnded } from '../conversation/what-happened-to-what-they-said';
import { Prisma } from '@prisma/client';
import { whatPlannedItIs } from './what-the-lead-set-stays-set';
import { theThingDue } from './what-is-due-on-a-due-date';
import { theProofOnEachItem, type AProofOnAnItem } from './the-proof-on-each-item';
import { onePerPerson, type AnAnswerInItsSession } from '../reports/one-person-is-one-answer';
import { aNumberInWords } from '../engagement/a-number-in-words';
import { theAimsCountedNow } from './an-aim-is-counted-now';
import { everyLineSaid, theLineThatSettledIt, type ALineSaid } from '../conversation/the-lines-said';
import { THE_LEAD } from '../conversation/who-may-read-a-line';
import { whatSettledIt } from '../reports/what-the-record-shows-over-time';

/**
 * WHERE EACH THING STANDS NOW: ONE BUILDER, READ BY EVERY WRITER (20-day run, retest 13, fix plan 13, Q1).
 *
 * WHAT HAPPENED. The report, the per-person judgement and the risk writer each built their own picture from part of the record, and
 * contradicted the board and Ask:
 *  - D2U2: the risk writer read one old incident's lines ("about 1,150 dollars", "1,080") and its promise, and wrote that overtime was over
 *    the USD 900 limit and the timesheets were never filed. The target stood at 730 and the timesheet promise was settled (D-02-R13-01).
 *  - R4-03: the report was handed the lead's questions ("How many cold chain fridges are working fine?") with nothing of what came in for
 *    them, and gave Ruth "one fridge working fine and zero with a problem" (D-03-R12-01).
 *  - S3-12: the judgement read each line as "with nothing on record to show it" where that line had no document of its own, and wrote that
 *    the bank account "has no documents on record" beside Mercy's proved letter (D-12-R13-01).
 *
 * NOW. One builder reads, from their one owner each: where each target stands (the target as stored, which the board reads), what each
 * promise came to (the commitment as settled, which the work plan reads), what proves each item (the-proof-on-each-item.ts) and what came
 * in for each thing the lead asked (each person's latest fitted answer, which the report's table counts). Every writer is handed this and
 * reads nothing of its own about these things. Who may read each part is the caller's, by the same rules as before.
 */

export interface ATargetNow { name: string; target: number | null; count: number | null; unit: string | null; direction: string | null; ownerParticipantId: string | null; isADecisionAboutAPerson: boolean }
export interface APromiseNow {
  id: string; participantId: string; text: string; whenSaid: string | null; whenSaidWordForWord: boolean;
  status: string; settledBy: string | null; settledAt: Date | null; settledWords: string | null;
  /** When the words that settled it were said, the settling line's day; settledAt is the day it was done (fix round 28, BA). */
  settledWordsOn?: Date | null;
  /** The latest line said of it since it was made, by anybody, while it is open (saidSinceEntryId, what-was-said-of-a-promise.ts). */
  saidSince?: { participantId: string | null; text: string; createdAt: Date } | null;
}
export interface AnAskNow { asks: string; answers: { participantId: string; value: string | null; said: string | null; couldNotSay: boolean }[] }

export interface WhereEachThingStands {
  targets: ATargetNow[];
  promises: APromiseNow[];
  proof: Map<string, AProofOnAnItem[]>;
  asked: AnAskNow[];
  /** The one day each item is due, by its id (theDayAThingIsDue). */
  due: Map<string, ADueDay>;
}

/** The one day a thing is due, as YYYY-MM-DD, and the target it comes from where the item has no day of its own. */
export interface ADueDay { day: string; fromTarget: string | null; /** The target it is part of, where its day is that target's. */ targetId?: string | null; /** What is due that day, where it is not the item itself ('the memo'). */ what?: string | null }

/*
 * ONE DUE DATE PER THING (fix plan 18, X4: D-08-R17-04, D-03-R18-01, D-03-R18-03). R9-08's map was due 20 January on Every deadline, 26
 * January in the risk (read from Otieno's expectation kept in the item's details) and 27 January in Ask (its own reading of "next
 * Wednesday"); R8-03's "15 tanks" had no day of its own, so Every deadline said nobody had given one under a target due 26 March, and the
 * summary made up "by Thursday". A thing's due day has one owner: the item's own day, or, where it has none, the day the target it is part
 * of is due. That target is the one its reading linked it to, or, in a check-in with one target, the one target its reading read it against
 * (a deal or a bill is never read against a target, so it never takes one's day). Every writer and reader is handed this day
 * as a fact and never works one out.
 */
export function theDayAThingIsDue(
  item: { dueAt?: Date | string | null; fields?: unknown },
  targets: readonly { id: string; name: string; dueOn?: Date | string | null }[],
): ADueDay | null {
  if (item.dueAt) {
    const day = new Date(item.dueAt).toISOString().slice(0, 10);
    const what = theThingDue(item.fields, day);
    return { day, fromTarget: null, targetId: null, ...(what ? { what } : {}) };
  }
  const target = theTargetAThingIsPartOf(item, targets);
  return target?.dueOn ? { day: new Date(target.dueOn).toISOString().slice(0, 10), fromTarget: String(target.name), targetId: target.id } : null;
}

/** The target a thing is part of: the goal of the plan it is, the one its reading linked it to, or, in a check-in with one target, the one it was read against. */
export function theTargetAThingIsPartOf<T extends { id: string }>(item: { fields?: unknown }, targets: readonly T[]): T | null {
  const planned = whatPlannedItIs(item.fields);
  if (planned) return targets.find((t) => t.id === planned) ?? null;
  const aim = (item.fields as any)?._aim;
  const of: string[] = Array.isArray(aim?.of) ? aim.of : [];
  const linked: string | null = aim?.objectiveId ?? (of.length === 1 && targets.length === 1 ? of[0] : null);
  return (linked ? targets.find((t) => t.id === linked) : null) ?? null;
}

/** The one day each item in a check-in is due, by item id, from theDayAThingIsDue. */
export async function theDayEachThingIsDue(prisma: any, groundId: string): Promise<Map<string, ADueDay>> {
  const [items, targets] = await Promise.all([
    listed<any>(prisma?.workItem?.findMany?.({ where: { groundId }, select: { id: true, dueAt: true, fields: true } })),
    theTargetsNow<any>(prisma, { groundId, isADecisionAboutAPerson: false }, { select: { id: true, name: true, dueOn: true } }).catch(() => []),
  ]);
  const out = new Map<string, ADueDay>();
  for (const i of items) { const d = i.id != null ? theDayAThingIsDue(i, targets) : null; if (d) out.set(String(i.id), d); }
  return out;
}

/** When each item is due, said for a writer: the one day, never one worked out from what was said or from an item's details. */
export function whenEachThingIsDueSaid(items: readonly { id: string; name: string }[], due: Map<string, ADueDay>, dayOf: (d: string) => string, theirWords: (t: string) => string = (t) => t): string | null {
  if (!items.length) return null;
  return [
    'WHEN EACH THING IS DUE. This is the one day each thing is due, whatever a line, a weekday or an item\'s details say. Never work out, move or add a due day of your own, and where a thing has none here, nobody has given one.',
    ...items.map((i) => {
      const d = due.get(String(i.id));
      return `- ${theirWords(String(i.name))}: ${d ? `${d.what ? `${d.what} on it is ` : ''}due on ${dayOf(d.day)}${d.fromTarget ? `, the day the target "${theirWords(d.fromTarget)}" it is part of is due` : ''}` : 'no due day given'}.`;
    }),
  ].join('\n');
}

const listed = async <T>(q: Promise<T[]> | undefined | null): Promise<T[]> => ((await Promise.resolve(q).catch(() => [])) ?? []) as T[];

/*
 * EVERY READER ASKS HERE (one-source audit, 20 December, R3). The morning, the weekly report and letter, Ask, the engagement emails, My
 * work, the reviews and the to-dos each read the target, snapshot and promise tables themselves, so a page could quote a stored count the
 * board counts from the deals, and a promise that was dropped could be counted as settled. These are the only reads of those tables for
 * what people read; `where`, `select`, `include` and `orderBy` are the reader's, and which rows stand, and each count, are this file's.
 */

/**
 * The states a promise stands in: said and not yet settled, done, or did not happen. A promise somebody dropped stands in none of them, so
 * no count, list or follow-up reads it; only a reader that says a promise was dropped asks for DROPPED by name.
 */
export const THE_STATES_A_PROMISE_STANDS_IN = ['UNKNOWN', 'DONE', 'NOT_DONE'] as const;
export type AStateAPromiseIsIn = (typeof THE_STATES_A_PROMISE_STANDS_IN)[number] | 'DROPPED';
/** Every state, dropped included: for the readers that say a promise was dropped, or quote what was said whatever came of it. */
export const EVERY_STATE_A_PROMISE_IS_IN: readonly AStateAPromiseIsIn[] = [...THE_STATES_A_PROMISE_STANDS_IN, 'DROPPED'];
type APromiseWhere = Record<string, unknown> & { status?: AStateAPromiseIsIn | { in: readonly AStateAPromiseIsIn[] } };
type AReadOf = { select?: Record<string, unknown>; include?: Record<string, unknown>; orderBy?: unknown; take?: number };

/** The promises, narrowed by the reader's `where` (check-ins, people, days, and which states; the three that stand where none is named). */
export async function thePromisesNow<T = any>(prisma: any, where: APromiseWhere, read: AReadOf = {}): Promise<T[]> {
  const states: readonly string[] = typeof where.status === 'string' ? [where.status] : where.status?.in ?? THE_STATES_A_PROMISE_STANDS_IN;
  const status = typeof where.status === 'string' ? where.status : { in: [...states] };
  const select = read.select ? { ...read.select, status: true } : undefined;
  const rows = await listed<T>(prisma?.groundCommitment?.findMany?.({ ...read, ...(select ? { select } : {}), where: { ...where, status } }));
  /* Which rows stand is decided here, on the rows too, so a reader handed rows from anywhere but the database reads the same ones. */
  return rows.filter((r: any) => r?.status == null || states.includes(String(r.status).toUpperCase()));
}

/**
 * A PERSON'S OWN PROMISES STILL OPEN, IN EVERY CHECK-IN OF THEIRS IN THIS ORGANISATION (20-day run, retest 14, D-02-R14-07). Wairimu promised
 * in the cold room check-in to tell Achieng the Powerline service date, and said in D2U2 "I've sent Achieng that date": the promise was read
 * only against the words of its own check-in, so the cold room said it was open beside D2U2 saying it was done. One person in several
 * check-ins of one organisation is one person, so what they say anywhere is read against every promise of theirs. The conversation's read
 * (the assessment) is given these, and the settling reads the same ones, so the two cannot differ. `groundId` is on each row, so a writer
 * keeps the words that settled a promise only in the check-in they were said in: nobody's words move between check-ins.
 */
export async function theirOpenPromisesAcrossTheOrganisation<T = any>(prisma: any, groundId: string, participantId: string, read: Omit<AReadOf, 'include'> = {}): Promise<T[]> {
  const [them, ground] = await Promise.all([
    Promise.resolve(prisma?.groundParticipant?.findUnique?.({ where: { id: participantId }, select: { userId: true } })).catch(() => null),
    Promise.resolve(prisma?.ground?.findUnique?.({ where: { id: groundId }, select: { organizationId: true } })).catch(() => null),
  ]);
  const where = them?.userId && ground?.organizationId
    ? { status: 'UNKNOWN' as const, participant: { userId: them.userId }, ground: { organizationId: ground.organizationId } }
    : { status: 'UNKNOWN' as const, groundId, participantId };
  return thePromisesNow<T>(prisma, where, { ...read, ...(read.select ? { select: { ...read.select, groundId: true } } : {}) });
}

/** How many promises stand, narrowed as `thePromisesNow` is, counted by the database. */
export async function howManyPromisesNow(prisma: any, where: APromiseWhere): Promise<number> {
  const states: readonly string[] = typeof where.status === 'string' ? [where.status] : where.status?.in ?? THE_STATES_A_PROMISE_STANDS_IN;
  const status = typeof where.status === 'string' ? where.status : { in: [...states] };
  return Number(await Promise.resolve(prisma?.groundCommitment?.count?.({ where: { ...where, status } })).catch(() => 0)) || 0;
}

/**
 * The targets, narrowed by the reader's `where`, each with its count as every page reads it now: counted from the deals, the bills or the
 * items where those count it (an-aim-is-counted-now.ts), and the stored count otherwise. Where a target is counted from the deals, how
 * is given as `fromTheDeals`, and the count read from what was said as `countSaid`. A read that asks for no count gets the rows as stored.
 */
/* With `asOf`, as each stood at `now`: counted from the record as it stood, and a stored count as the last round before then read it. */
export async function theTargetsNow<T = any>(prisma: any, where: Record<string, unknown>, read: Omit<AReadOf, 'include'> = {}, now: Date = new Date(), opts: { asOf?: boolean } = {}): Promise<T[]> {
  const counts = !read.select || 'count' in read.select;
  const select = read.select && counts ? { ...read.select, id: true, groundId: true, name: true, target: true, ownerParticipantId: true, direction: true, unit: true } : read.select;
  const rows = await listed<any>(prisma?.groundObjective?.findMany?.({ ...read, ...(select ? { select } : {}), where }));
  if (!counts || !rows.length) return rows as T[];
  const out = [...rows];
  for (const groundId of new Set(rows.map((r) => String(r.groundId)))) {
    const ground = await Promise.resolve(prisma?.ground?.findUnique?.({ where: { id: groundId }, select: { id: true, organizationId: true, kindOfWork: true, workStages: true } })).catch(() => null);
    if (!ground) continue;
    const counted = await theAimsCountedNow(prisma, ground, rows.filter((r) => String(r.groundId) === groundId), now, { asOf: opts.asOf }).catch(() => new Map());
    const then = opts.asOf ? await theCountsEachRoundRead<any>(prisma, { objectiveId: { in: rows.map((r) => r.id) }, takenAt: { lte: now } }, { orderBy: { takenAt: 'asc' } }).catch(() => []) : [];
    out.forEach((r, i) => {
      if (counted.has(r.id)) out[i] = { ...r, count: counted.get(r.id)!.count, countSaid: r.count ?? null, fromTheDeals: counted.get(r.id) };
      else if (opts.asOf) out[i] = { ...r, count: then.filter((c) => c.objectiveId === r.id).pop()?.count ?? null };
    });
  }
  return out as T[];
}

/** How many targets there are, narrowed by the reader's `where`, counted by the database. */
export async function howManyTargetsNow(prisma: any, where: Record<string, unknown>): Promise<number> {
  return Number(await Promise.resolve(prisma?.groundObjective?.count?.({ where })).catch(() => 0)) || 0;
}

/**
 * The targets of each check-in a page has read, put on it as `objectives`, each with its count as `theTargetsNow` reads it. For the pages
 * that read check-ins with their targets in one query: the targets are read here, never in that query.
 */
export async function withTheTargetsOnEach<G extends { id: string }>(prisma: any, grounds: readonly G[], read: Omit<AReadOf, 'include'> = {}): Promise<(G & { objectives: any[] })[]> {
  const live = grounds.filter(Boolean);
  if (!live.length) return live as (G & { objectives: any[] })[];
  const select = read.select ? { ...read.select, groundId: true } : undefined;
  const rows = await theTargetsNow<any>(prisma, { groundId: { in: [...new Set(live.map((g) => g.id))] } }, { ...read, ...(select ? { select } : {}) });
  for (const g of live) (g as any).objectives = rows.filter((r) => String(r.groundId) === String(g.id));
  return live as (G & { objectives: any[] })[];
}

/** One check-in a page has read, with its targets put on it as `objectives`, read as `theTargetsNow` reads them. */
export async function withItsTargets<G extends object, T = any>(prisma: any, groundId: string, ground: G | null | undefined, read: Omit<AReadOf, 'include'> = {}): Promise<(G & { objectives: T[] }) | null> {
  if (!ground) return null;
  return Object.assign(ground, { objectives: await theTargetsNow<T>(prisma, { groundId }, read) });
}

/** The count each target was read at when each round closed (the snapshots), narrowed by the reader's `where`. */
export async function theCountsEachRoundRead<T = { objectiveId: string; sessionNumber: number; count: number; takenAt: Date }>(prisma: any, where: Record<string, unknown>, read: Omit<AReadOf, 'include'> = {}): Promise<T[]> {
  return listed<T>(prisma?.groundObjectiveSnapshot?.findMany?.({ select: { objectiveId: true, sessionNumber: true, count: true, takenAt: true }, ...read, where }));
}

/** Where each thing in a check-in stands now, from each thing's one owner. `items` are the items the writer is given, for their proof. */
export async function whereEachThingStandsNow(prisma: any, groundId: string, items: readonly { id: string; sourceEntryId?: string | null }[] = []): Promise<WhereEachThingStands> {
  const [targets, promises, proof, frame, fitted, due, lines] = await Promise.all([
    theTargetsNow<any>(prisma, { groundId }, { orderBy: { sortOrder: 'asc' }, select: { name: true, target: true, count: true, unit: true, direction: true, ownerParticipantId: true, isADecisionAboutAPerson: true } }),
    thePromisesNow<any>(prisma, { groundId }, { select: { id: true, text: true, participantId: true, whenSaid: true, whenSaidWordForWord: true, status: true, settledBy: true, settledAt: true, settledWords: true, settledInCheckInId: true, saidSinceEntryId: true } }),
    theProofOnEachItem(prisma, groundId, items).catch(() => new Map<string, AProofOnAnItem[]>()),
    Promise.resolve(prisma?.ground?.findUnique?.({ where: { id: groundId }, select: { whatACompleteAnswerHolds: true } })).then((g: any) => (Array.isArray(g?.whatACompleteAnswerHolds) ? g.whatACompleteAnswerHolds : [])).catch(() => [] as any[]),
    listed<any>(prisma?.checkIn?.findMany?.({ where: { groundId, status: 'COMPLETED', NOT: { theirAnswerFitted: { equals: Prisma.DbNull } } }, select: { sessionNumber: true, theirAnswerFitted: true } })),
    theDayEachThingIsDue(prisma, groundId).catch(() => new Map<string, ADueDay>()),
    /* The lines, for the day the words that settled each promise were said (theLineThatSettledIt, the account's own reading). */
    everyLineSaid(prisma, { groundId, reader: THE_LEAD }).catch(() => [] as ALineSaid[]),
  ]);
  /* Each person's latest answer to each field, the fold the report's table counts (one-person-is-one-answer). */
  const answers = onePerPerson(fitted.map((r: any) => ({ ...(r.theirAnswerFitted ?? {}), sessionNumber: r.sessionNumber ?? 0 }) as AnAnswerInItsSession).filter((a) => a?.participantId && Array.isArray(a.values)));
  const asked: AnAskNow[] = (frame as any[]).filter((f) => String(f?.asks ?? '').trim()).map((f) => ({
    asks: String(f.asks).trim(),
    answers: answers.flatMap((a) => a.values.filter((v) => v.fieldId === f.id && (v.value || v.couldNotSay)).map((v) => ({ participantId: a.participantId, value: v.value ?? null, said: v.said ?? null, couldNotSay: !!v.couldNotSay }))),
  }));
  return {
    targets: targets.map((t) => ({ name: String(t.name ?? ''), target: t.target ?? null, count: t.count ?? null, unit: t.unit ?? null, direction: t.direction ?? null, ownerParticipantId: t.ownerParticipantId ?? null, isADecisionAboutAPerson: t.isADecisionAboutAPerson === true })),
    promises: promises.map((c) => ({
      id: String(c.id), participantId: String(c.participantId), text: String(c.text ?? ''), whenSaid: c.whenSaid ?? null, whenSaidWordForWord: c.whenSaidWordForWord === true,
      status: String(c.status), settledBy: c.settledBy ?? null, settledAt: c.settledAt ?? null, settledWords: typeof c.settledWords === 'string' && c.settledWords.trim() ? c.settledWords : null,
      settledWordsOn: theLineThatSettledIt(c, lines)?.createdAt ?? null,
      saidSince: ((l) => (l && String(c.status) === 'UNKNOWN' ? { participantId: l.participantId, text: l.text, createdAt: l.createdAt } : null))(lines.find((l) => l.id === c.saidSinceEntryId)),
    })),
    proof,
    asked,
    due,
  };
}

/** A line ends with one full stop, never a second after a quote that already ends with one. */
const ended = (t: string) => (/[.!?]["”]?$/.test(t) ? t : `${t}.`);

const figure = (n: number, unit: string | null) => `${Number(n).toLocaleString('en-GB')}${unit ? ` ${unit}` : ''}`;

/**
 * WHERE EACH TARGET STANDS NOW, SAID FOR A WRITER (D-02-R4-01, D-02-R13-01). The count is where the target stands, whatever an earlier line
 * said. A limit is said as a limit, so a figure under it is read as within it. `mayBeRead` says which targets this writer's readers may read:
 * the rest are said only to have come in, with no name, figure or holder, so a count is never called missing.
 */
export function whereEachTargetStandsSaid(
  targets: readonly ATargetNow[],
  theirWords: (t: string) => string,
  whose: (pid: string | null) => string | null,
  mayBeRead: (t: ATargetNow) => boolean = () => true,
): string | null {
  /* A goal with no number is a piece of work: how far it is, its item says. "Finish the questionnaire: 0" stood as the last word on finished work. */
  const onRecord = targets.filter((t) => t?.count != null && (t.target != null || Number(t.count) > 0));
  const counted = onRecord.filter((t) => mayBeRead(t));
  const heldBack = onRecord.filter((t) => !counted.includes(t));
  if (!counted.length && !heldBack.length) return null;
  const inWords = (n: number) => (n === 1 ? 'One count has' : `${aNumberInWords(n).replace(/^./, (c) => c.toUpperCase())} counts have`);
  const aLine = (t: ATargetNow) => {
    const of = t.target == null ? '' : t.direction === 'LIMIT' ? `, against a limit of ${figure(t.target, t.unit)}, so it is ${Number(t.count) <= Number(t.target) ? 'within' : 'over'} the limit` : ` of ${figure(t.target, t.unit)}`;
    return `- ${theirWords(String(t.name))}: ${figure(Number(t.count), t.target != null && t.direction !== 'LIMIT' ? null : t.unit)}${of}${whose(t.ownerParticipantId ?? null) ? `, held by ${whose(t.ownerParticipantId)}` : ''}.`;
  };
  return [
    counted.length ? `WHERE EACH TARGET STANDS NOW, AS THE BOARD COUNTS IT FROM EVERYTHING SAID ABOUT IT, BY WHOEVER SAID IT. Each count here came in, and it is where the target stands now, whatever an earlier line said.\n${counted.map(aLine).join('\n')}` : '',
    heldBack.length ? `ALSO ON THE RECORD, AND NOT FOR THIS PICTURE. ${inWords(heldBack.length)} come in on targets that are each set for one person, and only that person and the lead may read them. They are reported. So in this picture never write that any count was not reported, not given or is missing, and never give, guess or describe those counts, what they are about, or whose they are.` : '',
  ].filter(Boolean).join('\n\n');
}

/**
 * WHAT PROVES EACH ITEM, SAID FOR A WRITER (D-12-R13-01). From the one owner of proof, so a writer never reads a line with nothing of its own
 * behind it as an item nothing proves. An item with no proof is said as resting on what people said, never as having no documents.
 */
export function whatProvesEachItemSaid(items: readonly { id: string; name: string }[], proof: Map<string, AProofOnAnItem[]>, theirWords: (t: string) => string = (t) => t): string | null {
  if (!items.length) return null;
  return [
    'WHAT PROVES EACH ITEM, from every document and confirmation on the record, whoever sent it. This is the last word on whether a thing is proven: a line of somebody\'s that has nothing of its own behind it does not make an item unproven when something else on the record proves it.',
    ...items.map((i) => {
      const on = proof.get(String(i.id)) ?? [];
      return `- ${theirWords(String(i.name))}: ${on.length ? `proven by ${[...new Set(on.map((p) => p.name))].join(' and ')}` : 'nothing on the record proves it yet; it rests on what people said'}.`;
    }),
  ].join('\n');
}

/**
 * WHAT THE LEAD ASKED, AND WHAT CAME IN FOR EACH (D-03-R12-01). Her questions alone, handed to a writer, were filled with answers nobody
 * gave. Each question now goes with what came in for it, as each person last answered it, or that nobody has answered it yet.
 */
export function whatTheLeadAskedAndWhatCameInSaid(asked: readonly AnAskNow[], whose: (pid: string) => string | null, theirWords: (t: string) => string = (t) => t): string | null {
  if (!asked.length) return null;
  return [
    'WHAT THE LEAD ASKED EACH CHECK-IN TO GIVE, AND WHAT CAME IN FOR EACH. Where nothing has come in, nothing has: never give it an answer, a count or a figure, and never work one out from another answer. It may not have been put to anybody, so never write that somebody was asked it or has not answered it.',
    ...asked.map((q) => ended(`- "${theirWords(q.asks)}": ${q.answers.length
      ? q.answers.map((a) => `${whose(a.participantId) ?? 'somebody'} ${a.couldNotSay ? 'said they could not say' : `answered "${theirWords(String(a.value))}"${a.said ? `, in their words "${theirWords(a.said)}"` : ''}`}`).join('; ')
      : 'nothing has come in for this yet'}`)),
  ].join('\n');
}

/**
 * WHAT EACH PROMISE CAME TO, SAID FOR A WRITER (D-02-R13-01). The risk writer read Achieng's "I'll have the timesheet totals by Friday" from
 * the incident it made, and wrote that the totals were never filed, while the promise was settled by her own words. Each promise goes with
 * what it came to, from the one row the work plan reads. For the lead's reading: a promise is one person's.
 */
export function whatEachPromiseCameToSaid(promises: readonly APromiseNow[], whoSaid: (pid: string) => string, dayOf: (d: Date) => string): string | null {
  if (!promises.length) return null;
  return [
    'WHAT PEOPLE SAID THEY WOULD DO, AND WHAT IT CAME TO, each with its id. This is where each promise stands now, whatever an earlier line or an item said about it.',
    ...promises.map((c) => {
      const when = c.whenSaid?.trim() ? `, by ${c.whenSaid.trim().replace(/^by\s+/i, '')}` : '';
      /* What it came to, in the sentence the work plan and Over time say (whatSettledIt): the day it was done, and the words with their own day. */
      const outcome = c.status === 'DONE' ? 'done' : c.status === 'NOT_DONE' ? 'not done' : c.status === 'DROPPED' ? 'dropped' : null;
      const cameTo = !outcome ? 'Nobody has said yet whether it happened.'
        : c.settledWords ? whatSettledIt(whoSaid(c.participantId), outcome, c.settledWords.replace(/\s+/g, ' ').trim(), c.settledAt, c.settledWordsOn ?? null)
        : outcome === 'done' ? `It was done${((d) => (d ? ` on ${dayOf(d)}` : ''))(theDayItEnded(c.settledAt))}.` : outcome === 'dropped' ? 'It was called off.' : 'It did not happen.';
      return ended(`- [${c.id}] ${whoSaid(c.participantId)} said they would "${c.text.replace(/\s+/g, ' ').trim()}"${when}. ${cameTo}`);
    }),
  ].join('\n');
}

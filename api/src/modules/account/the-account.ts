import type { DependencyStatus } from '@prisma/client';
import { KINDS_THAT_ARE_NOT_WORK, isLost } from '../board/the-kind-of-work';
import { theItemsThatStand } from '../board/what-each-item-is';
import { theDayAThingIsDue, theTargetAThingIsPartOf, theTargetsNow, thePromisesNow, EVERY_STATE_A_PROMISE_IS_IN, type ADueDay } from '../board/where-each-thing-stands-now';
import { theProofOnEachItem, theFilingsOnItems, theDocumentsTakenBack, theProvedLines, theDocumentsTheyRestOn, theDocumentBehind, aFilingIsProof } from '../board/the-proof-on-each-item';
import { theStagesKept, type AStageOnRecord } from '../board/a-deals-stages-are-kept';
import { theClaimOn } from '../board/a-claim-on-a-record-is-checked-first';
import { whatTheLeadSet } from '../board/what-the-lead-set-stays-set';
import { targetsFor, UNLESS_SOMEBODY_SAYS } from '../board/whose-number-is-whose-business';
import { withoutWhatTheLeadHasNotToldThemAbout } from '../board/an-untold-goal-is-not-a-board-objective';
import { aFilesName } from '../documents/a-documents-name';
import { documentWhereFor, EVERYBODY_ON_THE_CHECK_IN } from '../documents/who-can-see-a-document';
import { whoseRecordItIs } from '../board/who-may-read-a-record';
import { STAGE_DONE } from '../board/an-offices-open-items';
import { whoAnItemWaitsFor, type WhoItWaitsFor } from '../board/an-offices-steps';
import { theLineWasSaid } from '../board/what-the-record-says-a-number-is';
import { whereItStandsInWords } from '../conversation/where-the-check-ins-work-stands';
import { theItemsALineNames } from '../reports/an-item-and-its-history';
import { cleanText } from '../reports/what-the-record-actually-holds';
import { everyLineSaid, theLinesToCount, whatIsProvedOfTheLinesSaid, theLineThatSettledIt, type ALineSaid } from '../conversation/the-lines-said';
import { THE_LEAD } from '../conversation/who-may-read-a-line';
import { theWordsNoReadHoldsYet } from '../conversation/the-read-is-owed';
import { correctionsMade, type ACorrectionMade } from '../conversation/a-correction-is-kept-on-its-item';
import { theAssessmentIn } from '../conversation/the-assessment';
import { theRoundOn } from '../grounds/this-sessions-count';
import { isAnAnswer, wasAQuietClose } from '../grounds/an-answer-includes-a-refusal';
import { whatEachSessionSays, hasOpened } from '../board/one-count-for-the-sessions';
import { theyAnsweredIn, aQuietSessionOnADayTheyCheckedIn, answeredBeforeTheNextOpened } from '../board/a-day-they-checked-in';
import { whenTheTeamsNextCheckInOpens } from '../grounds/when-the-teams-next-check-in-opens';
import { theDayTheyMeant } from '../grounds/when-a-handoff-is-due';
import { whenAWaitBegan } from '../grounds/when-a-wait-began';
import { aDayInItsZone } from '../board/a-day-said-in-full';
import { theDayZone } from '../../common/the-organisations-own-day';
import { aWaitIsStillWaitedFor, whenAWaitEnded, THE_WAITS_ITEM } from './a-wait-is-open';
import { theWaitsAsABoardReadsThem } from '../board/a-thing-is-not-somebody';
import { thePatternsKeptOn, type APatternKept } from '../board/the-patterns-in-an-offices-items';
import type { AProofOnAnItem } from '../board/the-proof-on-each-item';
import { theDetailsWithTheirSources, type ADetail } from './a-detail-keeps-its-source';
export type { ADetail, WhereADetailCameFrom } from './a-detail-keeps-its-source';

/**
 * THE ACCOUNT: WHAT IS TRUE OF EACH ITEM, EACH PERSON AND THE CHECK-IN NOW (one-source plan, step 1, 23 December 2026).
 *
 * Every page and every writer read the record its own way: its own query for items, its own rule for a wait, its own name for a file. When
 * something changed (a correction, a take-back, a wait ending, a document filed) the owner changed and the copies did not, so two pages said
 * one fact two ways. The account is built from the owners each time it is read and is never stored, so it cannot go stale. It runs no query
 * of its own about waits, proof, promises, lines or rounds: each part is read through the one owner of that fact. It is built whole; who may
 * read which part is one function, theAccountForThisReader (the-account-for-this-reader.ts).
 */

/** A wait as it is kept, every column with the stage of its item, and what the one wait owner says of it: open, when it began, when it ended. */
export type AWaitInTheAccount = Record<string, any> & {
  id: string; workItemId: string | null; fromParticipantId: string; onParticipantId: string | null; onLabel: string | null; waitingOnGroundId?: string | null; what: string; createdAt: Date; status: DependencyStatus;
  open: boolean; began: Date | null; ended: { on: Date | null; how: string } | null;
};

/** A file filed on an item: its filing (evidenceId), its one name, what it shows, who filed it, and what the board labels it as (readAs). */
export interface AFileInTheAccount { id: string; evidenceId: string | null; documentId: string | null; name: string; readAs: string | null; shows: string | null; filedBy: string | null; on: Date; isProof: boolean }

export type HowItIsKnown = 'their word' | 'shown by a file' | 'settled by the lead';

export interface AnItemsAccount {
  id: string; kind: string; name: string;
  ownerParticipantId: string | null;
  /** Whose record it is, as every reader walls it (whoseRecordItIs): who said the line it came from, or its owner. */
  whose: string | null;
  /** Who it waits for while it stands at Waiting on someone else (whoAnItemWaitsFor), or null where nobody said. */
  waitsFor?: WhoItWaitsFor | null;
  stage: string | null; standsSaid: string; isDone: boolean; stood: AStageOnRecord[];
  /** The day somebody last spoke of it since it was written down, in the office's zone; who did is the last of saidSince. */
  lastSaidOn: string | null;
  known: HowItIsKnown;
  /** A claim that it is somebody's, waiting for the lead's yes. */
  claimedBy: string | null;
  /** The due day as one whole sentence about it (theDueSentence): "The end of free storage for two 40-foot containers is due today, Thursday 7 January". */
  due: ADueDay | null; dueSaid: string;
  details: ADetail[];
  waits: AWaitInTheAccount[];
  files: AFileInTheAccount[];
  /** What proves it, from the one owner of proof: a filing, or a line proved without one. */
  proof: AProofOnAnItem[];
  /** The patterns kept on it, as their owner reads them. (Its risk is the risk writer's to serve, cut for each reader by theRisksAsThisReaderReadsThem.) */
  patterns: APatternKept[];
  cameFrom: ALineSaid | null;
  saidSince: ALineSaid[];
  /** The item as it is kept, for the pages that serve its row (the board's sections, its stages, its next step). */
  record: Record<string, any>;
}

/** A person's latest line on the work a target counts, as said: beside the count, never the count (Hafsah, 12 October: proof counts). */
export interface AFigureReported { participantId: string; lineId: string; text: string; on: Date; wordForWord?: boolean; /** The figure in it, where the numbers read gave one. */ figure?: number; /** It is the line the count was last read from, so it is in the count. */ counted?: true }

export interface APersonsAccount {
  participantId: string;
  promises: { kept: string[]; late: string[]; notDone: string[]; calledOff: string[]; open: string[] };
  claims: { said: number; shown: number };
  /**
   * Their check-ins, counted from the record, the one count of them every reader says (fix round 27, AA): opened for them (due), answered
   * and finished (made), answered and not finished yet (started), finished before their next one opened (onTime), and how many of their
   * latest in a row were on time (onTimeInARow; one still open and not finished is not counted either way), and closed with nothing from
   * them (missed).
   */
  checkIns: { due: number; made: number; started: number; missed: number; onTime: number; onTimeInARow: number };
  /**
   * What they sent that Groundwork could not read yet (recording 8, cause B): a fact on the record, said as it is, never read as silence.
   * `said` ends a sentence that begins with their name: "sent a voice note on Tuesday 5 January that we could not read yet".
   */
  notReadYet: { id: string; on: Date; said: string }[];
  waitsOn: string[];
  waitedOnBy: string[];
}

export interface ACheckInsAccount {
  groundId: string;
  round: { number: number; says: string; over: boolean; openedOn: Date | null; closedOn: Date | null } | null;
  answered: string[];
  /**
   * Each round by the board's own count (theRoundOn): everybody it counts (somebody on leave, or not let in, is not, and the lead only where
   * she checked in), each with their own check-ins in it, the day each opened and the day they answered it, where the round counts them as
   * answered. A week reads its check-ins due and made from these (retest 28, BD: D-02-R28-09, D-03-R28-01).
   */
  sessions: { number: number; people: { participantId: string; checkIns: { opensOn: Date | null; answeredOn: Date | null }[] }[] }[];
  stillOpen: { items: string[]; waits: string[]; promises: string[] };
  counts: { items: number; done: number; waitsOpen: number; waitsEnded: number; promisesOpen: number; linesSaid: number; linesShown: number };
  withADocument: number;
  nextOpens: Date | null;
  /** Each correction kept on the check-in's assessments, with whose check-in it was made in. */
  corrections: (ACorrectionMade & { participantId: string | null })[];
}

export interface TheAccount {
  groundId: string;
  asOf: Date;
  /** The rules the reader filter reads, from the check-in itself. */
  wall: { initiatorId: string | null; theLeadsParticipantId: string | null; peersVisibleToEachOther: boolean | null; whoSeesTargets: string | null; scenario: unknown; participants: { id: string; userId: string | null }[] };
  /** As each stood on the day the account is read as of: its number and its count then. */
  targets: { id: string; name: string; target?: number | null; count?: number | null; unit?: string | null; ownerParticipantId: string | null; isADecisionAboutAPerson?: boolean | null;
    /** A goal the lead has not told its person about yet (decisions 48 and 56): read by whoever runs the check-in alone. */
    notToldYet?: true;
    /** What each person other than the lead last said of the work that is part of it, the line the work record shows: said, not counted. */
    reported?: AFigureReported[] }[];
  items: AnItemsAccount[];
  /** Every wait, on an item or not; an item's own are on it too. */
  waits: AWaitInTheAccount[];
  /** Every promise in every state, as the one owner reads them, whole; `theySaidIt` is false only where the lead set it for them. */
  promises: { id: string; participantId: string | null; text: string; status: string; whenSaid: string | null; createdAt: Date; settledAt: Date | null; settledBy: string | null; /** Who said the words that settled it (fix round 27, Y); settledBy is how. */ settledByParticipantId?: string | null; theySaidIt: boolean; source: string; statedInSession: number | null; saidAgainIn: number[]; recordEntryId?: string | null; saidWordForWord?: boolean | null; whenSaidWordForWord?: boolean | null;
    /** The line that settled it, where their words did, and whether a file not taken back shows that line; `shown` when anything backs it:
        their own document, the colleague who received it, or that file. */
    settlingLineId: string | null; /** When the settling line was said, the day its words are given; null where no line of theirs settled it. */ settledWordsOn?: Date | null; settledWithAFile: boolean; shown: boolean;
    /** What was last said of it while it is open, by anybody: the line kept on the promise (what-was-said-of-a-promise.ts). Null once that line is off the record. */
    saidHappened?: ALineSaid | null; [more: string]: any }[];
  people: APersonsAccount[];
  checkIn: ACheckInsAccount;
  lines: ALineSaid[];
  /** Every document sent into the check-in and not taken back, on an item or not, with who sent it, its one name, what it shows and whether it backs anything. */
  documents: { id: string; participantId: string | null; on: Date; name: string; shows: string | null; backs: boolean }[];
  /** Set by the reader cut for an admin outside the check-in: no writer's words are served from it, only what code says. */
  readByAnAdminOutside?: true;
}

/** The due day in words, with its tense against today worked out once, so no writer says a day that has passed as still to come. Said of the thing
    that is due; a whole sentence about an item is theDueSentence's. */
export function theDueDaySaid(due: ADueDay | null, now: Date): string | null {
  if (!due) return null;
  const zone = theDayZone();
  const day = new Date(`${due.day}T12:00:00Z`);
  const said = aDayInItsZone(day, zone, true, now);
  const today = new Intl.DateTimeFormat('en-CA', { timeZone: zone }).format(now);
  if (due.day < today) return `was due on ${said}, which has passed`;
  if (due.day === today) return `is due today, ${said}`;
  return `is due on ${said}`;
}

/**
 * AN ITEM'S DUE DAY AS ONE WHOLE SENTENCE, THE ONE OWNER (recording 22, F2.5 and F2.1A). What is due on an item, where it is not the item itself, was
 * said after the item's name: "Two 40-foot containers of sugar refinery spare parts has the end of free storage due today", with "has" against a
 * plural name and the thing due read as the item's. It is said as its own subject now: "The end of free storage for two 40-foot containers of
 * sugar refinery spare parts is due today, Thursday 7 January", or "The written memo for National Sugar Development Council (Amendment) Bill
 * 2026 is due on Friday 8 January". Where the item itself is due: "Import Duty Exemption Certificate for the packaging machinery was due on
 * Tuesday 5 January, which has passed". `subject` is the item as the sentence names it. Without a full stop, so a writer may add to it.
 */
export function theDueSentence(subject: string, due: ADueDay | null, now: Date): string {
  const it = String(subject ?? '').trim();
  const when = theDueDaySaid(due ? { ...due, what: null } : null, now);
  const said = !when ? `${it} has no due day` : due?.what ? `${String(due.what).trim()} for ${it} ${when}` : `${it} ${when}`;
  return `${said.charAt(0).toUpperCase()}${said.slice(1)}`;
}

/** Each wait as the account reads it: its row, with whether it is open, when it began and when it ended, from the one wait owner. */
export function theWaitsAsTheAccountReadsThem(rows: readonly any[]): AWaitInTheAccount[] {
  return rows.map((w) => ({
    ...w, id: String(w.id), workItemId: w.workItemId ?? null, fromParticipantId: String(w.fromParticipantId), onParticipantId: w.onParticipantId ?? null,
    onLabel: w.onLabel ?? null, what: String(w.what ?? '').trim(), open: aWaitIsStillWaitedFor(w), began: whenAWaitBegan(w), ended: whenAWaitEnded(w),
  }));
}

/** By then: a time at or before the day the account is read as of. */
const by = (t: Date | string | null | undefined, day: Date) => !!t && new Date(t).getTime() <= day.getTime();

/**
 * The account of one check-in, built now from the owners. With `asOf`, as things stood that day (one-source plan, step 3): what was said,
 * kept, filed, waited for and promised by then, at the stage it stood at then, and with every correction made since applied, so a corrected
 * fact is never said again, even of the past. A line a correction rewrote is dated by the check-in it was said in, and a line or a file
 * taken back since is gone from every day. With `dueSaidAsOf`, each due day is said against that day (whether it has passed), while what is
 * included is still as of `asOf`: a report on October to December reads everything on record, and says a reply due on 5 January as still to come.
 */
export async function theAccountOf(prisma: any, groundId: string, now: Date = new Date(), opts: { asOf?: Date | null; dueSaidAsOf?: Date | null } = {}): Promise<TheAccount> {
  const day = opts.asOf ?? now;
  const ground: any = await Promise.resolve(prisma?.ground?.findUnique?.({
    where: { id: groundId },
    select: { id: true, initiatorId: true, peersVisibleToEachOther: true, whoSeesTargets: true, scenario: true, participants: { select: { id: true, userId: true, nameGiven: true, user: { select: { firstName: true, lastName: true } } } } },
  })).catch(() => null);
  const participants = ((ground?.participants ?? []) as any[]).map((p) => ({ id: String(p.id), userId: p.userId ?? null, firstName: p.user?.firstName ?? null, name: [p.user?.firstName, p.user?.lastName].filter(Boolean).join(' ') || p.nameGiven || null }));
  const rawItems: any[] = ((await Promise.resolve(prisma?.workItem?.findMany?.({
    where: { groundId, kind: { notIn: KINDS_THAT_ARE_NOT_WORK } },
    orderBy: { createdAt: 'asc' },
  })).catch(() => [])) ?? []) as any[];
  /* As it stood then: an item made by then, at the last stage it was put at by then. */
  const items = (await theItemsThatStand(prisma, rawItems)).filter((i) => !opts.asOf || by(i.createdAt, day)).map((i) => {
    if (!opts.asOf) return i;
    const then = theStagesKept(i.fields).filter((st) => by(st.on, day)).pop();
    return then ? { ...i, stage: then.stage } : i;
  });

  const sourceIds = [...new Set(items.map((i) => i.sourceEntryId).filter(Boolean).map(String))];
  const userIds = participants.map((p) => p.userId).filter((u): u is string => !!u);
  const [targets, untold, saidLines, proof, filings, takenBack, provedLines, waitRows, promiseRowsAll, round, nextOpens, assessments, sayers, notRead, replaced, documentRows, openWords, figuresSaid] = await Promise.all([
    theTargetsNow<any>(prisma, { groundId, ...(opts.asOf ? { createdAt: { lte: day } } : {}) }, { select: { id: true, name: true, dueOn: true, target: true, count: true, unit: true, direction: true, ownerParticipantId: true, setByParticipantId: true, isADecisionAboutAPerson: true } }, day, { asOf: !!opts.asOf }).catch(() => []),
    Promise.resolve(prisma?.personObjective?.findMany?.({ where: { groundId, awareness: 'NOT_TOLD' }, select: { id: true, participantId: true, text: true, awareness: true, authoredBy: true, kind: true } })),
    everyLineSaid(prisma, { groundId, reader: THE_LEAD }),
    theProofOnEachItem(prisma, groundId, items).catch(() => new Map()),
    theFilingsOnItems(prisma, groundId, { itemIds: items.map((i) => String(i.id)) }).catch(() => []),
    theDocumentsTakenBack(prisma, groundId).catch(() => new Set<string>()),
    theProvedLines(prisma, { groundId }).catch(() => [] as Awaited<ReturnType<typeof theProvedLines>>),
    Promise.resolve(prisma?.groundDependency?.findMany?.({ where: { groundId }, include: THE_WAITS_ITEM, orderBy: { createdAt: 'asc' } })).catch(() => []),
    thePromisesNow<any>(prisma, { groundId, status: { in: EVERY_STATE_A_PROMISE_IS_IN } }, { orderBy: { createdAt: 'asc' } }).catch(() => []),
    theRoundOn(prisma, groundId, { now: day }).catch(() => null),
    whenTheTeamsNextCheckInOpens(prisma, groundId, day).catch(() => null),
    Promise.resolve(prisma?.checkIn?.findMany?.({ where: { groundId }, select: { id: true, participantId: true, sessionReport: true } })).catch(() => []),
    /* Who said the line each item came from, whether or not the line is still on record: a record is the record of whoever said it (run-26). */
    sourceIds.length ? Promise.resolve(prisma?.recordEntry?.findMany?.({ where: { id: { in: sourceIds } }, select: { id: true, participantId: true } })).catch(() => []) : [],
    /* A voice note kept with no words yet (theTranscriptKept): it came, and has not been read. */
    userIds.length ? Promise.resolve(prisma?.voiceNote?.findMany?.({ where: { userId: { in: userIds }, transcript: null }, select: { id: true, userId: true, createdAt: true }, orderBy: { createdAt: 'asc' } })).catch(() => []) : [],
    Promise.resolve(prisma?.recordEntry?.findMany?.({ where: { participant: { groundId }, replacedAt: { not: null } }, select: { id: true, participantId: true, checkInId: true, createdAt: true, replacedAt: true } })).catch(() => []),
    Promise.resolve(prisma?.groundDocument?.findMany?.({ where: { groundId }, select: { id: true, participantId: true, createdAt: true, fileName: true, holds: true, evidence: { select: { id: true, shows: true, workItemId: true } } }, orderBy: { createdAt: 'asc' } })).catch(() => []),
    /* The words of a file are read only where everybody on the check-in may open it: this one account is every reader's, so a private file's words
       never decide what any of them reads (documentWhereFor; Hafsah, 26 December 2026). */
    Promise.resolve(prisma?.groundDocument?.findMany?.({ where: documentWhereFor(groundId, EVERYBODY_ON_THE_CHECK_IN, process.env.CONTEXT_ENABLED !== 'false'), select: { id: true, content: true } })).catch(() => []),
    /* The line the numbers read tied to each target, one per person (readTheNumbersOffTheRecord). */
    Promise.resolve(prisma?.groundObjectiveSaid?.findMany?.({ where: { groundId }, select: { objectiveId: true, participantId: true, said: true, count: true } })).catch(() => []),
  ]);
  const wordsOf = new Map(((openWords ?? []) as any[]).map((d) => [String(d.id), String(d.content ?? '')]));
  const provedDocuments = theDocumentsTheyRestOn(provedLines);
  /* A goal not told yet is told from the others partly by the names on the check-in, which are not the work ("Take the renewals over from Amina"). */
  const named = (untold as any[])?.length ? ((await Promise.resolve(prisma?.groundParticipant?.findMany?.({ where: { groundId }, select: { id: true, userId: true, nameGiven: true } })).catch(() => [])) ?? []) as any[] : [];
  const names = named.length ? ((await Promise.resolve(prisma?.user?.findMany?.({ where: { id: { in: named.map((p) => p.userId).filter(Boolean) } }, select: { id: true, firstName: true, lastName: true } })).catch(() => [])) ?? []) as any[] : [];
  const told = new Set(withoutWhatTheLeadHasNotToldThemAbout(targets as any[], (untold ?? []) as any[], named.map((p) => ({ ...p, user: names.find((u) => u.id === p.userId) ?? null })), false).kept);

  /*
   * WHAT WAS SAID THAT NO READ HOLDS YET (one-source plan, step 4, part 4; the 21 December demo run, F1.9, F2.4, then recording 9, F5.E5 and
   * F5.E6). The record's lines are written when a check-in is read, minutes after the words. Every message no read holds yet is in the
   * account as its person's own words on the day they said them (theWordsNoReadHoldsYet), beside each item it names, so the check-in itself,
   * Ask and every writer read it at once, and nobody waits for the read. Read by the lead and by whoever said it (theAccountForThisReader).
   */
  const unread: ALineSaid[] = opts.asOf ? [] : await theWordsNoReadHoldsYet(prisma, groundId, day).catch(() => []);
  /* A line a correction wrote is made in the same check-in at the moment the line it replaces is stamped replaced: it is said on that line's day. */
  const replacedOn = new Map(((replaced ?? []) as any[]).map((r) => [`${r.checkInId}|${new Date(r.replacedAt).getTime()}`, r.createdAt]));
  /* One line is looked up among every line said; what is counted or listed is `lines`, with no restatement. */
  const every = opts.asOf ? saidLines.filter((l) => by(replacedOn.get(`${l.checkInId}|${l.createdAt.getTime()}`) ?? l.createdAt, day)) : saidLines;
  const lines = theLinesToCount(every);
  const promises = ((promiseRowsAll ?? []) as any[]).filter((p) => !opts.asOf || by(p.createdAt, day))
    .map((p) => (!opts.asOf || by(p.settledAt, day) ? p : { ...p, status: 'UNKNOWN', settledAt: null, settledBy: null, settledByParticipantId: null }));
  const saidBy = new Map(((sayers ?? []) as any[]).map((l) => [String(l.id), l.participantId ?? null]));

  const theLeadsParticipantId = participants.find((p) => !!ground?.initiatorId && p.userId === ground.initiatorId)?.id ?? null;
  /* Nobody waits on themselves (request 117, part 6), and a wait on "the lead" is on the lead by name (request 123, item 4), for every reader
     of the account. The board alone read the second, so its own "Still open" list still said "waiting on the lead" to the lead. */
  const waits = theWaitsAsTheAccountReadsThem(theWaitsAsABoardReadsThem(((waitRows ?? []) as any[]).filter((w) => !opts.asOf || by(w.createdAt, day)), theLeadsParticipantId))
    .map((w) => (opts.asOf && !w.open && w.ended?.on && !by(w.ended.on, day) ? { ...w, open: true, ended: null } : w));
  const lineOf = new Map(every.map((l) => [l.id, l]));
  /*
   * THE LINE THAT TOOK A REPLACED LINE'S PLACE (retest 34, D-20-R33-01). A correction stamps the line replaced and writes the line that takes
   * its place in the same check-in, by the same person, at that moment. What pointed at the old line (an item's first line, a stage, a
   * detail) still pointed at it, so the KCB item kept Omari's "on Monday" after he put it right to Tuesday 12 January, and the Reefers item
   * Wairimu's "Tuesday night". Each pointer is read as the line now in its place, followed to the latest.
   */
  const replacedRows = new Map(((replaced ?? []) as any[]).map((r) => [String(r.id), r]));
  const nowInPlaceOf = (id: string | null | undefined): ALineSaid | null => {
    let at = id ? String(id) : null;
    for (let n = 0; at && n < 8; n += 1) {
      const line = lineOf.get(at);
      if (line) return line;
      const r = replacedRows.get(at);
      if (!r?.replacedAt) return null;
      const when = new Date(r.replacedAt).getTime();
      at = every.find((l) => l.checkInId === r.checkInId && l.participantId === r.participantId && l.createdAt.getTime() === when)?.id
        ?? [...replacedRows.values()].find((o) => o.checkInId === r.checkInId && o.participantId === r.participantId && new Date(o.createdAt).getTime() === when)?.id ?? null;
    }
    return null;
  };
  const withHistory = items.map((i) => ({ name: String(i.name ?? '').trim(), stage: i.stage ?? null, stages: theStagesKept(i.fields) }));
  const standsNow = new Map(items.map((i) => [String(i.id), (i.stage ?? null) as string | null]));

  const itemAccounts: AnItemsAccount[] = items.map((i, n) => {
    const cameFrom = nowInPlaceOf(i.sourceEntryId);
    const shown = (proof.get(String(i.id)) ?? []) as any[];
    const lead = whatTheLeadSet(i.fields);
    const due = theDayAThingIsDue(i, targets);
    /* WHAT WAS SAID SINCE IT WAS WRITTEN DOWN (fix round 26, cause L: D-02-R25-04). Every standing line about the item said after it was written
       down: one tied to it by its record entry (the line it came from, a detail's source) or one that names it. The line it came from was left
       out as its first word even where it came later and replaced that word, so when Achieng's booking replaced Mercy's "nobody has booked it" and became the stacker service's line, the item
       read "nothing said since" beside its own booking ref. */
    const writtenDown = i.createdAt ? new Date(i.createdAt).getTime() : Infinity;
    const after = Math.min(cameFrom ? cameFrom.createdAt.getTime() : 0, writtenDown);
    /* And the line each stage was put at by (recording 15, F2.8: Tunde's "Done." moved the packaging certificate to Done and names nothing). */
    const tied = new Set([i.sourceEntryId, ...theDetailsWithTheirSources(i.fields).map((d) => d.from?.entryId), ...withHistory[n].stages.map((s) => s.from)].filter(Boolean).map((id) => nowInPlaceOf(String(id))?.id ?? String(id)));
    const saidSince = [...lines, ...unread].filter((l) => l.createdAt.getTime() > after && (l.id !== cameFrom?.id || l.createdAt.getTime() > writtenDown)
      && (tied.has(l.id) || theItemsALineNames(`${l.answering ?? ''} ${l.text}`, [withHistory[n]]).length)).slice(-3);
    const lastSaidOn = saidSince.length ? aDayInItsZone(saidSince[saidSince.length - 1].createdAt, theDayZone(), true, now) : null;
    const waitsFor = whoAnItemWaitsFor(i, waits.filter((w) => w.workItemId === String(i.id)), participants);
    return {
      id: String(i.id), kind: String(i.kind ?? ''), name: withHistory[n].name,
      ownerParticipantId: i.ownerParticipantId ?? null,
      whose: whoseRecordItIs({ saidByParticipantId: saidBy.get(String(i.sourceEntryId)) ?? cameFrom?.participantId ?? null, ownerParticipantId: i.ownerParticipantId ?? null }),
      waitsFor,
      stage: i.stage ?? null, standsSaid: whereItStandsInWords(i.stage, lastSaidOn, null, waitsFor?.label ?? participants.find((p) => p.id === waitsFor?.participantId)?.name ?? null), lastSaidOn, isDone: i.stage === STAGE_DONE, stood: withHistory[n].stages,
      known: shown.length ? 'shown by a file' : lead.details.length || lead.due || lead.owner ? 'settled by the lead' : 'their word',
      claimedBy: theClaimOn(i.fields)?.participantId ?? null,
      due, dueSaid: theDueSentence(withHistory[n].name, due, opts.dueSaidAsOf ?? day),
      details: theDetailsWithTheirSources(i.fields, takenBack),
      waits: waits.filter((w) => w.workItemId === String(i.id)),
      /* A file its sender took back is on no item: it shows nothing, to any reader (fix round 26, K: D-12-R24-06, the bank letters Mercy took
         back still listed as showing the account opened). */
      files: [
        ...(filings as any[]).filter((f) => f.workItemId === String(i.id) && !(f.documentId && takenBack.has(String(f.documentId))) && (!opts.asOf || by(f.createdAt, day))).map((f) => ({
          id: String(f.documentId ?? ''), evidenceId: f.evidenceId ?? null, documentId: f.documentId ?? null, name: f.name, readAs: f.readAs ?? null, shows: f.shows ?? null, filedBy: f.participantId ?? null, on: f.createdAt,
          isProof: aFilingIsProof(f, provedDocuments, i.stage ?? null),
        })),
        /* And a file filed on no item, on each item it names (in its words where everybody may open it, else in what it was filed as showing) or gave a detail, so no item is said with nothing filed (recording 13, F3.7). */
        ...((documentRows ?? []) as any[]).filter((d) => !takenBack.has(String(d.id)) && (!opts.asOf || by(d.createdAt, day)))
          .flatMap((d) => {
            const onNone = ((d.evidence ?? []) as any[]).find((e) => !e.workItemId);
            if (!onNone || ((d.evidence ?? []) as any[]).some((e) => e.workItemId === String(i.id))) return [];
            const aDetailCameFromIt = theDetailsWithTheirSources(i.fields).some((x) => [x.from, ...x.alsoSaid.map((y) => y.from)].some((f) => f?.documentId === String(d.id)));
            if (!aDetailCameFromIt && !theItemsALineNames(`${wordsOf.get(String(d.id)) ?? ''} ${onNone.shows ?? ''}`.replace(/\s+/g, ' '), [withHistory[n]]).length) return [];
            return [{ id: String(d.id), evidenceId: onNone.id ?? null, documentId: String(d.id), name: aFilesName(d), readAs: null, shows: onNone.shows ?? (d.holds as any)?.whatItIs ?? null, filedBy: d.participantId ?? null, on: new Date(d.createdAt), isProof: false }];
          }),
      ],
      proof: shown,
      patterns: thePatternsKeptOn(i.fields, (id) => standsNow.get(id)),
      record: i,
      cameFrom,
      saidSince,
    };
  });

  const promiseRows = (promises ?? []) as any[];
  /*
   * HOW EACH PROMISE WAS SETTLED, BY THE LINE THAT SETTLED IT (fix round 25, cause A; D-08-R24-01). A promise settled by their words keeps those
   * words (settledWords, a copy of their line) and the check-in they were said in; that line is the settling line, and it may have come with
   * a file. Baraka's "Here is the new invoice as promised" settled his promise as SAID while the line rests on the invoice he sent, so the
   * weekly said "Nothing has been shown to back it yet". Each promise carries the settling line's id and whether a file not taken back
   * shows it, and every reader reads that.
   */
  const theSettlingLine = (p: any) => theLineThatSettledIt(p, every);
  const theFileBehind = (lineId: string | undefined) => { const l = lineId ? provedLines.find((x) => x.id === lineId) : null; const d = l ? theDocumentBehind(l) : null; return d && !takenBack.has(d) ? d : null; };
  const late = (p: any) => {
    const by = p.whenSaid ? theDayTheyMeant(p.whenSaid, new Date(p.createdAt)) : null;
    return !!by && !!p.settledAt && new Date(p.settledAt).getTime() > by.getTime() + 86_400_000;
  };
  const proved = await whatIsProvedOfTheLinesSaid(prisma, { groundId, reader: THE_LEAD }, lines).catch(() => null);
  const rows = ((round?.rows ?? []) as any[]);
  /* Answered by the one owner of "checked in" (theyAnsweredIn): a round the clock closed with nothing from them is not one they made. */
  const answered = (r: any) => theyAnsweredIn(r) && (!opts.asOf || by(r.completedAt ?? r.firstAnsweredAt, day));
  /* Made is answered and finished; answered and not finished is started (D-04-R27-01: Daniel's started check-in read "answered 1 of 1
     check-ins, 1 of them on time" in the morning, beside his record's "started one and not finished" and the counts' "0 answered"). */
  const made = (r: any) => answered(r) && isAnAnswer({ status: String(r.status ?? '').toUpperCase(), completedAt: r.completedAt ?? null }) && (!opts.asOf || by(r.completedAt, day));
  const zone = theDayZone();
  const people: APersonsAccount[] = participants.map(({ id, userId }) => {
    const mine = promiseRows.filter((p) => p.participantId === id);
    /* Opened by then: as of a day gone, by the day it opened, since its status is today's. */
    const all = [...rows, ...((round?.theLeadsOwn ?? []) as any[])].filter((r) => r.participantId === id);
    /* A session the clock closed with nothing in it, on a day they checked in another, is not one of theirs to count (a-day-they-checked-in.ts). */
    const theirs = all.filter((r) => (opts.asOf ? by(r.availableFrom ?? r.startedAt ?? r.createdAt, day) : hasOpened(r, day)) && !aQuietSessionOnADayTheyCheckedIn(r, all, zone)).sort((a, b) => a.sessionNumber - b.sessionNumber);
    /* On time is answered before their next check-in opened; their newest, still open and not answered, is not late yet. */
    /* On time: answered before the next one opened, for every kind of check-in (Hafsah, 25 December 2026), by the one rule. */
    const onTime = theirs.map((r, k) => made(r) && answeredBeforeTheNextOpened(r, theirs[k + 1]));
    const settled = theirs.length && !made(theirs[theirs.length - 1]) && !by(theirs[theirs.length - 1].completedAt, day) ? onTime.slice(0, -1) : onTime;
    const inARow = settled.length - 1 - settled.lastIndexOf(false);
    return {
      participantId: id,
      promises: {
        kept: mine.filter((p) => p.status === 'DONE' && !late(p)).map((p) => String(p.id)),
        late: mine.filter((p) => p.status === 'DONE' && late(p)).map((p) => String(p.id)),
        notDone: mine.filter((p) => p.status === 'NOT_DONE').map((p) => String(p.id)),
        calledOff: mine.filter((p) => p.status === 'DROPPED').map((p) => String(p.id)),
        open: mine.filter((p) => p.status === 'UNKNOWN').map((p) => String(p.id)),
      },
      claims: { said: proved?.byPerson.get(id)?.said ?? 0, shown: proved?.byPerson.get(id)?.proved ?? 0 },
      checkIns: { due: theirs.length, made: theirs.filter(made).length, started: theirs.filter((r) => answered(r) && !made(r)).length, missed: theirs.filter((r) => wasAQuietClose(r)).length, onTime: onTime.filter(Boolean).length, onTimeInARow: inARow },
      notReadYet: ((notRead ?? []) as any[]).filter((v) => !!userId && v.userId === userId && by(v.createdAt, day))
        .map((v) => ({ id: String(v.id), on: new Date(v.createdAt), said: `sent a voice note on ${aDayInItsZone(new Date(v.createdAt), zone, true, day)} that we could not read yet` })),
      waitsOn: waits.filter((w) => w.open && w.fromParticipantId === id).map((w) => w.id),
      waitedOnBy: waits.filter((w) => w.open && w.onParticipantId === id).map((w) => w.id),
    };
  });

  /*
   * WHAT EACH PERSON LAST REPORTED OF A TARGET, ONE OWNER (fix round 27, AA: D-03-R27-01). A model read of its own kept Moses's "6 of the 15"
   * beside the tank target while the work record read his "ten of the fifteen tanks are now done". It is each person's latest line on the
   * work that is part of the target, the line the work record shows; the lead's own word is the count, so it is not one of these.
   */
  const whatEachReported = (targetId: string): AFigureReported[] => {
    const latest = new Map<string, ALineSaid>();
    /* The work a target counts: what its reading linked to it, and, for a target the deals count, the deals of whoever it is held by. */
    const t = (targets as any[]).find((x) => x.id === targetId);
    const counts = (i: AnItemsAccount) => theTargetAThingIsPartOf(i.record, targets as any[])?.id === targetId
      || (!!t?.fromTheDeals && i.kind === 'deal' && (!t.ownerParticipantId || t.ownerParticipantId === i.ownerParticipantId));
    /* And the line the numbers read tied to the target, which needs no work on record: a figure said with no deal written down (AA). */
    const figure = new Map<string, number>();
    const tied = ((figuresSaid ?? []) as any[]).filter((f) => f.objectiveId === targetId).map((f) => {
      /* By the one reading of whose line a quote is (theLineWasSaid): a message kept in two lines since was tied to neither, so Musa's 14 lamps were not said. */
      const theirs = every.filter((x) => x.participantId === f.participantId);
      const l = theirs[theirs.findIndex((x) => x.text === theLineWasSaid(cleanText(f.said), theirs as any)?.text)];
      if (l) figure.set(l.id, Number(f.count));
      return l;
    });
    /* The line the numbers read tied to the target wins over a later line about its work that gives no figure: Moses's latest line on the
       tanks was that he will ring the Birembo in-charge, and it stood in place of his "ten done and five to go" (retest 37, D-03-R30-01). */
    const tiedTo = new Set(tied.filter(Boolean).map((l) => String(l!.participantId)));
    for (const l of [...itemAccounts.filter(counts).flatMap((i) => [i.cameFrom, ...i.saidSince]), ...tied]) {
      if (!l?.participantId || l.participantId === theLeadsParticipantId) continue;
      if (tiedTo.has(String(l.participantId)) && !figure.has(l.id)) continue;
      const before = latest.get(l.participantId);
      if (!before || before.createdAt.getTime() < l.createdAt.getTime()) latest.set(l.participantId, l);
    }
    return [...latest.values()].map((l) => ({ participantId: String(l.participantId), lineId: l.id, text: l.text, on: l.createdAt, wordForWord: l.saidWordForWord === true, ...(figure.has(l.id) ? { figure: figure.get(l.id) } : {}), ...(t?.suggestedSaid && cleanText(l.text) === t.suggestedSaid ? { counted: true as const } : {}) }));
  };
  const n = round?.clock?.currentSession ?? null;
  const session = n ? whatEachSessionSays(n, rows, n, day) : null;
  const checkIn: ACheckInsAccount = {
    groundId,
    round: n && session ? { number: n, says: session.says, over: session.over, openedOn: session.openedOn, closedOn: session.closedOn ?? null } : null,
    answered: [...new Set(rows.filter((r) => r.sessionNumber === n && answered(r)).map((r) => String(r.participantId)))],
    sessions: Object.values(round?.bySession ?? {}).map((c) => ({
      number: c.sessionNumber,
      people: c.onTheCheckIn.map((pid) => ({
        participantId: pid,
        checkIns: rows.filter((r) => r.participantId === pid && r.sessionNumber === c.sessionNumber).map((r) => ({
          opensOn: r.availableFrom || r.createdAt ? new Date(r.availableFrom ?? r.createdAt) : null,
          answeredOn: c.answered.includes(pid) && (r.completedAt ?? r.firstAnsweredAt) ? new Date(r.completedAt ?? r.firstAnsweredAt) : null,
        })),
      })),
    })),
    stillOpen: {
      /* A deal lost is over, so nothing about it is still open. */
      items: itemAccounts.filter((i) => !i.isDone && !isLost(i.stage)).map((i) => i.id),
      waits: waits.filter((w) => w.open).map((w) => w.id),
      promises: promiseRows.filter((p) => p.status === 'UNKNOWN').map((p) => String(p.id)),
    },
    counts: {
      items: itemAccounts.length, done: itemAccounts.filter((i) => i.isDone).length,
      waitsOpen: waits.filter((w) => w.open).length, waitsEnded: waits.filter((w) => !w.open).length,
      promisesOpen: promiseRows.filter((p) => p.status === 'UNKNOWN').length,
      linesSaid: proved?.said ?? lines.length, linesShown: proved?.proved ?? 0,
    },
    withADocument: itemAccounts.filter((i) => i.files.length).length,
    nextOpens: nextOpens ?? null,
    /* The corrections made by then; what each corrected stays corrected on every day, above. */
    corrections: correctionsMade(((assessments ?? []) as any[]).map((c) => theAssessmentIn(c?.sessionReport) as any)).filter((c) => !opts.asOf || by(c.on, day))
      .map((c) => ({ ...c, participantId: ((assessments ?? []) as any[]).find((x) => String(x.id) === c.checkInId)?.participantId ?? null })),
  };

  return {
    groundId, asOf: day,
    wall: { initiatorId: ground?.initiatorId ?? null, theLeadsParticipantId, peersVisibleToEachOther: ground?.peersVisibleToEachOther ?? null, whoSeesTargets: ground?.whoSeesTargets ?? null, scenario: ground?.scenario ?? null, participants },
    /* The whole account is the lead's reading, each goal not told yet marked as such; theAccountForThisReader cuts it for anybody else. */
    targets: targetsFor((targets as any[]).map((t) => ({ ...(told.has(t) ? t : { ...t, notToldYet: true as const }), reported: whatEachReported(t.id) })), theLeadsParticipantId, UNLESS_SOMEBODY_SAYS, { isLead: true }).shown as TheAccount['targets'],
    items: itemAccounts, waits, people, checkIn, lines: [...lines, ...unread],
    documents: ((documentRows ?? []) as any[]).filter((d) => !takenBack.has(String(d.id)) && (!opts.asOf || by(d.createdAt, day)))
      .map((d) => {
        /* What it shows: as it was filed, on an item or on none (recording 10, F3.7), or what it was read as when it came. */
        const filed = ((d.evidence ?? []) as { shows?: string | null }[]).find((f) => f.shows);
        /* And whether it backs anything, by the one owner of proof: a proved line rests on it, or it is proof filed on an item. A file merely
           sent backs nothing (fix round 26, N: D-04-R26-01). */
        const backs = provedDocuments.has(String(d.id)) || itemAccounts.some((i) => i.files.some((f) => f.isProof && f.documentId === String(d.id)));
        return { id: String(d.id), participantId: d.participantId ?? null, on: new Date(d.createdAt), name: aFilesName(d), shows: filed?.shows ?? (d.holds as any)?.whatItIs ?? null, backs };
      }),
    /* Whole, with who said it: kept to the fields above, every promise read as set by the lead (D-02-R25-01). */
    promises: promiseRows.map(({ explicit, ...p }) => ({ ...p, id: String(p.id), participantId: p.participantId ?? null, text: String(p.text ?? ''), status: String(p.status), whenSaid: p.whenSaid ?? null, createdAt: new Date(p.createdAt), settledAt: p.settledAt ? new Date(p.settledAt) : null, settledBy: p.settledBy ?? null, theySaidIt: explicit !== false,
      settlingLineId: theSettlingLine(p)?.id ?? null, settledWordsOn: theSettlingLine(p)?.createdAt ?? null, settledWithAFile: !!theFileBehind(theSettlingLine(p)?.id),
      saidHappened: String(p.status).toUpperCase() === 'UNKNOWN' ? lineOf.get(String(p.saidSinceEntryId)) ?? null : null,
      shown: p.settledBy === 'PROVEN' || p.settledBy === 'CONFIRMED' || !!theFileBehind(theSettlingLine(p)?.id) })),
  };
}

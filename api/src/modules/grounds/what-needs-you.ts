import { NOT_SHARED_YET } from './who-may-read-this-check-in';
import { theirOwnSessionNumberIn } from './the-session-a-person-is-on';
import { aRoundCouldHaveBeenAnswered } from './a-round-that-could-be-answered';
import { CHECK_INS_ARE_PAUSED } from '../billing/the-trial-grace';
import { theClocksSessionIn, type TheCountAsServed } from './the-count-as-served';
import { A_CHECK_IN_TAKES } from '../../common/how-long-a-check-in-takes';
import { theDayInWords } from '../board/the-day-in-words';
import { aQuietSessionOnADayTheyCheckedIn, theDayIn, theDaysTheyCheckedIn } from '../board/a-day-they-checked-in';
import { THE_PRODUCTS_OWN_ZONE } from '../../common/the-organisations-own-day';
import { namesTheyCanTellApart } from '../../common/check-ins-you-can-tell-apart';
import { theAwayLine } from '../suites/who-is-away';
import { isNotLetInYet } from './who-an-admin-did-not-let-in';
import { theNotJoinedYetLine } from './invited-not-joined-yet';
import { theCheckIn, yourCheckIn } from './which-check-in-it-is';
import { theCountSaid } from './this-sessions-count';
import { wasAQuietClose, AN_ANSWER } from './an-answer-includes-a-refusal';
import { checksInOnlyWhenTheyChoose } from './the-lead-checks-in-when-they-choose';
import { isShut } from './a-ground-that-has-ended';
import { sentencesIn } from '../presentation/where-a-sentence-actually-ends';
import { inTheTeamsNumbering } from '../board/which-round-is-open';

/**
 * WHAT NEEDS YOU, GATHERED ACROSS EVERY CHECK-IN YOU CAN SEE (C1, U.5). The one read behind Today,
 * the count beside Today in the sidebar, and the "3 new" on "Choose an organisation".
 *
 * IT CANNOT SHOW MORE THAN THE READER ALREADY SEES. It is worked out only from the check-ins list as
 * `GroundsService.list()` gives it to this reader, which is already cut to what they may read, and
 * from the approvals queue, which only an admin is given. It adds no query of its own, so it cannot
 * reach a check-in, a report or a person the reader could not open anyway. Nothing here counts a
 * person's load across check-ins, and nothing says how anybody's answers were rated.
 *
 * WHO IS NAMED. "Omar hasn't yet" is said only to whoever runs that check-in, or an admin of the
 * organisation, who both see who has answered on the check-in's own page. A participant is told
 * about their own turn, never about who else is late.
 *
 * The sentences are written here, once, so every place that shows them says the same words. Dates
 * and times are not: the server does not know the reader's clock, so "Tomorrow, 4pm" is left to the
 * screen, which gets the moment itself.
 */

/** Today's one line while the lead holds her invitations, in Hafsah's words (3 November 2026). */
export const theInvitationsReadyToSend = (n: number) => (n === 1 ? '1 invitation ready to send' : `${n} invitations ready to send`);
/** The button beside it, the same words as setup's own (client FillsInAsYouTalk). */
export const sendTheInvitations = (n: number) => (n === 1 ? 'Send 1 invitation' : `Send ${n} invitations`);

export type NeedKind = 'ready' | 'decide' | 'look' | 'your_turn';

export interface Need {
  key: string;
  /** The coloured edge: ready to read, a decision, something to look at, or `your_turn`, your own check-in to start (starting your turn is not a decision, request 97c). */
  kind: NeedKind;
  title: string;
  detail: string | null;
  action: { label: string; to: string };
  groundId: string;
  /** On your own turn only: whether it is your first check-in in this check-in. Today says it in the title; the You board says it under the check-in's name. */
  first?: boolean;
  /** Whose organisation it belongs to, so "Choose an organisation" can count each one's. */
  organizationId: string;
  /**
   * What the lead presses on the check-in's board for this item, as the board serves it to her: a decision's "Yes" and "No",
   * or the one named button to where it is settled (request 112 b). The board draws Today's items for its own check-in
   * (R7-4), so this is how a decision keeps its buttons there. Only on an item from a check-in the reader runs.
   */
  boardAction?: unknown;
  /**
   * Where a decision from the board's own rows comes from, in the prototype's words, said after its why on the board: "You", "This comes
   * from Amani Wekesa.", "This comes from a blocker that keeps coming back." or "Decision needed" (second board review, wording).
   */
  from?: string;
  /** Set on an item that is one of the risk store's risks, so the lead's weekly letter, which reads this list, says it under what is at risk (R7-8). */
  aRisk?: true;
  /**
   * MISSED CHECK-INS, told to the person first (decision 136). Only on the person's own item about their own missed check-ins: the check-in where
   * the reason they give is kept, and the reason they already gave. Never on anybody else's Today.
   */
  missedReason?: { checkInId: string; given: string | null };
  /** The check-in this item belongs to, in its own words (request 152, 2), so a reader in several can see which one. Empty where the item is not about one check-in. */
  checkInLabel?: string;
  /** The ids of the records it is about (a wait, a promise, a risk's item, a request, a fee note), so Today says each thing once (what-needs-you-said-once.ts). */
  about?: string[];
}

export interface ComingUp {
  /** When, as a moment. The screen says it in the reader's own time. */
  at: string;
  what: string;
  to: string;
  /** The check-in it is about, and the day that check-in started, so two close names can be told apart by the thing and not by a clause in the sentence (request 193). */
  groundId?: string;
  checkInStartedOn?: string;
  /** A day with no time, such as the day a check-in ends (stored as midnight). The screen says the day alone, never "3am" (screenshot audit, 17 December). */
  dayOnly?: true;
}

/** The check-in a "coming up" row is about, by id, with the day it started when that is known. */
function aboutTheCheckIn(g: { id: string; createdAt?: string | Date | null }): { groundId: string; checkInStartedOn?: string } {
  const started = g.createdAt ? new Date(g.createdAt) : null;
  return { groundId: g.id, ...(started && !Number.isNaN(started.getTime()) ? { checkInStartedOn: started.toISOString() } : {}) };
}

export interface WhatNeedsYou {
  needs: Need[];
  count: number;
  /** One sentence under the date: who has checked in, or that your check-in is open. */
  line: string | null;
  comingUp: ComingUp[];
  /** For an admin whose organisation is on its free trial: "Your free month has started, WhatsApp included. It ends on 12 November 2026." */
  freeTrial?: string | null;
  /** "You can also check in on WhatsApp.", with "Connect WhatsApp", when one of the reader's own check-ins is there to answer (fix list, item 5). */
  checkInOnWhatsApp?: { says: string; link: string; label: string } | null;
  /** The check-in the line is about, when the reader runs it. */
  lineGroundId?: string | null;
  /** The one person the line names as not checked in yet, for the lead who runs it: the board's own nudge, offered beside the line. */
  lineNudge?: { groundId: string; participantId: string; firstName: string } | null;
  /** Who the line says was invited and has not joined yet, for the lead who runs it: their invitation, sent again on her press. */
  lineResend?: { groundId: string; participantIds: string[]; firstNames: (string | null)[] } | null;
  /** The invitations the lead held ready while she checked in on her own first: the line says how many, and "Send N invitations" sends them. */
  lineReadyToSend?: { groundId: string; count: number; label: string } | null;
  /** "Since yesterday": what moved since the round before, for the check-in the line is about. */
  sinceYesterday?: { heading: string; says: string; also: string | null } | null;
}

/** The parts of a check-ins list row this reads. Everything else on the row is ignored. */
export interface ListedCheckIn {
  id: string;
  label: string;
  status?: string | null;
  organizationId: string;
  initiatorId?: string | null;
  /* For telling two check-ins of the same name apart: when it started, and who runs it. */
  createdAt?: string | Date | null;
  initiator?: { firstName?: string | null } | null;
  closedAt?: string | Date | null;
  resolvedAt?: string | Date | null;
  endsAt?: string | Date | null;
  reportWaitingForMe?: boolean;
  /** The one count, as the list serves it (the-count-as-served.ts). */
  theCount?: TheCountAsServed | null;
  latestSummary?: string | null;
  cadence?: string | null;
  /** When the team report was last shared, as the list serves it. */
  report?: { releasedAt?: string | Date | null } | null;
  /** The report's first difference, by name, where this reader may read the report: "Jane and John see the Westgate deal differently." */
  whoDiffers?: string | null;
  /** How many invitations the lead holds ready until she sends them; served only to whoever runs it. */
  readyToSend?: number | null;
  /** The reader's own check-in waiting for them here (yourTurnIn), as the list serves it. */
  yourTurn?: YourTurn | null;
  participants?: { id: string; userId?: string | null; notLetIn?: boolean; user?: { firstName?: string | null } | null }[];
  checkIns?: {
    id: string;
    participantId: string;
    sessionNumber: number;
    status: string;
    availableFrom?: string | Date | null;
    completedAt?: string | Date | null;
    isSetup?: boolean | null;
  }[];
  glance?: { progress?: { roundsDone?: number; roundsPlanned?: number | null; answeredThisRound?: number; ofPeople?: number; waitingOn?: string[]; openRound?: number } } | null;
}

export interface WaitingForApproval {
  id: string;
  label: string;
  createdBy: string;
  organizationId?: string;
}

export interface Reader {
  userId: string;
  role?: string | null;
  organizationId: string;
  /** When Groundwork paused for this organisation, if it is paused now: a round that opened then could not be answered, so Today does not say who missed it. */
  pausedFrom?: Date | string | null;
  /**
   * NOT LET INTO THE ORGANISATION YET (U.8 third review, PRIVACY).
   *
   * Faraji joined a check-in through an open link while there was no free seat for him; his
   * account and his participant row both exist (so `whatTheyMayRead` correctly calls him "own" -
   * he is not a stranger, and the ground-level rule has not changed for anybody it already covers),
   * but he is still waiting: queued for an admin to let him into the organisation, the
   * same hold `WhoIsWaitingAtTheDoorService` reads for "Almost in". He may do his own check-in from his
   * invitation meanwhile (26 November 2026) - but Today still read
   * "The report for Sales team, Q3 is ready… Read it" and "Your first check-in… Start it" for him,
   * because nothing here asked the question at all. This flag makes Today stop offering either
   * while it is true; it is the caller's job to know whether the reader is currently held (a report
   * being releasable to the ORGANISATION at large is a separate, engine-owned question - see
   * request to the engine workspace on whether a held person may read a shared report at all).
   */
  notLetIn?: boolean;
  /**
   * THE LAST DAY OF APPROVED LEAVE THAT COVERS TODAY, when the reader is away (week 23), as
   * "2026-10-02". Dates only. Their own check-in is still offered, because they may answer if they
   * want to, but it says the round does not wait for them and never that it has been open a while.
   */
  awayUntil?: string | null;
}

const DAY = 86_400_000;
/** After this long an open session has been waiting a while, and the row says for how long. */
const A_WHILE = 7;
/** How far ahead "Coming up" looks. */
const AHEAD = 14 * DAY;

const time = (d: string | Date | null | undefined) => (d ? new Date(d).getTime() : null);
const cap = (t: string) => `${t.charAt(0).toUpperCase()}${t.slice(1)}`;
const firstSentence = (text: string | null | undefined) => (text ? sentencesIn(text)[0]?.trim() || null : null);

function isOver(g: ListedCheckIn) {
  return isShut(g.status) || !!g.closedAt || !!g.resolvedAt;
}

function sessionsOf(g: ListedCheckIn) {
  return (g.checkIns ?? []).filter((c) => !c.isSetup);
}

/** The reader's own check-in waiting for them on one check-in: which one, and the day it opened. */
export interface YourTurn { checkInId: string; sessionNumber: number; openedAt: string | null }

/**
 * IS IT YOUR TURN HERE, ONCE, ON THE SERVER (release test, 21 November 2026: Olu's check-ins list said "Your turn" while his Today said
 * "Nothing needs you right now", because the list guessed in the browser and Today asked this). The earliest session of the reader's own
 * that has opened and that they have not answered (a decline is an answer), on a check-in that is not over, while Groundwork is not paused
 * and the reader has been let in. Being two behind is one thing to do. The list serves it on each row (`yourTurn`) and Today reads it.
 */
export function yourTurnIn(g: ListedCheckIn, reader: Pick<Reader, 'userId' | 'notLetIn' | 'pausedFrom'>, now: Date): YourTurn | null {
  if (isOver(g) || reader.notLetIn || reader.pausedFrom) return null;
  const me = (g.participants ?? []).find((p) => p.userId && p.userId === reader.userId);
  if (!me) return null;
  const at = now.getTime();
  const next = sessionsOf(g)
    .filter((c) => c.participantId === me.id && !(AN_ANSWER as string[]).includes(c.status) && hasOpened(c, at))
    .sort((a, b) => a.sessionNumber - b.sessionNumber)[0];
  if (!next) return null;
  const opened = time(next.availableFrom);
  return { checkInId: next.id, sessionNumber: next.sessionNumber, openedAt: opened ? new Date(opened).toISOString() : null };
}

/**
 * WHETHER A SESSION HAS OPENED FOR ITS PERSON (screens request 86). Its date has come, or somebody
 * has already started it: a session that is under way or finished is open whatever its `availableFrom`
 * still says, since that date only says when it was first offered. A started session with a later
 * date was read as "not open yet", so Today dropped the session the person was in the middle of.
 */
function hasOpened(c: { status: string; availableFrom?: string | Date | null }, at: number): boolean {
  return c.status === 'IN_PROGRESS' || c.status === 'COMPLETED' || (time(c.availableFrom) ?? 0) <= at;
}

/** The latest session that has opened. A session scheduled for later already has its rows. */
function openSession(g: ListedCheckIn, now: number): number {
  const open = sessionsOf(g).filter((c) => hasOpened(c, now));
  return open.length ? Math.max(...open.map((c) => c.sessionNumber)) : 0;
}

/** "Omar has not checked in yet.", "Omar and Brian have not checked in yet.", "You have not checked in yet.", or a count. */
function whoHasNotYet(missing: { name: string | null; isMe: boolean }[]): string {
  /* Nobody left to name (request 118, 1): never "who[0]" of nothing. The caller says no line at all then. */
  if (!missing.length) return '';
  const said = missing.map((m) => (m.isMe ? 'you' : m.name));
  if (missing.length <= 2 && said.every(Boolean)) {
    const [a, b] = said as string[];
    const who = b ? `${a} and ${b}` : a;
    const onlyOne = missing.length === 1 && !missing[0].isMe;
    return `${who[0].toUpperCase()}${who.slice(1)} ${onlyOne ? 'has' : 'have'} not checked in yet.`;
  }
  return missing.length === 1 ? '1 person has not checked in yet.' : `${missing.length} people have not checked in yet.`;
}

/** "Omar did not check in before it closed.", for a session the clock closed with nothing said. */
function whoDidNotCheckIn(missed: { name: string | null; isMe: boolean }[]): string {
  if (!missed.length) return '';
  const said = missed.map((m) => (m.isMe ? 'you' : m.name));
  if (missed.length <= 2 && said.every(Boolean)) {
    const [a, b] = said as string[];
    const who = b ? `${a} and ${b}` : a;
    return `${who[0].toUpperCase()}${who.slice(1)} did not check in before it closed.`;
  }
  return missed.length === 1 ? '1 person did not check in before it closed.' : `${missed.length} people did not check in before it closed.`;
}

export function whatNeedsYou(
  listAsGiven: ListedCheckIn[],
  reader: Reader,
  waiting: WaitingForApproval[] = [],
  now: Date = new Date(),
  /** What is waiting for this reader to approve, already said (waiting-for-you-to-approve.ts). Only ever the approver's. */
  toApprove: Need[] = [],
  /** What the reader said they would do and is still open, and who is waiting on them, from each check-in's account (what-needs-you.service.ts). */
  promises: Need[] = [],
): WhatNeedsYou {
  /* Two check-ins of the same name read as two: "Sales team, Q4, started 2 September". A unique name reads as it is. */
  const toldApart = namesTheyCanTellApart(listAsGiven
    .filter((g) => (g.status ?? '') !== 'AWAITING_APPROVAL' && (g.status ?? '') !== 'DECLINED')
    .map((g) => ({ id: g.id, label: g.label ?? '', startedAt: g.createdAt, leadName: g.initiator?.firstName })));
  const list = listAsGiven.map((g) => (toldApart.has(g.id) ? { ...g, label: toldApart.get(g.id)! } : g));
  const at = now.getTime();
  const isAdmin = reader.role === 'ADMIN';
  const firstTurns: Need[] = [];
  const lateTurns: Need[] = [];
  const reports: Need[] = [];
  const decisions: Need[] = [];
  const otherTurns: Need[] = [];
  const ownReports: Need[] = [];
  const comingUp: ComingUp[] = [];
  let myOpenTurn: string | null = null;
  let line: { people: number; text: string } | null = null;
  let lineGroundId: string | null = null;
  let lineNudge: WhatNeedsYou['lineNudge'] = null;
  let lineResend: WhatNeedsYou['lineResend'] = null;
  let lineReadyToSend: WhatNeedsYou['lineReadyToSend'] = null;

  for (const g of list) {
    /* Not running yet: waiting for an admin, or for the person named to run it (said once below), or declined. */
    if (NOT_SHARED_YET.includes(g.status ?? '') || (g.status ?? '') === 'DECLINED') continue;
    const over = isOver(g);
    const me = (g.participants ?? []).find((p) => p.userId && p.userId === reader.userId) ?? null;
    const iRunIt = !!g.initiatorId && g.initiatorId === reader.userId;
    /* An admin who takes part in it reads it as a person in it does (decision 121, item 7). */
    const mayName = iRunIt || (isAdmin && g.organizationId === reader.organizationId && !me);
    const sessions = sessionsOf(g);
    const base = { groundId: g.id, organizationId: g.organizationId, ...(g.label?.trim() ? { checkInLabel: g.label.trim() } : {}) };
    /* THE TEAM'S ROUND, from the one clock the board and the list read (request 97a). Only where the row
       carries none is the latest session whose date has come used. */
    const teamRound = g.glance?.progress?.openRound ?? openSession(g, at);

    /*
     * NOT LET IN YET: OFFERED NEITHER A CHECK-IN NOR A REPORT (U.8 third review, PRIVACY).
     * A check-in this reader is not yet admitted to is not theirs to start or read about, whatever
     * their participant row already says - the conversation layer refuses them at the door anyway,
     * so offering it here was inviting them into a refusal (the same fault "offer only what the
     * server accepts" fixed elsewhere), and the report is exactly what CLAUDE.md's privacy rule
     * calls "released" - not yet something to hand somebody who has not been let into the reader.
     */
    const heldFromMyOwn = !!reader.notLetIn;

    /* READY, NOT SENT (Hafsah, 3 November 2026): until the lead sends the invitations she held, the line is how many are ready to send. */
    if (!over && iRunIt && (g.readyToSend ?? 0) > 0 && !lineReadyToSend) lineReadyToSend = { groundId: g.id, count: g.readyToSend!, label: sendTheInvitations(g.readyToSend!) };

    /*
     * PAUSED: NO CHECK-IN IS OPEN, AND TODAY SAYS SO (run 8, day 70). Joel read "Your check-in for Sales updates is open" and "Check in now", which led to
     * "isn't available any more". While the organisation is paused nothing is offered to start; whoever is not told by the quiet note on paying (a team
     * member, who is not an admin and runs nothing) reads the one sentence the WhatsApp reply says.
     */
    const paused = !!reader.pausedFrom;
    if (paused && !over && me && !isAdmin && !iRunIt) {
      otherTurns.push({ key: `paused-${g.id}`, kind: 'look', title: CHECK_INS_ARE_PAUSED, detail: null, action: { label: 'Read what is kept', to: `/grounds/${g.id}` }, ...base });
    }

    /* Your turn: served on the row by the one rule (yourTurnIn), which the check-ins list reads too. */
    let aTurnOfMineIsOpenHere = false;
    {
      const turn = yourTurnIn(g, reader, now);
      const next = turn ? { id: turn.checkInId, sessionNumber: turn.sessionNumber, availableFrom: turn.openedAt } : null;
      if (next) {
        /* Their own first, whatever the team's number (theirOwnSessionNumberIn): somebody added in session 3 still reads "Your first check-in". */
        const theirFirst = theirOwnSessionNumberIn((g.checkIns ?? []) as any, { participantId: me!.id, sessionNumber: next.sessionNumber }) === 1;
        const opened = time(next.availableFrom);
        const days = opened ? Math.floor((at - opened) / DAY) : 0;
        const need: Need = {
          key: `turn-${g.id}`,
          kind: 'your_turn',
          /*
           * ONE KIND OF ITEM, WORDED ONE WAY, AT TWO STAGES (screens request 154, item 7). This
           * read "Your first check-in for X" beside "Your own check-in for X", which is two
           * different distinctions in one list: first-or-not, and own-or-somebody-else's. Both
           * rows are the same thing - your own check-in, waiting for you - so they say so, and
           * differ only on where in the run it is.
           */
          title: theirFirst ? `Your first check-in for ${g.label}` : `Your next check-in for ${g.label}`,
          first: theirFirst,
          /*
           * The prototype's second line (today-lead.txt). "Everyone else's answers are read against
           * yours" is true only of the lead's own first check-in, so only they are told it. Nothing
           * in the product holds a closing time, so "It closes at 6pm" is never said.
           */
          detail: reader.awayUntil
            /*
             * BEING AWAY (week 23, found live 1 October 2026, item 6). Amani, on approved leave, read
             * "About two minutes." under her check-in, the same as anybody the round waits for. It now
             * says what the check-in page says, and that she may still answer.
             */
            ? `${theAwayLine('the person', null, reader.awayUntil)} You can still answer it if you want to.`
            : [
              `${A_CHECK_IN_TAKES}.`,
              /* The day it opened, never a count of days from the reading (request 117, part 9). */
              days > A_WHILE && opened ? `It opened on ${theDayInWords(new Date(opened), new Date(at))}.` : null,
            ].filter(Boolean).join(' '),
          action: { label: 'Start it', to: `/checkin/${next.id}` },
          ...base,
        };
        /* Not first among what needs them while they are away: the round does not wait for them. */
        if (reader.awayUntil) otherTurns.push(need);
        else if (theirFirst) firstTurns.push(need);
        else if (days > A_WHILE) lateTurns.push(need);
        else otherTurns.push(need);
        myOpenTurn ??= g.label;
        aTurnOfMineIsOpenHere = true;
      }
    }

    /* A released report you have not opened. */
    let reportLink: string | null = null;
    if (g.reportWaitingForMe && !heldFromMyOwn) {
      /*
       * A PARTICIPANT'S REPORT IS THEIR OWN (request 151, S1). Somebody who does not run the check-in reads their own
       * report, which lives at their own check-in's page; `/grounds/<id>/report` was an empty page for them. Their
       * latest finished check-in is the one linked. Whoever runs it, or an admin, keeps the check-in's report.
       */
      const myLatest = me && !mayName
        ? sessions
          .filter((c) => c.participantId === me.id && c.status === 'COMPLETED')
          .sort((a, b) => (time(b.completedAt) ?? 0) - (time(a.completedAt) ?? 0) || b.sessionNumber - a.sessionNumber)[0]
        : null;
      reportLink = myLatest ? `/checkin/${myLatest.id}/report` : `/grounds/${g.id}/report`;
      reports.push({
        key: `report-${g.id}`,
        kind: 'ready',
        /* "Today’s report for deal progress is ready." (the approved journey, stage 8): a daily check-in's report shared today is today's. */
        title: `${aReportOfToday(g, at) ? 'Today’s report' : 'The report'} for ${g.label} is ready`,
        /* Who differs, from the report (stage 8), or else the report's first sentence. */
        detail: g.whoDiffers ?? firstSentence(g.latestSummary),
        action: { label: 'Read it', to: reportLink },
        ...base,
      });
    }

    /* Every planned session is done, and how it ends is yours to decide. */
    const planned = g.glance?.progress?.roundsPlanned ?? null;
    const done = g.glance?.progress?.roundsDone ?? 0;
    /* Not while a check-in of your own here is still open: "Decide how it ends" beside "Your next check-in" for the same check-in said two opposite things (Mira's Today, runs 6 to 9). */
    if (!over && iRunIt && planned && done >= planned && !aTurnOfMineIsOpenHere) {
      decisions.push({
        key: `end-${g.id}`,
        kind: 'decide',
        title: `Decide how ${g.label} ends`,
        detail: 'The last check-in is done.',
        action: { label: 'Decide', to: `/grounds/${g.id}` },
        ...base,
      });
    }

    /*
     * Your own report from a check-in you finished in the last day. Only you are given it. ONE ITEM PER REPORT (screenshot audit,
     * 17 December): for somebody who does not run the check-in, the report above already is this same report, so Halima read
     * "The report for D1X is ready" and "Your own report for D1X is ready", both opening one page. Whoever runs it has two reports.
     */
    if (me && !heldFromMyOwn) {
      const last = sessions
        .filter((c) => c.participantId === me.id && c.status === 'COMPLETED' && !wasAQuietClose(c as any) && (time(c.completedAt) ?? 0) > at - DAY)
        .sort((a, b) => (time(b.completedAt) ?? 0) - (time(a.completedAt) ?? 0))[0];
      if (last && reportLink !== `/checkin/${last.id}/report`) {
        ownReports.push({
          key: `own-${g.id}`,
          kind: 'ready',
          title: `Your own report for ${g.label} is ready`,
          detail: null,
          action: { label: 'Read it', to: `/checkin/${last.id}/report` },
          ...base,
        });
      }
    }

    /* Who has checked in, for whoever runs it or an admin. The check-in with the most people wins. */
    if (!over && mayName) {
      /* The session the one count is about, where the list serves it (Hafsah, 30 October 2026, first-experience round 3). */
      const served = g.theCount?.said ? theClocksSessionIn(g.theCount) : null;
      const n = served ? g.theCount!.session : teamRound;
      /* Somebody an admin has not let in cannot be asked, so is neither counted nor named (request 95, decision 77). */
      const notLetInIds = new Set((g.participants ?? []).filter(isNotLetInYet).map((p) => p.id));
      const rows = sessions.filter((c) => c.sessionNumber === n && !notLetInIds.has(c.participantId));
      /* While paused nothing is open, and a round that opened in a pause was never sent to anybody: nobody has "not checked in" or "did not check in before it closed" for it (run 6, day 90). */
      const couldNotBeAnswered = !!reader.pausedFrom || rows.length > 0 && rows.every((c) => !aRoundCouldHaveBeenAnswered(c.availableFrom ?? null, { pausedFrom: reader.pausedFrom }));
      /*
       * ONE COUNT (U.5 review). The list row says "1 of 2 answered" from the check-in's own rule for
       * who is expected this session (someone whose invitation has lapsed, or who has not joined, is
       * not waited on). This sentence counted every row and said "1 of 3". Where the list gives that
       * count, it is used here, with the same people named.
       */
      const counted = g.glance?.progress;
      const useCounted = !!counted && typeof counted.ofPeople === 'number' && Array.isArray(counted.waitingOn);
      const heldOut = useCounted ? counted!.waitingOn!.filter((id) => notLetInIds.has(id)).length : 0;
      const total = served ? served.onTheCheckIn.length : useCounted ? counted!.ofPeople! - heldOut : rows.length;
      const answered = served ? served.answered.length : useCounted ? counted!.answeredThisRound ?? 0 : rows.filter((c) => c.status === 'COMPLETED').length;
      /*
       * NOBODY IS WAITED ON FOR A SESSION THAT HAS NOT OPENED, OR ON A DAY THEY CHECKED IN (polish round 15; board/a-day-they-checked-in.ts).
       * Wanjiru's Today read "Aisha has not checked in yet" every evening that week, about the next day's session written ahead of time, on
       * days Aisha had answered. On a check-in that opens each working day, answering any session today is checking in today.
       */
      const theirSessions = (pid: string) => sessions.filter((c) => c.participantId === pid).map((c: any) => ({
        ...c, answers: Array.isArray(c.turns) ? c.turns.length : null, firstAnsweredAt: Array.isArray(c.turns) ? c.turns[0]?.createdAt ?? null : null,
      }));
      const opensDaily = String((g as any).cadence ?? '').toUpperCase() === 'DAILY';
      const theDay = theDayIn(new Date(at), THE_PRODUCTS_OWN_ZONE);
      const checkedInToday = (pid: string) => opensDaily && theDaysTheyCheckedIn(theirSessions(pid), THE_PRODUCTS_OWN_ZONE).has(theDay);
      const notOpenYet = (pid: string) => rows.some((c) => c.participantId === pid && c.status === 'NOT_STARTED' && (time(c.availableFrom) ?? 0) > at);
      const waitingIds = (useCounted ? counted!.waitingOn!.filter((id) => !notLetInIds.has(id)) : rows.filter((c) => c.status !== 'COMPLETED').map((c) => c.participantId))
        .filter((id) => !notOpenYet(id) && !checkedInToday(id));
      /*
       * NOBODY LEFT WHO CAN BE ASKED (request 118, 1). The count people read ("4 of 5") is the round header's;
       * who is still waited on is the round-closing rule's, which also leaves out somebody not let in yet or
       * whose invitation lapsed. Where that leaves nobody to wait on, there is nobody to name or chase, so
       * Today says nothing about this round, rather than "4 of 5 have checked in." with nobody missing. This
       * threw "Cannot read properties of undefined" and Rukia's Today was a 500.
       */
      /*
       * A MISS STAYS IN THE COUNT (night quality run 1, problem 4: Jared Okoth). A session the clock closed with nothing said is not
       * waited on any more, so it was in neither list and Today said nothing about the round. It is a miss, said as one. Never the
       * lead's own row, or an optional one: they check in when they choose (decision 133).
       */
      const byId = new Map((g.participants ?? []).map((p) => [p.id, p]));
      const missedIds = [...new Set(rows
        .filter((c: any) => !c.optional && wasAQuietClose(c) && !waitingIds.includes(c.participantId))
        .filter((c) => !checksInOnlyWhenTheyChoose(byId.get(c.participantId) as any, g.participants as any))
        .filter((c) => !rows.some((o: any) => o.participantId === c.participantId && o.status === 'COMPLETED' && !wasAQuietClose(o)))
        /* A session left quiet on a day they answered another is no miss: that day they checked in. */
        .filter((c: any) => !opensDaily || !aQuietSessionOnADayTheyCheckedIn({ ...c, answers: Array.isArray(c.turns) ? c.turns.length : null }, theirSessions(c.participantId), THE_PRODUCTS_OWN_ZONE))
        .map((c) => c.participantId))];
      if (!couldNotBeAnswered && n > 0 && total > 1 && answered < total && (waitingIds.length > 0 || missedIds.length > 0) && (!line || total > line.people)) {
        const who = (id: string) => {
          const p = byId.get(id);
          return { name: p?.user?.firstName?.trim() || null, isMe: !!p?.userId && p.userId === reader.userId };
        };
        const missing = waitingIds.map(who);
        const missed = missedIds.map(who);
        /* Invited, not joined yet: named apart, never as missed and never in the count (decision 8 redone). */
        const notJoined = theNotJoinedYetLine((g.participants ?? []).filter((p: any) => p.notJoinedYet && !p.notLetIn && !p.managingOnly).map((p: any) => p?.user?.firstName?.trim() || null));
        const said = [whoHasNotYet(missing), whoDidNotCheckIn(missed), notJoined].filter(Boolean).join(' ');
        lineGroundId = iRunIt ? g.id : null;
        lineNudge = iRunIt && waitingIds.length === 1 && !missedIds.length && missing[0]?.name && !missing[0].isMe
          ? { groundId: g.id, participantId: waitingIds[0], firstName: missing[0].name }
          : null;
        /* "Send it to them again" (stage 8): the invitation sent again to whoever was invited and has not joined yet, by the lead's own press. */
        const notJoinedIds = served ? served.notJoined.filter((id) => !notLetInIds.has(id)) : [];
        lineResend = iRunIt && notJoinedIds.length
          ? { groundId: g.id, participantIds: notJoinedIds, firstNames: notJoinedIds.map((id) => byId.get(id)?.user?.firstName?.trim() || (byId.get(id) as any)?.nameGiven?.trim() || null) }
          : null;
        line = {
          people: total,
          /* The one count's own sentence, then who it is waiting on by name: "In the Weekly Sales Check-in, one of the three people has
             answered session 1. Two more ... have not joined yet. Sarah and David have not checked in yet." The same words the board and
             the check-in's page say (this-sessions-count.ts). */
          text: served
            /* Where the count names who is missing (whoSays), it is the whole line; where it names nobody, who it waits on is said after it. */
            ? `In ${g.label}, ${g.theCount!.said!.says.charAt(0).toLowerCase()}${g.theCount!.said!.says.slice(1)}${g.theCount!.said!.whoSays ? '' : [whoHasNotYet(missing), whoDidNotCheckIn(missed)].filter(Boolean).map((x) => ` ${x}`).join('')}`
            /* Otherwise the one count's own words for the session, then who it waits on. */
            : `In ${g.label}, ${theCountSaid(answered, total, 0, n).charAt(0).toLowerCase()}${theCountSaid(answered, total, 0, n).slice(1)}. ${answered === 0 ? [whoDidNotCheckIn(missed), notJoined].filter(Boolean).join(' ') : said}`.trim(),
        };
      }
    }

    /*
     * Coming up: the next check-in that opens, said as the board says it (request 97a). For somebody who
     * runs the check-in it is the team's: the first round after the one that is open, the same for every
     * person who runs it. For a person it is their own, said as theirs, because one person's next
     * check-in can be a round ahead of the team's.
     */
    if (!over) {
      let future: { sessionNumber: number; at: number; theirNext?: boolean } | undefined;
      if (mayName) {
        /*
         * THE TEAM'S NEXT CHECK-IN IS THE BOARD'S (request 122, part 2): the first session after the open round that has
         * not opened for anybody, on the earliest day it opens. Today said "The second check-in for Sales team, Q3
         * opens." on 4 October while the board said "Session 2 opened on 30 September." and "Session 3 opens on
         * 7 October.", because one person's later row for a session that had already opened for the others was read as
         * the team's next. Somebody not let in yet is not part of the team's clock (decision 77).
         */
        const held = new Set((g.participants ?? []).filter(isNotLetInYet).map((p) => p.id));
        /* In the team's numbering (retest 19, D-08-R17-02): R9-08's Today said "The fourth check-in ... opens" on 28 January, from Bakari's
           own row number, where the board says check-in 2. */
        const team = inTheTeamsNumbering(sessions.filter((c) => !held.has(c.participantId)) as any[]) as typeof sessions;
        for (const n of [...new Set(team.filter((c) => c.sessionNumber > teamRound).map((c) => c.sessionNumber))].sort((a, b) => a - b)) {
          const rowsOfIt = team.filter((c) => c.sessionNumber === n);
          if (rowsOfIt.some((c) => hasOpened(c, at))) continue;
          const day = rowsOfIt.map((c) => time(c.availableFrom)).filter((t): t is number => t !== null && t > at).sort((a, b) => a - b)[0];
          if (day !== undefined && day <= at + AHEAD) future = { sessionNumber: n, at: day };
          break;
        }
      } else if (me) {
        const mineNext = sessions
          .filter((c) => c.participantId === me.id)
          .filter((c) => {
            const t = time(c.availableFrom);
            /* A session somebody has started has opened; it is not "coming up" (request 86). */
            return t !== null && t > at && t <= at + AHEAD && c.status !== 'IN_PROGRESS' && c.status !== 'COMPLETED';
          })
          .sort((a, b) => (time(a.availableFrom) ?? 0) - (time(b.availableFrom) ?? 0))[0];
        /*
         * "YOUR FIFTH CHECK-IN" ONLY WHEN THEY HAVE ANSWERED FOUR (night quality run 2). Jared read "Your fifth check-in ... opens." with
         * two answered: two of his four closed by the clock with nothing said. The number is the record's count of check-ins they answered.
         */
        if (mineNext) {
          const answered = sessions.filter((c: any) => c.participantId === me.id && !c.isSetup && c.status === 'COMPLETED' && !wasAQuietClose(c)).length;
          future = { sessionNumber: mineNext.sessionNumber, at: time(mineNext.availableFrom)!, ...(answered + 1 !== mineNext.sessionNumber ? { theirNext: true } : {}) };
        }
      }
      if (future) {
        comingUp.push({
          at: new Date(future.at).toISOString(),
          /* The name is in quotation marks, so a name with a comma in it ("Wanjiru, first 90 days") is not read as two pieces (B-167). */
          what: mayName ? `${cap(theCheckIn(future.sessionNumber))} for “${g.label}” opens.` : `${future.theirNext ? 'Your next check-in' : yourCheckIn(future.sessionNumber)} for “${g.label}” opens.`,
          to: `/grounds/${g.id}`,
          ...aboutTheCheckIn(g),
        });
      }
      const ends = time(g.endsAt);
      if ((iRunIt || me) && ends !== null && ends > at && ends <= at + AHEAD) {
        /* The end date is a day, not a moment, and it is the check-in that ends ("D1X Pest control offer ends." read as the offer ending). */
        comingUp.push({ at: new Date(ends).toISOString(), dayOnly: true, what: `The “${g.label}” check-in ends.`, to: `/grounds/${g.id}`, ...aboutTheCheckIn(g) });
      }
    }
  }

  /* Only an admin is given the queue. Said here as well, so nobody else is ever shown one. */
  if (isAdmin) {
    for (const w of waiting) {
      decisions.push({
        key: `approve-${w.id}`,
        kind: 'decide',
        title: `${w.label} is waiting for you to approve it`,
        detail: `${w.createdBy} set it up. Nothing goes out until you approve it.`,
        /* To People and setup, where Approve and "Not this one" are: the check-in's own address landed an admin who is not in it on the
           board, which has no Approve (20-day run, D-053). */
        action: { label: 'Look at it', to: `/grounds/${w.id}?tab=people` },
        groundId: w.id,
        organizationId: w.organizationId ?? reader.organizationId,
        ...(w.label?.trim() ? { checkInLabel: w.label.trim() } : {}),
      });
    }
  }

  /* A CHECK-IN SOMEBODY ELSE SET UP FOR THE READER TO RUN, waiting for their yes (D-271W): Thabo's Today said nothing about the one Baraka
     set up for him. Read from its stored status, and gone once he confirms it. */
  for (const g of listAsGiven) {
    if ((g.status ?? '') !== 'AWAITING_LEAD' || !g.initiatorId || g.initiatorId !== reader.userId) continue;
    decisions.push({
      key: `confirm-${g.id}`,
      kind: 'decide',
      title: `“${g.label}” is waiting for you to confirm it`,
      detail: 'It was set up for you to run. Nobody in it is invited until you confirm it.',
      action: { label: 'Look at it and confirm', to: `/grounds/${g.id}?tab=people` },
      groundId: g.id,
      organizationId: g.organizationId ?? reader.organizationId,
      ...(g.label?.trim() ? { checkInLabel: g.label.trim() } : {}),
    });
  }

  decisions.push(...toApprove);
  /* What you do first, then what you read (screenshot audit, 17 December): reports are to read, so they come after every turn, decision and promise. */
  const needs = [...firstTurns, ...lateTurns, ...decisions, ...otherTurns, ...promises, ...reports, ...ownReports];
  /* A CHECK-IN THE READER SET UP THAT AN ADMIN HAS NOT ACCEPTED YET, read from its stored status: Kwabena's Today said only "Nothing needs you
     right now." the minute after he set one up (20-day run, day 2). Once an admin accepts it, its status moves on and this line goes with it. */
  const mineWaiting = listAsGiven.filter((g) => (g.status ?? '') === 'AWAITING_APPROVAL' && !!g.initiatorId && g.initiatorId === reader.userId);
  const waitingLine = mineWaiting.length === 0
    ? null
    : mineWaiting.length === 1
      ? `“${mineWaiting[0].label}” is waiting for an admin in your organisation to accept it. Nobody is invited until they do.`
      : `${mineWaiting.length} check-ins you set up are waiting for an admin in your organisation to accept them. Nobody is invited until they do.`;
  const said = lineReadyToSend
    ? theInvitationsReadyToSend(lineReadyToSend.count)
    : (line as { text: string } | null)?.text ?? (myOpenTurn ? `Your check-in for ${myOpenTurn} is open.` : null) ?? waitingLine;
  return {
    needs,
    count: needs.length,
    line: said,
    ...(lineReadyToSend ? { lineGroundId: lineReadyToSend.groundId, lineReadyToSend } : line ? { lineGroundId, lineNudge, lineResend } : {}),
    comingUp: comingUp.sort((a, b) => time(a.at)! - time(b.at)!).slice(0, 5),
  };
}


/** A daily check-in whose team report was shared on the reader's day, in the product's own zone: "Today’s report". */
function aReportOfToday(g: ListedCheckIn, at: number): boolean {
  const shared = time(g.report?.releasedAt);
  return String(g.cadence ?? '').toUpperCase() === 'DAILY' && shared != null && theDayIn(new Date(shared), THE_PRODUCTS_OWN_ZONE) === theDayIn(new Date(at), THE_PRODUCTS_OWN_ZONE);
}

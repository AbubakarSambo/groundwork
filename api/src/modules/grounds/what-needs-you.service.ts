import { theWeekSays, theWeeksSay, A_WEEK_TO_SAY_YES_MS } from '../participants/a-guest-is-a-guest-from-the-moment-they-are-added';
import { theDirectionWaitingForYou } from '../direction/direction.service';
import { theInterviewOnToday } from '../assistant/the-role-interview';
import { GUESTS_ARE_FREE_SAYS } from '../../common/seats';
import { whenTheseOrganisationsPaused } from '../billing/the-trial-grace';
import { herOwnDecisions, theMattersSheActsOn } from '../outstanding/what-an-assistant-acts-on';
import { theQuietHoursNow } from '../../common/the-clock';
import { eachQuestionOnce, aDirectionPastItsDay } from './today-says-each-thing-once';
import { theInvoicesLateToRaiseFor } from '../board/raising-invoices-on-time';
import { Injectable, Optional } from '@nestjs/common';
import { theCheckInsHeldForASeat } from '../participants/held-for-a-seat';
import { ModuleRef } from '@nestjs/core';
import { ConfigService } from '@nestjs/config';
import { connectWhatsAppFor, YOU_CAN_ALSO_CHECK_IN_ON_WHATSAPP } from '../whatsapp/connect-whatsapp';
import { keptOffThePhone } from '../whatsapp/a-check-in-kept-off-the-phone';
import { BoardService } from '../board/board.service';
import { whatTheBoardAsksOfTheLead } from './what-the-board-asks-of-the-lead';
import { whoIsNotLetInYet } from './who-an-admin-did-not-let-in';
import { whoHasNotJoinedYet } from './invited-not-joined-yet';
import { theFreeTrialLine } from './the-free-trial-on-today';
import { PrismaService } from '../prisma/prisma.service';
import { BillingService } from '../billing/billing.service';
import { GroundsService } from './grounds.service';
import { whatNeedsYou, type Need, type WhatNeedsYou } from './what-needs-you';
import { LeaveBoardService } from '../suites/the-leave-board.service';
import { whoIsAwayOn } from '../suites/who-is-away';
import { TimeSheetsService } from '../suites/the-time-sheets.service';
import { SpendingService } from '../suites/the-spending.service';
import { SpendingForFinanceService } from '../suites/the-spending-for-finance.service';
import { waitingForYouToApprove } from './waiting-for-you-to-approve';
import { ReviewsService } from '../suites/the-reviews.service';
import { reviewsToStartOnToday, yourReviewsOnToday } from './a-review-on-today';
import { aQuestionOnToday, inQuotes } from '../suites/a-question-about-a-request';
import { leaveInWords, spendInWords } from '../suites/a-request-in-words';
import { peersAreNamedOn } from '../reports/peers-are-named';
import { theAccountOf } from '../account/the-account';
import { theAccountForThisReader } from '../account/the-account-for-this-reader';
import { theThingWaitedFor } from '../board/a-wait-said-in-full';
import { whatEachLabelIsCalled, withoutInternalLabelsIn } from '../reports/no-internal-label-reaches-anyone';
import { everythingOutstandingFor } from '../engagement/the-leads-daily-nudge';
import { whatTheLeadIsToldOnToday } from '../engagement/what-the-lead-is-told-on-today';
import { whatNeedsYouSaidOnce } from './what-needs-you-said-once';
import { TheWeeklyReportService } from '../reports/the-weekly-report.service';
import { whatTodayReads } from '../reports/what-today-reads-from-the-record';
import { whatThePersonIsToldAboutMissing, keepTheirReason } from './missed-check-ins';
import { withWhatEachPersonSent } from '../board/did-they-say-anything';

/**
 * WHAT YOU SAID YOU WOULD DO, STILL OPEN, AND WHO IS WAITING ON YOU, FROM EACH CHECK-IN'S ACCOUNT (retest 26, D-02-R26-03, D-03-R26-03).
 * Today read its promises from the You page's own reading, which listed "Then I phone the broker Wednesday morning for a copy" that no
 * board holds, and read no wait on the reader at all, so Moses's Today said 2 things while My work said 3 with Patrick's two waits on him.
 * Both now come from the account of each check-in the reader is in, cut for them by the one filter, as My work reads the waits. Whoever
 * runs a check-in is told its waits by its board (whatTheirBoardsAsk), so only a person in it is told them here. A guest's "who is waiting
 * on me" in Ask reads this too (retest 31, D-01-R31-01).
 */
export async function whatYourCheckInsHoldForYou(prisma: any, userId: string, organizationId: string, here: any[]): Promise<Need[]> {
  const out: Need[] = [];
  for (const g of here) {
    const me = (g.participants ?? []).find((p: any) => p.userId === userId);
    if (!me) continue;
    const runsIt = g.initiatorId === userId;
    const cut = theAccountForThisReader(await theAccountOf(prisma, g.id), { participantId: me.id, runsIt });
    const label = String(g.label ?? 'this check-in');
    for (const p of cut.promises.filter((x) => x.participantId === me.id && x.theySaidIt && x.status === 'UNKNOWN')) {
      out.push({ key: `promise-${p.id}`, kind: 'look', title: p.text, detail: `You said you would do this in ${label}. It is still open.`, action: { label: 'Look at it', to: '/you' }, groundId: g.id, organizationId, checkInLabel: label, about: [p.id] } as Need);
    }
    if (runsIt) continue;
    const named = peersAreNamedOn(g, { participantId: me.id });
    for (const w of cut.waits.filter((x) => x.open && x.onParticipantId === me.id && x.fromParticipantId !== me.id)) {
      const from = (g.participants ?? []).find((p: any) => p.id === w.fromParticipantId);
      const who = named && from ? [from.user?.firstName, from.user?.lastName].filter(Boolean).join(' ') || String(from.nameGiven ?? '').trim() : '';
      out.push({ key: `wait-${w.id}`, kind: 'look', title: `${who || `Somebody in ${label}`} is waiting on you for ${theThingWaitedFor(w.what, me.id)}.`, detail: `This is in ${label}.`, action: { label: 'Look at it', to: `/grounds/${g.id}` }, groundId: g.id, organizationId, checkInLabel: label, about: [w.id] } as Need);
    }
  }
  return out;
}

/**
 * THE ONE READ OF "WHAT NEEDS YOU" (C1, U.5), for Today and for "Choose an organisation".
 *
 * Built only from what this reader is already given: `GroundsService.list()`, which applies the one
 * rule for who reads which check-in, the approvals queue, which is asked for only when the reader
 * is an admin of that organisation, and what each suite board serves this reader. See what-needs-you.ts.
 */
@Injectable()
export class WhatNeedsYouService {
  constructor(
    private prisma: PrismaService,
    private grounds: GroundsService,
    @Optional() private leave?: LeaveBoardService,
    @Optional() private time?: TimeSheetsService,
    @Optional() private spend?: SpendingService,
    @Optional() private reviews?: ReviewsService,
    @Optional() private finance?: SpendingForFinanceService,
    @Optional() private readonly moduleRef?: ModuleRef,
    @Optional() private readonly config?: ConfigService,
  ) {}

  /**
   * "YOU CAN ALSO CHECK IN ON WHATSAPP" ON TODAY (fix list, item 5): served only when one of the reader's own check-ins is
   * there to answer, one of those is not kept in the app, and WhatsApp is on for their organisation with Groundwork's
   * number to write to. Not for somebody who already writes from their number. Null otherwise.
   */
  async checkInOnWhatsAppFor(userId: string, email: string, organizationId: string, needs: Need[]): Promise<{ says: string; link: string; label: string } | null> {
    try {
      if (!this.config) return null;
      const toAnswer = needs.filter((n) => /^\/checkin\/[^/]+$/.test(n.action?.to ?? '') && n.groundId).map((n) => n.groundId as string);
      if (!toAnswer.length) return null;
      const grounds: { overWhatsApp?: boolean | null }[] = await (this.prisma as any).ground.findMany({ where: { id: { in: [...new Set(toAnswer)] }, organizationId }, select: { overWhatsApp: true } });
      if (!grounds.some((g) => !keptOffThePhone(g))) return null;
      const connect = await connectWhatsAppFor(this.prisma, this.config, { organizationId, userId, email });
      return connect ? { says: YOU_CAN_ALSO_CHECK_IN_ON_WHATSAPP, link: connect.link, label: connect.says } : null;
    } catch {
      return null;
    }
  }

  /**
   * WHAT THE BOARD ASKS OF THIS READER, for each check-in they run (request 122): the board's own `leadActions` and
   * `decisions`, read as this reader, so Today and the board say the same. Never an error on Today: a board that
   * cannot be read is nothing here. See what-the-board-asks-of-the-lead.
   */
  private async whatTheirBoardsAsk(userId: string, here: any[]): Promise<Need[]> {
    const board = this.moduleRef?.get(BoardService, { strict: false });
    if (!board) return [];
    /* A check-in that has ended is still read: while its board lists something for the lead, Today cannot say "Nothing needs you right now" (run 8, day 89). The board decides what it lists. */
    const mine = here.filter((g) => !!g.initiatorId && g.initiatorId === userId);
    const read = await Promise.all(mine.map((g) =>
      Promise.resolve().then(() => board.get(g.id, userId)).then((b) => whatTheBoardAsksOfTheLead(b, g)).catch(() => [] as Need[]),
    ));
    /* One question, once, naming the check-ins it is for (today-says-each-thing-once.ts). */
    return eachQuestionOnce(read.flat());
  }

  /** For an admin, who sets the company's direction: its aim's day has passed, so what is it now (today-says-each-thing-once.ts). */
  private async aDirectionPastItsDayFor(organizationId: string, role: string): Promise<Need[]> {
    if (role !== 'ADMIN') return [];
    const d = await Promise.resolve((this.prisma as any).directionVersion?.findFirst?.({ where: { organizationId }, orderBy: { version: 'desc' }, select: { now: true, setAt: true } })).catch(() => null);
    const need = aDirectionPastItsDay(d ?? null, organizationId, theQuietHoursNow());
    return need ? [need] : [];
  }

  /**
   * PERFORMANCE REVIEWS ON TODAY (item 16), from the reviews suite's own reads as this reader: their own
   * reviews once somebody has started them (`mine`), and the reviews ready for them to start (the
   * board's `mayStart`). The board is asked for every reader, because the rules can name a member to
   * write a review (decision 85), and the board itself decides who may open it: a member nobody names,
   * or a suite that is off, is refused, which is "nothing here", never an error on Today. See
   * a-review-on-today.ts.
   */
  private async reviewsFor(userId: string, organizationId: string): Promise<Need[]> {
    if (!this.reviews) return [];
    const reader = { userId, organizationId };
    const now = theQuietHoursNow();
    const [mine, next] = await Promise.all([
      this.reviews.mine(reader).catch(() => []),
      this.reviews.board(reader, now).then((b) => b.next).catch(() => []),
    ]);
    return [...yourReviewsOnToday(mine, organizationId, now), ...reviewsToStartOnToday(next, organizationId, now)];
  }

  /**
   * A QUESTION ABOUT YOUR OWN LEAVE, WAITING FOR YOUR ANSWER (decision 85, build step 7), from the
   * leave suite's own read of this person's requests (`mine`). Nobody else's: "Wairimu asked you a
   * question about your leave from Monday 12 October to Friday 16 October.", with the question itself.
   */
  private async leaveQuestionsFor(userId: string, organizationId: string): Promise<Need[]> {
    if (!this.leave) return [];
    /* Never an error on Today: a board built without `mine`, or a suite that is off, is nothing here. */
    const mine = await Promise.resolve().then(() => this.leave!.mine({ userId, organizationId })).catch(() => null);
    return (mine?.requests ?? []).filter((r) => r.questionWaiting).map((r) => ({
      key: `leave-question-${r.id}`,
      kind: 'decide' as const,
      title: aQuestionOnToday(r.questionWaiting!.askedBy, leaveInWords(r.startsOn, r.endsOn)),
      detail: `${r.questionWaiting!.askedBy} asked, ${inQuotes(r.questionWaiting!.question)} Your request is still waiting.`,
      action: { label: 'Answer it', to: '/suite/mine' },
      groundId: '',
      organizationId,
    }));
  }

  /**
   * A QUESTION ABOUT YOUR OWN REQUEST TO SPEND, WAITING FOR YOUR ANSWER (build step 9), from the spending
   * suite's own read of this person's requests (`mine`). Nobody else's: "Fatuma asked you a question
   * about your request to spend KES 12,000 for tyres for the van.", with the question itself.
   */
  private async spendQuestionsFor(userId: string, organizationId: string): Promise<Need[]> {
    if (!this.spend) return [];
    const mine = await Promise.resolve().then(() => this.spend!.mine({ userId, organizationId })).catch(() => null);
    return (mine?.requests ?? []).filter((r) => r.questionWaiting).map((r) => ({
      key: `spend-question-${r.id}`,
      kind: 'decide' as const,
      title: aQuestionOnToday(r.questionWaiting!.askedBy, `request to spend ${spendInWords(r.amount, mine?.currency ?? null, r.what)}`),
      detail: `${r.questionWaiting!.askedBy} asked, ${inQuotes(r.questionWaiting!.question)} Your request is still waiting.`,
      action: { label: 'Answer it', to: '/suite/mine' },
      groundId: '',
      organizationId,
    }));
  }

  /**
   * APPROVED REQUESTS TO SPEND WAITING FOR FINANCE (build step 10), for whoever looks after finance
   * only: how many, never whose. "Three approved requests to spend are waiting for you in finance."
   */
  private async financeFor(userId: string, organizationId: string): Promise<Need[]> {
    if (!this.finance) return [];
    const w = await Promise.resolve().then(() => this.finance!.waitingFor({ userId, organizationId })).catch(() => null);
    if (!w || w.toCheck + w.toPay === 0) return [];
    const word = (k: number) => (k <= 10 ? ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'][k] : String(k));
    const Word = (k: number) => `${word(k).charAt(0).toUpperCase()}${word(k).slice(1)}`;
    const all = w.toCheck + w.toPay;
    const parts: string[] = [];
    if (w.toCheck) parts.push(`${word(w.toCheck)} ${w.toCheck === 1 ? 'has' : 'have'} not been checked yet`);
    if (w.toPay) parts.push(`${word(w.toPay)} ${w.toPay === 1 ? 'is' : 'are'} checked and waiting to be paid`);
    const detail = all === 1
      ? (w.toCheck ? 'It has not been checked yet.' : 'It is checked and waiting to be paid.')
      : `${parts.join(', and ').replace(/^./, (c) => c.toUpperCase())}.`;
    return [{
      key: 'spend-finance',
      kind: 'decide' as const,
      title: all === 1 ? 'One approved request to spend is waiting for you in finance.' : `${Word(all)} approved requests to spend are waiting for you in finance.`,
      detail,
      action: { label: 'Open them', to: '/suite/spend/finance' },
      groundId: '',
      organizationId,
    }];
  }

  /**
   * YOUR OWN HOURS THIS WEEK (decision 85, build step 11), for the person only, from the time sheets
   * suite's own read (`standing`): only when the time sheet rules ask this person for a number of hours
   * a week and some are still to come. "You have recorded 31 hours this week. You still need 9 hours by
   * Friday at 17:00." With no rules set, or a suite that is off, nothing here, never an error.
   */
  private async hoursFor(userId: string, organizationId: string): Promise<Need[]> {
    if (!this.time?.standing) return [];
    const s = await Promise.resolve().then(() => this.time!.standing({ userId, organizationId })).catch(() => null);
    if (!s?.said || !s.stillNeeds) return [];
    return [{
      key: 'time-standing',
      kind: 'look' as const,
      title: s.said,
      detail: 'Say your hours in your check-in or in chat. There is no grid to fill in.',
      action: { label: 'See your hours', to: '/suite/time' },
      groundId: '',
      organizationId,
    }];
  }

  /**
   * WHAT IS WAITING FOR THIS READER TO APPROVE (week 21): leave, hours and spending, from each
   * board's own read, which says row by row whether this reader is the one who approves it. Every
   * reader's boards are asked, because the rules can name a member to decide (decisions 85 and 86),
   * as Ask Groundwork, WhatsApp and the daily summary already tell them. Each board decides who may
   * open it: a member nobody names, or a board that is switched off, is refused, and a refusal here
   * is "nothing waiting", never an error on Today.
   */
  private async toApprove(userId: string, organizationId: string) {
    const reader = { userId, organizationId };
    const [leave, time, spend] = await Promise.all([
      this.leave?.board(reader).then((b) => b.waiting).catch(() => []),
      this.time?.board(reader).then((b) => b.weeks.flatMap((w) => w.people.map((p) => ({ ...p, weekOf: w.weekOf })))).catch(() => []),
      this.spend?.board(reader).catch(() => null),
    ]);
    return waitingForYouToApprove({ leave: leave ?? [], hours: time ?? [], spend: spend?.waiting ?? [], currency: spend?.currency ?? null }, organizationId);
  }

  /**
   * SOMEBODY WAITING TO BE LET INTO THE ORGANISATION, TOLD TO THE ADMINS ON TODAY (B-097). Halima was waiting and had been emailed about, and Grace's
   * Today said "Nothing needs you right now". Only an admin of the organisation is told, by name and by who invited them, never what the invitation was
   * for beyond the check-in's name; three or more are said once, with the count. Never an error on Today.
   */
  private async peopleWaitingToBeLetIn(userId: string, organizationId: string, role: string): Promise<Need[]> {
    if (role !== 'ADMIN') return [];
    const rows = await Promise.resolve().then(() => this.prisma.membershipRequest.findMany({
      where: { organizationId, status: 'PENDING' as any },
      orderBy: { createdAt: 'asc' },
      select: { id: true, email: true, groundId: true, requestedByUserId: true, createdAt: true, user: { select: { firstName: true, lastName: true } } },
    })).catch(() => [] as any[]);
    const waiting = (rows as any[]).filter((r) => !!r);
    if (!waiting.length) return [];
    const base = { groundId: '', organizationId, kind: 'decide' as const, action: { label: 'Look at who is waiting', to: '/org/members' } };
    const org = await Promise.resolve().then(() => this.prisma.organization.findUnique({ where: { id: organizationId }, select: { name: true } })).catch(() => null);
    const orgName = (org as any)?.name?.trim() || 'your organisation';
    if (waiting.length >= 3) {
      /* The first week to run out, said once (Hafsah, 26 November 2026). */
      return [{ ...base, key: 'let-in-many', title: `${waiting.length} people are waiting for you to let them into ${orgName}.`, detail: theWeeksSay(waiting.filter((r) => r.groundId).map((r) => r.createdAt)) }];
    }
    const askerIds = [...new Set(waiting.map((r) => r.requestedByUserId).filter((x): x is string => !!x))];
    const groundIds = [...new Set(waiting.map((r) => r.groundId).filter((x): x is string => !!x))];
    const [askers, grounds, seat] = await Promise.all([
      askerIds.length ? this.prisma.user.findMany({ where: { id: { in: askerIds } }, select: { id: true, firstName: true } }).catch(() => []) : [],
      groundIds.length ? this.prisma.ground.findMany({ where: { id: { in: groundIds } }, select: { id: true, label: true } }).catch(() => []) : [],
      /* What letting them in costs, said as the approval and the invitation say it, from the one seat count (decided for the client, 15 December 2026). */
      Promise.resolve().then(() => this.moduleRef?.get(BillingService, { strict: false })?.theNextSeat(organizationId)).catch(() => null),
    ]);
    return waiting.map((r) => {
      const name = [r.user?.firstName, r.user?.lastName].filter(Boolean).join(' ').trim() || 'Someone';
      const by = (askers as any[]).find((a) => a.id === r.requestedByUserId)?.firstName ?? null;
      const label = (grounds as any[]).find((g) => g.id === r.groundId)?.label ?? null;
      const detail = by && label ? `${by} invited ${name === 'Someone' ? 'them' : name.split(' ')[0]} to ${label}.` : by ? `${by} invited ${name === 'Someone' ? 'them' : name.split(' ')[0]}.` : null;
      return { ...base, key: `let-in-${r.id}`, title: `${name} is waiting for you to let them into ${orgName}.`, detail: [detail, seat?.line ?? null, r.groundId ? theWeekSays(r.createdAt) : null].filter(Boolean).join(' ') || null };
    });
  }

  /**
   * A GUEST WHO JOINED WITHOUT A YES, TOLD TO THE ADMINS (Hafsah, 15 December 2026, 20-day run D-074). A guest from another company inside
   * the free allowance joins when a lead adds them, with no request (theirPlaceHereOnceAdded), because a yes is about the money and they cost
   * nothing. The admin is told, not asked: one line for a week, naming the guest, who added them and to which check-in. Read from the record
   * (their guest membership with no request beside it), so nothing new is stored. Never an error on Today.
   */
  private async guestsWhoJoinedWithoutAYes(organizationId: string, role: string): Promise<Need[]> {
    if (role !== 'ADMIN') return [];
    /* The membership's own time, which the database writes, so the wall clock, as the let-in week reads it (theWeekSays). */
    const since = new Date(Date.now() - A_WEEK_TO_SAY_YES_MS);
    const joined: any[] = await Promise.resolve().then(() => this.prisma.organizationMembership.findMany({
      where: { organizationId, role: 'GUEST' as any, heldForASeat: false, createdAt: { gte: since }, user: { membershipRequests: { none: { organizationId } } } } as any,
      orderBy: { createdAt: 'asc' },
      select: { userId: true, user: { select: { email: true, firstName: true, lastName: true } } },
    })).catch(() => []);
    const told: Need[] = [];
    for (const m of joined) {
      const on: any = await Promise.resolve().then(() => this.prisma.groundParticipant.findFirst({
        /* Not one an admin approved: the approval placed them, so that admin said yes already (group C second review). */
        where: { email: m.user.email.toLowerCase(), ground: { organizationId, approvedById: null }, addedByUserId: { not: null } },
        orderBy: { createdAt: 'desc' },
        select: { groundId: true, addedByUserId: true, ground: { select: { label: true } } },
      })).catch(() => null);
      if (!on) continue;
      const by: any = await Promise.resolve().then(() => this.prisma.organizationMembership.findUnique({
        where: { userId_organizationId: { userId: on.addedByUserId, organizationId } },
        select: { role: true, user: { select: { firstName: true } } },
      })).catch(() => null);
      /* An admin who added them already knows. */
      if (!by || by.role === 'ADMIN') continue;
      const name = [m.user.firstName, m.user.lastName].filter(Boolean).join(' ').trim() || m.user.email;
      told.push({
        key: `guest-joined-${m.userId}`,
        kind: 'look' as const,
        title: `${by.user?.firstName ?? 'A lead'} added ${name}, a guest from another company, to ${on.ground?.label ?? 'a check-in'}.`,
        detail: `${GUESTS_ARE_FREE_SAYS} So ${name.split(' ')[0]} joined at once, and nothing is waiting for you.`,
        action: { label: 'See who is here', to: '/org/members' },
        groundId: on.groundId,
        organizationId,
      });
    }
    return told;
  }

  /**
   * TARGETS WAITING FOR THE LEAD TO CONFIRM, ON TODAY (Rhea call, 25 November 2026: Clinton and Leah could not find where to approve their
   * targets). What Groundwork read from a plan or from her own check-in waits for her yes; one card per check-in she runs, to the check-in,
   * where they are listed at the top. Never an error on Today.
   */
  private async targetsWaitingForYou(userId: string, organizationId: string): Promise<Need[]> {
    const rows: any[] = await Promise.resolve().then(() => (this.prisma as any).planProposal.findMany({
      where: { status: 'PENDING', ground: { organizationId, initiatorId: userId } },
      select: { groundId: true, ground: { select: { label: true } } },
    })).catch(() => []);
    const byGround = new Map<string, { label: string; n: number }>();
    for (const r of rows) {
      const g = byGround.get(r.groundId) ?? { label: r.ground?.label ?? 'your check-in', n: 0 };
      g.n += 1;
      byGround.set(r.groundId, g);
    }
    return [...byGround.entries()].map(([groundId, g]) => ({
      key: `targets-${groundId}`,
      kind: 'decide' as const,
      title: g.n === 1 ? `One thing for ${g.label} is waiting for you to confirm.` : `${g.n} things for ${g.label} are waiting for you to confirm.`,
      detail: 'Nothing goes on record until you confirm it.',
      action: { label: 'Confirm them', to: `/grounds/${groundId}` },
      groundId,
      organizationId,
    }));
  }

  async forReader(userId: string, email: string, organizationId: string, role: string): Promise<WhatNeedsYou> {
    const [list, waiting, toApprove, reviews, leaveQuestions, spendQuestions, finance, hours, letIn, directionPast, targets, guestsJoined] = await Promise.all([
      this.grounds.list(organizationId, userId, email, role),
      role === 'ADMIN' ? this.grounds.listAwaitingApproval(organizationId, userId) : Promise.resolve([]),
      this.toApprove(userId, organizationId),
      this.reviewsFor(userId, organizationId),
      this.leaveQuestionsFor(userId, organizationId),
      this.spendQuestionsFor(userId, organizationId),
      this.financeFor(userId, organizationId),
      this.hoursFor(userId, organizationId),
      this.peopleWaitingToBeLetIn(userId, organizationId, role),
      this.aDirectionPastItsDayFor(organizationId, role),
      this.targetsWaitingForYou(userId, organizationId),
      this.guestsWhoJoinedWithoutAYes(organizationId, role),
    ]);
    /*
     * ONLY THIS ORGANISATION'S (U.5 review). The list also carries check-ins in other organisations
     * the reader takes part in, and Today used to lead with one of those, so "Today 3" disagreed with
     * "N new" on Choose an organisation. Another organisation's needs are counted there, not here.
     */
    /* AND NOTHING OF A CHECK-IN THE READER IS HELD FOR A SEAT ON (second review, new leak A; privacy row 5, kept by decision 93): no card, no report sentence, no link. */
    const heldForASeat = await theCheckInsHeldForASeat(this.prisma as any, (list as any[]).map((g) => g.id), userId);
    const here = (list as any[]).filter((g) => g.organizationId === organizationId && !heldForASeat.has(g.id));
    /*
     * SOMEBODY AN ADMIN DID NOT LET IN IS NEITHER COUNTED NOR NAMED (screens request 95). The same
     * rule the board reads (request 85): of the people still waiting for approval, those whose latest
     * request to this organisation was declined.
     */
    /* And, by decision 77, nobody an admin has not let in yet, waiting or declined, is counted either. */
    for (const g of here) {
      const held = await whoIsNotLetInYet(this.prisma, g.participants ?? [], organizationId);
      if (held.size) g.participants = (g.participants ?? []).map((p: any) => (held.has(p.id) ? { ...p, notLetIn: true } : p));
    }
    /* Invited, not joined yet (decision 8 redone): neither counted nor missed, and said as that. The list may have marked them already. */
    for (const g of here) {
      if ((g.participants ?? []).some((p: any) => p.notJoinedYet)) continue;
      const notJoined = await whoHasNotJoinedYet(this.prisma, g.participants ?? []).catch(() => new Set<string>());
      if (notJoined.size) g.participants = (g.participants ?? []).map((p: any) => (notJoined.has(p.id) ? { ...p, notJoinedYet: true } : p));
    }
    /* Each session marked with what its person sent to the check-in in its window: sent anything there, and it is no miss (board/did-they-say-anything.ts). */
    for (const g of here) g.checkIns = await withWhatEachPersonSent(this.prisma, [g.id], g.checkIns ?? [], theQuietHoursNow());
    /* On approved leave today (week 23): their own check-in says the round does not wait for them. Dates only. */
    const awayUntil = (await whoIsAwayOn(this.prisma, [userId], organizationId).catch(() => new Map<string, string>())).get(userId) ?? null;
    const pausedFrom = (await whenTheseOrganisationsPaused(this.prisma, [organizationId], new Date()).catch(() => new Map<string, Date>())).get(organizationId) ?? null;
    const told = whatNeedsYou(here as any, /* Somebody waiting for an admin's yes does their own check-in meanwhile, so Today offers it; every report and board read refuses them on the server (third review, item 6). */
      { userId, role, organizationId, awayUntil, pausedFrom }, waiting.map((w) => ({ ...w, organizationId })), theQuietHoursNow(), [...(await this.whatTheirBoardsAsk(userId, here as any[])), ...reviews, ...leaveQuestions, ...spendQuestions, ...toApprove, ...finance, ...hours, ...letIn, ...guestsJoined, ...directionPast, ...targets], await whatYourCheckInsHoldForYou(this.prisma, userId, organizationId, here as any[]).catch(() => [] as Need[]));
    /* A net: no address stands in for a name in any sentence on Today (week 12c). */
    const called = new Map<string, string>();
    for (const g of here as any[]) {
      const me = (g.participants ?? []).find((p: any) => p.userId === userId);
      /* An admin who takes part in it reads it as a person in it does (decision 121, item 7). */
      const runsIt = g.initiatorId === userId || (role === 'ADMIN' && !me);
      for (const [k, v] of whatEachLabelIsCalled(g.participants ?? [], { viewerParticipantId: me?.id ?? null, viewerIsLead: runsIt, peersAreNamed: runsIt || peersAreNamedOn(g, { participantId: me?.id ?? null }) })) if (k[0] === '@' || k[0] === '~') called.set(k, v);
    }
    return called.size ? withoutInternalLabelsIn(told, called) : told;
  }

  /**
   * TODAY, AS THE SCREEN READS IT: the one list of what needs you and its one count (what-needs-you-said-once.ts). What needs you on each check-in,
   * what the reader acts on for others, their own missed check-ins, and for a lead what the daily summary and the mail add, each said once,
   * most important first. Today, the side menu and "Choose an organisation" all read this list, so they cannot disagree.
   */
  async today(userId: string, email: string, organizationId: string, role: string): Promise<WhatNeedsYou> {
    const told = await this.forReader(userId, email, organizationId, role);
    /* What they act on for each person they act for, first, with a plain line saying whose it is (Ebele round 2, D3). Nobody else has these rows. */
    const actsFor = [
      ...(await herOwnDecisions(this.prisma as any, { organizationId, userId, now: theQuietHoursNow() }).catch(() => [] as Need[])),
      ...(await theMattersSheActsOn(this.prisma as any, { organizationId, userId, now: theQuietHoursNow() }).catch(() => [] as Need[])),
    ] as Need[];
    /* RELEASE 3: each fee note late to raise in the check-ins this reader runs, in the same sentence as the morning summary (board/raising-invoices-on-time). Off, none. */
    const runs = ((await Promise.resolve((this.prisma as any).ground?.findMany?.({ where: { organizationId, initiatorId: userId, scenario: 'COLLECTIONS' }, select: { id: true } })).catch(() => [])) ?? []) as { id: string }[];
    const lateToRaise: Need[] = (runs.length ? await theInvoicesLateToRaiseFor(this.prisma as any, organizationId, runs.map((g) => g.id)).catch(() => []) : []).map((l) => {
      const [first, ...rest] = l.text.split(/(?<=\.)\s+/);
      return { key: `late-to-raise-${l.billId}`, kind: 'look' as const, title: first, detail: rest.join(' '), action: { label: 'Open the board', to: `/grounds/${l.groundId}/board` }, groundId: l.groundId, organizationId, about: [l.billId] };
    });
    /* Their own missed check-ins, told to them first (decision 136). Read only for this reader, about their own rows. */
    const missed = await this.missedCheckInsOf(userId, organizationId).catch(() => [] as Need[]);
    const outstanding = await this.outstanding(userId, organizationId, told.needs).catch(() => null);
    const weekly = this.moduleRef?.get(TheWeeklyReportService, { strict: false });
    const forTheLead = await whatTheLeadIsToldOnToday(
      this.prisma as any,
      { userId, role, organizationId },
      {
        weeklyReport: weekly ? (groundId, at) => weekly.read(groundId, { userId, role, organizationId }, at) : undefined,
      },
    ).catch(() => null);
    /* The company direction waiting for this lead's approval of what it means for their team (D-07-02). */
    const direction = await theDirectionWaitingForYou(this.prisma as any, organizationId, userId).catch(() => [] as Need[]);
    /* The role interview waiting for them in Ask, from the one request that holds it (D-16-R7). */
    const interview = await theInterviewOnToday(this.prisma as any, organizationId, userId).catch(() => [] as Need[]);
    told.needs = whatNeedsYouSaidOnce({ organizationId, first: [...actsFor, ...direction, ...interview, ...lateToRaise, ...missed], needs: told.needs, outstanding, forTheLead });
    told.count = told.needs.length;
    const onWhatsApp = await this.checkInOnWhatsAppFor(userId, email, organizationId, told.needs);
    if (onWhatsApp) (told as any).checkInOnWhatsApp = onWhatsApp;
    /* An admin whose organisation is on its free trial reads one line about it (Hafsah, 12 October). Once the free month has ended,
       admins and leads read the quiet note about the four weeks and the pause after them (2 November); a team member reads nothing. */
    const trial = await theFreeTrialLine(this.prisma as any, organizationId, userId, role).catch(() => null);
    if (trial) (told as any).freeTrial = trial;
    /* SINCE YESTERDAY (C1, today-lead): what moved since the round before, for the check-in the line is about, read from the record the
       latest report reads (no model, nothing written). Only for the person who runs it. */
    if (told.lineGroundId) {
      const g = await (this.prisma as any).ground.findUnique({ where: { id: told.lineGroundId }, select: { initiatorId: true, cadence: true, cadenceDays: true } }).catch(() => null);
      if (g?.initiatorId === userId) {
        const read = await whatTodayReads(this.prisma as any, told.lineGroundId, { userId, isAdmin: false }).catch(() => ({} as any));
        if (read?.sinceLast?.says) told.sinceYesterday = { heading: g.cadence === 'DAILY' ? 'Since yesterday' : 'Since the last check-in', says: read.sinceLast.says, also: read.sinceLast.also ?? null };
      }
    }
    delete (told as any).lineGroundId;
    /* The day Today is read on, from the one clock, so a screen run on the test clock says the same day the server does (in production this is the real time). */
    (told as any).now = theQuietHoursNow().toISOString();
    return told;
  }

  /** The reason a person gives for missing their check-ins, on their own latest missed check-in only (decision 136). */
  giveTheReasonForMissing(userId: string, checkInId: string, reason: string): Promise<boolean> {
    return keepTheirReason(this.prisma as any, userId, checkInId, reason);
  }

  /** The person's own missed check-ins, as Today items (decision 136): their words, a way to check in now, and a place to give a reason. */
  async missedCheckInsOf(userId: string, organizationId: string, now: Date = theQuietHoursNow()): Promise<Need[]> {
    const told = await whatThePersonIsToldAboutMissing(this.prisma as any, userId, organizationId, now);
    return told.map((t) => {
      const [first, ...rest] = t.text.split(/(?<=\.)\s+/);
      return {
        key: `missed-${t.groundId}`,
        kind: 'look' as const,
        title: first,
        detail: rest.join(' '),
        action: t.openCheckInId ? { label: 'Check in now', to: `/checkin/${t.openCheckInId}` } : { label: 'See your check-ins', to: '/today' },
        groundId: t.groundId,
        organizationId: t.organizationId,
        ...(t.latestMissedCheckInId ? { missedReason: { checkInId: t.latestMissedCheckInId, given: t.reason } } : {}),
      } as Need;
    });
  }

  /**
   * EVERYTHING THAT IS OUTSTANDING FOR A LEAD, the page the daily nudge's link goes to (decision 120): what needs her, what is overdue on her team and the risks, every one
   * of them and not three, in the nudge's own sentences. Only her own check-ins; null for somebody who runs none, and when nothing is outstanding.
   */
  async outstanding(userId: string, organizationId: string, todaysNeeds?: Need[]): Promise<{ needsYou: string[]; overdueOnYourTeam: string[]; risks: string[]; about: { needsYou: any[]; overdueOnYourTeam: any[]; risks: any[] } } | null> {
    const found = await everythingOutstandingFor(this.prisma as any, { userId, organizationId }, { boards: { leave: this.leave as any, timeSheets: this.time as any, spending: this.spend as any } })
      .catch(() => null);
    if (!found) return found;
    return this.withoutTheWaitsTodayAlreadyListed(found, userId, organizationId, todaysNeeds);
  }

  /**
   * THE SAME WAIT IS NOT LISTED TWICE ON TODAY. A wait on the lead that the check-in's board lists under "What needs you" ("You need to get back to Amani Wekesa,
   * who is waiting on you for the discount limit") was also in "Risks" as a wait that has gone on too long, in other words and with its date. A risk about a wait that
   * is one of the board's own rows on Today (the same row) is left out of the page, and from its `about`.
   * Only for Today's page: the daily message to the lead is not a page with a "What needs you" above it, and is not changed.
   */
  private async withoutTheWaitsTodayAlreadyListed<T extends { risks: string[]; about: { risks: any[] } }>(found: T, userId: string, organizationId: string, todaysNeeds?: Need[]): Promise<T> {
    const riskWaitIds = found.about.risks.map((a: any) => (a?.kind === 'wait' ? a.ids?.[0] : null));
    if (!riskWaitIds.some(Boolean)) return found;
    let needs = todaysNeeds;
    if (!needs) {
      const mine = await this.prisma.ground.findMany({
        where: { initiatorId: userId, organizationId },
        select: { id: true, organizationId: true, label: true, initiatorId: true, status: true, closedAt: true, resolvedAt: true },
      }).catch(() => [] as any[]);
      needs = await this.whatTheirBoardsAsk(userId, mine as any[]).catch(() => [] as Need[]);
    }
    const onTodayIds = needs.map((n) => /-waiting-on-the-lead-(.+)$/.exec(n.key)?.[1]).filter((x): x is string => !!x);
    if (!onTodayIds.length) return found;
    /* The same row: one wait per thing is the writer's (U2), so no wait is matched to another by its words. */
    const keep = riskWaitIds.map((id) => !id || !onTodayIds.includes(id));
    if (keep.every(Boolean)) return found;
    return { ...found, risks: found.risks.filter((_, i) => keep[i]), about: { ...found.about, risks: found.about.risks.filter((_, i) => keep[i]) } };
  }

  /**
   * HOW MANY THINGS NEED YOU IN EACH ORGANISATION YOU BELONG TO: the "3 new" on each row of "Choose
   * an organisation". Each one is Today's own list (today()), read with the role you have THERE, never the one you have here, and
   * only that organisation's own check-ins are counted, so nothing is counted twice.
   */
  async everywhere(userId: string, email: string): Promise<{ organizationId: string; count: number }[]> {
    const memberships = await this.prisma.organizationMembership.findMany({
      where: { userId },
      select: { organizationId: true, role: true },
    });
    return Promise.all(
      memberships.map(async (m) => {
        const read = await this.today(userId, email, m.organizationId, String(m.role));
        return { organizationId: m.organizationId, count: read.needs.filter((n) => n.organizationId === m.organizationId).length };
      }),
    );
  }
}

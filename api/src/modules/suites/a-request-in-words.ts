import { saidAsADay } from './who-is-away';
import { aReasonInASentence } from './spend-said-in-chat';
import { hoursAsRead } from './hours-said-in-chat';

/**
 * A LEAVE, HOURS OR SPENDING REQUEST, IN THE WORDS EVERY READER READS (decision 82, item 1).
 *
 * One wording for what a request is, used when the approver is told it is waiting, when Groundwork
 * says back what an approver is deciding, and when the person is told what was decided. Leave is said
 * as dates only, never a reason or a kind (decision 31). Hours are said as what was sent and for which
 * day, never as how much somebody works (decision 10).
 */

/** "leave from Tuesday 6 October to Saturday 10 October", or "leave on Tuesday 20 October". */
export function leaveInWords(startsOn: string, endsOn: string): string {
  return startsOn === endsOn ? `leave on ${saidAsADay(startsOn)}` : `leave from ${saidAsADay(startsOn)} to ${saidAsADay(endsOn)}`;
}

/** "6 hours", "1 hour", "1 hour 15 minutes": said exactly, so the parts add up to the total (fix round 27, AE: D-15-R27-01, 8.4 hours of 1.3 and 7.2). */
export function hoursInWords(minutes: number): string {
  return hoursAsRead(minutes / 60);
}

const listed = (names: string[]) => (names.length < 2 ? names.join('') : `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`);

/**
 * WHAT THE MONEY IS FOR, AS IT READS INSIDE A SENTENCE (request 162, item 3). People write it as its own line, with a capital
 * ("Two tablets for the field team"); after "for" or "on" it is a lower-case word. It is the rule Ask's spending say-back already uses
 * (aReasonInASentence, spend-said-in-chat.ts): the capital stays on an "I", an acronym, a word with a capital inside it, a name the
 * organisation knows (a person, a team, a customer: `knownNames`), and a word the person wrote with a capital again later in the text.
 * A first word with a digit in it ("Q4 fuel", "A4 paper") keeps its capital too.
 */
export function whatTheMoneyIsFor(what: string, knownNames: string[] = []): string {
  const w = (what ?? '').trim();
  if (/^\S*\d/.test(w)) return w;
  return aReasonInASentence(w, knownNames);
}

/** "KES 12,000 for fuel". */
export function spendInWords(amount: number, currency: string | null, what: string, knownNames: string[] = []): string {
  return `${currency ? `${currency} ` : ''}${amount.toLocaleString('en-US')} for ${whatTheMoneyIsFor(what, knownNames)}`;
}

/** "Gloria asked to spend UGX 450,000 on the supplier deposit.": one request to spend, as every board and queue says it, in one full sentence (D-14-08). */
export function askedToSpendSaid(firstName: string, amount: number, currency: string | null, what: string, knownNames: string[] = []): string {
  return `${firstName || 'Somebody'} asked to spend ${currency ? `${currency} ` : ''}${amount.toLocaleString('en-US')} on ${whatTheMoneyIsFor(what, knownNames)}.`;
}

/** "Amina's", "James'". */
export function whose(firstName: string): string {
  const n = firstName.trim();
  return /s$/i.test(n) ? `${n}'` : `${n}'s`;
}

export type ARequestKind = 'leave' | 'hours' | 'spend';

/** One request waiting for this reader to decide, as the boards serve it. */
export interface AWaitingRequest {
  kind: ARequestKind;
  /** The leave or spending request's id; for hours, the person's sign-in and the week, joined by "|". */
  ref: string;
  personUserId: string | null;
  firstName: string;
  /** For the templates' "has asked for {{3}}" and "your request for {{2}}". */
  what: string;
  /** The thing itself, owned: "Amina's leave from ...", "the 6 hours Amina sent on Atlas for ...", "Amina's request to spend KES 12,000 for fuel". */
  thing: string;
  /** For leave: the days asked for, so a question asked beside its decision ("is Daniel away any of those days?") reads them (D-13-R3-03). */
  startsOn?: string;
  endsOn?: string;
  /**
   * What the approver must read before a yes, said with the notice and the decision: for leave, the leave board's own sentences (over the
   * allowance, who else is off; D-13-R3-01, D-13-R4-01); for spending, how it stands against its project (a-request-to-spend-on-a-project.ts).
   */
  beforeTheYes?: string | null;
  /** For a check-in: the lead it was set up for confirms it after the yes, and its people are invited then. */
  leadConfirmsNext?: boolean;
}

/**
 * What waits for a decision in Ask: a suite's request, somebody waiting for an admin to let them in ('seat'), or a check-in a lead set up
 * waiting for an admin to accept it ('check-in', the list the admin's Today reads, D-169). Seats and check-ins are Ask and People only,
 * never a suite's message.
 */
export type AWaitingDecision = AWaitingRequest | (Omit<AWaitingRequest, 'kind'> & { kind: 'seat' | 'check-in' });

/** Whether a waiting decision is a suite's own request (leave, hours or spending), the only kind a question or a suite's message is about. */
export const aSuitesRequest = (r: AWaitingDecision): r is AWaitingRequest => r.kind === 'leave' || r.kind === 'hours' || r.kind === 'spend';

export function aLeaveRequest(ref: string, personUserId: string | null, firstName: string, startsOn: string, endsOn: string, beforeTheYes: string | null = null): AWaitingRequest {
  const what = leaveInWords(startsOn, endsOn);
  return { kind: 'leave', ref, personUserId, firstName, what, thing: `${whose(firstName)} ${what}`, startsOn, endsOn, ...(beforeTheYes ? { beforeTheYes } : {}) };
}

/**
 * Hours waiting for approval. `approvedMinutes` are the week's hours already approved (theApprovedEntries): only the hours added since
 * wait, and the approved ones are said as approved (D-15-R1-02: "Kofi's 9.1 hours are still awaiting your decision" while 7.1 were approved).
 */
export function anHoursRequest(personUserId: string, weekOf: string, firstName: string, minutes: Record<string, number>, total: number, days: string[], approvedMinutes = 0): AWaitingRequest {
  const clients = Object.entries(minutes).filter(([, m]) => m > 0).map(([c]) => c);
  const when = days.length === 1 ? saidAsADay(days[0]) : `the week of ${saidAsADay(weekOf)}`;
  const approved = approvedMinutes > 0 && approvedMinutes < total ? approvedMinutes : 0;
  /* With some of the week approved, the clients are not said: they are the whole week's, not only the hours that wait. With more than one, each
     client's hours are said, so the approver reads the split (retest 26, D-15-R25-02: "the record does not show the split" beside the entries). */
  const on = !clients.length || approved ? '' : clients.length === 1 ? ` on ${clients[0]}` : `, ${listed(clients.map((c) => `${hoursInWords(minutes[c])} on ${c}`))},`;
  const waiting = hoursInWords(total - approved);
  const since = approved ? `, added after ${hoursInWords(approved)} of that week ${approved === 60 ? 'was' : 'were'} approved` : '';
  return {
    kind: 'hours', ref: `${personUserId}|${weekOf}`, personUserId, firstName,
    what: `approval of ${waiting}${on} for ${when}${since}`,
    thing: `the ${waiting} ${firstName} sent${on} for ${when}${since}`,
  };
}

/** Somebody a lead added, waiting for an admin to let them in, which gives them a seat (Hafsah, 26 November 2026: "approve them in People or Ask"). */
export function aSeatRequest(ref: string, personUserId: string | null, firstName: string, organisationName: string): AWaitingDecision {
  return { kind: 'seat', ref, personUserId, firstName, what: `a seat at ${organisationName}`, thing: `${whose(firstName)} seat at ${organisationName}` };
}

/**
 * A check-in a lead set up, waiting for an admin to accept it, so the people in it are invited: "Zainab Yusuf's check-in \"D2 sprint check\"",
 * and after the yes "I have let Zainab know." The lead's name is the one the waiting list itself serves (D-201).
 */
export function aCheckInToAccept(ref: string, leadName: string, label: string, leadConfirmsNext = false): AWaitingDecision {
  const firstName = leadName.trim().split(/\s+/)[0] ?? '';
  return { kind: 'check-in', ref, personUserId: null, firstName, what: `the check-in "${label}"`, thing: `${whose(leadName)} check-in "${label}"`, ...(leadConfirmsNext ? { leadConfirmsNext } : {}) };
}

/** When the people in check-ins being accepted are invited: on this yes, or once the lead each was set up for confirms it. */
function whenTheyAreInvited(rs: AWaitingDecision[]): string {
  const now = rs.filter((r) => !r.leadConfirmsNext);
  const onThisYes = now.length ? ` The people in ${now.length < rs.length ? theCheckIns(now) : rs.length === 1 ? 'it' : 'them'} will be invited as soon as you say yes.` : '';
  return `${onThisYes}${rs.filter((r) => r.leadConfirmsNext).map((r) => ` The people in ${r.what} will be invited once ${r.firstName} confirms it.`).join('')}`;
}

/** A check-in is accepted, never approved; everything else is approved. */
const approvedSaid = (r: AWaitingDecision, outcome: 'approved' | 'declined') => (outcome === 'approved' && r.kind === 'check-in' ? 'accepted' : outcome);

export function aSpendRequest(ref: string, personUserId: string | null, firstName: string, amount: number, currency: string | null, what: string, beforeTheYes: string | null = null): AWaitingRequest {
  const said = spendInWords(amount, currency, what);
  return { kind: 'spend', ref, personUserId, firstName, what: said, thing: `${whose(firstName)} request to spend ${said}`, ...(beforeTheYes ? { beforeTheYes } : {}) };
}

/**
 * What the approver is deciding, said back before anything happens: "You are approving Amina's leave
 * from Tuesday 6 October to Saturday 10 October. Is that right?"
 */
export function aDecisionSaidBack(r: AWaitingDecision, outcome: 'approved' | 'declined'): string {
  const doing = outcome === 'declined' ? 'declining' : r.kind === 'check-in' ? 'accepting' : 'approving';
  const invited = r.kind === 'check-in' && outcome === 'approved' ? whenTheyAreInvited([r]) : '';
  /* Over the allowance, who else is off, and how spending stands against its project are said where the decision is made, whatever the channel (D-13-R3-01, D-13-R4-01). */
  const before = (r as AWaitingRequest).beforeTheYes ? ` ${(r as AWaitingRequest).beforeTheYes}` : '';
  return `You are ${doing} ${r.thing}.${before}${invited} Is that right?`;
}

/**
 * After the yes: "Amina's leave from ... is approved now. I have let Amina know." When the approval
 * was only one step and the request goes on to somebody else (build step 4): "You approved Amina's
 * leave from .... It now waits for Omar in finance."
 */
export function aDecisionDone(r: AWaitingDecision, outcome: 'approved' | 'declined', nowWaitsFor?: string | null, toldAt?: string | null): string {
  if (outcome === 'approved' && nowWaitsFor) return `You approved ${r.thing}. ${r.kind === 'hours' ? 'They now wait' : 'It now waits'} for ${nowWaitsFor}.`;
  const thing = `${r.thing.charAt(0).toUpperCase()}${r.thing.slice(1)}`;
  /* `toldAt`: the message to them is held for quiet hours, so they are told then, not now (D-13-R30-01). */
  return `${thing} ${r.kind === 'hours' ? 'are' : 'is'} ${approvedSaid(r, outcome)} now. ${toldAt ? `I will let ${r.firstName} know ${toldAt}.` : `I have let ${r.firstName} know.`}`;
}

// ---------------------------------- where a request is (build step 4) ----------------------------------

/** Where a request is, as names: who approved it so far, who it waits for now, or who declined it. */
export interface WhereItStands {
  status: 'waiting' | 'approved' | 'declined' | 'withdrawn';
  /** First names, in order; "you" for the reader. */
  approvedBy: string[];
  /** Who it waits for now, in words ("Omar in finance", "an admin", "you"), while it waits. */
  waitingFor?: string | null;
  /** Who declined it, as a first name or "you". */
  declinedBy?: string | null;
}

const capital = (x: string) => `${x.charAt(0).toUpperCase()}${x.slice(1)}`;
const lower = (x: string) => `${x.charAt(0).toLowerCase()}${x.slice(1)}`;

/**
 * The person who asked, reading their own request: "Your leave from Monday 5 October to Friday 9
 * October is approved by Wairimu and is now waiting for Omar in finance." `thing` begins with "Your";
 * `plural` is for hours ("Your hours ... are").
 */
export function whereYourRequestIs(thing: string, s: WhereItStands, plural = false): string {
  const is = plural ? 'are' : 'is';
  const by = s.approvedBy.length ? ` approved by ${listed(s.approvedBy)}` : '';
  if (s.status === 'declined') return s.declinedBy ? `${capital(s.declinedBy)} declined ${lower(thing)}.` : `${thing} ${is} declined.`;
  if (s.status === 'approved') return `${thing} ${is}${by || ' approved'}.`;
  if (s.status === 'withdrawn') return `You withdrew ${lower(thing)} before it was decided.`;
  const waits = `waiting for ${s.waitingFor || 'the person who approves it'}`;
  return by ? `${thing} ${is}${by} and ${is} now ${waits}.` : `${thing} ${is} ${waits}.`;
}

/**
 * Somebody who may already read a waiting request on a board: "Wairimu has approved it, and it is now
 * waiting for you." or "It is waiting for Omar in finance." For hours, "these hours" and "they".
 */
export function whereItIsOnTheBoard(s: WhereItStands, plural = false): string {
  const it = plural ? 'they' : 'it';
  const is = plural ? 'are' : 'is';
  if (s.status === 'declined') return s.declinedBy ? `${capital(s.declinedBy)} declined ${plural ? 'these hours' : 'it'}.` : `${capital(it)} ${is} declined.`;
  if (s.status === 'approved') return s.approvedBy.length ? `${capital(listed(s.approvedBy))} approved ${plural ? 'these hours' : 'it'}.` : `${capital(it)} ${is} approved.`;
  const waits = `waiting for ${s.waitingFor || 'the person who approves it'}`;
  if (!s.approvedBy.length) return `${capital(it)} ${is} ${waits}.`;
  const have = s.approvedBy.length > 1 || s.approvedBy[0] === 'you' ? 'have' : 'has';
  return `${capital(listed(s.approvedBy))} ${have} approved ${plural ? 'these hours' : 'it'}, and ${it} ${is} now ${waits}.`;
}

/** Several check-ins waiting to be accepted, decided on one yes: said back, done, and left as they were. */
const theCheckIns = (rs: AWaitingDecision[]) => listed(rs.map((r) => r.thing));
export function severalCheckInsSaidBack(rs: AWaitingDecision[], outcome: 'approved' | 'declined'): string {
  return `You are ${outcome === 'approved' ? 'accepting' : 'declining'} ${theCheckIns(rs)}.${outcome === 'approved' ? whenTheyAreInvited(rs) : ''} Is that right?`;
}
export function severalCheckInsDone(rs: AWaitingDecision[], outcome: 'approved' | 'declined'): string {
  return `${theCheckIns(rs)} are ${outcome === 'approved' ? 'accepted' : 'declined'} now. I have let ${listed([...new Set(rs.map((r) => r.firstName ?? ''))])} know.`;
}
export function severalCheckInsNotDecided(rs: AWaitingDecision[]): string {
  return `I have not changed anything. ${theCheckIns(rs)} are still waiting for you.`;
}

/** After a no: nothing changed. */
export function aDecisionNotMade(r: AWaitingDecision): string {
  const thing = `${r.thing.charAt(0).toUpperCase()}${r.thing.slice(1)}`;
  return `I have not changed anything. ${thing} ${r.kind === 'hours' ? 'are' : 'is'} still waiting for you.`;
}

/**
 * AN APPROVER'S REPLY: "approve", "decline", "I approve Amina's leave", "yes, approve it", "reject
 * the fuel". Matched at the start of a short message only, so a sentence that merely contains the
 * word is not taken for a decision.
 */
export const A_DECISION = /^\s*(?:(?:yes|ok|okay)[,.!]?\s+)?(?:i\s+)?(approve|accept|decline|reject|refuse)\b/i;
export function aDecisionIn(message: string): 'approved' | 'declined' | null {
  if ((message ?? '').length > 160) return null;
  const m = A_DECISION.exec(message ?? '');
  if (!m) return null;
  return /^(approve|accept)$/i.test(m[1]) ? 'approved' : 'declined';
}

/** Nothing more than the decision itself ("approve", "decline it", "approve that one"). */
export function onlyTheDecision(message: string): boolean {
  return /^\s*(?:(?:yes|ok|okay)[,.!]?\s+)?(?:i\s+)?(approve|accept|decline|reject|refuse)(?:\s+(?:it|that|this|that one|this one|them))?\s*[.!]?\s*$/i.test(message ?? '');
}

const NUMBERS = ['no', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten'];

/** The most requests named in one message. WhatsApp refuses a text over 4,096 characters, and 229 names never fit (B-144). */
export const MOST_NAMED_AT_ONCE = 5;

/** More than one waiting, and the reply did not say which. */
export function whichDecision(rs: AWaitingDecision[]): string {
  const count = rs.length <= 10 ? NUMBERS[rs.length] : String(rs.length);
  const example = `${whose(rs[0].firstName)} ${rs[0].kind === 'spend' ? 'spending' : rs[0].kind}`;
  if (rs.length > MOST_NAMED_AT_ONCE) {
    const first = rs.slice(0, MOST_NAMED_AT_ONCE).map((r) => r.thing);
    const more = rs.length - MOST_NAMED_AT_ONCE;
    return `${count} requests are waiting for you. The first ${NUMBERS[MOST_NAMED_AT_ONCE].toLowerCase()} are ${first.slice(0, -1).join(', ')} and ${first[first.length - 1]}, and ${more} more ${more === 1 ? 'is' : 'are'} waiting in Groundwork. Which one do you mean? You can write, for example, "approve ${example}", or open Groundwork to see them all.`;
  }
  const things = rs.map((r) => r.thing);
  const them = rs.length === 2
    ? `One is ${things[0]}, and the other is ${things[1]}.`
    : `They are ${things.slice(0, -1).join(', ')} and ${things[things.length - 1]}.`;
  return `${count} requests are waiting for you. ${them} Which one do you mean? You can write, for example, "approve ${example}".`;
}

export const NOTHING_TO_DECIDE = 'Nothing is waiting for you to approve or decline right now.';

/*
 * A REQUEST TO SPEND MARKED PAID BY TALKING (20-day run, day 01, D-032). Tomas, who looks after finance, wrote "Aisha's test phone was bought
 * today, receipt number 4471. Please mark it paid." and read "I have passed this on to Wanjiru Mbugua": nothing in Ask could do finance's step.
 * It is said back first, and done on his yes by finance's own service, which checks again that he may.
 */
export const NOTHING_TO_PAY = 'No approved request to spend is waiting for you to mark paid. Whoever looks after finance, or an admin, marks a request paid once it is approved.';

export function whichToPay(things: string[]): string {
  const them = things.length === 2 ? `One is ${things[0]}, and the other is ${things[1]}.` : `They are ${things.slice(0, -1).join(', ')} and ${things[things.length - 1]}.`;
  return `${things.length <= 10 ? NUMBERS[things.length] : things.length} approved requests to spend are waiting to be paid. ${them} Which one was paid?`;
}

/**
 * "You are recording that Aisha's request to spend KES 15,000 for a test phone was paid on Monday 11 January. Marking it paid also records it as
 * checked by you. You are also recording that you have had its receipt. Is that right?" What they said is said back as theirs; the check that
 * marking it paid records is said as what Groundwork does, never as something they said (D-14-09: finance who said only "paid" read "you have checked").
 */
export function aPaymentSaidBack(thing: string, day: string, o: { checked: boolean; evidence: 'receipt' | 'quote' | null; reference?: string | null; code?: string | null }): string {
  const paid = `You are recording that ${thing} was paid on ${day}.${o.checked ? '' : ' Marking it paid also records it as checked by you.'}`;
  return `${paid}${o.evidence ? ` You are also recording that you have had its ${o.evidence}.` : ''}${o.code ? ` It is paid from the budget line ${o.code}.` : ''}${o.reference ? ` Its receipt or payment number is ${o.reference}.` : ''} Is that right?`;
}

/** What was recorded, from the writes that went through, and what did not go through. */
export function aPaymentRecorded(thing: string, day: string, done: { checked: boolean; evidence: 'receipt' | 'quote' | null; paid: boolean; reference?: string | null; code?: string | null }, why: string | null): string {
  const steps = [done.checked ? 'you checked it' : null, done.evidence ? `you had its ${done.evidence}` : null, done.code ? `it is paid from the budget line ${done.code}` : null].filter(Boolean).join(' and ');
  const Thing = `${thing.charAt(0).toUpperCase()}${thing.slice(1)}`;
  if (done.paid) return `${Thing} is marked paid on ${day}${steps ? `, and I have recorded that ${steps}` : ''}.${done.reference ? ` I have kept its receipt or payment number, ${done.reference}, with it.` : ''}`;
  return `${steps ? `I have recorded that ${steps}, but I` : 'I'} could not mark ${thing} paid.${why ? ` ${why}` : ''} It is not marked paid.`;
}

/**
 * AN APPROVAL ASKED FOR WITH NOTHING FILED (channels month, run 6, R6-18). Amani wrote "Approve the 84,000 for the pickup. Zawadi can pay it
 * today." and read only "Nothing is waiting for you to approve or decline right now." Money is approved only on a request, so nothing is
 * approved here; what was asked for is named, and the step that exists is said, in at most three sentences for a phone. Spending requests
 * are built for everyone; they wait only for the organisation to choose who approves them (the suite's questions), so that is what is said.
 */
export type SpendingHere = 'ready' | 'no approver yet' | 'no approver yet, and you may choose one';
export function nothingFiledToDecide(said: { amount?: number | null; currency?: string | null; firstName?: string | null; organisation?: string | null }, outcome: 'approved' | 'declined', spending: SpendingHere): string {
  const sum = said.amount ? `${said.currency ? `${said.currency} ` : ''}${said.amount.toLocaleString('en-US')}` : null;
  const who = said.firstName?.trim() || null;
  if (!sum && !who) return NOTHING_TO_DECIDE;
  const head = `Nothing${sum ? ` for ${sum}` : ''}${who ? ` from ${who}` : ''} is waiting for you to ${outcome === 'approved' ? 'approve' : 'decline'}.`;
  /* The money rule is said only about money: an approval with no amount may be leave or hours. */
  if (outcome === 'declined' || !sum) return head;
  if (spending === 'ready') return `${head} Money is approved through a spending request, so ${who ?? 'whoever needs it'} can ask for it by writing to me, and it will come to you.`;
  const notYet = `Money is approved through a spending request, and ${said.organisation?.trim() || 'your organisation'} has not yet chosen who approves them.`;
  if (spending === 'no approver yet') return `${head} ${notYet} An admin, or whoever looks after finance, can choose by telling me.`;
  return `${head} ${notYet} Shall I set that up with you now?`;
}
export const HOURS_ARE_NOT_DECLINED = (firstName: string) =>
  `Groundwork cannot decline hours. If something in ${whose(firstName)} hours is wrong, please tell ${firstName}, and they can send them again.`;

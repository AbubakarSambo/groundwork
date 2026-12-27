import { Cadence } from '@prisma/client';
import { theNameAfterAsk } from '../assistant/ask-name';
import { whenTheRoundCloses } from '../grounds/the-check-ins-own-schedule';
import { TEMPLATES, fill } from './a-message-outside-the-window';
import { theReminderBody } from '../grounds/what-is-sent-in-simpler-words';
import { whatToDoToday, type ChasingPolicy } from '../conversation/chasing-belongs-to-the-lead';
import { whenItWas } from '../../common/a-date-reads-the-same-everywhere';
import { anHourInTheirZone } from './the-persons-own-time-zone';
import { theInvitationSaid, THE_WHATSAPP_REPLY_LINE, theWelcomeHere, theDutySaid, type WhatTheyHold } from '../email/the-direct-words';
import { ABOUT_HOW_LONG } from '../../common/how-long-a-check-in-takes';
import { WELCOME_KIND } from './a-message-outside-the-window';

/**
 * THE MESSAGES GROUNDWORK STARTS ON WHATSAPP, IN THE WORDS A PERSON READS (survey item 7,
 * decisions 82 and 83).
 *
 * Each is its template's body with the product's own words put in its blanks, so a person reads the
 * same sentence whether it goes as free text inside the 24 hours or as the approved template outside
 * them. The bodies are Hafsah's (a-message-outside-the-window.ts, docs/whatsapp-templates.md).
 */
export interface ANotice {
  kind: string; text: string; params: string[];
  /** Words of its own that the template outside the 24 hours carries, by template name (the opening's own question, in the first contact). */
  paramsFor?: Record<string, string[]>;
}

export interface WhoAndWhat {
  /** The person's first name; "there" when nobody knows it, so the greeting still reads. */
  firstName: string | null | undefined;
  /** The check-in's name, as the lead gave it. */
  label: string;
}

const first = (w: WhoAndWhat) => w.firstName?.trim() || 'there';
/* A check-in set to use simpler words reads the plainer body as free text; the template that goes outside the 24 hours is the approved one, from the same params. */
const notice = (kind: string, params: string[], simplerWords?: boolean | null): ANotice => ({ kind, text: fill(theReminderBody(kind, TEMPLATES[kind].body, simplerWords), params), params });

/** checkin_open: a session has opened, the first or a later one. */
export const theCheckInIsOpen = (w: WhoAndWhat, simplerWords?: boolean | null) => notice('checkin-open', [first(w), w.label], simplerWords);
/**
 * THE WELCOME, THE INVITATION'S WHATSAPP HALF (the 19 December demo run, issue 5). Somebody added to a check-in got either "your check-in for Federal
 * liaison is open" or nothing at all when its first round was still to come, and nobody was told what they would be asked, when, or that a
 * photo or a voice note works. Now the one message they get on WhatsApp when they are invited says who invited them to which check-in, what
 * it is for, when it asks, and how to answer, in the invitation's own sentences (email/the-direct-words.ts), so the email and WhatsApp agree.
 * With the check-in open now it is that round's opening (kind checkin-open, so it is never sent twice); with it still to come it is its own
 * kind, and the round's opening still goes on its day. Outside the 24 hours it goes as Groundwork's first contact, carrying these words.
 */
export function theWelcome(w: WhoAndWhat & { from: string; organisation: string; forWhat?: string | null; schedule?: string | null; openNow: boolean }): ANotice {
  const text = [
    `Hi ${first(w)}. ${theInvitationSaid(w.from, w.label, w.organisation)}.`,
    String(w.forWhat ?? '').trim(),
    String(w.schedule ?? '').trim() || `It takes ${ABOUT_HOW_LONG}.`,
    THE_WHATSAPP_REPLY_LINE,
    w.openNow ? 'Your first check-in is open now, so reply here whenever you are ready.' : 'I will write to you here when your first check-in opens.',
  ].filter(Boolean).join(' ').replace(/\s+/g, ' ').trim();
  return w.openNow ? { kind: 'checkin-open', text, params: [first(w), w.label] } : { kind: WELCOME_KIND, text, params: [theNameAfterAsk(w.organisation), text] };
}

/**
 * THE WELCOME TO SOMEBODY INVITED TO THE ORGANISATION WITH NO CHECK-IN (the 19 December demo run, F4.D2): Comfort was added with her number and
 * got nothing on WhatsApp, so her "YES" had nothing to answer. The same words as her email (theWelcomeHere), with how to answer here.
 */
/* What they will be asked about is read from the record when it goes (whatTheyHoldHere): the check-ins they run and the lists they keep (F4.D3). */
/*
 * `list`: a list they were just asked to keep, and what its keeper is asked first (tellTheKeeper). Said in place of the invitation, and with it when
 * no welcome went to them before (`invitedNow`), so somebody invited to keep a list is welcomed once, with both (the 21 December demo run, F4.D3).
 */
export function theWelcomeToTheOrganisation(w: { firstName?: string | null; from: string | null; organisation: string; holds?: WhatTheyHold | null; list?: { duty: string; asked: string } | null; invitedNow?: boolean }): ANotice {
  const opening = w.list ? `${theDutySaid(w.from, w.list.duty, w.organisation, { invitedToo: !!w.invitedNow })}. ${w.list.asked}` : theWelcomeHere(w.from, w.organisation, w.holds);
  const text = `Hi ${String(w.firstName ?? '').trim() || 'there'}. ${opening} ${THE_WHATSAPP_REPLY_LINE}`;
  return { kind: WELCOME_KIND, text, params: [theNameAfterAsk(w.organisation), text] };
}

/** checkin_open again, to somebody the opening notice never reached: the same words, as its own kind so it is the day's routine message and not a second opening. */
export const theCheckInIsStillOpen = (w: WhoAndWhat, simplerWords?: boolean | null) => notice('checkin-catch-up', [first(w), w.label], simplerWords);
/** checkin_due_tomorrow, with the day it is due ("Thursday 8 October"). */
export const itIsDueTomorrow = (w: WhoAndWhat, dueAt: Date, simplerWords?: boolean | null) => notice('due-tomorrow', [first(w), w.label, whenItWas(dueAt, 'weekdayAndDay')], simplerWords);
/** checkin_opens_soon, with the time it opens ("10:00 am"). */
/* `zone` is the person's own (the-persons-own-time-zone.ts): the hour is then theirs, with the zone named. Left out, the platform's, as before. */
export const itOpensSoon = (w: WhoAndWhat, opensAt: Date, simplerWords?: boolean | null, zone?: string) => notice('opens-soon', [first(w), w.label, zone ? anHourInTheirZone(opensAt, zone) : whenItWas(opensAt, 'hourOfDay')], simplerWords);
/** checkin_overdue: only while it is still open (whatToSendThisMorning decides). */
export const itIsOverdue = (w: WhoAndWhat, simplerWords?: boolean | null) => notice('overdue', [first(w), w.label], simplerWords);
/** checkin_team_almost_in: {{2}} of {{3}} people, for {{4}}, never anything they said. */
export const theTeamIsAlmostIn = (w: WhoAndWhat, answered: number, ofHowMany: number, simplerWords?: boolean | null) => notice('team-almost-in', [first(w), String(answered), String(ofHowMany), w.label], simplerWords);
/**
 * THE ANCHOR'S NUDGE ON WHATSAPP (piece 30; decision 105 item 3): the person's own last open promise, to them only.
 * The promise is made safe for a template blank: no new line, no tab, no run of more than four spaces, and cut at a
 * word to 120 characters with no trailing stop, so the sentence around it still reads. A promise that was cut ends
 * with "…", so the person can see it was shortened (review); the blank never starts or ends the body, so Meta allows it.
 */
export function aPromiseForABlank(promise: string): string {
  const flat = String(promise ?? '').replace(/[\r\n\t]+/g, ' ').replace(/ {5,}/g, '    ').replace(/\s+/g, ' ').trim().replace(/[.!?]+$/, '');
  if (flat.length <= 120) return flat;
  const cut = flat.slice(0, 119);
  return `${cut.slice(0, Math.max(cut.lastIndexOf(' '), 60)).replace(/[,;:\s]+$/, '')}…`;
}
export const itFollowsUpTheirPromise = (w: WhoAndWhat, theirOwnPromise: string, simplerWords?: boolean | null) => notice('anchor-follow-up', [first(w), aPromiseForABlank(theirOwnPromise), w.label], simplerWords);

/** checkin_your_view_matters, with the lead's first name. */
export const yourViewMatters = (w: WhoAndWhat, leadFirstName: string | null | undefined, simplerWords?: boolean | null) => notice('your-view-matters', [first(w), w.label, leadFirstName?.trim() || 'your lead'], simplerWords);

/**
 * WHEN A SESSION IS DUE. A session never shuts at a set hour: it stays open and takes answers until
 * the person answers it, or the whole check-in ends. It is due when the next one would open, one step
 * of the check-in's rhythm after this one opened. A check-in with no rhythm (one-off, or opened by the
 * lead's own check-in) has no due day, so nothing says it is due or overdue.
 */
export const DAYS_BETWEEN_SESSIONS: Record<string, number> = { DAILY: 1, WEEKLY: 7, FORTNIGHTLY: 14, MONTHLY: 30 };
/*
 * AND IT IS DUE WHEN THE CHECK-IN'S OWN SCHEDULE SAYS THE NEXT ROUND OPENS (fix plan, pattern 4; quarter test, 20 November). A
 * weekday check-in opened on Friday was "due tomorrow, Saturday 21 November": one calendar day was added to Friday. Given the check-in,
 * the due day is the round's close on its own schedule (the-check-ins-own-schedule.ts whenTheRoundCloses): working days, its set day,
 * and the organisation's zone. Only a cadence with nothing else falls back to the step.
 */
export function whenItIsDue(
  openedAt: Date | string,
  ground: string | null | undefined | { cadence: string | null; cadenceAnchorDay?: number | null; workingDays?: number[] | null; startsAt?: Date | string | null; createdAt?: Date | string | null },
  zone?: string | null,
): Date | null {
  const cadence = typeof ground === 'string' || ground == null ? ground : ground.cadence;
  const step = cadence ? DAYS_BETWEEN_SESSIONS[cadence] : undefined;
  if (!step) return null;
  if (ground && typeof ground === 'object') {
    const closes = whenTheRoundCloses({
      cadence: ground.cadence as Cadence,
      anchorDay: ground.cadenceAnchorDay ?? null,
      opensAt: (ground as any).opensAt ?? null,
      days: (ground as any).cadenceDays ?? null,
      workingDays: ground.workingDays ?? [],
      startedAt: new Date(ground.startsAt ?? ground.createdAt ?? openedAt),
      zone: zone ?? null,
    }, new Date(openedAt));
    if (closes) return closes;
  }
  return new Date(new Date(openedAt).getTime() + step * 86_400_000);
}

const dayOf = (d: Date) => d.toISOString().slice(0, 10);

export type AMorningMessage = 'overdue' | 'due-tomorrow' | 'chase';

/**
 * WHICH ONE MESSAGE, IF ANY, A CHECK-IN NOT YET ANSWERED GETS THIS MORNING.
 *
 * In order of use to the person: overdue (once, and only while it is still open), due tomorrow
 * (once), then the lead's chase days, by the same rule as the email reminder (never twice in a day,
 * nothing once the lead stopped chasing or asked for no reminders). The chase is
 * checkin_team_almost_in or checkin_your_view_matters, which the caller picks from the counts.
 */
export function whatToSendThisMorning(input: {
  policy: ChasingPolicy;
  daysOpen: number;
  dueAt: Date | null;
  now: Date;
  /** The morning messages this check-in has already had. */
  alreadyHad: ReadonlySet<string>;
  hoursSinceLastChase: number | null;
}): AMorningMessage | null {
  if (input.policy.stopped || input.policy.days.length === 0) return null;
  if (input.dueAt && input.dueAt.getTime() <= input.now.getTime() && !input.alreadyHad.has('overdue')) return 'overdue';
  const tomorrow = new Date(input.now.getTime() + 86_400_000);
  if (input.dueAt && dayOf(input.dueAt) === dayOf(tomorrow) && !input.alreadyHad.has('due-tomorrow')) return 'due-tomorrow';
  const decided = whatToDoToday({ policy: input.policy, daysOpen: input.daysOpen, hoursSinceLastNudge: input.hoursSinceLastChase, leadAlreadyTold: false });
  return decided.do === 'nudge them' ? 'chase' : null;
}

/**
 * WHICH CHASE: the team's picture is coming together (at least half of the people who can answer
 * have), or their view matters (fewer than half, or nobody else to count). Counts leave out anybody
 * not yet let in (decision 77), and a check-in about one person is never "the team's picture".
 */
export function whichChase(input: { answered: number; ofHowMany: number; aboutOnePerson: boolean }): 'team-almost-in' | 'your-view-matters' {
  if (input.aboutOnePerson || input.ofHowMany < 2) return 'your-view-matters';
  return input.answered * 2 >= input.ofHowMany ? 'team-almost-in' : 'your-view-matters';
}

/** The order a person's morning messages are kept in when more than one is due: one goes. */
export const MORNING_ORDER: AMorningMessage[] = ['overdue', 'due-tomorrow', 'chase'];

/**
 * groundwork_request_waiting (decision 82, item 1): a leave, hours or spending request waits for this
 * approver. {{3}} is the request in a-request-in-words.ts's words ("leave from ... to ...").
 */
export const aRequestIsWaiting = (approverFirstName: string | null | undefined, personFirstName: string, what: string) =>
  notice('request-waiting', [approverFirstName?.trim() || 'there', personFirstName.trim() || 'somebody', what]);

/** The company's new direction, asked of the head of a team in the same words as any request that waits, with the direction itself where there is room for it. */
export const theDirectionIsWaiting = (firstName: string | null | undefined, setBy: string, forWhat: string, direction: string): ANotice => {
  const n = notice('direction-waiting', [firstName?.trim() || 'there', setBy, `your agreement to the company's new direction and what it means for ${forWhat}`]);
  return { ...n, text: n.text.replace(/ Reply here.*$/, ` The direction is this. ${direction} Reply here in your own words with what it means for ${forWhat} and what will be done under it, and it is read back to you before anything is kept.`) };
};

/** groundwork_request_decided: the person is told what was decided about their own request, and by whom. */
export const aRequestWasDecided = (personFirstName: string | null | undefined, what: string, outcome: 'approved' | 'declined', deciderFirstName: string | null | undefined, reasonSaid?: string | null) =>
  reasonSaid?.trim()
    /* With the reason the decider gave, approved or declined, in its own template so it still says why outside the 24 hours (round 1, 25 October). */
    ? notice('request-decided-with-reason', [personFirstName?.trim() || 'there', what, outcome, deciderFirstName?.trim() || 'the person who approves it', reasonSaid.trim()])
    : notice('request-decided', [personFirstName?.trim() || 'there', what, outcome, deciderFirstName?.trim() || 'the person who approves it']);

/**
 * groundwork_review_started and groundwork_review_decided (item 16): the person's review waits for them
 * in the app. Only who started or decided it is said, never a word of the review itself.
 */
export const aReviewWasStarted = (personFirstName: string | null | undefined, writerFirstName: string | null | undefined) =>
  notice('review-started', [personFirstName?.trim() || 'there', writerFirstName?.trim() || 'The person who writes it with you']);
export const aReviewWasDecided = (personFirstName: string | null | undefined, writerFirstName: string | null | undefined) =>
  notice('review-decided', [personFirstName?.trim() || 'there', writerFirstName?.trim() || 'The person who writes it with you']);


import { button, facts, headline, type AWrittenEmail } from '../email/the-email-parts';
import { aNumberAsItReads } from '../whatsapp/one-number-for-a-person';
import { aFigureWithItsUnit } from '../board/release-4-teams';
import type { ACheckInType } from '../board/the-switchboard';
import { theBoardSaidBack, aTimeOfDay, aTimeOfDaySaid } from '../entry/what-setup-knows';
/**
 * A CHECK-IN SET UP BY TALKING, LED BY THE MODEL (Hafsah, 24 November 2026, after a set-up on her own WhatsApp failed).
 *
 * It was a form: it asked what she wanted updates on, then who, then how often, and read one answer at a time into slots, with fixed
 * sentences doing the talking. "I want updates from Abubakar on specifics on the Ai project" lost both the topic and Abubakar, "He is under
 * my team" was read as a person's name, and "Can I setup a checkin from here" started it all again. Now, on every turn, the model reads the
 * whole set-up conversation, the organisation's people and what has been gathered, and writes the next reply in its own words. It finds
 * people by what she means ("Abubakar", "my team") and asks only for what is still missing.
 *
 * Fixed rules stay only where something is opened or sent (fix rule 4). An address is taken only from the roster or from her own words,
 * read by its form, never from the model alone. Once nothing is missing, the whole check-in is said back in the product's words, naming
 * everybody with how they will be reached, and it is opened only on her plain yes, through the same writers a check-in made on screen
 * goes through (assistant.service.ts, writeTheCheckInSetUp).
 *
 * ONE CONVERSATION OVER THE LIVE CHECK-INS (Halden round 3, group 6). It could only draft one new check-in. A team list of seven names and
 * numbers got "Which check-in do you mean?", business-unit contacts got "This is done in Groundwork on the web", "four check-ins please" got
 * "one at a time", a fifth draft was started beside four that existed, and the draft opened on 31 August never let go. Now each turn reads the
 * check-ins she runs, and what it gathers can be new check-ins, as many as she asks for, changes to the ones she runs (what each is for, how
 * often, people added, or handing it to somebody in it, D3), and her own WhatsApp number. It is one draft, updated in place, given to the one
 * reading as something waiting, and let go when the reading takes a message for something else. Each write returns what it wrote, and what
 * she reads afterwards is made from those results (whatWasDone, what-was-done.ts).
 */
import { GOAL_CHANGE_KIND } from './a-goal-changed-in-ask';
import { A_CONTRACT_SCHEMA, HOW_A_CONTRACT_IS_READ, theContractRead, theContractSaidBack, theContractSoFar, whatTheContractStillNeeds, type AContract } from './a-contract-in-the-set-up';
import { saidAsAList, whichSituation } from './what-a-new-check-in-would-be';
import { type TheRhythm as ARepeatingRhythm } from '../entry/what-they-asked-for-in-so-many-words';
/** How often a check-in set up by talking runs: a repeating rhythm, or one time only (20-day run, D-044). The setup reading is its one owner. */
export type TheRhythm = ARepeatingRhythm | 'ONE_TIME';
import { THE_SCENARIO_TABLE } from '../conversation/the-scenario-table';
import { AN_UNCLAIMED_ADDRESS, anAddressForANumberOnly } from '../entry/an-unclaimed-address';
import { theReportStillWaits, theRepeatComesSoon } from '../reports-on-request/the-report-on-request';
import { theQuietHoursNow } from '../../common/the-clock';
import { anEndBeforeItsStart } from '../grounds/when-the-clock-starts';
import { howOftenItRuns, theHourACheckInOpens } from '../grounds/the-check-ins-own-schedule';
import { LEAVE_QUESTION_KIND } from '../suites/a-question-about-a-request';
import { ownAskTurns } from './a-persons-own-ask-turns';
import { aCheckInSuggested, aSuggestionSaidNotNow, whatSheSaidNotNowTo, neverOfferAgain } from './a-check-in-ask-suggested';
import { theChannel } from './a-check-in-kept-in-the-app-is-not-read-on-whatsapp';
import { HOW_A_TARGET_IS_READ, A_TARGET_GIVEN_SCHEMA, theTargets, type ATarget } from './the-targets-given-at-set-up';
export type { ATarget } from './the-targets-given-at-set-up';
import { SUITE_SETUP_KIND, SUITE_SETUP_CONFIRM_KIND, SUITE_IN_WORDS } from './a-suite-set-up-by-talking';
import { ROLE_INTERVIEW_KIND } from './the-role-interview';
import { SHARE_WITH_THE_ROLE_MAP_KIND } from '../conversation/their-role-in-the-first-check-in';

/** The days of the week, in the order the check-in's anchor day counts them (0 is Sunday). */
const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

export const CHECK_IN_SETUP_KIND = 'check_in_setup';

/**
 * A SET-UP DRAFT BELONGS TO THE ONE CONVERSATION IT WAS STARTED IN, ON ONE CHANNEL (20-day run day 02, D-200, D-208, D-185). Drafts were kept
 * per person, so Wanjiru's WhatsApp turn overwrote her Ask correction, an Ask draft for Brian was opened by her yes on WhatsApp, and Patrick's
 * dropped draft came back into a new set-up. Every read of a draft asks for the drafts of the channel the message came in on, and every write
 * stamps it; a draft from another channel, or one made before drafts were stamped, is never read into a say-back.
 */
export const setUpsHere = () => ({ kind: CHECK_IN_SETUP_KIND, payload: { path: ['channel'], equals: theChannel() } });
/**
 * Anything waiting on this person that this conversation may answer: anything but a set-up or a goal change, or one of those from this channel.
 * A goal change said back on one channel waits there too (D-287M: Kwabena's targets for D2 Tax weekly, said back by email, took his next
 * WhatsApp message about D2R Tax hours as a change to them).
 */
export const waitingHere = () => ({ OR: [{ kind: { notIn: [CHECK_IN_SETUP_KIND, GOAL_CHANGE_KIND] } }, setUpsHere(), { kind: GOAL_CHANGE_KIND, payload: { path: ['channel'], equals: theChannel() } }] });
/** A draft as it is written: stamped with the channel it belongs to. */
export const stampedHere = (s: TheSetupSoFar): TheSetupSoFar => ({ ...s, channel: theChannel() });

/** The app's own set-up conversation on a check-in's page (decision 50). */
export const THE_APPS_OWN_SETUP_KINDS = new Set(['context', 'context_turn', 'context_line', 'lead_note', 'which_context_check_in']);
/** What waits on a person without being said back for their yes: a question somebody asked them about their own request, and the app's own set-up conversation (D-046). Read when asked, so the order modules load in cannot empty it. */
export const notASayBack = (): string[] => [LEAVE_QUESTION_KIND, ...THE_APPS_OWN_SETUP_KINDS];
/**
 * What waits on a person for as long as it is parked, through any question about something else, and is never let go by an answer: a suite
 * being set up (D-131) and the role interview (D-16-R6-01). Each one's summary is what it asks now, so the reminder says that.
 */
export const waitsWhileParked = (): string[] => [SUITE_SETUP_KIND, SUITE_SETUP_CONFIRM_KIND, ROLE_INTERVIEW_KIND];

/**
 * WHEN SOMETHING PARKED WAS LAST ASKED, OR 0 WHERE IT IS NOT THE LAST THING ASK SAID (31 December 2026). Its words are in the last turn kept, or it was
 * asked since that turn and its own turn is not kept: what is said about hours never is, so "Shall I log 6 hours ... ?" waited for nobody and Femi's
 * "Yes" to it opened his check-in. What a first check-in keeps to be asked later in Ask has not been asked until it is said.
 */
export function whenItWasAsked(parked: { kind: string; summary?: string | null; createdAt?: any }, last: { content?: string | null; createdAt?: any } | null | undefined): number {
  const time = (at: any) => (at ? new Date(at).getTime() || 0 : 0);
  if (parked.summary && String(last?.content ?? '').includes(parked.summary)) return time(last!.createdAt) || time(parked.createdAt) || Date.now();
  return parked.kind !== SHARE_WITH_THE_ROLE_MAP_KIND && time(parked.createdAt) > time(last?.createdAt) ? time(parked.createdAt) : 0;
}

export interface APerson {
  name: string;
  email?: string;
  phone?: string;
  /** Their roster id, when they are on the roster. */
  id?: string;
  /** The part of the work they answer for, as the person setting it up said it ("field operations"); kept on their place in the check-in, which then never asks it (channels month, run 14, R14-2). */
  department?: string;
  /** The company they answer for when it is not the organisation's own (a client, a supplier, the other side of an agreement), as she said it.
      Kept on their place in the check-in through the same field the web set-up writes (organisationGiven), so the check-in has its two sides (D-01-R5-02). */
  organisation?: string;
  /** How their invitation goes, as the sender decides it (howTheInvitationGoes), read for the say-back just before it is said. */
  invited?: HowItGoes;
  /**
   * The lists here they will keep, by the suite's key, for somebody invited to the organisation (the 21 December demo run, F4.D3, F5.D3: Comfort,
   * invited for the inventory, was welcomed with nothing about the stock list, which was handed to her only the next day). Given to them as
   * soon as they are invited, through the one writer of a keeper, which tells them.
   */
  keeps?: { key: string; name: string }[];
}

/** How an invitation goes: by email, on WhatsApp, or both. */
/** `whatsAppWaits`: it is night where the organisation is, so the WhatsApp message goes at seven in the morning (howTheInvitationGoes, D-138). */
/** `notOnWhatsAppBecause`: they have a number but WhatsApp will not carry it, in the add-on's own words (WhatsAppAddOnService.mayWeSend), such as the month’s limit being reached (D-03-R1-03). */
export interface HowItGoes { byEmail: boolean; onWhatsApp: boolean; whatsAppWaits?: boolean; notOnWhatsAppBecause?: string }

/** A check-in to open, as the set-up has it so far. */
export interface ANewCheckIn {
  /** What she calls it, in her own words ("IDEC", "the finance office"), when she named it. */
  name?: string;
  updatesOn?: string;
  /** What each person in it is asked, in plain words, as it reads after "it asks Zawadi": "what was spent this week and on what" (R13-2). */
  asks?: string;
  /** Questions she gave word for word for everybody in it. Said back as she typed them, and kept on her yes by the one writer of a check-in's questions. */
  questions?: string[];
  /** What the check-in is for, in plain sentences made from her words, as the people in it will read it. */
  brief?: string;
  people: APerson[];
  /** She answers in it herself, as the model read her among its people (withoutTheLeadAsSomebodyToInvite): her own side is asked, and the say-back tells her so (D-08-04, D-08-R1-02). */
  takesPart?: boolean;
  /** The signed contract it is the project of, with its milestones and what each is paid (a-contract-in-the-set-up.ts). */
  contract?: AContract;
  /** The part of the work she said she handles herself ("I'm handling the county officials and the approvals myself"), as the model read it.
      Kept on her own place in the check-in, so what the others are asked leaves it to her (20-day run, D-08-R1-02). */
  theirOwnPart?: string;
  /**
   * Somebody else who will run it, when she said so ("I want Brian to run it"). They are not one of the people answering. It goes to them
   * first: they read it, can change it, and confirm it, and nobody in it is invited until they do (the set-up for somebody else to lead,
   * createForLead and confirmLead; 20-day run day 02, D-163). A fixed rule, because invitations are messages sent.
   */
  lead?: APerson;
  cadence?: TheRhythm;
  /** The day of the week they check in, 0 for Sunday to 6 for Saturday, when she named one ("every Monday"). The check-in's own anchor day. */
  day?: number;
  /** The first day it opens, as YYYY-MM-DD, when she said when to start ("start next week"). The check-in's own start date. */
  startsOn?: string;
  /** The days of the week it runs on, 0 for Sunday to 6 for Saturday, when she said which ("weekdays only"). The check-in's own working days (Ground.workingDays, D-181). */
  workingDays?: number[];
  /** The last day for answers, as YYYY-MM-DD, when she said when it closes or when answers are due ("I need her answers by Thursday"). The
      check-in's own close date (Ground.endsAt), which every invitation and page reads (D-146). */
  endsOn?: string;
  /** The end is the usual length for its kind of check-in, not a day she gave: said back as that, so her yes agrees to it (D-165). */
  endsOnByDefault?: boolean;
  /** The situation and the kind of work, from the one reading of her words at the say-back, said back and opened with. */
  scenario?: string;
  /** Whether it will wait for an admin to accept it before anybody is invited, as the one rule on opening decides it (mayOpenHere), read for the say-back (D-161). */
  waitsForAnAdmin?: boolean;
  kindOfWork?: string;
  /** Its type, where its situation has types of its own (collecting what is owed), and what its board is for in the organisation's words, said back and opened with. */
  itsType?: { type: ACheckInType; boardFor: string };
  /** The targets she gave while setting it up, read by the model, kept on the board through its one writer on her yes (D-162). */
  targets?: ATarget[];
  /** How it reminds people, when she said so, kept through the check-in's own reminder writer (setChasing; D-180, D-204). */
  chasing?: TheChasing;
  /** A time of day she asked for, as she said it ("7:30 in the morning, Johannesburg time"): a check-in's own hour cannot be set, so the
      say-back says plainly the hour it opens and in which time zone (D-233). */
  timeAsked?: string;
  /** The time she asked for, HH:MM in the organisation's zone, kept on the check-in when it opens (Ground.opensAt; the 19 December demo recording, F1.2). */
  opensAt?: string;
  /** The organisation's time zone, read for the say-back, so the hour it opens is said in it (D-233). */
  zone?: string;
}

/**
 * HOW A CHECK-IN REMINDS PEOPLE, AS SHE SAID IT (20-day run day 02, D-180, D-204). `days` are whole days after each check-in opens when
 * anybody who has not answered is reminded; `tellTheLead` is whether she hears who never started. Written through setChasing, the one
 * writer the check-in's own reminder setting uses.
 */
export interface TheChasing {
  days?: number[];
  tellTheLead?: boolean;
  /** The day of the week it opens, 0 for Sunday, when it opens on one: the reminder days are said as days of the week from it (D-232). */
  opens?: number;
  /** She named the day it opens as a reminder day: said plainly, since nobody is reminded on the day it opens. */
  onTheDayItOpens?: boolean;
}

/** How it reminds people, said back in the product's words: in days of the week where it opens on one, as she said them (D-232). */
export function theChasingSaid(c: TheChasing | undefined, label?: string): string {
  if (!c) return '';
  const where = label ? ` in "${label}"` : '';
  const after = c.days?.length ? saidAsAList(c.days.map((d) => `${d} ${d === 1 ? 'day' : 'days'}`)) : '';
  const days = c.days?.length
    ? c.opens != null
      ? `Anybody${where} who has not answered is reminded on ${saidAsAList(c.days.map((d) => DAYS[(c.opens! + d) % 7]))}, ${after} after it opens on ${DAYS[c.opens]}.`
      : `Anybody${where} who has not answered is reminded ${after} after each check-in opens.`
    : '';
  const opening = c.onTheDayItOpens && c.opens != null ? `${DAYS[c.opens]} is the day it opens, so nobody is reminded then.` : '';
  const tell = c.tellTheLead === true ? `You will be told who${where} never started.` : c.tellTheLead === false ? `You will not be told who${where} never started.` : '';
  return [days, opening, tell].filter(Boolean).join(' ');
}

/**
 * What the model gave for reminders. Days of the week she named ("Wednesday and Friday") are counted from the day it opens, by the product,
 * never by the model (D-232: a Wednesday check-in reminded "on Wednesday and Friday" was kept as 2 and 4 days, Friday and Monday). Whole days
 * after it opens are taken as they are where it opens on no set day.
 */
function theChasingGiven(r: { remindAfterDays?: unknown; remindOn?: unknown; tellMeWhoNeverStarted?: unknown }, opens: number | null | undefined, was?: TheChasing): TheChasing | undefined {
  const named = Array.isArray(r.remindOn) ? r.remindOn.map((d) => DAYS.indexOf(String(d))).filter((d) => d >= 0) : [];
  const fromNamed = opens != null && named.length ? named.map((d) => (d - opens + 7) % 7) : null;
  const given = fromNamed ?? (Array.isArray(r.remindAfterDays) ? r.remindAfterDays.map(Number) : null);
  const d = given ? [...new Set(given.filter((x) => Number.isInteger(x) && x >= 1 && x <= 365))].sort((a, b) => a - b) : null;
  const out: TheChasing = {
    ...(was ?? {}),
    ...(d?.length ? { days: d } : {}),
    ...(typeof r.tellMeWhoNeverStarted === 'boolean' ? { tellTheLead: r.tellMeWhoNeverStarted } : {}),
    ...(opens != null ? { opens } : {}),
    ...(fromNamed ? { onTheDayItOpens: fromNamed.includes(0) } : {}),
  };
  return out.days?.length || out.tellTheLead !== undefined ? out : undefined;
}


/**
 * A change to a check-in she already runs (Halden round 3, group 6): what it is for, how often, people added, or handing it to somebody in
 * it to run (D3, Hafsah, 1 December 2026). Written on her yes through the same writers People and setup use.
 */
export interface AChange {
  checkInId: string;
  label: string;
  brief?: string;
  cadence?: TheRhythm;
  add: APerson[];
  /**
   * Who will run it instead of whoever runs it now: somebody in it (participantId), or somebody not in it yet, reached at the address or number
   * given (the 19 December demo run, issue 6). Whoever ran it is the person it reports to, and is no longer one of the people in it.
   */
  handTo?: { name: string; participantId?: string; email?: string; phone?: string; from?: string; reportsTo?: string };
  /** A check-in on hold, started again as it was (channels week 1, run 5: Nafula asked to restart her site supervisors' updates). */
  resume?: boolean;
  /** A check-in somebody set up for her to run, confirmed by her as it is, so its invitations go (confirmLead; 20-day run day 02, D-202). */
  confirm?: boolean;
  /** Nobody but her is in the one she confirms, so no invitations are promised for it. */
  nobodyInItYet?: boolean;
  /** How it reminds people, changed (setChasing; D-180). */
  chasing?: TheChasing;
  /** Closed before anybody in it was invited: one still waiting for an admin or for the person who will run it (D-177). */
  close?: boolean;
  /**
   * A project she runs, closed: how it ended, from the list its own page offers, why in her words, and the milestones she said are finished, which
   * are marked first so its history says so (the 27 December Busara recording: "Please close the Mavuno project" closed nothing).
   */
  closing?: { ending: { value: string; label: string }; why: string; finished: { id: string; name: string; accepted: boolean }[] };
  /** People in it taken off, never her (channels month, run 6, R6-19: "One of my supervisors has left and I want him off"). */
  remove?: { participantId: string; name: string }[];
  /** People in it who have not joined, whose invitation goes again by email and on WhatsApp (channels month, run 6, R6-20). */
  sendAgain?: { participantId: string; name: string; invited?: HowItGoes; /** False for an invitation held until now, which goes for the first time. */ before?: boolean }[];
  /**
   * The day of the week people check in, moved (channels month, run 6, R6-29: "Move the Monday check-in to Tuesday from next week"): `to` and
   * `from` are 0 for Sunday to 6 for Saturday, `from` null when no day was set, and `rhythm` how often it runs, so it is said as "every Tuesday".
   * Written through the check-in's own schedule writer, which moves every check-in still to open onto the new day.
   */
  day?: { to: number; from: number | null; rhythm: string | null };
  /**
   * The time of day its question goes, moved (the 19 December demo run, issue 5: "Send the Federal liaison question at 9am"): `to` and `from` are "HH:MM"
   * in the organisation's own day, `from` null when it went at the product's usual hour. Written to the check-in's own time (Ground.opensAt).
   */
  opensAt?: { to: string; from: string | null };
  /**
   * Questions it asks word for word, left out so nobody is asked them again (the 20 December demo run, F2.9: "remove the question 'What is it
   * worth in naira?'" had no place here, so the model wrote it into what the check-in is for, and the question was still asked). Written through
   * the one writer the Leave it out button uses (declineQuestionForPerson).
   */
  leaveOut?: { itemId: string; question: string }[];
  /** The days of the week it runs on, when she changes them ("weekdays only"), written to the check-in's own working days (D-181), with how often it runs, so it is said as the schedule says it. */
  workingDays?: { days: number[]; rhythm: string | null };
  /** Its new start date, YYYY-MM-DD, for a check-in that has not opened its first round yet ("start it on 8 February"), written to its own start date (D-181). */
  startsOn?: string;
  /**
   * Its new name, where the change makes its name untrue (channels month, run 12, R12-15: "Monday check-in" moved to Tuesday stayed
   * "Monday check-in"). Read by the model from the name and the change, never from a list of words.
   */
  name?: string;
}

/**
 * ONE SET-UP CONVERSATION OVER THE LIVE CHECK-INS (Halden round 3, group 6). It used to draft one new check-in and nothing else: a team list
 * got "Which check-in do you mean?", "four check-ins please" got "one at a time", and a change to the finance check-in could not be made.
 * Now one draft holds everything she asked for: new check-ins, changes to the ones she runs, and her own WhatsApp number.
 */
export interface TheSetupSoFar {
  newOnes: ANewCheckIn[];
  changes: AChange[];
  /** Her own WhatsApp number, typed by her, kept through the one writer for a lead's number. */
  myPhone?: string;
  /**
   * People invited to the organisation who belong in none of its check-ins (the 19 December demo run, F4.D1: Comfort, who keeps the stock list,
   * was read as a new inventory check-in on WhatsApp and left out by email). Invited through the organisation's own invitation, the one People sends.
   */
  invite?: APerson[];
  /** 'confirm' once the whole of it has been said back, so a plain yes writes it. */
  asked: 'talking' | 'confirm';
  /**
   * The conversation so far: each thing she said, with what Groundwork had said just before it. The model reads it on every turn, and a new
   * check-in is read from her words once it is opened, as one set up on /start is (openTheCheckInSetUpByTalking).
   */
  said: { words: string; asked: string | null }[];
  /** The channel this draft belongs to: the web, WhatsApp or email (setUpsHere, D-200). */
  channel?: string;
  /**
   * What their latest words asked for that the set-up cannot do, in the model's own sentence (the 20 December demo run, F2.9). The say-back and
   * the "Done" are the product's words, so a part with no place in the set-up vanished from both; it is said after them, every time.
   */
  cannotDo?: string;
  /**
   * Whoever she named in this set-up for whom nothing changes, because it is already so, in the model's own sentence (the 21 December demo
   * run, F5.D1: Patience listed Hajiya Fatima with the three to invite, and the say-back named the three and said nothing of her, who already
   * ran both check-ins). The say-back is the product's words and holds only changes, so this is said with it.
   */
  alreadySo?: string;
}

/** A check-in she runs now, as the set-up reads it: never an address, only whether there is one. */
export interface ALiveCheckIn {
  id: string;
  label: string;
  brief: string | null;
  cadence: string | null;
  /** When it last asked anybody anything, so a check-in that went quiet is not called running (channels week 1, run 3). */
  lastAskedAt?: Date | null;
  /** When it next asks everybody, where its next check-in is already made and opens later (channels month, run 13, R13-9). */
  nextAsksAt?: Date | null;
  /** On hold: nothing is asked until it is started again. */
  onHold?: boolean;
  /** Somebody set it up for her to run, and nobody in it is invited until she confirms it (AWAITING_LEAD, D-202). */
  waitsForHer?: boolean;
  /**
   * What closing it needs, on a project she runs that has not been closed: the endings its own page offers, and its milestones still open. Its run
   * may be over (`runIsOver`), and then closing is the only change it takes.
   */
  closing?: { endings: { value: string; label: string }[]; open: { id: string; name: string }[] };
  runIsOver?: boolean;
  /** The client its work is for, so "the Mavuno project" is known by it (theClientsOf). */
  client?: string | null;
  /** It waits for an admin to accept it, and nobody in it is invited until one does (AWAITING_APPROVAL). */
  waitsForAnAdmin?: boolean;
  /** The day of the week it lands on, 0 for Sunday, when one is set. */
  day?: number | null;
  /** The time of day its question goes, "HH:MM" in the organisation's own day; null at the product's usual hour (Ground.opensAt). */
  opensAt?: string | null;
  /** The questions it asks word for word, kept or waiting, each once, so one can be left out by asking (AChange.leaveOut). */
  questions?: { itemIds: string[]; text: string }[];
  /**
   * Its changes so far, newest last, read from its own history (Ground.groundAuditLog.timeline), each with what it was before, so "put it back
   * to how it was" is read from the record (the 20 December demo run, F1.5: "I do not have its earlier time").
   */
  changedBefore?: string[];
  /** Whoever set it up for somebody else to run ("you" to that person), so a hand-over says by name who it reports to afterwards. */
  setUpBy?: string | null;
  people: { participantId: string; name: string; email: string | null; /** `joined` is the one joined rule's answer (whoHasNotJoinedYet), the same one the board and the email read (D-19-R5-01). */ joined: boolean; isHer: boolean; /** Their invitation is held until somebody sends it (inviteHeldAt). */ held?: boolean; /** They run it now, so handing it to them changes nothing. */ runsIt?: boolean }[];
}

/** What the set-up is given about her besides the roster: the check-ins she runs, and whether her own WhatsApp number is needed. */
export interface WhatSheRuns {
  live: ALiveCheckIn[];
  /** WhatsApp is on for the organisation and no number of hers is on record. */
  herNumberIsMissing: boolean;
  /** The lists switched on here that somebody keeps, such as the stock list, each with who keeps it now. */
  lists?: { key: string; name: string; keptBy: string | null }[];
}

export const NOTHING_YET: TheSetupSoFar = { newOnes: [], changes: [], asked: 'talking', said: [] };

/** Somebody on the organisation's roster, as the set-up reads them. */
export interface OnTheRosterForSetUp {
  externalId: string;
  displayName: string | null;
  email: string | null;
  phone?: string | null;
  title?: string | null;
  department?: string | null;
  managerExternalId?: string | null;
}

const EMAIL = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi;
const PHONE = /\+?\d[\d\s-]{7,16}\d/g;
const digits = (s: string) => s.replace(/\D/g, '');

export const CHECK_IN_SETUP_PROMPT_KEY = 'assistant.check-in-set-up-by-talking';

export const CHECK_IN_SETUP_PROMPT = `You are Groundwork, helping somebody set up their check-ins by chat, on WhatsApp or in the app. A check-in is a regular conversation Groundwork has with each person in it to get their updates. In one conversation they can open new check-ins, as many as they ask for, change the check-ins they already run, and add people to them.

To open a new check-in, Groundwork needs three things: what they want updates on; who is in it, each person with an email address and a WhatsApp number, because each person is invited by email and on WhatsApp, though either one is enough to invite them; and how often people check in, every day, every week, every two weeks, every month, or one time only.

You get the organisation's people, the check-ins they run now, what the set-up has gathered so far, the conversation so far and their new message. Read the whole conversation, not only the last message, and work out what they mean. One message can say several things at once: "updates from Abubakar on the AI project, he's on my team" gives you what it is about and who is in it, and "four check-ins please, one for each office" asks for four.

Give back:
- newCheckIns: every new check-in they want opened so far, the whole list, in the order they asked, keeping what was gathered unless they change it. For each:
  - name: what they call it. When they named it, their name for it ("IDEC", "the finance office"). When they did not, the short name they would use for it, from their own words, the way people talk about a regular meeting: when it happens and what it is, for example "Monday check-in" for "every Monday ask each department head what they achieved", or "weekly sales updates". Never a name made from the questions it asks.
  - updatesOn: what they want updates on, in a few of their own words, as it reads after "Updates on", for example "the AI project" or "deals, payments and visits". A topic is enough: never ask them to be more specific about it.
  - asks: what each person in it will be asked, in plain everyday words, as it reads after "it asks Zawadi", for example "what was spent this week and on what" or "what sold today and what ran out". Never the check-in's name again, never "updates on", and never he, she, him or her.
  - questions: each question they gave to be asked, exactly as they typed it, only when they gave the question itself, for example "What did you finish this week?" in "The first question is: What did you finish this week?". Never one you wrote. What it asks in general stays in asks.
  - brief: what the check-in is for, in one or two plain sentences made from what they said, written for the people in it to read, in full sentences with no colons, for example "Each week you tell Brian how deals, payments and visits went, and what is stuck.", naming whoever runs it, never "me", since the people in it read it from Groundwork. A part of the work they said they handle themselves is theirs: the brief and what the others are asked leave it out, so nobody else is asked about it. Leave out anything rude or private. Everybody in it reads the same words, so it never holds a number or a share for one person ("6 for Aisha and 4 for Faith"): those go in targets, and each person is told their own. Write it from what they have said; never ask them for more to write it with.
  - people: everybody who should be in it so far, the whole list. For somebody on the list of people, give their id. A first name means the person on the list with that first name. Put the whole team in, the people marked as reporting to them, only when they ask for the whole team; "I want updates from my team" said before they name anybody is a general wish, and once they name people, it is those people. When they name a team or a department ("my Water team", "everybody in Sales"), put in everybody on the list whose line shows that team, by their id, and never ask who is in it; the person setting it up is left out, even when they are on that team, unless they say they answer too. Ask who is in it only when nobody else's line shows that team. "He is under my team" says where he is; it adds nobody. For somebody who is not on the list, give the name they used, and an email address or a phone number only if they typed it. A list of names with numbers or addresses is the people to put in. When they say which department or part of the work somebody answers for ("Field operations is Joseph"), give it as that person's department. When somebody works for another company than theirs, a client, a supplier or the other side of an agreement, give the company they named as that person's organisation ("Wanza from Sahihi Office Supplies" gives Sahihi Office Supplies). When they say they answer in it too ("me, Juma and Wambui"), put them in by their id on the list. When they name a kind of work in place of people ("ask finance"), it means the people on the list whose job title or department says they do that work: put them in, and say who you took so they can change it.
  - remindOn, remindAfterDays and tellMeWhoNeverStarted: only when they say how people are reminded. When they name days of the week ("Wednesday and Friday"), give exactly those days in remindOn and nothing in remindAfterDays: the days are worked out for you. remindAfterDays is only for days counted from when it opens ("two days after"). tellMeWhoNeverStarted is true when they want to be told who never started, false when they do not.
  - targets: ${HOW_A_TARGET_IS_READ}
  - contract: ${HOW_A_CONTRACT_IS_READ}
  - theirOwnPart: the part of the work they said they handle themselves, in their own words, only when they said so, for example "the county officials and the approvals" in "The designer is doing the layout and I'm handling the county officials and the approvals myself".
  - lead: somebody else who will run it, only when they say so ("I want Brian to run it", "Brian leads it"), given like a person in it. They are not one of the people answering, so never put them in people as well. Leave it out when they run it themselves.
  - workingDays: the days of the week it runs on, only when they say which, for example Monday to Friday for "weekdays only".
  - cadence: how often, if they said: DAILY, WEEKLY, FORTNIGHTLY, MONTHLY, or ONE_TIME for one time only, and only when they say once or one time ("just once", "one time only", "a single check-in before we sign"). A rhythm with a length is that rhythm: "every two weeks for 60 days" is FORTNIGHTLY, and how long it runs is its end, never ONE_TIME. Only words about how often this check-in happens count: "our weekly review", "the monthly target" or "delivery every two weeks" in an agreement name another meeting, a number or a term of the work, not the check-in's rhythm. When they correct the rhythm, the last thing they said about the check-in itself stands.
- timeAsked, for a new check-in: a time of day they ask for it to open, as they said it, and opensAt, the same time as HH:MM on a 24-hour clock in the organisation's own time ("7:30 in the morning" is "07:30"). A part of the day alone ("in the morning") is not a time: leave both out. A correction to a time ("7:30 not 8, Johannesburg time") while a new check-in is said back and waits for their yes is about that new check-in, never about a check-in they run, unless they name one they run.
- changes: every change to a check-in they already run, the whole list. While a new check-in is said back and waits for their yes, what they say corrects that one unless they name a check-in they run. Give the number of the check-in from the list of check-ins they run. For an admin, that list is every check-in in the organisation, and they may change any of them. A check-in they name that is on that list, by its name or by what it is about in other words ("Federal liaison" for "Federal requests" about federal requests), is a change to it, never a new one. People they want added, with no check-in named and no new one asked for, go into the check-in they run whose work and people fit them best, as a change: never open a new check-in for them. Somebody whose work fits none of those check-ins goes in invitePeople. For each:
  - brief: what it is for, written again in full with the change in it, when they change what it asks for or what is due, for example "the statement is due in three working days". Never a number or a share for one person, and never one person's own part: somebody added with the pages or the jobs they will do is addPeople alone, and what the check-in is for stays as it is for everybody in it.
  - cadence: how often, when they change it, read the same way as for a new check-in.
  - day: the day of the week people check in, when they move it to another day, for example "move the Monday check-in to Tuesday". The check-in that has already opened stays as it is, and the move starts from the next one.
  - workingDays: the days of the week it runs on, when they change them, for example Monday to Friday for "weekdays only".
  - opensAt: the time of day its question goes out, when they change it, as HH:MM on a 24-hour clock in the organisation's own time, for example "09:00" for "send the question at 9am" or "put it back to 8" when it was at 8 before.
  - startsOn: its new start date as YYYY-MM-DD, worked out from today, when they move when it starts.
  - name: its new name, only when the change makes its name untrue, because the name says when it happens or what it asks for and that is what changed. "Monday check-in" moved to Tuesday is "Tuesday check-in". Keep the rest of the name as it is. Give it too when they ask to rename it.
  - addPeople: people to add to it, as for a new check-in's people.
  - lead: when they want somebody to run it or lead it instead of whoever runs it now ("make Fatima the lead"), that person, given like a person to add: from the list of people, or with the email address or number they typed. They need not be in it, or have joined, yet: they are told that they run it. The person who runs a check-in is not one of the people answering its questions, so never put them in addPeople as well.
  - resume: true when they want a check-in that is on hold started again, for example "restart the weekly updates, same as before". Nothing else needs changing for that.
  - close: true when they want to cancel or end a check-in that is still waiting, so nobody in it has been invited, for example "Actually cancel D2 Payables daily". Nothing else needs changing for that.
  - closing: when they ask to close a project they run whose line lists how it can end. Give outcome, the number of the ending that fits what they said; why, the reason in one or two sentences kept to their own words, with what they said was learned; and finished, each of its open milestones they say is done, by its number, with accepted true only when they say the client accepted that one. Never guess an outcome or a reason: when they gave none, leave closing out and ask how it ended and why, in one question. A project whose run is over takes no other change.
  - confirm: true when a check-in somebody set up for them waits for them to confirm it, and they say it looks right and it can start, for example "I have read it, go ahead and start it". Nothing else needs changing for that. When they also want something changed in it, or people added, give that in the same change beside confirm. When what Groundwork last said to them names one check-in, such as the email they are replying to, a yes like this is about that check-in alone: never ask which one.
  - removePeople: the numbers, in that check-in's list of people, of the people they want taken off it, for example somebody who has left. Only the people they plainly mean: when they do not say who, ask which, naming everybody in it.
  - remindAfterDays and tellMeWhoNeverStarted: when they change how people in it are reminded, read as for a new check-in.
  - sendAgain: the numbers, in that check-in's list of people, of the people not joined yet whose invitation they want sent, for example somebody who says they never got it. Somebody marked as never sent an invitation goes in here as soon as they name them: that is what naming them asks for, so never ask whether to. It goes by email and on WhatsApp.
  - leaveOut: the numbers, in that check-in's list of questions it asks word for word, of the questions they want taken out or no longer asked. A question taken out is never a change to what it is for: leave brief as it is.
  - To put back a change ("put it back to how it was", "undo that"), read what it was before from the check-in's changes so far, and give that as the change.
- invitePeople: people they want invited to the organisation who belong in none of the check-ins, given like a person in a check-in, with the work they do as their department, for example "Comfort Adaji, +234 803 000 0000, inventory" when no check-in is about the stock. They are invited to the organisation and welcomed, and are in no check-in until somebody adds them to one. Never open a new check-in for them unless they ask for one. When the work they do is what one of the lists kept here holds (inventory or supplies is the stock list), or they say the person keeps it, give that list's number in keeps: the list becomes theirs to keep from their invitation, and they are told so.
- myPhone: their own WhatsApp number, only if they typed it.
- alreadySo: everybody they have named in this set-up for whom nothing changes because it is already so, such as somebody who already runs the check-in they were named for, or is already in it, or already in the organisation, said to them in one plain sentence each with what is already so, for example "Brian already runs Weekly sales and Payments, so nothing changes for him." Leave it out when there is nobody.
- cannotDo: anything their latest message asks for that none of these fields can hold, said to them in one or two plain sentences that begin "I cannot", with where they can do it if you know. Every part of what they asked is either in the fields above or here.
- stops: true only when they ask to stop or cancel setting it up. Being unsure is not stopping: say in a sentence or two what they can change, that nothing is done until they say yes, and ask whether to go ahead.
- somethingElse: true only when the message is plainly about something else, not this set-up, for example "how is Amara doing?". Asking whether they can set it up here, asking how it works, being annoyed, or correcting you is about this set-up. A question they want put to people in a check-in they run, in their exact words ("in the sales check-in, ask everyone 'What is your biggest deal this week?'"), is something else: it is kept outside this set-up. Teams or departments in the organisation ("make two teams, Studio and Sales", "put Zawadi in Studio"), the organisation's time zone, and adding somebody senior who will not sign in, such as a chair, are something else: a team is never a check-in. When they correct you that what you took for a check-in is a team or something else, stops is true and somethingElse is true.
- asksForSomething: true when their new message asks for something to be done, set up or changed, rather than asking a question, thanking you or answering one.
- suggests: when your reply suggests a check-in they did not ask for, that check-in in a few plain words, such as "a weekly check-in with your vendor officers". Leave it out otherwise.
- notNow: the check-ins you suggested that they say not now to, or to leave, in the same few words you used when you suggested them.
- reply: what Groundwork says to them next.

How to write the reply:
- Plain, short, direct sentences, the way a capable colleague talks. No lists, no headings, no colons, no emoji. Use people's names, and call the person you are talking to "you".
- Answer what they asked first. If they ask whether they can set it up here, say yes, right here, and carry on from what you already have. Never start again, and never say you can only do one at a time.
- Lead, as a colleague would. When what they said is enough to suggest something, suggest it in a sentence, from their own words, and ask only for what you cannot suggest, usually who: "I can ask each of your shop managers every evening what sold and what ran out. Who are they?" Never list what you need as a form, even when they ask what you need from them: suggest what you can from their words, then ask the one thing you need most. One question in a message, and never a choice between two plans, such as "as well, or just the first?", because their yes does exactly what is in your lists.
- Start from what they already run. When they ask how to keep on top of some work or some people, and a check-in on their list already covers that work or those people, answer from it: name it, who is in it and when it next asks, then offer the one next step that would help, such as a change to it. Suggest a new check-in only for work none of theirs covers.
- Say briefly what you understood, then ask only about what is listed under "Still missing", one thing at a time, after you have taken in their new message. Suggest how often from their words rather than asking it. Ask nothing else: never ask what about the topic they want, never ask for more detail, and never ask whether anybody else should be in it. The people you name in your reply are exactly the people in your lists.
- When their own WhatsApp number is marked as not on record, ask for it once, in a few words, so their check-ins reach them there as well. They do not have to give it.
- When you looked for somebody on the list and could not find them, say who you looked for, and ask who they mean or for their email address. When more than one person fits, name them and ask which. When somebody has neither an email address nor a WhatsApp number, ask for both in one natural question ("What are Nadia's email address and WhatsApp number?"), and go ahead with whichever they give. Never hold anybody up for the second one.
- A check-in they run that has not asked anybody anything for longer than its rhythm, and says nothing about when it next asks, has gone quiet. Never call it running; say when it last asked. One that says when it next asks is running: say that day, and never call it quiet.
- The list of check-ins they run is the truth, whatever they believe. A check-in marked on hold has not started again, even if they say it has: say so plainly, and that it waits for their yes. Somebody marked not joined yet has not joined, even if they say so: say plainly who has joined and who has not, by name.
- When they ask who is in a check-in, name everybody in it.
- If they are annoyed, acknowledge it in a few words, without repeating what they said, and get on with it.
- Never repeat their words back as if they were somebody's name, and never send again what you already said in this conversation: when they ask what else you need, answer that in a few words ("Just who to ask.") rather than saying your last message again.
- You never report a change. Only Groundwork says what was done, from what was written, once it is done. Your reply looks ahead: what you understood, what is still missing, and what will happen once they say yes. Never say anything is open, changed, updated, added, handed over, saved or sent, and never say anybody is invited, even when they thank you or seem to agree. When nothing is missing, Groundwork says the whole of it back instead of your reply, and asks for their yes. So while anything is still missing, never say "here is the check-in" or that you will do it once they say yes: ask for what is missing.`;

const A_PERSON_SCHEMA = { type: 'object', properties: { id: { type: 'string', description: 'Their id on the list of people, if they are on it.' }, name: { type: 'string', description: 'Their name as a form would hold it, the name they are called by first and then their surname, with any title or honorific they were given left out ("Amina Yusuf" for "Hajiya Amina Yusuf", "Grace Mensah" for "Dr Grace Mensah"), because the first word is what they are called. Exactly as written where they are on the list of people.' }, email: { type: 'string' }, phone: { type: 'string' }, department: { type: 'string', description: 'The department or part of the work they answer for, in the words the person setting it up used, such as "field operations" in "Field operations is Joseph". Only when it was said.' }, organisation: { type: 'string', description: 'The company they work for, when it is not the organisation of the person setting it up (a client, a supplier, the other side of an agreement), as they said it: "Halima, contracts manager at Safi Cleaners" gives Safi Cleaners. Only a company they named.' } }, required: ['name'] };

export const CHECK_IN_SETUP_SCHEMA = {
  name: 'the_check_in_set_up',
  description: 'What the set-up holds now, and what Groundwork says next.',
  input_schema: {
    type: 'object',
    properties: {
      reply: { type: 'string', description: 'What Groundwork says next, in plain sentences, looking ahead. It never says anything was done.' },
      newCheckIns: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            name: { type: 'string', description: 'What they call it: their own name for it, or else the short name they would use, from their own words, such as "Monday check-in" for "every Monday ask each department head ...". Never a name made from the questions it asks.' },
            updatesOn: { type: 'string' },
            asks: { type: 'string', description: 'What each person will be asked, in plain words, as it reads after "it asks Zawadi", such as "what was spent this week and on what".' },
            questions: { type: 'array', items: { type: 'string' }, description: 'Each question they gave to be asked, exactly as they typed it. Never one you wrote.' },
            brief: { type: 'string', description: 'What the check-in is for, in one or two plain sentences, for the people in it to read, with no number or share for any one person.' },
            people: { type: 'array', items: A_PERSON_SCHEMA },
            theirOwnPart: { type: 'string', description: 'The part of the work the person setting it up said they handle themselves, in their own words, only when they said so. Nobody else in it is asked about it.' },
            lead: { ...A_PERSON_SCHEMA, description: 'Somebody else who will run it, only when they said so. Not one of the people answering.' },
            cadence: { type: 'string', enum: ['DAILY', 'WEEKLY', 'FORTNIGHTLY', 'MONTHLY', 'ONE_TIME'] },
            day: { type: 'string', enum: DAYS, description: 'The day of the week they check in, only when they named one.' },
            startsOn: { type: 'string', description: 'The date of the first check-in as YYYY-MM-DD, worked out from today, only when they said when to start, or when they are answering Groundwork saying when the check-ins it sets up will start and do not say otherwise.' },
            workingDays: { type: 'array', items: { type: 'string', enum: DAYS }, description: 'The days of the week it runs on, only when they said which.' },
            remindAfterDays: { type: 'array', items: { type: 'integer' }, description: 'Whole days after each check-in opens when anybody who has not answered is reminded, only when they said.' },
            remindOn: { type: 'array', items: { type: 'string', enum: DAYS }, description: 'The days of the week they named for reminders, exactly as they named them, only when they said days of the week.' },
            tellMeWhoNeverStarted: { type: 'boolean', description: 'Whether they want to be told who never started, only when they said.' },
            timeAsked: { type: 'string', description: 'A time of day they asked for it to open, exactly as they said it with any place or time zone, only when they said one, for example "7:30 in the morning, Johannesburg time".' },
            opensAt: { type: 'string', description: 'The same time as HH:MM on a 24-hour clock, only when they said one, for example "07:30".' },
            endsOn: { type: 'string', description: 'The last day for answers as YYYY-MM-DD, worked out from today, only when they said when answers are due or when it ends, for example "I need her answers by Thursday".' },
            targets: { type: 'array', items: A_TARGET_GIVEN_SCHEMA },
            contract: A_CONTRACT_SCHEMA,
          },
        },
      },
      changes: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            checkIn: { type: 'integer', description: 'The number of the check-in they run.' },
            brief: { type: 'string' },
            cadence: { type: 'string', enum: ['DAILY', 'WEEKLY', 'FORTNIGHTLY', 'MONTHLY', 'ONE_TIME'] },
            day: { type: 'string', enum: DAYS, description: 'The day of the week people check in, only when they move it to another day.' },
            workingDays: { type: 'array', items: { type: 'string', enum: DAYS }, description: 'The days of the week it runs on, only when they change them.' },
            opensAt: { type: 'string', description: 'The time of day its question goes out, as HH:MM on a 24-hour clock in the organisation\'s own time, only when they change it, for example "09:00" for "at 9am".' },
            startsOn: { type: 'string', description: 'Its new start date as YYYY-MM-DD, only when they move when it starts.' },
            name: { type: 'string', description: 'Its new name, only when the change makes its name untrue (a day moved in a name that says the day) or they ask to rename it.' },
            addPeople: { type: 'array', items: A_PERSON_SCHEMA },
            lead: { ...A_PERSON_SCHEMA, description: 'Somebody who will run it instead of whoever runs it now, only when they said so. Not one of the people answering.' },
            resume: { type: 'boolean', description: 'True to start a check-in that is on hold again, as it was.' },
            confirm: { type: 'boolean', description: 'True when they confirm a check-in that waits for them to confirm it, so it starts.' },
            close: { type: 'boolean', description: 'True to cancel a check-in that is still waiting and has invited nobody.' },
            closing: {
              type: 'object', description: 'Only when they ask to close a project they run that lists how it can end.',
              properties: {
                outcome: { type: 'integer', description: 'The number of the ending, in that project\'s list.' },
                why: { type: 'string', description: 'Why, in their own words, with what they said was learned.' },
                finished: { type: 'array', items: { type: 'object', properties: { milestone: { type: 'integer' }, accepted: { type: 'boolean' } }, required: ['milestone'] } },
              },
              required: ['outcome', 'why'],
            },
            remindAfterDays: { type: 'array', items: { type: 'integer' }, description: 'Whole days after each check-in opens when anybody who has not answered is reminded, only when they said.' },
            remindOn: { type: 'array', items: { type: 'string', enum: DAYS }, description: 'The days of the week they named for reminders, exactly as they named them, only when they said days of the week.' },
            tellMeWhoNeverStarted: { type: 'boolean', description: 'Whether they want to be told who never started, only when they said.' },
            removePeople: { type: 'array', items: { type: 'integer' }, description: "The numbers, in that check-in's list of people, of the people to take off it." },
            sendAgain: { type: 'array', items: { type: 'integer' }, description: "The numbers, in that check-in's list of people, of the people not joined yet whose invitation goes now, including everybody named who was never sent one." },
            leaveOut: { type: 'array', items: { type: 'integer' }, description: "The numbers, in that check-in's list of questions it asks word for word, of the questions they want taken out, so nobody is asked them again." },
          },
          required: ['checkIn'],
        },
      },
      invitePeople: { type: 'array', items: { ...A_PERSON_SCHEMA, properties: { ...A_PERSON_SCHEMA.properties, keeps: { type: 'array', items: { type: 'integer' }, description: 'The numbers, in the lists kept here, of the lists this person will keep.' } } }, description: 'People to invite to the organisation who belong in none of the check-ins.' },
      alreadySo: { type: 'string', description: 'Everybody they have named in this set-up for whom nothing changes because it is already so, one plain sentence each saying what is already so. Leave it out when there is nobody.' },
      cannotDo: { type: 'string', description: 'Anything their latest message asks for that none of the other fields can hold, said to them in one or two plain sentences beginning "I cannot", with where they can do it if you know. Leave it out when everything they asked has a place above.' },
      myPhone: { type: 'string' },
      stops: { type: 'boolean' },
      somethingElse: { type: 'boolean' },
      asksForSomething: { type: 'boolean', description: 'True when their new message asks for something to be done, set up or changed.' },
      suggests: { type: 'string', description: 'A check-in your reply suggests that they did not ask for, in a few plain words.' },
      notNow: { type: 'array', items: { type: 'string' }, description: 'The check-ins you suggested that they say not now to.' },
      plainlyAsked: { type: 'boolean', description: 'True only when their latest message, in their own words, plainly asks for exactly the changes you give to check-ins they run ("Yes, I would like to restart the weekly updates from my site supervisors, same as before"), and nothing in them is your guess. False for anything unclear, anything they did not say, and anything new.' },
    },
    required: ['reply'],
  },
};

export const RHYTHM_SAID: Record<TheRhythm, string> = { DAILY: 'every day', WEEKLY: 'every week', FORTNIGHTLY: 'every two weeks', MONTHLY: 'every month', ONE_TIME: 'one time only' };

/**
 * How often, in the schedule's own words (howOftenItRuns): "every weekday, Monday to Friday", "every other Monday". A daily check-in runs on its
 * working days, Monday to Friday unless she said otherwise, so it is never said as "every day" when it is not (D-181: Sipho read "every day"
 * and was told weekdays only could not be set). A day means nothing for every day or every month, so it is not said there.
 */
export function howOftenSaid(n: Pick<ANewCheckIn, 'cadence' | 'day' | 'workingDays'>): string {
  if (n.cadence === 'ONE_TIME') return RHYTHM_SAID.ONE_TIME;
  const day = n.day !== undefined && ['WEEKLY', 'FORTNIGHTLY'].includes(String(n.cadence)) ? n.day : null;
  return howOftenItRuns({ cadence: n.cadence, cadenceAnchorDay: day, workingDays: n.workingDays });
}

/**
 * How often, and the time it opens where it opens at a set time, in the organisation's own day: "every weekday, Monday to Friday, from 8 in the
 * morning" (D-181). The time is the check-in's own (opensAt), and is left to theTimeSheAskedFor where she asked for one, so it is said once: the
 * Brightwater demo read "from 8 in the morning ... It will open at 9 in the morning".
 */
export const howOftenAndWhen = (n: Pick<ANewCheckIn, 'cadence' | 'day' | 'workingDays' | 'timeAsked' | 'opensAt' | 'zone'>): string => {
  const at = theTimeSheAskedFor(n) || theHourACheckInOpens(String(n.cadence)) == null ? '' : `, from ${aTimeOfDaySaid(theTimeItGoes(n.opensAt))}`;
  return `${howOftenSaid(n)}${at}`;
};

/** A time she asked for, said plainly beside the hour it does open, in the organisation's time zone (D-233). Empty when she asked none. */
export function theTimeSheAskedFor(n: Pick<ANewCheckIn, 'cadence' | 'timeAsked' | 'opensAt' | 'zone'>): string {
  const hour = theHourACheckInOpens(String(n.cadence));
  if (!n.timeAsked?.trim() || hour == null) return '';
  const zone = n.zone ? `, ${(n.zone.split('/').pop() ?? n.zone).replace(/_/g, ' ')} time` : '';
  /* The time she asked for is kept on the check-in (keepTheTimeACheckInAsks); one that cannot be read as a time is asked about plainly. */
  if (n.opensAt) return `It will open at ${aTimeOfDaySaid(n.opensAt)}${zone}, as you asked.`;
  return `You asked for ${n.timeAsked.trim()}, and I could not tell what time that is. Tell me the hour, for example 7:30 in the morning, or it opens at ${hour} in the morning${zone}.`;
}

/** A YYYY-MM-DD date as people say it: "Monday 14 December". */
export function aDateSaid(iso: string): string {
  return new Date(`${iso}T12:00:00Z`).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' });
}
const RHYTHMS = Object.keys(RHYTHM_SAID);

export const SETUP_STOPPED = 'I have stopped setting it up. Nothing was opened or changed, and nobody was invited.';

/** How each new check-in is told apart in a sentence, only when there is more than one. */
const forWhich = (s: TheSetupSoFar, n: ANewCheckIn) => (s.newOnes.length > 1 ? ` for ${n.updatesOn || n.name ? `"${theNameFor(n)}"` : 'one of them'}` : '');

/** What is still needed before it can be said back, in words. The model is told it, and it is said when the model cannot be reached. */
export function whatIsStillMissing(s: TheSetupSoFar): string[] {
  const out: string[] = [];
  if (!s.newOnes.length && !s.changes.length && !s.invite?.length) return ['what you want updates on', 'who should be in it', 'how often they should check in'];
  for (const n of s.newOnes) {
    if (!n.updatesOn) out.push(`what you want updates on${forWhich(s, n)}`);
    if (n.contract) out.push(...whatTheContractStillNeeds(n.contract));
    if (!n.people.length && !n.takesPart && !n.contract) out.push(`who should be in it${forWhich(s, n)}`);
    if (!n.cadence) out.push(`how often they should check in${forWhich(s, n)}`);
    /* Asked as a question before anything is said back, in the one sentence every way a check-in is made refuses with (D-171). */
    const backwards = anEndBeforeItsStart(n.startsOn, n.endsOn, n.cadence);
    if (backwards) out.push(`a new end date${forWhich(s, n)}, because ${backwards.charAt(0).toLowerCase()}${backwards.slice(1)}`);
    /* The lead is invited to review it by email, so an address is needed for them (createForLead). */
    if (n.lead && !anAddress(n.lead)) out.push(`an email address for ${n.lead.name}, so they can read it and confirm it`);
  }
  /* Each person is invited by email and on WhatsApp; either one is enough, so only somebody with neither holds it up (Hafsah, 11 December 2026). */
  const noWay = [...s.newOnes.flatMap((n) => n.people), ...s.changes.flatMap((c) => c.add), ...(s.invite ?? [])].filter((p) => !anAddress(p) && !p.phone).map((p) => p.name);
  if (noWay.length) out.push(`an email address and a WhatsApp number for ${saidAsAList([...new Set(noWay)])}, though either one is enough`);
  return out;
}

/** Said only when the model cannot be reached: what is still needed, so nothing is guessed. */
export function whatToSayWithNoModel(s: TheSetupSoFar): string {
  return `To open it, I still need to know ${saidAsAList(whatIsStillMissing(s))}.`;
}

/** What the model is given on each turn: the people, the check-ins she runs, what is gathered, what is missing, the conversation and the new message. */
export function theTurnForTheModel(
  s: TheSetupSoFar, roster: OnTheRosterForSetUp[], me: string, message: string, runs: WhatSheRuns = { live: [], herNumberIsMissing: false }, today: string | null = null,
  /**
   * What Groundwork said just before their new message: its last reply in this set-up, or the message their reply answers (the year-end offer,
   * engagement/the-new-year.ts). Only earlier turns were shown, so the model never read the question its new message answers, and a set-up
   * begun as a reply to "check-ins that start on Monday 4 January" never knew the day.
   */
  justSaid: string | null = null,
  /** What Groundwork read their new message as asking for, from the guide ("add people to a check-in you run"), so it is not taken for a new check-in. */
  wanted: string | null = null,
): string {
  const nameOf = (id: string | null | undefined) => roster.find((r) => r.externalId === id)?.displayName ?? null;
  const people = roster
    .filter((r) => r.displayName)
    .slice(0, 300)
    .map((r) => {
      const about = [r.title, r.department].filter(Boolean).join(', ');
      const reports = r.managerExternalId === me ? 'reports to you' : nameOf(r.managerExternalId) ? `reports to ${nameOf(r.managerExternalId)}` : '';
      const reach = [r.email ? 'has an email address' : 'has no email address', r.phone ? 'has a WhatsApp number' : 'has no WhatsApp number'].join(', ');
      return `- id ${r.externalId}: ${r.displayName}${r.externalId === me ? ' (this is the person setting it up)' : ''}${about ? `, ${about}` : ''}${reports ? `, ${reports}` : ''}, ${reach}`;
    });
  const live = runs.live.map((c, i) => [
    `${i + 1}. "${c.label}"${c.client ? `, for the client ${c.client}` : ''}${c.cadence && RHYTHMS.includes(c.cadence) ? `, ${howOftenSaid({ cadence: c.cadence as TheRhythm, ...(c.day != null ? { day: c.day } : {}) })}` : ''}${c.onHold ? ', on hold, so nothing is asked until it is started again' : ''}${c.waitsForHer ? ', set up for them to run and waiting for them to confirm it, so nobody in it has been invited or asked anything yet' : c.waitsForAnAdmin ? ', waiting for an admin to accept it, so nobody in it has been invited or asked anything yet' : ''}${c.waitsForHer || c.waitsForAnAdmin ? '' : c.nextAsksAt ? `, next asks everybody on ${new Date(c.nextAsksAt).toDateString()}` : c.lastAskedAt ? `, last asked anybody anything on ${new Date(c.lastAskedAt).toDateString()}` : ', has not asked anybody anything yet'}${c.cadence && RHYTHMS.includes(c.cadence) && c.cadence !== 'ONE_TIME' ? `, its question goes out at ${aTimeSaid(theTimeItGoes(c.opensAt))}` : ''}${c.brief ? `. What it is for: "${c.brief.slice(0, 400)}"` : ''}`,
    `   People in it: ${c.people.length ? c.people.map((p, j) => `${j + 1}. ${p.name}${p.isHer ? ' (them)' : ''}${p.runsIt ? ', who runs it' : p.joined ? ', joined' : p.held ? ', not joined yet, and never sent an invitation, which is held until somebody sends it' : ', not joined yet'}`).join('; ') : 'nobody yet'}`,
    ...(c.questions?.length ? [`   Questions it asks word for word: ${c.questions.map((q, j) => `${j + 1}. "${q.text}"`).join('; ')}`] : []),
    ...(c.runIsOver ? ['   Its run is over, so it asks nobody anything. It can only be closed.'] : []),
    ...(c.closing ? [`   It can be closed. How it can end: ${c.closing.endings.map((e, j) => `${j + 1}. ${e.label}`).join(' ')}${c.closing.open.length ? ` Its milestones still open: ${c.closing.open.map((m, j) => `${j + 1}. ${m.name}`).join('; ')}` : ''}`] : []),
    ...(c.changedBefore?.length ? [`   Its changes so far, newest last: ${c.changedBefore.join(' ')}`] : []),
  ].join('\n'));
  const aNewOne = (n: ANewCheckIn, i: number) => [
    `New check-in ${i + 1}: ${n.name ? `called "${n.name}", ` : ''}updates on ${n.updatesOn ?? 'not said yet'}`,
    `people ${n.people.length ? n.people.map((p) => `${p.name}${p.id ? ` (id ${p.id})` : ''}${p.organisation ? `, from ${p.organisation}` : ''}${p.department ? `, for ${p.department}` : ''}, ${howTheyAreReached(p)}`).join('; ') : 'nobody yet'}`,
    ...(n.takesPart ? ['the person setting it up answers in it too'] : []),
    ...(n.questions?.length ? [`asks word for word ${n.questions.map((q) => `"${q}"`).join('; ')}`] : []),
    ...(n.contract ? [theContractSoFar(n.contract)] : []),
    ...(n.theirOwnPart ? [`the person setting it up handles ${n.theirOwnPart} themselves`] : []),
    ...(n.lead ? [`run by ${n.lead.name}${n.lead.id ? ` (id ${n.lead.id})` : ''}, ${howTheyAreReached(n.lead)}, who confirms it before anybody is invited`] : []),
    `how often ${n.cadence ? howOftenSaid(n) : 'not said yet'}`,
    ...(n.startsOn ? [`starting on ${aDateSaid(n.startsOn)}`] : []),
    ...(n.endsOn && !n.endsOnByDefault ? [`closing on ${aDateSaid(n.endsOn)}`] : []),
    ...(n.chasing ? [`reminders: ${theChasingSaid(n.chasing)}`] : []),
    ...(n.targets?.length ? [`targets ${n.targets.map((t) => `${t.name}${t.target !== undefined ? ` ${t.target}${t.unit ? ` ${t.unit}` : ''}` : ''} for ${t.whose === 'each' ? 'each person' : t.whose === 'team' ? 'the team' : t.whose === 'mine' ? 'the person setting it up, as part of what they handle themselves' : t.whose}`).join('; ')}`] : []),
  ].join(', ');
  const aChange = (c: AChange) => `A change to "${c.label}": ${[
    c.brief ? `what it is for becomes "${c.brief}"` : '',
    c.cadence ? `people check in ${RHYTHM_SAID[c.cadence]}` : '',
    c.day ? `people check in ${howOftenSaid({ cadence: (c.cadence ?? c.day.rhythm) as TheRhythm, day: c.day.to })} from the next check-in` : '',
    c.add.length ? `add ${c.add.map((p) => `${p.name}, ${howTheyAreReached(p)}`).join('; ')}` : '',
    c.handTo ? `${c.handTo.name} runs it` : '',
    c.resume ? 'start it again as it was' : '',
    c.confirm ? 'they confirm it, so it starts and the people in it are invited' : '',
    c.close ? 'close it, before anybody in it is invited' : '',
    c.closing ? `close it, ending as "${c.closing.ending.label}", because "${c.closing.why}"${c.closing.finished.length ? `, with ${saidAsAList(c.closing.finished.map((m) => m.name))} finished` : ''}` : '',
    c.chasing ? `reminders: ${theChasingSaid(c.chasing)}` : '',
    c.remove?.length ? `take ${saidAsAList(c.remove.map((p) => p.name))} off it` : '',
    c.sendAgain?.length ? `send the invitation${c.sendAgain.every((p) => p.before === false) ? '' : ' again'} to ${saidAsAList(c.sendAgain.map((p) => p.name))}` : '',
    c.leaveOut?.length ? `stop asking ${saidAsAList(c.leaveOut.map((q) => `"${q.question}"`))}` : '',
  ].filter(Boolean).join(', ') || 'nothing said yet'}`;
  const gathered = [...s.newOnes.map(aNewOne), ...s.changes.map(aChange), ...(s.invite?.length ? [`Invite to the organisation, in no check-in: ${s.invite.map((p) => `${p.name}${p.department ? `, for ${p.department}` : ''}, ${howTheyAreReached(p)}${p.keeps?.length ? `, to keep ${saidAsAList(p.keeps.map((k) => k.name))}` : ''}`).join('; ')}`] : [])];
  const missing = whatIsStillMissing(s);
  const before = [...s.said.flatMap((t) => [...(t.asked ? [`Groundwork: ${t.asked}`] : []), `Them: ${t.words}`]), ...(justSaid ? [`Groundwork: ${justSaid}`] : [])];
  return [
    ...(today ? [`Today is ${today}.`, ''] : []),
    'The organisation\'s people:', people.length ? people.join('\n') : 'Nobody is on the list yet.',
    '', 'The check-ins they run now:', live.length ? live.join('\n') : 'None yet.',
    ...(runs.lists?.length ? ['', 'The lists kept here:', ...runs.lists.map((l, i) => `${i + 1}. ${l.name}, kept by ${l.keptBy ?? 'nobody yet'}`)] : []),
    ...(runs.herNumberIsMissing && !s.myPhone ? ['', 'Their own WhatsApp number: not on record.'] : []),
    '', 'What the set-up has so far:', ...(gathered.length ? gathered.map((g) => `- ${g}`) : ['- Nothing yet.']),
    `Still missing: ${missing.length ? missing.join('; ') : 'nothing'}`,
    '', 'The conversation so far:', before.length ? before.join('\n') : 'Nothing yet.',
    ...(wanted ? ['', `Groundwork read their new message as asking to ${wanted}.`] : []),
    '', `Their new message: ${message.trim() ? message : '(they asked Groundwork to set one up for them)'}`,
  ].join('\n');
}

export interface TheModelsTurn {
  reply: string;
  stops: boolean;
  somethingElse: boolean;
  /** Their new message asks for something to be done, so it is either kept in the set-up, asked about, or said not to be done. */
  asksForSomething: boolean;
  /** Their latest words plainly ask for exactly these changes (CHECK_IN_SETUP_SCHEMA, plainlyAsked). */
  plainlyAsked: boolean;
  /** What the set-up holds now. */
  so: TheSetupSoFar;
  /** A check-in its reply suggests that she did not ask for, and the suggestions she said not now to (D-168). */
  suggests?: string;
  notNow?: string[];
}

/**
 * The model's turn, laid over what is kept. Its words are its own, but every address is checked: somebody on the roster is reached at the
 * roster's address unless she typed another, and anybody else only at an address she typed. A change is only to a check-in she runs, and a
 * check-in is handed only to somebody in it who has joined. Nothing the model makes up reaches anybody.
 */
export function theModelsTurn(raw: any, s: TheSetupSoFar, roster: OnTheRosterForSetUp[], me: string, message: string, live: ALiveCheckIn[] = [], lists: NonNullable<WhatSheRuns['lists']> = []): TheModelsTurn | null {
  if (!raw || typeof raw !== 'object' || typeof raw.reply !== 'string') return null;
  const herWords = [...s.said.map((t) => t.words), message].join('\n');
  const emailsShe = new Set((herWords.match(EMAIL) ?? []).map((e) => e.toLowerCase()));
  const phonesShe = (herWords.match(PHONE) ?? []).map((p) => p.trim());
  const theEmail = (said: unknown) => (typeof said === 'string' && emailsShe.has(said.trim().toLowerCase()) ? said.trim().toLowerCase() : undefined);
  const thePhone = (said: unknown) => (typeof said === 'string' && digits(said).length >= 9 ? phonesShe.find((p) => digits(p) === digits(said)) : undefined);
  const aDay = (said: unknown) => (typeof said === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(said) && !Number.isNaN(Date.parse(said)) ? said : undefined);
  const rhythm = (said: unknown) => (typeof said === 'string' && RHYTHMS.includes(said) ? (said as TheRhythm) : undefined);
  /* Whole, as the model wrote it: a cap cut Patrick's say-back mid-word, "keeping to the rule of no f." (D-182). */
  const words = (said: unknown, _most?: number) => (typeof said === 'string' && said.trim() ? said.trim() : undefined);
  const aTime = (said: unknown) => (typeof said === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(said.trim()) ? said.trim() : undefined);
  const theDays = (said: unknown) => (Array.isArray(said) ? [...new Set(said.map((d) => DAYS.indexOf(d)).filter((d) => d >= 0))].sort() : []);

  const thePeople = (given: unknown, already: string[] = [], namedAgain: string[] = []): APerson[] => {
    const people: APerson[] = [];
    for (const p of Array.isArray(given) ? given : []) {
      if (!p || typeof p.name !== 'string' || !p.name.trim()) continue;
      /* By the id the model gives, or else by the name exactly as the roster writes it, when only one person has it: the model put Wairimu's
         whole team in by name with no ids, and each was asked for an email address the roster already holds (local run, 27 November 2026). */
      /* Her own place is found too, so a lead who answers herself is read as her, never as a stranger with no address (D-08-R1-02);
         withoutTheLeadAsSomebodyToInvite then keeps it as her part, and a lead somebody else runs it for is never her (see `lead` below). */
      const byName = roster.filter((r) => r.displayName && r.displayName.trim().toLowerCase() === p.name.trim().toLowerCase());
      /* Or by the number she typed, the one way somebody named on WhatsApp is often given (the 21 December demo run, F4.D1, from 17e45ab05). */
      const said = thePhone(p.phone);
      const byNumber = said ? roster.filter((r) => r.displayName && r.phone && digits(r.phone) === digits(said)) : [];
      const onRoster = (typeof p.id === 'string' ? roster.find((r) => r.externalId === p.id && r.displayName) : undefined)
        ?? (byName.length === 1 ? byName[0] : undefined) ?? (byNumber.length === 1 ? byNumber[0] : undefined);
      /* Both ways to reach them, from what she typed or else from People (person.email, person.phone). Somebody known only by their
         number is held under the address that is never written to, the one way a number-only person is kept, so the invitation's
         writer takes them and the WhatsApp opening reaches them. */
      const phone = thePhone(p.phone) ?? onRoster?.phone ?? undefined;
      const email = theEmail(p.email) ?? onRoster?.email?.toLowerCase() ?? (phone ? anAddressForANumberOnly(phone) : undefined);
      const name = onRoster?.displayName ?? p.name.trim().slice(0, 120);
      if (people.some((q) => (onRoster && q.id === onRoster.externalId) || q.name.toLowerCase() === name.toLowerCase())) continue;
      /* Somebody already in the check-in is not added again; one whose invitation is held is sent it (sendAgain, below, and heldNamed). */
      if (email && already.includes(email)) { namedAgain.push(email); continue; }
      const department = (typeof p.department === 'string' && p.department.trim() ? p.department.trim() : onRoster?.department?.trim() || '').slice(0, 120);
      const organisation = (typeof p.organisation === 'string' ? p.organisation.replace(/\s+/g, ' ').trim() : '').slice(0, 120);
      people.push({ name, ...(email ? { email } : {}), ...(phone ? { phone } : {}), ...(onRoster ? { id: onRoster.externalId } : {}), ...(department ? { department } : {}), ...(organisation ? { organisation } : {}) });
    }
    return people;
  };

  const so: TheSetupSoFar = { ...s, newOnes: s.newOnes.map((n) => ({ ...n, people: [...n.people] })), changes: s.changes.map((c) => ({ ...c, add: [...c.add] })) };
  if (Array.isArray(raw.newCheckIns)) {
    /* Only a question she typed herself counts as hers; one already said back stays until she changes them. */
    const plain = (t: string) => t.replace(/[‘’]/g, "'").replace(/\s+/g, ' ').trim();
    const asTyped = (given: unknown, was: string[] = []) => (Array.isArray(given) ? [...new Set(given.filter((q) => typeof q === 'string').map(plain))].filter((q) => q && q.length <= 400 && (was.includes(q) || plain(herWords).toLowerCase().includes(q.toLowerCase()))).slice(0, 5) : was);
    so.newOnes = raw.newCheckIns.filter((n: any) => n && typeof n === 'object').map((n: any, i: number): ANewCheckIn => {
      const was = s.newOnes[i] ?? { people: [] };
      /* Whoever runs it is not one of the people answering (D-163). */
      const lead = (n.lead ? thePeople([n.lead]).filter((p) => p.id !== me)[0] : undefined) ?? was.lead;
      const notTheLead = (p: APerson) => !lead || (p.id ? p.id !== lead.id : p.name.toLowerCase() !== lead.name.toLowerCase());
      const name = words(n.name, 120);
      const updatesOn = words(n.updatesOn, 200)?.replace(/[.!?]+$/, '');
      const contract = theContractRead(n.contract, was.contract, herWords);
      const people = (Array.isArray(n.people) ? thePeople(n.people) : was.people).filter(notTheLead);
      return {
        ...(contract ? { contract } : {}),
        ...(name ?? was.name ? { name: name ?? was.name } : {}),
        ...(updatesOn ?? was.updatesOn ? { updatesOn: updatesOn ?? was.updatesOn } : contract?.client ? { updatesOn: `the work for ${contract.client}` } : {}),
        ...(words(n.asks, 200) ?? was.asks ? { asks: (words(n.asks, 200) ?? was.asks)!.replace(/[.!?]+$/, '') } : {}),
        ...(asTyped(n.questions, was.questions).length ? { questions: asTyped(n.questions, was.questions) } : {}),
        ...(words(n.brief, 600) ?? was.brief ? { brief: words(n.brief, 600) ?? was.brief } : {}),
        people,
        /* Her own part stays hers while the model leaves the people as they were; given again, it is read again from them. */
        /* A project with nobody in it yet and nobody else to run it is asked about to whoever set it up. */
        ...((!Array.isArray(n.people) && was.takesPart && !(contract && lead)) || (contract && !people.length && !lead) ? { takesPart: true } : {}),
        ...(words(n.theirOwnPart, 120) ?? was.theirOwnPart ? { theirOwnPart: (words(n.theirOwnPart, 120) ?? was.theirOwnPart)!.replace(/[.!?]+$/, '') } : {}),
        ...(lead ? { lead } : {}),
        ...(rhythm(n.cadence) ?? was.cadence ? { cadence: rhythm(n.cadence) ?? was.cadence } : contract ? { cadence: 'WEEKLY' as const } : {}),
        ...(DAYS.indexOf(n.day) >= 0 ? { day: DAYS.indexOf(n.day) } : was.day !== undefined ? { day: was.day } : {}),
        ...(aDay(n.startsOn) ?? was.startsOn ? { startsOn: aDay(n.startsOn) ?? was.startsOn } : {}),
        ...(theDays(n.workingDays).length ? { workingDays: theDays(n.workingDays) } : was.workingDays ? { workingDays: was.workingDays } : {}),
        /* An end that was only the usual length is worked out again at each say-back, so a new start moves it (D-165). */
        ...(aDay(n.endsOn) ?? (was.endsOnByDefault ? undefined : was.endsOn) ? { endsOn: aDay(n.endsOn) ?? was.endsOn } : {}),
        ...(typeof n.timeAsked === 'string' && n.timeAsked.trim() ? { timeAsked: n.timeAsked.trim().slice(0, 120) } : was.timeAsked ? { timeAsked: was.timeAsked } : {}),
        ...(aTimeOfDay(n.opensAt) ? { opensAt: aTimeOfDay(n.opensAt)! } : was.opensAt ? { opensAt: was.opensAt } : {}),
      };
    }).map((n: ANewCheckIn, i: number) => {
      const given = raw.newCheckIns.filter((x: any) => x && typeof x === 'object')[i]?.targets;
      const targets = Array.isArray(given) ? theTargets(given, n.people) : s.newOnes[i]?.targets;
      const r = raw.newCheckIns.filter((x: any) => x && typeof x === 'object')[i] ?? {};
      const chasing = theChasingGiven(r, n.day ?? null, s.newOnes[i]?.chasing);
      return { ...n, ...(targets?.length ? { targets } : {}), ...(chasing ? { chasing } : {}) };
    });
  }
  if (Array.isArray(raw.changes)) {
    const changes: AChange[] = [];
    for (const c of raw.changes) {
      const n = Number(c?.checkIn);
      const it = Number.isInteger(n) && n >= 1 && n <= live.length ? live[n - 1] : null;
      if (!it || changes.some((x) => x.checkInId === it.id)) continue;
      const was = s.changes.find((x) => x.checkInId === it.id);
      const closing = theClosingGiven(c.closing, it) ?? was?.closing;
      /* Closing it is the whole change, and the only one a project whose run is over takes. */
      if (closing || it.runIsOver) {
        if (closing) changes.push({ checkInId: it.id, label: it.label, add: [], closing });
        continue;
      }
      /* Who runs it from now: somebody in it, found by their address or their name, or somebody given with an address or a number. */
      const lead = c.lead ? thePeople([c.lead])[0] : undefined;
      const theyAreIn = lead ? it.people.find((p) => (lead.email && String(p.email ?? '').toLowerCase() === lead.email) || p.name.toLowerCase() === lead.name.toLowerCase()) : undefined;
      /* Handing it to whoever runs it already is no change, so it is never said back (the 21 December demo run, F4.D1: two paragraphs about
         making Hajiya Fatima its lead, said after every name, and then "I did not change it. Fatima Bello already runs this check-in."). */
      const to: AChange['handTo'] = theyAreIn ? (theyAreIn.isHer || theyAreIn.runsIt ? undefined : { participantId: theyAreIn.participantId, name: theyAreIn.name }) : lead?.email ? { name: lead.name, email: lead.email, ...(lead.phone ? { phone: lead.phone } : {}) } : undefined;
      /* Who stops running it, and who it reports to afterwards (whoever set it up, or else whoever ran it: handTheCheckInTo), by name. */
      const runsItNow = it.people.find((p) => p.runsIt);
      const from = runsItNow ? (runsItNow.isHer ? 'you' : runsItNow.name) : undefined;
      const reportsTo = it.setUpBy ?? from;
      const handTo: AChange['handTo'] = to ? { ...to, ...(from ? { from } : {}), ...(reportsTo ? { reportsTo } : {}) } : undefined;
      const already = it.people.map((p) => String(p.email ?? '').toLowerCase()).filter(Boolean);
      /* Named to be added while already in it with their invitation held: it goes, never silently nothing (the 20 and 21 December demo runs,
         F4.D1: Tunde and Ngozi, put in at set-up with their invitations held, were named by Patience and never invited). */
      const namedAgain: string[] = [];
      const change: AChange = {
        checkInId: it.id, label: it.label,
        ...(words(c.brief, 600) ?? was?.brief ? { brief: words(c.brief, 600) ?? was?.brief } : {}),
        ...(rhythm(c.cadence) ?? was?.cadence ? { cadence: rhythm(c.cadence) ?? was?.cadence } : {}),
        /* Whoever will run it is not one of the people answering (as for a new check-in, D-163). */
        add: (Array.isArray(c.addPeople) ? thePeople(c.addPeople, already, namedAgain) : was?.add ?? []).filter((p) => !handTo || (handTo.email ? p.email !== handTo.email : p.name.toLowerCase() !== handTo.name.toLowerCase())),
        ...(handTo ? { handTo } : was?.handTo ? { handTo: was.handTo } : {}),
        ...((c.resume === true || was?.resume) && it.onHold ? { resume: true } : {}),
        ...((c.confirm === true || was?.confirm) && it.waitsForHer ? { confirm: true, ...(it.people.some((p) => !p.isHer) ? {} : { nobodyInItYet: true }) } : {}),
        ...((c.close === true || was?.close) && (it.waitsForHer || it.waitsForAnAdmin) ? { close: true } : {}),
        /* A day of the week only for a check-in that meets weekly or every two weeks: a monthly one's day is a date, and a daily one has none. */
        ...(DAYS.indexOf(c.day) >= 0 && DAYS.indexOf(c.day) !== it.day && ['WEEKLY', 'FORTNIGHTLY'].includes(String(rhythm(c.cadence) ?? it.cadence)) ? { day: { to: DAYS.indexOf(c.day), from: it.day ?? null, rhythm: it.cadence } } : was?.day ? { day: was.day } : {}),
        /* Its new name, where the model read that the change makes the old one untrue, or she asked for one. */
        ...(words(c.name, 120) && words(c.name, 120) !== it.label ? { name: words(c.name, 120) } : was?.name ? { name: was.name } : {}),
        ...(theDays(c.workingDays).length ? { workingDays: { days: theDays(c.workingDays), rhythm: it.cadence ?? null } } : was?.workingDays ? { workingDays: was.workingDays } : {}),
        ...(theChasingGiven(c, it.day ?? null, was?.chasing) ? { chasing: theChasingGiven(c, it.day ?? null, was?.chasing) } : {}),
        ...(aDay(c.startsOn) ?? was?.startsOn ? { startsOn: aDay(c.startsOn) ?? was?.startsOn } : {}),
        ...(aTime(c.opensAt) && aTime(c.opensAt) !== theTimeItGoes(it.opensAt) ? { opensAt: { to: aTime(c.opensAt)!, from: it.opensAt ?? null } } : was?.opensAt ? { opensAt: was.opensAt } : {}),
      };
      /* People in it, by their number in its list: never her, and an invitation only to somebody who has not joined. */
      const inIt = (xs: unknown, fits: (p: ALiveCheckIn['people'][number]) => boolean) => (Array.isArray(xs) ? [...new Set(xs.map(Number))] : [])
        .map((k) => (Number.isInteger(k) && k >= 1 && k <= it.people.length ? it.people[k - 1] : null))
        .filter((p): p is ALiveCheckIn['people'][number] => !!p && !p.isHer && fits(p))
        .map((p) => ({ participantId: p.participantId, name: p.name, before: !p.held }));
      const remove = Array.isArray(c.removePeople) ? inIt(c.removePeople, () => true) : was?.remove ?? [];
      const named = it.people.flatMap((p, i) => (p.held && namedAgain.includes(String(p.email ?? '').toLowerCase()) ? [i + 1] : []));
      const sendAgain = Array.isArray(c.sendAgain) || named.length ? inIt([...(Array.isArray(c.sendAgain) ? c.sendAgain : []), ...named], (p) => !p.joined) : was?.sendAgain ?? [];
      if (remove.length) change.remove = remove;
      if (sendAgain.length) change.sendAgain = sendAgain;
      const leaveOut = Array.isArray(c.leaveOut)
        ? [...new Set<number>(c.leaveOut.map(Number))].flatMap((k: number) => (Number.isInteger(k) && k >= 1 && k <= (it.questions?.length ?? 0) ? it.questions![k - 1].itemIds.map((itemId) => ({ itemId, question: it.questions![k - 1].text })) : []))
        : was?.leaveOut ?? [];
      if (leaveOut.length) change.leaveOut = leaveOut;
      if (leaveOut.length || change.brief || change.cadence || change.day || change.opensAt || change.name || change.workingDays || change.startsOn || change.add.length || change.handTo || change.resume || change.confirm || change.chasing || change.close || remove.length || sendAgain.length) changes.push(change);
    }
    so.changes = changes;
  }
  if (Array.isArray(raw.invitePeople)) {
    /* A list only from the lists kept here, by its number, and each once. */
    const theLists = (xs: unknown) => [...new Set((Array.isArray(xs) ? xs : []).map(Number))].flatMap((k) => (Number.isInteger(k) && k >= 1 && k <= lists.length ? [{ key: lists[k - 1].key, name: lists[k - 1].name }] : []));
    so.invite = [];
    /* Somebody on a check-in whose invitation is held is not invited to the organisation in no check-in: naming them sends that check-in's
       invitation, said back as such (the 21 December demo run, F4.D1: Tunde and Ngozi named on WhatsApp were asked about, then dropped). */
    const heldAnywhere = live.flatMap((it) => it.people.filter((p) => p.held && !p.joined).map((p) => String(p.email ?? '').toLowerCase())).filter(Boolean);
    const heldNamed: string[] = [];
    for (const given of raw.invitePeople) {
      const p = thePeople([given], heldAnywhere, heldNamed)[0];
      if (!p || so.invite.some((q) => q.name.toLowerCase() === p.name.toLowerCase())) continue;
      const keeps = theLists(given?.keeps);
      so.invite.push(keeps.length ? { ...p, keeps } : p);
    }
    /* Each held invitation of theirs goes as a change to its check-in, the one owner of sending it (sendAgain, written by changeALiveCheckIn). */
    for (const it of live) {
      const theirs = it.people.filter((p) => p.held && !p.joined && heldNamed.includes(String(p.email ?? '').toLowerCase())).map((p) => ({ participantId: p.participantId, name: p.name, before: false }));
      if (!theirs.length) continue;
      const c = so.changes.find((x) => x.checkInId === it.id);
      if (c) c.sendAgain = [...(c.sendAgain ?? []).filter((q) => !theirs.some((t) => t.participantId === q.participantId)), ...theirs];
      else so.changes.push({ checkInId: it.id, label: it.label, add: [], sendAgain: theirs });
    }
  }
  /* Read again on every turn: what this message asked that has no place here, never what an earlier one did. */
  const cannotDo = words(raw.cannotDo);
  if (cannotDo) so.cannotDo = cannotDo; else delete so.cannotDo;
  /* Read again on every turn: who is already so in this message, never in an earlier one. */
  const alreadySo = words(raw.alreadySo);
  if (alreadySo) so.alreadySo = alreadySo; else delete so.alreadySo;
  const myPhone = thePhone(raw.myPhone);
  if (myPhone) so.myPhone = myPhone;
  const suggests = typeof raw.suggests === 'string' && raw.suggests.trim() ? raw.suggests.trim() : undefined;
  const notNow = Array.isArray(raw.notNow) ? raw.notNow.filter((x: unknown) => typeof x === 'string' && x.trim()).map((x: string) => x.trim()) : [];
  return { reply: raw.reply.trim(), stops: raw.stops === true, somethingElse: raw.somethingElse === true, asksForSomething: raw.asksForSomething === true, plainlyAsked: raw.plainlyAsked === true, so, ...(suggests ? { suggests } : {}), ...(notNow.length ? { notNow } : {}) };
}

/**
 * WHAT THE SET-UP SUGGESTED, AND HER "NOT NOW", KEPT WHERE EVERY RECOMMENDATION IS KEPT (20-day run day 02, D-168). Zainab's "Not now for
 * the vendor officers" lived only in the conversation, and the same check-in was offered a minute later. The store is its one owner
 * (a-check-in-ask-suggested.ts); the set-up reading is read back from it on every turn (whatTheSetUpMayNotOffer).
 */
export async function keepWhatTheSetUpSuggested(prisma: any, organizationId: string, who: string, read: Pick<TheModelsTurn, 'suggests' | 'notNow'> | null): Promise<void> {
  for (const suggestion of read?.notNow ?? []) await aSuggestionSaidNotNow(prisma, { organizationId, personExternalId: who, suggestion });
  if (read?.suggests && !(read.notNow ?? []).includes(read.suggests)) await aCheckInSuggested(prisma, { organizationId, personExternalId: who, suggestion: read.suggests });
}

/** The line the set-up reading is given about what she said not now to, so it is never offered again unless she asks. Empty when none. */
export async function whatTheSetUpMayNotOffer(prisma: any, organizationId: string, who: string): Promise<string> {
  return neverOfferAgain(await whatSheSaidNotNowTo(prisma, organizationId, who).catch(() => []));
}

/** The situation the check-in is, from what they want updates on: a regular read unless the words plainly name another one. */
export function theSituationFor(updatesOn: string): { scenario: string; says: string } {
  const read = whichSituation(updatesOn);
  return read && !('ambiguous' in read) ? read : { scenario: 'PULSE_CHECK', says: 'a regular read on live work' };
}

/** What they want updates on, as it reads inside a sentence: a capital that only starts their answer is dropped, a name or an acronym is kept. */
function inASentence(updatesOn: string): string {
  const t = updatesOn.trim().replace(/[.!?]+$/, '');
  return /^[A-Z][a-z]/.test(t) && !/^[A-Z][a-z]+\s+[A-Z]/.test(t) ? `${t.charAt(0).toLowerCase()}${t.slice(1)}` : t;
}

/**
 * The check-in's name, from her own words, never a template's: what she called it, or the short name the model reads from how she talks about
 * it ("Monday check-in", channels month, run 11, R11-4: Amani's opened as "Updates on what they achieved last week, ..." though he called it
 * the Monday one). What she wants updates on only where no model read it.
 */
export function theNameFor(n: Pick<ANewCheckIn, 'name' | 'updatesOn'>): string {
  const called = (n.name ?? '').trim().replace(/[.!?]+$/, '');
  return (called || `Updates on ${inASentence(n.updatesOn ?? '')}`).slice(0, 120);
}

/** What the check-in is for, as the people in it read it: the model's sentences from her words, or what she wants updates on. */
export function theBriefOf(n: Pick<ANewCheckIn, 'brief' | 'cadence' | 'updatesOn'>): string {
  return n.brief ?? `You check in ${n.cadence ? RHYTHM_SAID[n.cadence] : 'regularly'} with your updates on ${inASentence(n.updatesOn ?? '')}.`;
}

/** Nothing is missing, and there is something to do, so it can be said back. */
export function readyToSayBack(s: TheSetupSoFar): boolean {
  return (s.newOnes.length > 0 || s.changes.length > 0 || !!s.invite?.length) && whatIsStillMissing(s).length === 0;
}

/**
 * WHAT CAN BE SAID BACK NOW, AND WHAT STILL WAITS (channels month, run 10, R10-6). Wairimu asked for Zawadi's Friday spending reports, and a
 * second check-in "on progress across the three projects", read from her first email, sat in the same set-up with nobody in it. Nothing was
 * said back while the second was missing people, so her "Yes, please open it" was met with a question about the three projects, and nothing
 * opened. A new check-in with all it needs is said back and opened on its own; one still missing something is asked about after.
 */
export function theReadyPart(s: TheSetupSoFar): { ready: TheSetupSoFar; later: ANewCheckIn[] } {
  const isReady = (n: ANewCheckIn) => whatIsStillMissing({ ...NOTHING_YET, newOnes: [n] }).length === 0;
  return { ready: { ...s, newOnes: s.newOnes.filter(isReady) }, later: s.newOnes.filter((n) => !isReady(n)) };
}

/** Asked once a check-in is opened, about one she talked of that still needs something: only if she still wants it. */
export function stillToAskAbout(later: ANewCheckIn[]): string | null {
  if (!later.length) return null;
  const which = saidAsAList(later.map((n) => (n.updatesOn || n.name ? `"${theNameFor(n)}"` : 'the other check-in you talked about')));
  return `You also talked about ${which}. If you still want ${later.length === 1 ? 'it' : 'them'}, I still need to know ${saidAsAList(whatIsStillMissing({ ...NOTHING_YET, newOnes: later }))}.`;
}

const reachedAt = (people: APerson[]) => saidAsAList(people.map((p) => `${p.name}${p.organisation ? ` from ${p.organisation}` : ''} (${[anAddress(p), p.phone && aNumberAsItReads(p.phone)].filter(Boolean).join(', ')})`));

/** Their real address, never the one held for somebody known only by their number. */
function anAddress(p: APerson): string | null {
  return p.email && !p.email.endsWith(AN_UNCLAIMED_ADDRESS) ? p.email : null;
}

/**
 * THE TARGETS SHE GAVE, AS THE MODEL READ THEM (D-162, D-156, D-166). A person's target is theirs only when the name is one of the people in
 * it, read from People through the people list; any other name leaves it the team's, never somebody guessed.
 */

/** A target said back in a sentence: "Faith Chepkoech's target is Onboarding screens finished, 2 screens." */
export function aTargetSaid(t: ATarget): string {
  /* The figure as the board writes it, one owner: "GHS 240,000", "1 VAT refund claim" (D-361M: "240000 GHS", "1 VAT refund claims"). */
  const number = (t.target !== undefined ? `, ${t.limit ? 'at most ' : ''}${aFigureWithItsUnit(Number(t.target), t.unit ?? null)}` : '') + (t.dueOn ? `, due on ${aDateSaid(t.dueOn)}` : '') + (t.because ? `, because ${t.because}` : '');
  if (t.whose === 'each') return `Each of them has their own target of ${t.name}${number}, counted against what each person does.`;
  if (t.whose === 'team') return `The team's target is ${t.name}${number}.`;
  if (t.whose === 'mine') return `Your own target is ${t.name}${number}, and nobody else in it is asked about it.`;
  return `${t.whose}'s target is ${t.name}${number}.`;
}

/** For the model: which of the two ways to reach them is known. */
function howTheyAreReached(p: APerson): string {
  return anAddress(p) ? (p.phone ? 'email and WhatsApp number known' : 'email known, no WhatsApp number yet') : p.phone ? 'WhatsApp number known, no email yet' : 'no email or WhatsApp number yet';
}

/** "by email and on WhatsApp", "by email", "on WhatsApp", from how the sender will send it. */
export function theWaySaid(how: HowItGoes | undefined): string {
  const onWhatsApp = how?.whatsAppWaits ? `on WhatsApp ${AT_SEVEN}` : 'on WhatsApp';
  return how?.byEmail && how.onWhatsApp ? (how.whatsAppWaits ? `by email now, and ${onWhatsApp}` : 'by email and on WhatsApp') : how?.onWhatsApp ? onWhatsApp : how?.byEmail ? 'by email' : 'once I have their email address or WhatsApp number';
}

/** When a WhatsApp message held for the organisation's night goes (quiet-hours-are-the-organisations.ts). */
export const AT_SEVEN = 'at 7 in the morning';

/** How the people will be invited, in words, from how the sender will send each one (howTheInvitationGoes, D-094); people invited the same way are said together. */
function invitedBy(people: { name: string; invited?: HowItGoes }[], will = 'will be invited'): string {
  const ways = [...new Set(people.map((p) => theWaySaid(p.invited)))];
  /* One person is named, never "they" (D-361M: "I will add Kojo Antwi ... and they will be invited"). */
  const how = ways.length === 1
    ? `${people.length === 1 ? people[0].name.split(/\s+/)[0] : 'each of them'} ${will} ${ways[0]}`
    : ways.map((w) => `${saidAsAList(people.filter((p) => theWaySaid(p.invited) === w).map((p) => p.name.split(/\s+/)[0]))} ${will} ${w}`).join(', and ');
  /* A number WhatsApp will not carry is said with why, once for everybody it stops, so the lead never reads her WhatsApp request as dropped without a word (D-03-R1-03). */
  const why = [...new Set(people.map((p) => p.invited?.notOnWhatsAppBecause).filter((w): w is string => !!w))];
  return [how, ...why.map((w) => `${saidAsAList(people.filter((p) => p.invited?.notOnWhatsAppBecause === w).map((p) => p.name.split(/\s+/)[0]))} will not get it on WhatsApp. ${w.replace(/[.\s]+$/, '')}`)].join('. ');
}

/** One new check-in, said back in the product's words. Everybody is named with how they will be reached, never counted. */
function aNewOneSaidBack(n: ANewCheckIn, first: boolean): string {
  const updatesOn = inASentence(n.updatesOn ?? '');
  const one = n.people.length === 1;
  const lead = n.lead ? n.lead.name.split(/\s+/)[0] : null;
  const opening = n.lead
    ? `${first ? 'Here is the check-in I will set up' : 'Here is another check-in I will set up'} for ${n.lead.name} to run.`
    : first ? 'Here is the check-in I will open.' : 'Here is another check-in I will open.';
  /* Invitations that wait for somebody's yes go when it comes, so they are never said as going in the night (D-161, D-163). */
  const later = n.people.map((p) => ({ ...p, invited: p.invited && { ...p.invited, whatsAppWaits: false } }));
  const inOnePart = (...said: (string | false | null | undefined)[]) => said.filter(Boolean).join(' ');
  /* IN PARTS, never one block (Hafsah, 31 December 2026): what it is, who is in it, what they read, when, each target on its own line, the board. */
  return [
    inOnePart(
      /* Its name is said when it has one, hers or the one read from her words: a name made from what it asks for would say the same thing twice (channels run 1, 11 December). */
      /* What it asks, in plain words, where the reading gave it; never the name said again as what it asks for (R13-2: "Friday spending reports ... asks for updates on spending reports"). */
      n.asks?.trim() && n.people.length
        ? `${opening} ${(n.name ?? '').trim() ? `It is called "${theNameFor(n)}", and it asks` : 'It asks'} ${one ? n.people[0].name.split(/\s+/)[0] : 'each of them'} ${n.asks.trim()}.`
        : `${opening} ${(n.name ?? '').trim() ? `It is called "${theNameFor(n)}", and it asks` : 'It asks'} for updates on ${updatesOn}.`,
    ),
    inOnePart(
      /* What the open will do, never more: a check-in that waits for an admin invites nobody until an admin accepts it (D-161), and one set up
         for somebody else to run invites nobody until they confirm it (D-163). */
      !n.people.length
        ? n.lead
          ? `${reachedAt([n.lead])} will get it first by email. ${lead} reads it, can change it, adds the people who will work on it and confirms it.`
          : `Nobody else is in it yet, and you can tell me who to add at any time.${n.waitsForAnAdmin ? ' An admin has to accept this check-in before it starts.' : ''}`
        : n.lead
        ? `${reachedAt(n.people)} will be in it. ${reachedAt([n.lead])} will get it first by email. ${lead} reads it, can change it, and confirms it, and nobody is invited until ${lead} does. Then ${invitedBy(later)}.`
        : n.waitsForAnAdmin
          ? `${reachedAt(n.people)} will be in it. An admin has to accept this check-in before anybody is invited, and then ${invitedBy(later)}.`
          : `${reachedAt(n.people)} will be in it, and ${invitedBy(n.people)}.`,
      /* Her own part, said to her and kept hers (D-08-R1-02): "You, Kito and Wambui each answer." */
      ...(n.questions?.length ? [`${lead ? `Once ${lead} says yes to it, everybody` : 'Everybody'} in it is asked ${saidAsAList(n.questions.map((q) => `"${q}"`))} in those words.`] : []),
      ...(n.contract ? [theContractSaidBack(n.contract)] : []),
      ...(n.takesPart ? [n.people.length ? `${saidAsAList(['You', ...n.people.map((p) => p.name.split(/\s+/)[0])])} each answer.` : 'You answer in it yourself.'] : []),
      /* The part she keeps, said back so her yes agrees to it, and nobody else is asked about it (D-08-R1-02). */
      ...(n.theirOwnPart ? [`You handle ${n.theirOwnPart} yourself, so nobody else in it is asked about that.`] : []),
    ),
    inOnePart(
      /* The brief is the same for everybody, and each person's own target is told to them alone (D-341M, D-251M): never everybody's shares. */
      `${one ? 'They' : n.people.length ? 'Each of them' : 'Everybody in it'} will read what it is for in these words, "${theBriefOf(n)}"${!one && n.targets?.some((t) => t.whose && t.whose !== 'team' && t.whose !== 'each' && t.whose !== 'mine') ? ', and each of them will read their own target.' : ''}`,
    ),
    inOnePart(
      `${n.people.length ? 'They' : n.lead ? 'Everybody in it' : 'You'} will check in ${howOftenAndWhen(n)}${n.startsOn ? `, starting on ${aDateSaid(n.startsOn)}` : ''}${n.endsOn ? `, and it ${n.endsOnByDefault && n.cadence !== 'ONE_TIME' ? `runs until ${aDateSaid(n.endsOn)} ${n.endsOn.slice(0, 4)}` : `closes on ${aDateSaid(n.endsOn)}`}` : ''}.${n.endsOnByDefault ? ' Tell me if you want it to end on another day.' : ''}`,
      ...(theTimeSheAskedFor(n) ? [theTimeSheAskedFor(n)] : []),
    ),
    ...(n.targets?.length ? [`The board will track ${n.targets.length === 1 ? 'this target' : 'these targets'}.\n${n.targets.map(aTargetSaid).join('\n')}`] : []),
    inOnePart(
      /* Which board it gets, in the set-up page's own sentence (entry/what-setup-knows.ts theBoardSaidBack). */
      ...[theBoardSaidBack(n.itsType?.boardFor ?? n.kindOfWork, n.scenario)].filter(Boolean),
      ...(n.chasing ? [theChasingSaid(n.chasing)] : []),
    ),
  ].filter(Boolean).join('\n\n');
}

/** A day moved, in one sentence: "From the next check-in, the people in "Monday updates" will check in every Tuesday instead of every Monday." */
export function theDayMoved(label: string, day: NonNullable<AChange['day']>, cadence?: string | null, done = false): string {
  const rhythm = (cadence ?? day.rhythm) as TheRhythm;
  const was = day.from != null ? ` instead of ${howOftenSaid({ cadence: rhythm, day: day.from })}` : '';
  return `From the next check-in, the people in ${done ? 'it' : `"${label}"`} will check in ${howOftenSaid({ cadence: rhythm, day: day.to })}${was}.`;
}

/** The hour a check-in's question goes when it has no time of its own, "HH:MM" (the schedule's own default, theHourACheckInOpens). */
export const theTimeItGoes = (opensAt: string | null | undefined): string => opensAt || `${String(theHourACheckInOpens('DAILY') ?? 8).padStart(2, '0')}:00`;

/** "09:00" as people say it: "9am", "9:30am", "12pm". */
export function aTimeSaid(hhmm: string): string {
  const [h, m] = theTimeItGoes(hhmm).split(':').map(Number);
  return `${h % 12 === 0 ? 12 : h % 12}${m ? `:${String(m).padStart(2, '0')}` : ''}${h < 12 ? 'am' : 'pm'}`;
}

/**
 * A CHECK-IN'S CHANGES SO FAR, FROM ITS OWN HISTORY (Ground.groundAuditLog.timeline, written by updateTimeline with what each was before), the
 * newest three, newest last, each one sentence with its day. The one record of what it was before: "put it back" is read from it by the model
 * (the 20 December demo run, F1.5), never from a copy kept on the set-up.
 */
export function theChangesSoFar(log: unknown, zone: string): string[] {
  const timeline: any[] = log && typeof log === 'object' && Array.isArray((log as any).timeline) ? (log as any).timeline : Array.isArray(log) ? (log as any[]) : [];
  const days = (xs: unknown) => (Array.isArray(xs) && xs.length ? saidAsAList([...xs].map(Number).sort().map((d) => DAYS[d] ?? '').filter(Boolean)) : 'every day of the week');
  const rhythm = (r: unknown) => RHYTHM_SAID[r as TheRhythm] ?? String(r ?? '').toLowerCase();
  const said = (k: string, c: { from: unknown; to: unknown }): string => {
    switch (k) {
      case 'opensAt': return `its question was moved from ${aTimeSaid(String(c.from ?? ''))} to ${aTimeSaid(String(c.to ?? ''))}`;
      case 'workingDays': return `the days it runs on were changed from ${days(c.from)} to ${days(c.to)}`;
      case 'cadence': return `how often it runs was changed from ${rhythm(c.from)} to ${rhythm(c.to)}`;
      case 'cadenceAnchorDay': return `the day people check in was moved from ${DAYS[Number(c.from)] ?? 'no set day'} to ${DAYS[Number(c.to)] ?? 'no set day'}`;
      case 'label': return `it was renamed from "${c.from}" to "${c.to}"`;
      default: return '';
    }
  };
  return timeline.slice(-3).flatMap((e) => {
    const what = Object.entries(e?.changes ?? {}).map(([k, c]) => said(k, c as any)).filter(Boolean);
    if (!what.length) return [];
    const on = e?.changedAt && !Number.isNaN(Date.parse(e.changedAt)) ? new Date(e.changedAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', timeZone: zone }) : null;
    const line = saidAsAList(what);
    return [`${on ? `On ${on}, ${line}` : `${line[0].toUpperCase()}${line.slice(1)}`}.`];
  });
}

/** A time moved, in one sentence: "The "Federal liaison" question will go out at 9am instead of 8am, from its next check-in." */
export function theCheckInAsksAtAnotherTime(c: Pick<AChange, 'label' | 'day' | 'opensAt' | 'cadence'>, by: string, link: string): AWrittenEmail {
  const rhythm = c.day ? ((c.cadence ?? c.day.rhythm) as TheRhythm) : null;
  const when = (day: string | null, time: string | null) => { const w = [day, time && `at ${time}`].filter(Boolean).join(' '); return w.charAt(0).toUpperCase() + w.slice(1); };
  const day = (n: any) => (rhythm && n != null ? howOftenSaid({ cadence: rhythm, day: n }) : null);
  const now = when(day(c.day?.to), c.opensAt ? aTimeSaid(c.opensAt.to) : null);
  const before = when(day(c.day?.from), c.opensAt ? aTimeSaid(theTimeItGoes(c.opensAt.from)) : null);
  return {
    subject: `${c.label} now asks ${now.charAt(0).toLowerCase()}${now.slice(1)}`,
    html: headline(`${c.label} has a new time`) + facts([before ? ['Before', before] : null, ['Now', now], ['Changed by', by]]) + button(link, 'Open the check-in'),
  };
}

export function theTimeMoved(label: string, t: NonNullable<AChange['opensAt']>, done = false): string {
  return `${done ? 'Done. ' : ''}The "${label}" question will ${done ? 'now ' : ''}go out at ${aTimeSaid(t.to)} instead of ${aTimeSaid(theTimeItGoes(t.from))}, from its next check-in.`;
}

/**
 * Questions left out, each once, said before and after the write in the same words: "In "Federal requests", I will stop asking "What is it
 * worth in naira?"." Ask is the one asking, so it says so as itself, never "Groundwork" in the third person (the 21 December demo run, F2.9).
 */
export function theQuestionsLeftOut(c: Pick<AChange, 'label' | 'leaveOut'>, done = false): string {
  const asked = saidAsAList([...new Set((c.leaveOut ?? []).map((q) => `"${q.question.replace(/["“”]/g, '')}"`))]);
  return `In "${c.label}", I ${done ? 'no longer ask' : 'will stop asking'} ${asked}.`;
}

/** A project's closing as the model read it, held to the endings its page offers and its own open milestones; undefined without an outcome and a reason. */
function theClosingGiven(raw: any, it: ALiveCheckIn): AChange['closing'] | undefined {
  const ending = it.closing?.endings[Number(raw?.outcome) - 1];
  const why = typeof raw?.why === 'string' ? raw.why.replace(/\s+/g, ' ').trim().slice(0, 1000) : '';
  if (!it.closing || !ending || !why) return undefined;
  const finished = (Array.isArray(raw.finished) ? raw.finished : []).flatMap((f: any) => {
    const m = it.closing!.open[Number(f?.milestone) - 1];
    return m ? [{ ...m, accepted: f.accepted === true }] : [];
  });
  return { ending, why, finished: finished.filter((m: { id: string }, i: number) => finished.findIndex((x: { id: string }) => x.id === m.id) === i) };
}

/** What closing a project will do, said before anything is written: the milestones marked, the outcome, the reason, and who is told. */
function theClosingSaidBack(label: string, c: NonNullable<AChange['closing']>): string {
  const as = (accepted: boolean) => c.finished.filter((m) => m.accepted === accepted).map((m) => m.name);
  return [
    as(true).length ? `I will mark ${saidAsAList(as(true))} as accepted by the client.` : '',
    as(false).length ? `I will mark ${saidAsAList(as(false))} as delivered.` : '',
    `I will close "${label}". The outcome will say "${c.ending.label}", and the reason will say "${c.why}"`,
    'Everybody in it gets an email that says it has closed and how it ended, and they can read the reason. Nobody is asked anything more in it, and it goes into your history. A closed project cannot be opened again.',
  ].filter(Boolean).join(' ');
}

/** One change to a check-in she runs, said back in the product's words before anything is written. */
function aChangeSaidBack(c: AChange): string {
  const out: string[] = [];
  if (c.resume) out.push(`I will start "${c.label}" again, as it was, and the people in it will be asked at its next check-in.`);
  if (c.close) return `I will close "${c.label}". Nobody in it has been invited, so nobody is told anything.`;
  if (c.closing) return theClosingSaidBack(c.label, c.closing);
  if (c.chasing) out.push(theChasingSaid(c.chasing, c.label));
  if (c.confirm) out.push(`You confirm "${c.label}" as it is, so I will start it now${c.nobodyInItYet ? '' : ' and send the people in it their invitations'}.`);
  if (c.brief) out.push(`In "${c.label}", the people in it will read what it is for in these words, "${c.brief}"`);
  if (c.cadence || c.workingDays) out.push(`In "${c.label}", people will check in ${howOftenSaid({ cadence: c.cadence ?? (c.workingDays?.rhythm as TheRhythm), ...(c.workingDays ? { workingDays: c.workingDays.days } : {}) })}.`);
  if (c.startsOn) out.push(`"${c.label}" will start on ${aDateSaid(c.startsOn)}.`);
  if (c.day) out.push(`${theDayMoved(c.label, c.day, c.cadence)} The check-in that has already opened stays as it is.`);
  if (c.opensAt) out.push(theTimeMoved(c.label, c.opensAt));
  if (c.name) out.push(`It will be called "${c.name}".`);
  if (c.add.length) out.push(`I will add ${reachedAt(c.add)} to "${c.label}", and ${invitedBy(c.add)}.`);
  if (c.remove?.length) out.push(`I will take ${saidAsAList(c.remove.map((p) => p.name))} off "${c.label}". They will not be asked anything more in it, and what they said before stays on the record.`);
  if (c.leaveOut?.length) out.push(theQuestionsLeftOut(c));
  if (c.sendAgain?.length) out.push(`I will send ${saidAsAList(c.sendAgain.map((p) => p.name))} ${c.sendAgain.length === 1 ? 'the invitation' : 'their invitations'} to "${c.label}"${c.sendAgain.every((p) => p.before === false) ? '' : ' again'}, and ${invitedBy(c.sendAgain, 'will get it')}.`);
  /* Who runs it is said with every other check-in handed to the same person, once (theHandOversSaid). */
  return out.join(' ');
}

/**
 * DONE WHEN SHE PLAINLY ASKED FOR IT, AND IT REACHES NOBODY ELSE (channels month, run 9, R9-15). Nafula wrote "Yes, I would like to restart the
 * weekly updates from my site supervisors, same as before", was asked "Shall I make this change?", and ten days later it still waited for a yes
 * she thought she had given. A change to a check-in she runs that sends nobody anything (starting it again, what it is for, how often, which
 * day) is done at once when her own words plainly ask for exactly it. Anything new, an invitation, somebody added, taken off or handed it, and
 * her own number, are still said back first: those reach other people.
 */
export function itIsHersAlone(s: TheSetupSoFar): boolean {
  /* Her confirm of a check-in that waits for her is the yes she was asked for, so a plain start is done on her words and never asked again (D-361M:
     "Had a look, that is fine. Please start it." was answered "You confirm ... so I will start it now ... Shall I make this change?"). */
  return !s.newOnes.length && !s.myPhone && !s.invite?.length && s.changes.length > 0 && s.changes.every((c) => !c.add.length && !c.remove?.length && !c.sendAgain?.length && !c.handTo && !c.close && !c.closing && !c.chasing);
}

/**
 * A SAY-BACK STILL WAITING, RAISED AGAIN (R9-15). Said once in her next reply about something else, so a yes nobody knew they owed is not left
 * silent for days. The same draft the say-back is (aSetUpSetAside); there is no second list.
 */
export function theSayBackStillWaits(s: TheSetupSoFar): string {
  const one = s.newOnes.length + s.changes.length + (s.invite?.length ? 1 : 0) === 1;
  const what = !one ? 'What you asked me to set up' : s.newOnes.length ? `The check-in "${theNameFor(s.newOnes[0])}" you asked me to open` : s.changes.length ? `Your change to "${s.changes[0].label}"` : 'Your invitation';
  return `${what} still waits for your yes. Reply yes and I will do it, or tell me to leave it.`;
}

/**
 * THE SET-UP SET ASIDE, among a person's set-up rows newest first: the latest that was ended (ACCEPTED, DECLINED) or holds something, when it
 * was set aside (DROPPED) and not ended. A turn that gathered nothing never hides the one before it (R9-5). Null when none waits.
 */
export function theSetUpSetAsideIn(rows: any[]): any | null {
  const holdsSomething = (r: any) => (r.payload?.newOnes ?? []).length > 0 || (r.payload?.changes ?? []).length > 0 || (r.payload?.invite ?? []).length > 0;
  const latest = rows.find((r) => r.state === 'ACCEPTED' || r.state === 'DECLINED' || holdsSomething(r));
  return latest?.state === 'DROPPED' ? latest : null;
}

/**
 * THE ONE READ OF A SET-UP THAT WAITS ON THIS PERSON: the one being talked through (PARKED), or else the one set aside. Ask, the reply
 * that says a say-back still waits (R9-15) and the lead's morning (R9-26) all read this, so they cannot disagree.
 */
export async function theSetUpWaitingOn(prisma: any, organizationId: string, who: string): Promise<any | null> {
  const rows: any[] = (await Promise.resolve(prisma.assistantProposal?.findMany?.({ where: { organizationId, personExternalId: who, ...setUpsHere() }, orderBy: { createdAt: 'desc' }, take: 10 })).catch(() => [])) ?? [];
  return rows.find((r) => r.state === 'PARKED') ?? theSetUpSetAsideIn(rows);
}

/**
 * A SAY-BACK WAITING FOR THEIR YES, as the one line that says so: a set-up (theSayBackStillWaits), or else a message said back for passing on
 * (theCarryStillWaits), or else a report they asked for that waits on them (theReportStillWaits, since run 11, R11-16). Null when nothing waits for a yes. The message was missed until run 11 (R11-5): Amani's "Tell Faith yes" waited, his
 * next message asked for the week's summary, and nothing said it still waited, because only set-ups were read here. Ask's next reply and the
 * lead's morning both read this, so whatever is said back for a yes is raised again. Anything else said back in Ask (a request to spend, a
 * stand-in, a set-up's question) waits while it is the last thing Groundwork said to them, since a yes answers the last thing offered (D-046);
 * `said` is its own words. Until round 4 those were read apart, by the hour, so a check-in was offered under a spending say-back (D-089).
 * The reading, the WhatsApp door and the morning all ask this one reader.
 */
/** `asAMessageComesIn`: read before anything is said to it, so what was parked since the last turn kept was asked too (whenItWasAsked). While a reply is being made, what it has just parked is its own. */
export async function aSayBackWaitingFor(prisma: any, organizationId: string, who: string, asAMessageComesIn = false): Promise<{ id: string; line: string; setUp?: string; said?: string } | null> {
  const offered: any = await Promise.resolve(prisma.assistantProposal?.findFirst?.({ where: { organizationId, personExternalId: who, state: 'PARKED', kind: { notIn: [CHECK_IN_SETUP_KIND, ...notASayBack()] } }, orderBy: { createdAt: 'desc' } })).catch(() => null);
  /*
   * A SUITE BEING SET UP WAITS WHILE IT IS PARKED, NOT ONLY WHILE IT IS THE LAST THING SAID (20-day run day 01, D-131 and D-132). It waits
   * through a side question (D-127), so once that was answered it was no longer the last thing said, and this reader said nothing waited:
   * Ask answered "If someone is off sick for four days, do they need a doctor's note?" with "Nothing about sick leave has come to you here"
   * beside the say-back that says it, and on WhatsApp "It comes to me after two days." was offered to a check-in and the set-up was lost.
   */
  const whileParked = waitsWhileParked().includes(offered?.kind);
  const last: any = offered?.summary && !whileParked ? (await Promise.resolve().then(() => ownAskTurns(prisma, organizationId, who, { select: { content: true, createdAt: true }, take: 1, role: 'assistant' })).catch(() => []))?.[0] : null;
  /* Which set-up a waiting question is from, so Today never shows a bare question (day 1 retest 4, D-114). */
  const from = offered?.kind === SUITE_SETUP_KIND && SUITE_IN_WORDS[offered.payload?.suite as keyof typeof SUITE_IN_WORDS];
  /* A set-up's question is said again on its own, without the opening's paragraphs it was first asked with (D-06-R2-01: the set-up now waits through other questions). */
  const question = from ? String(offered.summary).split(/\n\s*\n/).map((x: string) => x.trim()).filter(Boolean).pop() ?? offered.summary : offered?.summary;
  if (offered?.summary && (whileParked || String(last?.content ?? '').includes(offered.summary) || (asAMessageComesIn && whenItWasAsked(offered, last)))) return { id: String(offered.id), line: `${from ? `This question is from setting up ${from}, and you have not answered it yet.` : 'You have not answered this yet.'} ${question}`, said: offered.summary };
  const waiting = await theSetUpWaitingOn(prisma, organizationId, who);
  /* `setUp` is the whole of it as it was said back, for a reply that has to say what that check-in will do once it opens (run 12, R12-5). */
  if (waiting?.kind === CHECK_IN_SETUP_KIND && waiting?.payload?.asked === 'confirm') {
    const ready = theReadyPart({ ...NOTHING_YET, ...waiting.payload }).ready;
    return { id: String(waiting.id), line: theSayBackStillWaits(ready), setUp: saidBack(ready) };
  }
  const me: any = await Promise.resolve(prisma.person?.findFirst?.({ where: { organizationId, externalId: who }, select: { linkedUserId: true } })).catch(() => null);
  if (!me?.linkedUserId) return null;
  /* Read when it is needed: the carry's module reaches this one through what-was-done.ts. */
  const { theCarryWaiting, theCarryStillWaits } = await import('./a-message-is-carried');
  const carry = await theCarryWaiting(prisma, organizationId, me.linkedUserId).catch(() => null);
  if (carry) return { id: String(carry.id), line: theCarryStillWaits(carry) };
  /* A report they asked for and that waits on them (R11-16): Wairimu's annual report had all it needed and a week later nothing knew of it. */
  const report: any = await Promise.resolve(prisma.reportOnRequest?.findFirst?.({ where: { organizationId, userId: me.linkedUserId, status: { in: ['gathering', 'outline'] } }, orderBy: { createdAt: 'desc' }, select: { id: true, status: true, createdAt: true } })).catch(() => null);
  const line = report ? theReportStillWaits(report) : null;
  if (line) return { id: String(report.id), line };
  /* A report that comes again and is written within the week (R11-28), so one set up months ago is not a surprise. */
  const repeats: any[] = (await Promise.resolve(prisma.reportOnRequest?.findMany?.({ where: { organizationId, userId: me.linkedUserId, status: 'scheduled' }, orderBy: { periodTo: 'asc' }, select: { id: true, status: true, outline: true, periodSaid: true, periodFrom: true, periodTo: true, channel: true, replyTo: true } })).catch(() => [])) ?? [];
  const now = theQuietHoursNow();
  for (const r of repeats) { const soon = theRepeatComesSoon(r, now); if (soon) return { id: String(r.id), line: soon }; }
  return null;
}

/**
 * SOMETHING OF ASK'S WAITS FOR THEIR ANSWER: THE ONE READER (the Busara run, B3.1 and B3.4). A say-back waiting for a yes (aSayBackWaitingFor), or
 * else a question about a check-in they are setting up. Subira was asked "Which days are your session days?" and, in the same message, her weekly
 * check-in opened with its own question, because only a say-back counted as waiting; her next words went into the check-in. `aside` is a
 * set-up set aside: it can still be taken up, but it holds nothing else back.
 */
export async function whatWaitsForTheirAnswer(prisma: any, organizationId: string, who: string, asAMessageComesIn = false): Promise<{ id: string; line: string; setUp?: string; said?: string; aside?: boolean } | null> {
  const sayBack = await aSayBackWaitingFor(prisma, organizationId, who, asAMessageComesIn);
  if (sayBack) return sayBack;
  const setUp: any = await theSetUpWaitingOn(prisma, organizationId, who);
  if (!setUp?.summary) return null;
  return { id: String(setUp.id), line: `Groundwork last said this to you about a check-in you are setting up, and waits for your answer: ${String(setUp.summary)}`, said: String(setUp.summary), aside: setUp.state !== 'PARKED' };
}

/**
 * THE SAY-BACK WHOSE YES AND NO ARE DRAWN AGAIN WHEREVER THEIR ASK IS READ (D-16-R8-03; 20-day run, retest 10, D-07-R10-07). Only the role
 * interview's was served, so Thandiwe's say-back of who must agree came back in the side panel without its buttons. It is the role interview
 * at its say-back, or else the say-back this one reader says waits (aSayBackWaitingFor) where it is a request said back for a yes. A set-up
 * that waits while it is parked is asking a question, which has no Yes and No.
 */
export async function theYesAndNoWaitingFor(prisma: any, organizationId: string, who: string): Promise<{ proposalId: string; summary: string } | null> {
  const { theSayBackWaitingFor } = await import('./the-role-interview');
  const theInterview = await theSayBackWaitingFor(prisma, organizationId, who).catch(() => null);
  if (theInterview) return theInterview;
  const waiting = await aSayBackWaitingFor(prisma, organizationId, who).catch(() => null);
  if (!waiting?.said) return null;
  const asked: any = await Promise.resolve(prisma.assistantProposal?.findFirst?.({ where: { id: waiting.id, state: 'PARKED', kind: { notIn: waitsWhileParked() } }, select: { id: true } })).catch(() => null);
  return asked ? { proposalId: String(asked.id), summary: waiting.said } : null;
}

/** The whole of it, said back before anything is opened, changed or sent, with the one question her yes answers. */
/**
 * WHO STOPS RUNNING IT, AND WHO CAN STILL READ IT, BY NAME (the 21 December demo run, F1.4 and F4.F1.4). Abubakar read "Whoever ran it before
 * is no longer one of the people in it. It reports to them", and could not tell who "them" was: it was himself. Said with the names the
 * change was read with, "you" to the reader, in the say-back (will) and in what was done (now).
 *
 * WHAT IS TRUE, AND NOTHING ELSE (the seventh recording of the 21 December demo run, F1.4). "They will report to you", said right after
 * Fatima's name, read as Fatima reporting to Abubakar, which no record holds. What the record holds is that whoever set it up (or else
 * whoever ran it) can still read all of it, so that is what is said.
 */
export function whoCanStillReadIt(h: { from?: string; reportsTo?: string }, when: 'will' | 'now', many = false): string {
  const first = (n: string) => (n === 'you' ? 'you' : n.split(/\s+/)[0]);
  const start = (n: string) => `${n.charAt(0).toUpperCase()}${n.slice(1)}`;
  const it = many ? 'them' : 'it';
  const out: string[] = [];
  if (h.from) out.push(`${start(h.from)} ${when === 'will' ? 'will no longer be' : h.from === 'you' ? 'are no longer' : 'is no longer'} one of the people in ${it}.`);
  if (h.reportsTo) {
    const who = h.from === h.reportsTo ? first(h.reportsTo) : h.reportsTo;
    out.push(`${start(who)} can still read all of ${it}.`);
  }
  return out.length ? ` ${out.join(' ')}` : '';
}

/**
 * CHECK-INS HANDED TO ONE PERSON ARE SAID ONCE (the 21 December demo run, F1.4). Abubakar made Fatima the lead on both check-ins, and Ask's
 * proposal and its "done" said every sentence twice, once for each check-in, which was hard to follow. Each person a check-in is handed to,
 * with who leaves and who can still read it, is said once with every check-in handed to them; before it is written and after, in the same words.
 */
export function theHandOversSaid(hs: { label: string; to: string; from?: string; reportsTo?: string }[], when: 'will' | 'now'): string[] {
  const groups = new Map<string, typeof hs>();
  for (const h of hs) groups.set(`${h.to}|${h.from ?? ''}|${h.reportsTo ?? ''}`, [...(groups.get(`${h.to}|${h.from ?? ''}|${h.reportsTo ?? ''}`) ?? []), h]);
  return [...groups.values()].map((g) => {
    const { to } = g[0];
    const many = g.length > 1;
    const labels = saidAsAList(g.map((h) => `"${h.label}"`));
    return when === 'now'
      ? `${to} now runs ${labels} and has been told so.${whoCanStillReadIt(g[0], 'now', many)}`
      : `I will make ${to} the person who runs ${labels}. ${to} gets what the person who runs ${many ? 'a check-in' : 'it'} gets, for ${many ? 'these check-ins' : 'this check-in'} only, and is not asked the questions the others answer. I will tell ${to} so.${whoCanStillReadIt(g[0], 'will', many)}`;
  });
}

export function saidBack(s: TheSetupSoFar, runs: Pick<WhatSheRuns, 'herNumberIsMissing'> = { herNumberIsMissing: false }): string {
  const parts = [...s.newOnes.map((n, i) => aNewOneSaidBack(n, i === 0)), ...s.changes.map(aChangeSaidBack).filter(Boolean),
    ...theHandOversSaid(s.changes.flatMap((c) => (c.handTo ? [{ label: c.label, to: c.handTo.name, from: c.handTo.from, reportsTo: c.handTo.reportsTo }] : [])), 'will')];
  if (s.invite?.length) parts.push(`I will invite ${reachedAt(s.invite)} to join, in no check-in for now, and ${invitedBy(s.invite, 'will get a welcome from you')}.`);
  for (const p of s.invite ?? []) if (p.keeps?.length) parts.push(`${p.name.split(/\s+/)[0]} will keep ${saidAsAList(p.keeps.map((k) => k.name))} from then on, and will be told so with the welcome.`);
  if (s.myPhone) parts.push(`I will keep ${aNumberAsItReads(s.myPhone)} as your own WhatsApp number, so your check-ins reach you there as well as by email.`);
  else if (runs.herNumberIsMissing && s.newOnes.length) parts.push('Your own WhatsApp number is not on record, so your check-ins will reach you by email. Tell me your number if you want them on WhatsApp as well.');
  /* "I will give you the other three tomorrow" (channels week 1, run 3): the say-back is the product's words, so it says once that more can come. */
  const more = s.newOnes.some((n) => n.people.length) ? 'You can tell me more people to add at any time. ' : '';
  if (s.alreadySo) parts.push(s.alreadySo);
  if (s.cannotDo) parts.push(s.cannotDo);
  const ask = s.myPhone || s.newOnes.length + s.changes.length + (s.invite?.length ? 1 : 0) > 1 ? 'Shall I do all of this?' : s.newOnes.length ? 'Shall I open it?' : 'Shall I make this change?';
  /* A set-up is read in parts, with its question last; a change or two is one short passage. */
  return [...parts, `${more}${ask}`].join(s.newOnes.length || parts.length > 2 ? '\n\n' : ' ');
}

/* What was written is said from each writer's own result, in what-was-done.ts (whatWasDone), the one place every lane that writes says it. */

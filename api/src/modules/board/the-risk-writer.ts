import { readThePersonsRecord, rebuildThePersonsRecords } from './the-persons-record-store';
import { theFingerprintsOf, theFingerprintsKept, keepTheFingerprints, theRecordChanged } from '../account/the-record-changed';
import { whatToCoachThemTowards } from './what-the-lead-reads-about-each-person';
import { thePersonJudgementsAreOn } from '../organisation/person-judgements';
import { readThePatternsInAnOfficesItems } from './the-patterns-in-an-offices-items';
import { whatYouSentThatNoCheckInHeld } from '../assistant/what-somebody-in-no-check-in-sends';
import { createHash } from 'crypto';
import { whatTheReportLeavesOpenOnNoItem } from '../reports/what-the-report-leaves-open';
import { Logger } from '@nestjs/common';
import { PLAIN_WORDS, A_DAY_IN_A_SENTENCE, WHEN_TWO_ACCOUNTS_DISAGREE } from '../conversation/plain-words';
import { targetsFor, UNLESS_SOMEBODY_SAYS } from './whose-number-is-whose-business';
import { theOrganisationsZone, THE_PRODUCTS_OWN_ZONE } from '../../common/the-organisations-own-day';
import { theDifferencesOf } from '../alignment/the-reconciliation-runs';
import { whenTheDocumentsBeingReadAreDone } from '../conversation/the-read-is-owed';
import { stillOpen, theDifferenceSaid } from '../alignment/a-statement-and-a-cash-book-are-reconciled';
import { withoutBankDetails } from '../documents/bank-details-are-never-kept';
import { whatWasPassedOnInTheCheckIn } from '../conversation/what-was-sent-through-groundwork';
import { clearTheWaitsTheRecordEnds, theDaysTheWaitsBeganPutRight } from '../conversation/a-wait-is-over-from-what-it-means';
import { currencyIn, anAmountAsDocumentsWriteIt, type AMoney } from '../principal-work/the-money';
import { theyMayReadThisRecord, theyMayReadThisName, theCheckInsWallFor, whoseRecordItIs } from './who-may-read-a-record';
import { THE_LEAD, SAID_AND_NOT_READ_YET } from '../conversation/who-may-read-a-line';
import { cleanText } from '../reports/what-the-record-actually-holds';
import { theStagesKept } from './a-deals-stages-are-kept';
import { THE_FINISHED_STAGES } from './release-5-projects';
import { whenTheTeamsNextCheckInOpens } from '../grounds/when-the-teams-next-check-in-opens';
import { whereEachThingStandsNow, whereEachTargetStandsSaid, whatEachPromiseCameToSaid } from './where-each-thing-stands-now';
import { theAccountOf, type AnItemsAccount, type TheAccount } from '../account/the-account';
import { theAccountForThisReader, type AnAccountsReader } from '../account/the-account-for-this-reader';
import { SENTENCES_SCHEMA, SAY_EACH_FACT_AS_THE_RECORD_DOES, theSentencesGiven, isASaid, theCheckLogged, theAccountAndItsFiller, theAccountAsAWriterReadsIt, theFactsFilledIn, type ASentenceKept, type APart, type ASaid, type WhoIsWho } from '../account/the-facts-said';
import { keepOnTheItem } from './one-thing-kept-on-an-item';

/**
 * THE RISK WRITER (Halden round 3, group 11). One writer of risks, and one store every reader reads.
 *
 * WHAT HAPPENED. No risk reached Ebele unasked in time: the Atlantic Pearl (₦105m), the Form M expiry, the ₦174m levy, SB 512, the Group
 * President's letter, the Kribi Star and G1. Her own alert rules ("alert the lead when a ship arrives before its certificate, a Form M is
 * close to expiry, or a business unit has not paid two weeks after approval"; "flag items addressed to the Group President the same day")
 * never fired. The morning's "risks" were waits counted by a fixed rule, the "check-in is complete" email said "Nothing is flagged for
 * attention" from a fixed count, and nothing read dates, money, addressees or her rules against today's date.
 *
 * NOW. After any change to a check-in's items, documents, differences or history, and once each morning, the model reads, against today's
 * date: each item's dates and money, what people said, each line with its day (Msingi round 6: an item's stage is a reading of their
 * words and may lag them), the lead's own alert rules (the brief and the context items) and the history's lessons. For each
 * risk it writes what the risk is, its latest useful date, its cost, the rule or lesson it rests on, and who should act. It is kept on the
 * item, under `_risk` (`WorkItem.fields._risk`), the one owner. Every reader reads that store through `theRisksAsThisReaderReadsThem` and
 * says it with `aRiskSaid`: the morning's "Needs you today", Today, the board, Ask's standing summary, reports, the "check-in is complete"
 * email (a count and a day only, as that mail may carry nothing more) and the probe in the person's own check-in.
 *
 * STORED WITHOUT NAMES. The model is told to name nobody; who should act is kept as a place in the check-in (or the lead), and a name is put
 * in only when it is served, for the reader in front of it.
 *
 * WHO READS IT. Whoever runs the check-in reads every risk, in the words the model wrote for her (`says`). A person in it reads only the
 * risks on their own records, by the board's own rule of whose a record is (who-may-read-a-record.ts: the speaker of its line), and only in
 * the words the model wrote for the team from the item's own facts (`says.toTheTeam`), never hers: the model is handed her brief and
 * the history, and a sentence written with them in front of it may carry them, however it is told. The rule a risk rests on reaches them
 * only where it is one the team may read (a context line shared with everyone, or the record itself), and its cost only where the item's
 * own details hold that figure. A colleague is named to them only where people in the check-in see each other.
 *
 * THE PROMPT is passed from this file and is not in SEED_PROMPTS, so no PromptVersion row can override it: the version that runs is this
 * file's, and each risk keeps `writtenWith` to say so.
 */

const logger = new Logger('RiskWriter');

export const RISK_KEPT = '_risk';

/** An item's fields without the risk written from them, for whoever takes back something it rested on: the writer writes it again from what is left. */
export function withoutTheRiskKept(fields: Record<string, unknown>): Record<string, unknown> {
  const { [RISK_KEPT]: _risk, ...left } = fields;
  return left;
}
export const RISK_WRITER_VERSION = 'the-risk-writer.ts, group 11, 20-day fix plan 13 Q7 (every difference and line the report leaves open about its thing is linked), the 20 December demo re-record F2.6 (each risk also in one short sentence for a list), the one-source plan step 4 (each fact said as a pointer to the account), and recording 9 F4.E4 (a day still to come said as coming), and recording 18 F2.5 and F2.6 (the short sentence once its day has passed, and what the kept risk said was at stake)';

export type ACostPer = 'day' | 'year' | 'once';

/**
 * ONE THING SAID TWICE, BY THE MODEL: ONCE TO THE LEAD AND ONCE TO THE TEAM (Msingi round 2; "if you asks"). Each reader once read the same
 * sentence with "the lead" swapped for "you" or her name by code, which broke the grammar ("if the lead asks" read "if you asks") and was a word
 * swap where the model should write (rule 4). Now the model writes both: to the lead as "you", and to the team about "the lead". Nothing in
 * code rewrites either. Neither names anybody, so a risk is still stored without names.
 */
export interface ToTheLeadAndToTheTeam {
  /** Its sentences, each served to a reader whose cut holds every thing it is about; parts or a string kept before are served as they were. */
  toTheLead: ASentenceKept;
  /** Null for a risk kept before the model wrote both: it was written for the lead, so only the lead reads it until the writer runs again. */
  toTheTeam: ASentenceKept | null;
}
export type { ASentenceKept };

export interface ARiskKept {
  /** Stable for one item, so the same risk is told once however its words or its latest useful date are written again. */
  key: string;
  /**
   * What the risk is, one or two full sentences, naming nobody: to the lead as "you", and to the team about "the lead". The team's sentence is
   * written from the item's own facts on record only (no rule, no earlier incident, nothing from her brief or the history), and it is the one
   * sentence about the risk a person in the check-in reads.
   */
  says: ToTheLeadAndToTheTeam;
  /**
   * The same risk to the lead in one short sentence, what will be lost or missed and on which day, for a list that has room for one line
   * each, such as her morning on WhatsApp (the 20 December demo re-record, F2.6: the shipment at risk of demurrage was left out of her list
   * because every risk was said in full, or by a first sentence that never named the demurrage). The lead's alone, like `says.toTheLead`.
   * Absent on a risk kept before the writer gave it.
   */
  inShort?: string | null;
  /**
   * AND THE SAME SHORT SENTENCE ONCE ITS DAY HAS PASSED, with that day (recording 18, F2.5). The model wrote one sentence, tensed against the
   * day it wrote it, and on a day it could not write again Hajiya Fatima's Wednesday morning said the packaging IDEC "could miss its deadline
   * on Tuesday 5 January". The model writes both; which is said is read against the day it is read, here, by code (theShortSentenceOn), as
   * the latest useful day is (theDayToActOn). Absent on a risk kept before it was written.
   */
  inShortOncePassed?: { day: string; says: string } | null;
  /** The latest useful date, YYYY-MM-DD. */
  actBy: string;
  /**
   * What it would cost, in whole minor units and in its own currency, as the model read it from the record (Msingi round 2, M5: a KES
   * renewal once read as ₦1,180,000). The currency is the money's own, never assumed; the organisation keeps no currency of its own to fall
   * back on (schema.prisma, Organization), so an amount whose currency the record does not give is said with none.
   */
  cost: (AMoney & { per: ACostPer }) | null;
  /** The rule or lesson it rests on, one sentence, to the lead as "you" and to the team about "the lead". Null where it rests on the record alone. */
  restsOn: ToTheLeadAndToTheTeam | null;
  /** Whether a person in the check-in may read `restsOn`: only a context line shared with everyone, or the record itself. */
  restsOnShared: boolean;
  /** Who should act: a participant's id, or null for whoever runs the check-in. */
  actsParticipantId: string | null;
  /** Who acts where it is nobody in the check-in, as the record names them; empty where nobody is named yet. Whoever only reported an item is not its owner. */
  actsLabel?: string | null;
  /**
   * When the model wrote it from what was just said or sent (an email, a person's words), that thing's time, so the message that brought it
   * tells its own risk and never another item's (Msingi round 5: the Ledgerline invoice was told the Kisumu count's passed day). Null otherwise.
   */
  cameFrom: string | null;
  /**
   * The differences it is about, by id, where the model read that one is about this same thing: one the documents do not agree on that it
   * comes from (Msingi round 7, the forklift line), and what the latest report leaves open on no item, such as two people's different
   * counts of the attendants trained (fix plan 13, Q7: D-12-R12-03). Every reader that says the risks and the differences together says
   * them as one. Empty otherwise.
   */
  aboutDifferences: string[];
  /**
   * The waits on record it is about, by id, where the model read that a wait is on this item (round 8 review: the Mombasa scanners were said
   * three times on Today, as the risk on the item and as two waits for the same scanners). Every reader that says the risks and the waits
   * together says the item's risk and its waits as one. Empty otherwise.
   *
   * AND THE PROMISES (retest 14, D-02-R14-08): Achieng's Today said Powerline's written explanation as the risk on its item and again as each
   * of her open promises to send it. A promise is the owner of what somebody said they would do, so the risk names it here by its id, as it
   * names a wait, and every reader says the risk and the promise as one thing.
   */
  aboutWaits: string[];
  /**
   * THE OTHER ITEMS THE SAME THING TOUCHES (20-day run, retest 12, D-08-R12-02, D-12-R12-03): Nia's one reshoot was a risk on "sunset photos"
   * and another on "beach and dhow pages", with two latest days, and D2U2's Friday trips one on each unit. One thing is one risk, kept on the
   * item it holds up most; the others keep none of their own, and every reader that says it says it once for all of them. Empty otherwise.
   */
  alsoOn: string[];
  writtenOn: string;
  /** When it was last read against the record and came out the same, where something newer had come in since it was written. Absent, that is `writtenOn`. */
  readOn?: string | null;
  writtenWith: string;
}

/* ------------------------------------------------------------------------------------------------------------------ the prompt */

/*
 * "YOU" IS THE LEAD, AND ONLY THE LEAD'S OWN WORK IS "YOURS" (Msingi round 8, R8-13, mail 67). Baraka read "your Kisumu run of the
 * variance report template" (Imani's) and "your Mombasa scanners" (Lerato's to collect): writing to the lead as "you", the writer put
 * "your" on everything in the check-in.
 */

export const THE_RISK_WRITER_PROMPT = `You read the work a check-in keeps on record against today's date, to write each risk the person who runs it (the lead) must know about, in time to act. You write for the lead alone: what you write here is never shown to anybody else.

You are given:
- today's date;
- the day the next check-in opens, from the check-in's schedule, or that none is scheduled. Where you name the next check-in, it is on that day: never work a check-in's day out yourself from what people said or from a weekday;
- the check-in's record, as JSON: its items, done ones too, each with its id, where it stands and what that rests on (\`stands\`: where it stands and what shows it, in one sentence: as somebody said, with what is filed; the file that shows it; or as the lead set it), where it stood before, its owner, the day it is due (\`due\`, said against today), its details as they were said, such as an ETA, an expiry, a cost per day, an amount at stake, who sent it and who it is addressed to, what is filed on it with what each file shows, the waits on it, each still open or ended and when, the words it came from and what was said about it since; the waits on no item; and what the people in the check-in said, oldest first, each line with who said it and the day;
- the lead's own rules, in the lead's own words, from the brief and the check-in's context, each with an id;
- the lessons and rules from the organisation's history, where there is one;
- what the documents kept with the check-in say, such as a spend sheet, a letter or an invoice kept for the lead, each with its id, what it holds and its dates;
- what the documents do not agree on, worked out line by line, still open, each with an id;
- what the latest report leaves open on no item, such as what two people see differently or a line still to settle, each with an id;
- where each target stands now, and what each promise came to;
- what the lead told people in the check-in through Groundwork, each with the day it went;
- what keeps happening across the items, each pattern with the items that show it, and what people in the check-in sent while no check-in of theirs was running, each with its day;
- for the lead alone, what to coach a person towards where their record keeps falling short on one thing, with one small step;
- what was just said in a check-in, where something was.

Where each target stands now is the latest figure anybody gave for it, and what each promise came to is where it stands now: they are the last word, whatever an item or an earlier line said. A figure that is within a limit is within it, and a risk never rests on an earlier figure that a later one replaced. A promise that came to done is never missing or late.

What the lead told somebody through Groundwork is the lead's own word on record, like anything said in the check-in: an approval or a go-ahead the lead gave there is given, and is never missing.

What backs a thing can be anywhere on the record, not only filed on its own item: the note or reason a person gave with it in their own words, a supplier's reference, receipt number or job card on a sheet or in an item's details, a document filed on another item, or somebody else in the check-in who says they saw, checked or used it, or who sent what shows it. Read the whole record before you say anything is missing. A plan or a day set before it happened, a promise of what will happen, or the same person saying it again backs nothing. Where the lead's rule asks for a receipt or a note behind something, a note in the person's own words, or a reference on the sheet, is that note: say something is missing only where nothing on the record gives it.

A document kept for the lead can change the risk on an item. Read each one against the items: a licence that renews on a day an item now runs past, a notice that must be sent before a day, an invoice that charges for something the record does not hold. Where it does, the risk is on that item.

What the lead asked each check-in to give is what a full answer holds where there is something of that kind to give. An answer with nothing of a kind to give (no incident report, because nothing went wrong that week) lacks nothing: that is never a risk, and never a rule broken.

Each item gives the day it is due, from its one owner: the item's own day, or the day of the target it is part of. That is its only due day, whatever its details, the words it came from or a weekday say: never work out, move or add a due day yourself, and never call it due on any other day. An item that says it has no due day has no deadline: it is never late or overdue and nothing is missing from it, so it carries no risk of being late. A notice date or an expiry date in a document filed on an item is that document's own day, never the item's due day. What a promise waits on is read on its own: where it waits on something another person owes, and what was said shows that thing is held up, the wait can be a risk like any other. Where a promise is tied to something that has to happen first (such as "after each audit" or "once the invoice comes"), it is not due before somebody has said that very thing has happened and the time the work needs after it has passed; never take that thing as happened because another item moved or because of a stage. Never make up a day for a promise, and never give it a day before the day it was made.

Read every date and every amount against today's date yourself. A risk is something on one item that will cost money, miss a day that matters, or break one of the lead's own rules, unless somebody acts by a certain day. A difference the documents do not agree on is told to the lead in Groundwork's own words wherever the risks are; write a risk from one only where it is on an item (a sheet's total that is wrong, filed on the budget it counts against). Never set two people's words against each other in a risk yourself: where people see a thing differently is the report's differences listed above, and only those. ${WHEN_TWO_ACCOUNTS_DISAGREE} For each risk, give:
- item: the id of the item it is on: where one thing touches several items, the item it holds up most.
- also_items: the ids of the other items that same thing touches, such as one reshoot that two pages wait for, or one week's total that trips on two units push over a limit; otherwise an empty list.
- differences: the ids of the differences listed, from the documents or from the report, that are about this same thing, such as the difference it comes from, or the report's line about the very thing the item needs or about who must act on it, so the risk and each of them are told as one thing; otherwise an empty list.
- waits: the ids of the waits and of the promises listed that are about this same thing, every one of them, such as a wait for the very thing the item needs or for what an item in also_items needs, somebody waiting on the lead to answer about it, or a promise to do or send that very thing, so the risk and those waits and promises are told as one thing; otherwise an empty list.
- says_to_the_lead: one or two plain, full sentences to the lead, as "you", that say what the risk is and what it means for the lead and when, each listing in about the things it is about: the item, and any wait, file, line or person it speaks of. You may also say what happened before, from the history, and what a document kept for the lead shows, by its id. Name no person: say what will happen and when, never who is at fault. Never a judgement and never a label on anybody. "You" and "your" are the lead alone: never put "your" on work that somebody else on the check-in did, holds or is waiting for, such as their report, their count or their delivery. Write "the Kano visit report is waiting for the shop list", never "your Kano visit report" when somebody else wrote it.

How the sentences are written, because people read them as they are, on this day and on the days after:
- ${SAY_EACH_FACT_AS_THE_RECORD_DOES}
- Never today, tomorrow, yesterday or today's date: Groundwork says the latest useful day beside your sentence, read against the day it is read, so never say how far off a day is, and never write the latest useful day into your sentence as a day somebody asked for or gave.
- A value at stake is what could be lost: say it that way, never as a cost.
- latest_useful_date: the last day, as YYYY-MM-DD, on which acting still prevents it. Work it out from the dates on record and the rule or lesson it rests on: for example a set number of days before a delivery where a lesson says so, a week before a permit expires so there is time to renew it, or the very day a letter arrived where the lead's rule says the same day. Where that day has passed and the risk is still open, give the day it passed. Where an item shows the latest useful day its risk was kept with, give that same day: the passing of days never moves it, and a day that has passed stays the day it passed, never today. Move it only where something new on the record changes it, such as a later ETA, a new notice date, a day somebody moved, or a different risk on the item. Where an item shows what its risk said was at stake, that is still at stake, and is said, until something new on the record ends it, such as the goods cleared or the fee paid: somebody saying the step before it is done does not end it.
- day_moved_by: only where you moved a day kept with an item's risk, the new thing on the record that moved it, in a few plain words. Leave it empty otherwise.
- cost: only where the item's own details, or what is filed on it, give what it would cost or what is at stake, the amount as a plain number, its currency as the record writes it (such as ₦, NGN, KES or USD) or empty where the record gives none, and whether it is per day, per year or once. Never a figure from the history, a document kept for the lead or another item. Never invent a figure and never change a figure's currency into another; give none where the item has none. Groundwork uses it to keep the risk to those who may read the figure; it is never said on its own, so the money is said in your sentence.
- in_short: ${A_DAY_IN_A_SENTENCE} The same risk to the lead in one short, plain, full sentence of at most fifteen words, that says what will be lost or missed and on which day, such as "Demurrage on the two containers at Apapa Port starts on Friday 8 January." Read that day against today's date: a day still to come is said as coming, and what could be lost as a risk, never as already lost or certain, such as "The Sugar Bill memo could miss its deadline on Friday 8 January.", never "misses its deadline"; a day that has passed is said as passed. It is said where a list has room for one line for each risk, so it names the thing at stake that matters most, never only the step before it. Name no person.
- in_short_day: the day in_short names, as YYYY-MM-DD.
- in_short_once_passed: in_short as it reads once that day has passed, in the same words where they still hold, such as "The Sugar Bill memo missed its deadline on Friday 8 January." Where the day has passed already, the same as in_short. Groundwork says one or the other, read against the day the list is read.
- rests_on: the id of the rule or lesson it rests on, from those given, or "record" where it rests only on the dates and figures on record.
- rests_on_says_to_the_lead: one plain, full sentence to the lead, as "you", that says that rule or lesson, such as "Your own rule is that no order goes out before its terms are signed." Leave it empty where it rests on the record alone.
- who_acts: the id of the person in the check-in who should act, or "nobody" where the record names nobody whose next step it is. Whoever only reported an item or passed it on is not the one to act on it, even where the record lists it under them. It is the item's owner, as the record gives it, unless the record says the next step on it is somebody else's (a decision or a signature the lead must give, a colleague asked for something), the person who runs it included. Never the lead only because they run the check-in. What you write in says names the same person as who_acts, or nobody.
- from_what_was_just_said: true only where this risk comes from what was just said or sent, given at the end; false for every other risk.

A person's answers that keep leaving out where their own work stands are a risk too, on the item of theirs the lead can no longer see clearly, where "WHAT TO COACH EACH PERSON TOWARDS" names it: say what happened with its days, and give its small step as what the lead can do, in its words. Never a label or a verdict on the person.

Something that keeps happening and keeps holding work up is a risk too, such as a gate found locked again and again on the days the routes are read: write it as one risk, on the item it holds up now, that names each time it happened with its day and what it cost or held up as people said it. When it happens again, the risk on that item says the new time with the others, and day_moved_by says what moved it; it never becomes a second risk. Work out from what was said whether it is the same thing again; never from one thing that happened once.

Only write a risk the record shows. An item that is done and backed, an item that is done and nothing depends on, and an item whose risk is over with nothing more to lose, have none. One risk for one thing, with one latest useful day: a thing that touches several items, or that somebody is also waiting on the lead about, is one risk, never one for each item or a second one for the wait. One risk for one item at most. When there is no risk, give an empty list.

${PLAIN_WORDS}`;

/**
 * THE TEAM'S SENTENCES, WRITTEN FROM A READING THAT NEVER HOLDS WHAT IS THE LEAD'S ALONE (Msingi round 8, review of group E). The lead's
 * risks are read with her brief, the history, the documents kept for her and what they do not agree on; a sentence for the team written
 * in that same call kept her figures out by one line of a prompt. Now the team's sentence is a second call, handed only what everybody in
 * the check-in may read (the items, what people said, the rules shared with everyone) and, for each risk, its item, its day, who acts and
 * a shared rule's id. Nothing of the lead's own is in front of it, so nothing of it can reach the team.
 */
export const THE_TEAM_SENTENCE_PROMPT = `You write, for the people in a check-in, the risks Groundwork has found on their work, so each person reads what is at risk on their own work in time to act.

You are given:
- today's date;
- the day the next check-in opens, from the check-in's schedule, or that none is scheduled. Where you name the next check-in, it is on that day: never work a check-in's day out yourself from what people said or from a weekday;
- the check-in's record, as JSON: its items, each as the person whose work it is reads it, with its id, where it stands and what that rests on (\`stands\`: where it stands and whether anything filed shows it, in one sentence), its owner, the day it is due, its details as they were said, what is filed on it, its waits, the words it came from and what was said since; and what the people in the check-in said, oldest first;
- the lead's rules that are shared with everyone in the check-in, each with an id;
- the risks found, each with the item it is on, its latest useful day, who should act, and the rule it rests on where that rule is shared.

The day each item is due is the one given with it: never work out, move or add a due day yourself.
What backs a thing can be anywhere in what you are given, not only filed on its own item: a person's own note or reason, a reference on a sheet or in an item's details, a document that shows it, or somebody else who says they saw, checked or used it themselves. A plan or a day set before it happened, a promise of what will happen, or the same person saying it again backs nothing. Say something is missing only where nothing you are given holds it.

For each risk you are given, write:
- item: its id, as given.
- says_to_the_team: one or two plain, full sentences that say what is at risk on that item, from what you are given here alone, each listing in about the things it is about: the item, and any wait, file or line it speaks of. Whoever runs the check-in is "the lead" ("if the lead signs the order by Friday 4 December"), never "you". Never quote anybody and never say who said what. Name no person.
- rests_on_says_to_the_team: where the risk rests on a shared rule, one plain, full sentence that says it, about the lead as "the lead", such as "The lead's own rule is that no order goes out before its terms are signed." Leave it empty otherwise.

Where what you are given here does not show what is at risk on an item, leave that item out: Groundwork keeps that risk for the lead.

How the sentences are written:
- ${SAY_EACH_FACT_AS_THE_RECORD_DOES}
- Never today, tomorrow, yesterday or today's date: Groundwork says the latest useful day beside your sentence.
- A value at stake is what could be lost, never a cost.

${PLAIN_WORDS}`;

export const THE_TEAM_SENTENCE_SCHEMA = {
  name: 'emit_the_teams_sentences',
  description: 'Emit, for each risk found, the sentence the people in the check-in read, and the shared rule it rests on.',
  input_schema: {
    type: 'object',
    properties: {
      risks: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            item: { type: 'string' },
            says_to_the_team: SENTENCES_SCHEMA,
            rests_on_says_to_the_team: { type: 'string' },
          },
          required: ['item', 'says_to_the_team'],
        },
      },
    },
    required: ['risks'],
  },
};

export const THE_RISK_WRITER_SCHEMA = {
  name: 'emit_risks',
  description: 'Emit each risk on the items, read against today, with its latest useful date, its cost, what it rests on and who should act.',
  input_schema: {
    type: 'object',
    properties: {
      risks: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            item: { type: 'string' },
            says_to_the_lead: SENTENCES_SCHEMA,
            in_short: { type: 'string' },
            in_short_day: { type: 'string' },
            in_short_once_passed: { type: 'string' },
            latest_useful_date: { type: 'string' },
            cost: {
              type: 'object',
              properties: { amount: { type: 'number' }, currency: { type: 'string' }, per: { type: 'string', enum: ['day', 'year', 'once'] } },
            },
            rests_on: { type: 'string' },
            rests_on_says_to_the_lead: { type: 'string' },
            who_acts: { type: 'string' },
            from_what_was_just_said: { type: 'boolean' },
            differences: { type: 'array', items: { type: 'string' } },
            waits: { type: 'array', items: { type: 'string' } },
            also_items: { type: 'array', items: { type: 'string' } },
            day_moved_by: { type: 'string' },
          },
          required: ['item', 'says_to_the_lead', 'latest_useful_date', 'rests_on', 'who_acts'],
        },
      },
    },
    required: ['risks'],
  },
};

/* ------------------------------------------------------------------------------------------------------------------ small helpers */

const DAY = 86_400_000;
const A_DAY = /^\d{4}-\d{2}-\d{2}$/;
const sentence = (s: unknown) => {
  const t = String(s ?? '').replace(/\s+/g, ' ').replace(/\s*[—–]\s*/g, ', ').trim();
  return t ? (/[.!?][”"’)]?$/.test(t) ? t : `${t}.`) : '';
};
export const theDayIn = (now: Date, zone: string) => new Intl.DateTimeFormat('en-CA', { timeZone: zone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(now);
const isARealDay = (d: string) => A_DAY.test(d) && !Number.isNaN(new Date(`${d}T12:00:00Z`).getTime()) && new Date(`${d}T12:00:00Z`).toISOString().slice(0, 10) === d;
/** "Saturday 14 November". */
export const aDayInWords = (d: string) => new Date(`${d}T12:00:00Z`).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' });
/** A cost as the model gave it: the amount and its currency as the record writes it, read once into the one money (principal-work/the-money). */
function aCost(o: { amount?: unknown; currency?: unknown; per?: unknown } | null | undefined): (AMoney & { per: ACostPer }) | null {
  const n = Number(o?.amount);
  const per = String(o?.per ?? '') as ACostPer;
  if (!Number.isFinite(n) || n <= 0 || !['day', 'year', 'once'].includes(per)) return null;
  const written = String(o?.currency ?? '').trim();
  const currency = currencyIn(written) ?? (/^[A-Za-z]{3}$/.test(written) ? written.toUpperCase() : null);
  return { minor: Math.round(n * 100), currency, per };
}
/** A cost kept on an item, as every reader reads it. */
function aCostKept(c: any): (AMoney & { per: ACostPer }) | null {
  const minor = Number(c?.minor);
  if (!c || !Number.isSafeInteger(minor) || minor <= 0 || !['day', 'year', 'once'].includes(c.per)) return null;
  return { minor, currency: typeof c.currency === 'string' && c.currency ? c.currency : null, per: c.per };
}
/*
 * A RISK READ BEFORE WHAT IT IS ABOUT ENDED IS NOT SERVED (R9-4; retest 28, D-02-R28-05). The writer reads a done or paid item, or an ended
 * wait, like any other, and a risk it keeps on one is meant. One read before the item was marked done, paid or dropped, or before a wait it is
 * about ended, and not yet written again (a write takes minutes, or the model was down), says what stood before ("FN-004 is not paid" on a
 * bill marked Paid; Achieng's Today said the plug heads "have not arrived" from a read at 05:00, after the wait for them ended at 05:01): it is
 * served only where everything it is about ended before it was read. The follower writes it again, as the item's fingerprint moved.
 */
const CLOSED = /^(?:done|won|lost|dropped|closed|paid|cancelled|canceled)$/i;
type AsRead = Pick<ARiskKept, 'writtenOn' | 'readOn' | 'aboutWaits'>;
const readAt = (r: AsRead): number => new Date(r.readOn || r.writtenOn || NaN).getTime();
/*
 * NOR ONE THAT AN ANSWER OR A PROOF HAS OVERTAKEN (the Busara recording, 27 December 2026, B4.1 and B4.5). Rafiki wrote "The design report is
 * done. They accepted it on Friday", and a minute later the same-day message told Rafiki it "was due on Friday 5 November, with nothing filed
 * that shows it yet", from the risk written that morning; the invoices board said MDT-001 was paid with proof, and beside it that it was "still
 * invoiced with nothing filed". The account holds each of these the moment it comes in (words no read holds yet among them), and the risk
 * is only as new as its last read. So a risk last read before one of them waits for its next read, which each of them brings: words about
 * the item that no read holds yet, a line that says what happened on it, a file that proves it, or a finished stage. A problem raised or a
 * promise made about it takes nothing away, so the risk stands beside it; and one said to be done with nothing filed is served again, as
 * said without proof, once it is read.
 */
function anAnswerOvertookIt(item: AnItemsAccount | undefined, r: AsRead): boolean {
  if (!item) return false;
  const since = (on: Date | string | null | undefined) => !!on && new Date(on).getTime() > readAt(r);
  const last = item.stood[item.stood.length - 1];
  return [...item.saidSince, ...(item.cameFrom ? [item.cameFrom] : [])].some((l) => (l.type === SAID_AND_NOT_READ_YET || l.type === 'PROGRESS') && since(l.createdAt))
    || item.files.some((f) => f.isProof && since(f.on))
    || (!!last && THE_FINISHED_STAGES.has(last.stage) && last.stage === item.stage && since(last.on));
}
/** Whether what a risk says still stands on the record as it is now: the one question asked before any reader is served it. */
const itStillStands = (i: { id?: unknown; stage?: unknown; fields?: unknown }, r: AsRead, account: TheAccount | null, asOf: Date | null = null): boolean =>
  readSinceWhatItIsAboutEnded(i, r, account) && (!!asOf || !anAnswerOvertookIt(account?.items.find((x) => x.id === String(i.id)), r));
function readSinceWhatItIsAboutEnded(i: { stage?: unknown; fields?: unknown }, r: AsRead, account: TheAccount | null): boolean {
  const stage = String(i.stage ?? '').trim();
  const closedOn = CLOSED.test(stage) ? theStagesKept(i.fields).filter((s) => s.stage.trim().toLowerCase() === stage.toLowerCase()).pop()?.on ?? null : undefined;
  const waits = (account?.waits ?? []).filter((w) => r.aboutWaits.includes(w.id) && w.ended?.on);
  const ended = [...(closedOn === undefined ? [] : [closedOn]), ...waits.map((w) => w.ended!.on!)];
  return ended.every((on) => !!on && readAt(r) >= new Date(on).getTime());
}
/* A risk's key is its item: one item has one risk (alsoOn), and a moved latest useful day alone is not new news (DIL recording, the same
   three things on Friday, Saturday and Monday). The key held the day, the day moved as the writer read again, and the lead was told again.
   New facts under it are told again by their own fingerprint (a-risk-told-the-same-day.ts). */
const aKey = (itemId: string) => createHash('sha1').update(itemId).digest('hex').slice(0, 16);

/**
 * Both sentences as kept. The lead's is always there. The team's is there only where the second reading, which never holds what is the
 * lead's alone, wrote one; a risk without it, or kept before the sentences were written twice, is the lead's alone.
 */
function bothKept(v: unknown): ToTheLeadAndToTheTeam | null {
  /* Sentences, or parts or a string kept before them (served as they were). */
  const kept = (x: unknown): ASentenceKept | null => (typeof x === 'string' ? x.trim() || null : !Array.isArray(x) || !x.length ? null : x.some(isASaid) ? theSentencesGiven(x) : (x as APart[]));
  if (typeof v === 'string' || Array.isArray(v)) { const lead = kept(v); return lead ? { toTheLead: lead, toTheTeam: null } : null; }
  const o = v && typeof v === 'object' ? (v as Record<string, unknown>) : null;
  const lead = kept(o?.toTheLead);
  return lead ? { toTheLead: lead, toTheTeam: kept(o?.toTheTeam) } : null;
}

/** The risk kept on an item, as every reader reads it. Null where there is none, or what is kept is not whole. */
export function theRiskKeptOn(fields: unknown): ARiskKept | null {
  const r = fields && typeof fields === 'object' ? (fields as Record<string, any>)[RISK_KEPT] : null;
  const says = r && typeof r === 'object' ? bothKept(r.says) : null;
  if (!r || !says || typeof r.actBy !== 'string' || !isARealDay(r.actBy)) return null;
  return {
    key: String(r.key ?? ''), says, actBy: r.actBy,
    inShort: typeof r.inShort === 'string' && r.inShort.trim() ? r.inShort.trim() : null,
    inShortOncePassed: r.inShortOncePassed && typeof r.inShortOncePassed.says === 'string' && r.inShortOncePassed.says.trim() && isARealDay(String(r.inShortOncePassed.day ?? ''))
      ? { day: String(r.inShortOncePassed.day), says: r.inShortOncePassed.says.trim() } : null,
    cost: aCostKept(r.cost),
    restsOn: bothKept(r.restsOn),
    restsOnShared: r.restsOnShared === true,
    actsParticipantId: typeof r.actsParticipantId === 'string' && r.actsParticipantId ? r.actsParticipantId : null,
    ...(typeof r.actsLabel === 'string' ? { actsLabel: r.actsLabel } : {}),
    cameFrom: typeof r.cameFrom === 'string' && r.cameFrom ? r.cameFrom : null,
    aboutDifferences: Array.isArray(r.aboutDifferences) ? r.aboutDifferences.filter((w: unknown): w is string => typeof w === 'string' && !!w) : [],
    aboutWaits: Array.isArray(r.aboutWaits) ? r.aboutWaits.filter((w: unknown): w is string => typeof w === 'string' && !!w) : [],
    alsoOn: Array.isArray(r.alsoOn) ? r.alsoOn.filter((w: unknown): w is string => typeof w === 'string' && !!w) : [],
    writtenOn: String(r.writtenOn ?? ''), ...(typeof r.readOn === 'string' && r.readOn ? { readOn: r.readOn } : {}), writtenWith: String(r.writtenWith ?? RISK_WRITER_VERSION),
  };
}

/* ------------------------------------------------------------------------------------------------------------------ saying one */

export interface ARiskReader {
  /** Whoever runs the check-in. */
  runsIt: boolean;
  /** The reader's own place in the check-in, where they have one. */
  participantId: string | null;
  /** An admin reading a check-in they are not in: no risk is theirs to read. */
  outside?: boolean;
}

/**
 * ONE RISK IN PLAIN, FULL SENTENCES, FOR ONE READER. What it is (with its money, in the model's own words), the latest useful day, the rule
 * or lesson it rests on (to a person in the check-in only where they may read it), and who should act, by name, or "you". The one way every
 * reader says a risk.
 *
 * NO COST SENTENCE OF ITS OWN (Msingi round 7, R7-9). The cold room read "It would cost 2,300,000.": the stock's value, given as a cost, with
 * no currency, joined on by code after the model's sentence that already said "about 2.3m of dairy inside". The money is the model's to say,
 * in its sentence, as the record words it; the kept cost only walls the risk to those who may read the figure.
 *
 * Whoever runs the check-in reads `says.toTheLead`; anybody else reads `says.toTheTeam`, and nothing about what the risk is where there is none.
 * `nameOf` gives null for a person this reader may not name (theyMayReadThisName), and then nobody is named: "Someone else on the
 * check-in is the one to act on it."
 */
export function aRiskSaid(
  r: ARiskKept,
  at: { today: string; reader: ARiskReader; nameOf: (participantId: string) => string | null; theLead: string; fill?: (s: ASentenceKept) => string },
): string {
  const { says, because } = aRiskSaidInParts(r, at);
  return [says, because].filter(Boolean).join(' ');
}

/** The same, in two parts: what the risk is, and the facts it rests on (its day, its rule, who should act), for a board row. */
export function aRiskSaidInParts(
  r: ARiskKept,
  at: { today: string; reader: ARiskReader; nameOf: (participantId: string) => string | null; theLead: string; fill?: (s: ASentenceKept) => string },
): { says: string; because: string } {
  const you = at.reader.runsIt;
  /*
   * The lead reads what was written to her, and anybody else only what was written for the team: chosen, never rewritten. A risk kept before
   * both were written has nothing for the team, so nobody but the lead reads it until the writer runs again. Its facts are filled in from the
   * account as this reader's cut holds them (at.fill, theFillerFor), and a sentence whose fact the cut does not hold is left out.
   */
  const theirs = (both: ToTheLeadAndToTheTeam) => { const s = you ? both.toTheLead : both.toTheTeam; return sentence(typeof s === 'string' || s == null ? s : at.fill?.(s) ?? ''); };
  const when = theDayToActOn(r.actBy, at.today);
  const restsOn = r.restsOn && (you || r.restsOnShared) ? theirs(r.restsOn) || null : null;
  const who = (() => {
    if (r.actsLabel) return `${r.actsLabel.charAt(0).toUpperCase()}${r.actsLabel.slice(1)} is the one to act on it.`;
    if (r.actsLabel === '') return 'It has no owner yet.';
    if (!r.actsParticipantId) return you ? 'It is yours to act on.' : `${at.theLead} is the one to act on it.`;
    if (at.reader.participantId && r.actsParticipantId === at.reader.participantId) return 'It is yours to act on.';
    const name = at.nameOf(r.actsParticipantId);
    return name ? `${name} is the one to act on it.` : 'Someone else on the check-in is the one to act on it.';
  })();
  return { says: theirs(r.says), because: [when, restsOn, who].filter(Boolean).join(' ') };
}

/**
 * A RISK'S LATEST USEFUL DAY, IN A FULL SENTENCE, READ AGAINST THE DAY IT IS READ: the part of a risk that names nobody, so the same words go
 * wherever it is said (aRiskSaidInParts, a message carried to somebody, an email's note). The model's own sentence never says "today", so
 * a risk read on a later day never says an old day was today (R7-9: "Unless you step in today, 13 November 2026" under "Last updated on
 * Thursday 12 November").
 */
/** A risk's short sentence as it reads on this day: once the day it names has passed, as it reads then. */
export function theShortSentenceOn(r: Pick<ARiskKept, 'inShort' | 'inShortOncePassed'>, today: string): string | null {
  return r.inShortOncePassed && r.inShortOncePassed.day < today ? r.inShortOncePassed.says : r.inShort ?? null;
}

export function theDayToActOn(actBy: string, today: string): string {
  return actBy < today
    ? `The latest useful day to act was ${aDayInWords(actBy)}, so it needs acting on now.`
    : actBy === today
      ? `Today, ${aDayInWords(actBy)}, is the latest useful day to act.`
      : `The latest useful day to act is ${aDayInWords(actBy)}.`;
}

/**
 * WHO MAY READ A RISK. First the record it is on, through the board's own rule (who-may-read-a-record.ts, theyMayReadThisRecord), so a
 * record is whose the board says it is: the speaker of its line, not the stored owner group 8 now sets to whoever will do it. Then the one
 * rule for a number with a name on it (whose-number-is-whose-business.ts, targetsFor): a risk carries a cost and its record a person, so
 * whoever runs the check-in reads every one, and anybody else is handed only what targetsFor hands them at its narrow default, of which they
 * keep only the risks on their own records (one with nobody's name is nobody's own), and only those with words written for the team.
 */
export function theRisksThisReaderMayRead<T extends { itemId: string; ownerParticipantId: string | null; saidByParticipantId?: string | null; risk: ARiskKept }>(
  rows: T[],
  reader: ARiskReader,
  ground: { peersSeeEachOther: boolean; theLeadsParticipantId?: string | null },
): T[] {
  const readable = rows.filter((r) => theyMayReadThisRecord(
    { participantId: reader.participantId, isLead: reader.runsIt },
    { participantId: whoseRecordItIs({ saidByParticipantId: r.saidByParticipantId, ownerParticipantId: r.ownerParticipantId }) },
    ground,
  ) && (reader.runsIt || !!r.risk.says.toTheTeam));
  const { shown } = targetsFor(
    readable.map((r) => ({ name: r.itemId, target: r.risk.cost ? r.risk.cost.minor / 100 : null, ownerParticipantId: whoseRecordItIs({ saidByParticipantId: r.saidByParticipantId, ownerParticipantId: r.ownerParticipantId }) })),
    reader.participantId,
    UNLESS_SOMEBODY_SAYS,
    { isLead: reader.runsIt },
  );
  const mayRead = new Set(shown.filter((t) => reader.runsIt || (!!reader.participantId && t.ownerParticipantId === reader.participantId)).map((t) => t.name));
  return readable.filter((r) => mayRead.has(r.itemId));
}

/**
 * THE OPEN DIFFERENCES NOT ALREADY TOLD AS A RISK. A difference the documents show is told in Groundwork's own words wherever the risks are
 * (the board's Risks, Today, the lead's summary), and a risk the model wrote from one says it already, with its day and who should act: so
 * the difference it comes from is not said again beside it (Msingi round 7: the forklift line twice on the spend board).
 */
export function theDifferencesNotToldAsARisk<D extends { id?: string | null }>(differences: D[], risks: { risk?: { aboutDifferences?: string[] | null } | null }[]): D[] {
  const told = new Set(risks.flatMap((r) => r.risk?.aboutDifferences ?? []));
  return differences.filter((d) => !d.id || !told.has(String(d.id)));
}

/**
 * EVERY RECORD A RISK IS ABOUT, its item first (fix plan 13, Q7): the other items the same thing touches, the waits and the differences the
 * model read as the same thing. The one list (what-needs-you-said-once.ts) reads each of them as the risk's item, so the risk is said once.
 */
export const everythingARiskIsAbout = (itemId: string, risk: Pick<ARiskKept, 'alsoOn' | 'aboutWaits' | 'aboutDifferences'>): string[] =>
  [itemId, ...risk.alsoOn, ...risk.aboutWaits, ...risk.aboutDifferences];

/* ------------------------------------------------------------------------------------------------------------------ the one read */

export interface ARiskOnRecord {
  itemId: string;
  itemName: string;
  ownerParticipantId: string | null;
  /** The person who said the line the item came from, whose record the board says it is (who-may-read-a-record.ts). */
  saidByParticipantId: string | null;
  risk: ARiskKept;
}

/** Every risk kept on a check-in's items that still stands, the earliest latest useful day first. Read only by a reader who may already read the check-in. */
export const theRisksOn = async (db: any, groundId: string, now: Date = new Date()): Promise<ARiskOnRecord[]> => (await theRisksThatStand(db, groundId, now, null)).risks;

/** The same, with the account they were read against, built once and only where a risk is kept. `asOf`: as an earlier session closed, which a later answer does not change. */
async function theRisksThatStand(db: any, groundId: string, now: Date, asOf: Date | null): Promise<{ risks: ARiskOnRecord[]; account: TheAccount | null }> {
  const items: any[] = ((await Promise.resolve(db?.workItem?.findMany?.({ where: { groundId }, select: { id: true, name: true, stage: true, ownerParticipantId: true, sourceEntryId: true, fields: true } })).catch(() => [])) ?? []) as any[];
  const sourceIds = items.map((i) => i.sourceEntryId).filter(Boolean);
  /* A line since disputed is not a record of anybody's: the board leaves its item out, and so does this read. */
  const lines: any[] = sourceIds.length ? (((await Promise.resolve(db?.recordEntry?.findMany?.({ where: { id: { in: sourceIds } }, select: { id: true, participantId: true, disputedAt: true } })).catch(() => [])) ?? []) as any[]) : [];
  const lineOf = new Map(lines.map((l) => [String(l.id), l]));
  const account = items.some((i) => theRiskKeptOn(i.fields)) ? await theAccountOf(db, groundId, now).catch(() => null) : null;
  const risks = items
    .filter((i) => !i.sourceEntryId || !lineOf.has(String(i.sourceEntryId)) || !lineOf.get(String(i.sourceEntryId)).disputedAt)
    .map((i) => ({ i, itemId: String(i.id), itemName: String(i.name ?? ''), ownerParticipantId: i.ownerParticipantId ?? null, saidByParticipantId: (i.sourceEntryId ? lineOf.get(String(i.sourceEntryId))?.participantId : null) ?? null, risk: theRiskKeptOn(i.fields) }))
    .filter((x) => !!x.risk && itStillStands(x.i, x.risk, account, asOf))
    .map(({ i: _i, ...x }) => x as ARiskOnRecord)
    .sort((a, b) => a.risk.actBy.localeCompare(b.risk.actBy) || a.itemName.localeCompare(b.itemName));
  return { risks, account };
}

export interface ARiskForAReader extends ARiskOnRecord {
  /** The risk in full sentences, as this reader reads it. */
  text: string;
  /** The same, in two parts: what it is, and the facts it rests on. */
  says: string;
  because: string;
}

const firstName = (p: any) => String(p?.user?.firstName ?? p?.nameGiven ?? '').trim().split(/\s+/)[0] || null;

/**
 * THE RISKS ON ONE CHECK-IN, AS THIS READER READS THEM: walled (whoever runs it reads all; anybody else only those on their own items) and
 * said for them (names put in now, "you" for themselves). The one read the morning, Today, the board, Ask and the check-in all use.
 */
/**
 * `asOf`: when an earlier session closed (D-20-R32-03). S20's report for check-in 1 (14 January) said Kilifi was at risk in its picture and
 * "reported as delivered" in its risks, read from the risk written on 23 January. Its report reads the risks written by then, filled from
 * the account as it stood then.
 */
export async function theRisksAsThisReaderReadsThem(db: any, groundId: string, reader: ARiskReader, now: Date = new Date(), asOf: Date | null = null): Promise<ARiskForAReader[]> {
  const ground: any = await Promise.resolve(db?.ground?.findUnique?.({
    where: { id: groundId },
    select: { organizationId: true, initiatorId: true, scenario: true, peersVisibleToEachOther: true, participants: { select: { id: true, userId: true, nameGiven: true, partyType: true, managingOnly: true, createdAt: true, user: { select: { firstName: true } } } } },
  })).catch(() => null);
  const wall = theCheckInsWallFor(ground, { participantId: reader.participantId, isLead: reader.runsIt });
  /* Only one risk is kept on an item, the latest written. A risk written after the cut is the record as it stood later, so it is not read for then. */
  const stand = await theRisksThatStand(db, groundId, now, asOf);
  const rows = theRisksThisReaderMayRead(stand.risks.filter((r) => !asOf || new Date(r.risk.writtenOn).getTime() <= asOf.getTime()), reader, wall);
  if (!rows.length) return [];
  const people = ((ground?.participants ?? []) as any[]);
  const leadsRow = people.find((p) => p.userId && p.userId === ground?.initiatorId);
  const leadUser: any = leadsRow ? null : await Promise.resolve(db?.user?.findUnique?.({ where: { id: ground?.initiatorId ?? '' }, select: { firstName: true } })).catch(() => null);
  const theLead = firstName(leadsRow) ?? (String(leadUser?.firstName ?? '').trim() || 'The person who runs this check-in');
  const zone = (ground?.organizationId ? await theOrganisationsZone(db, ground.organizationId).catch(() => null) : null) ?? THE_PRODUCTS_OWN_ZONE;
  const today = theDayIn(asOf ?? now, zone);
  /* A colleague is named only where this reader may read their name: never where people in the check-in do not see each other. */
  const nameOf = (pid: string) => (theyMayReadThisName({ participantId: reader.participantId, isLead: reader.runsIt }, pid, wall) ? firstName(people.find((p) => p.id === pid)) : null);
  /* Each fact a risk points at is filled in from the account as this reader's cut holds it, when it is read (the one wrapper). */
  const { account, fill: filler } = await theAccountAndItsFiller(db, groundId, now, asOf, asOf ? null : stand.account);
  const fill = (s: ASentenceKept) => filler(reader as AnAccountsReader, s) ?? '';
  /* A risk whose own words this reader's cut leaves out is not read at all: its day and who acts never stand alone over the next one (recording 13, F4.E1). */
  /*
   * A RISK IS ABOUT EVERY WAIT THE RECORD TIES TO ITS ITEMS NOW, NOT ONLY AT ITS WRITE (recording 18, F4.E4). The write ties them from the
   * reading it began with, and a write takes minutes: Tunde's wait for the spare parts IDEC was tied to its item while the write ran, and Hajiya
   * Fatima's Thursday list said the spare parts twice, once as the risk and once as the wait. Read here, every list says it once.
   */
  const waitsOn = (r: { itemId: string; risk: ARiskKept }) => account.waits.filter((w) => w.workItemId && (w.workItemId === r.itemId || r.risk.alsoOn.includes(w.workItemId))).map((w) => w.id);
  /*
   * WHO ACTS IS WHO THE ITEM WAITS ON, WHERE THE RECORD NAMES THEM (whoAnItemWaitsFor; 31 December 2026). A ministry's reply waiting on the head's
   * office was said on one card to wait on that office and to be the assistant's to act on, who had only passed the letter on.
   */
  const whoActs = (r: { itemId: string; risk: ARiskKept }): ARiskKept => {
    const w = account.items.find((i) => i.id === r.itemId)?.waitsFor;
    return !w ? r.risk : w.participantId ? { ...r.risk, actsParticipantId: w.participantId, actsLabel: null } : { ...r.risk, actsLabel: reader.runsIt || ground?.peersVisibleToEachOther !== false ? w.label : 'someone else' };
  };
  return rows.map((row) => {
    const r = { ...row, risk: whoActs(row) };
    const parts = aRiskSaidInParts(r.risk, { today, reader, nameOf, theLead, fill });
    return { ...r, risk: { ...r.risk, aboutWaits: [...new Set([...r.risk.aboutWaits, ...waitsOn(r)])], inShort: theShortSentenceOn(r.risk, today) }, ...parts, text: [parts.says, parts.because].filter(Boolean).join(' ') };
  }).filter((r) => r.says);
}

/**
 * THE PROBE IN THE PERSON'S OWN CHECK-IN (Halden round 3, group 11): the risks on their own items, from the one store, said for them, with
 * what to do with them. Empty where they have none. The conversation puts it in front of the model as one block of its instructions.
 *
 * ONLY WHAT IS THEIRS TO ACT ON (channels month, run 11, R11-13). Joseph, whose pickup was paid for, was asked "Where does Amani's approval
 * on that payment stand now?": the risk was on his item, and Amani was the one to act on it. A person is asked about what they do, so the
 * probe holds the risks whose actor is this reader (for the person who runs the check-in, also those that name nobody, which are theirs).
 * A risk somebody else acts on is still read where they read their risks; it is never put to them as a question.
 */
export async function theRisksOnTheirOwnWorkBlock(db: any, groundId: string, reader: ARiskReader, now: Date = new Date()): Promise<string> {
  const theirsToActOn = (r: ARiskForAReader) => (r.risk.actsParticipantId ? r.risk.actsParticipantId === reader.participantId : reader.runsIt);
  const risks = (await theRisksAsThisReaderReadsThem(db, groundId, reader, now).catch(() => [] as ARiskForAReader[])).filter(theirsToActOn);
  if (!risks.length) return '';
  return 'A RISK ON THEIR OWN WORK, READ FROM THE RECORD AGAINST TODAY. Ask about it first, before anything else the check-in needs, in your own words: where it stands now, and what is being done before the day given. Say the day and the figures as they are given here. Never say anybody is at fault, and never put a label on anybody.\n'
    + risks.map((r) => `- On ${r.itemName}: ${r.text}`).join('\n');
}

/* ------------------------------------------------------------------------------------------------------------------ what the model reads */

export interface WhatJustCameIn {
  /** Who said it, by their place in the check-in. */
  participantId: string | null;
  words: string;
  on: Date;
}

export interface TheRiskWritersDoors {
  prisma: any;
  anthropic: { extract: <T>(system: string, messages: any[], schema: any) => Promise<T | null> } | null | undefined;
  /** The organisation's history as the lead reads it (history.md, through the Librarian). Absent, the writer reads it itself. */
  history?: (organizationId: string, leadUserId: string) => Promise<string | null>;
  /** The story written again (the report, then the week), when the record it was written from moved. Given by the event's follower only. */
  story?: (groundId: string, whateverMoved: boolean) => Promise<unknown>;
  /** What is written from the record by code alone (the running week, with what only the lead can settle), once the waits are read. */
  first?: (groundId: string) => Promise<unknown>;
}

/** history.md, as the lead may read it, through the Librarian: the same history Ask reads. */
async function theHistoryAsTheLeadReadsIt(prisma: any, organizationId: string, leadUserId: string): Promise<string | null> {
  try {
    const { Librarian } = await import('../memory/the-librarian');
    const { theReaderOf } = await import('../memory/who-reads-memory');
    const books = await new Librarian(prisma).open(await theReaderOf(prisma, leadUserId, organizationId), ['history.md']);
    return books.map((b) => b.markdown).join('\n').trim() || null;
  } catch { return null; }
}

/** The kinds of context line that say how the work goes. A line about one person, or between two, is never read for a risk. */
const RULE_KINDS = ['STRATEGY', 'WAY_OF_WORKING', 'RISK', 'NOTE', 'KEY_FACT', 'STAGE_NEEDS', 'COACHING', 'DECISION', 'UNSETTLED'];

/**
 * THE LEAD'S OWN RULES, IN THE LEAD'S OWN WORDS: the brief (what the check-in is for and what it aims at), what the lead asked each check-in
 * to give, and the open context lines that say how the work goes. Each with an id and whether the team may read it. One reading, for the
 * risk writer and for the report's judgement (Msingi round 3, A8: the judgement's moves are read against what the lead is working towards).
 */
export async function theLeadsOwnRules(db: any, ground: { id: string; brief?: string | null; whatACompleteAnswerHolds?: unknown }): Promise<{ id: string; says: string; shared: boolean }[]> {
  const out: { id: string; says: string; shared: boolean }[] = [];
  const brief = String(ground.brief ?? '').replace(/\s+/g, ' ').trim();
  if (brief) out.push({ id: 'brief', says: brief.slice(0, 3000), shared: false });
  const asks = (Array.isArray(ground.whatACompleteAnswerHolds) ? ground.whatACompleteAnswerHolds : []).map((f: any) => String(f?.asks ?? '').trim()).filter(Boolean);
  if (asks.length) out.push({ id: 'asked', says: `What the lead asked each check-in to give: ${asks.join('; ')}.`, shared: true });
  const context: any[] = ((await Promise.resolve(db?.groundContextItem?.findMany?.({ where: { groundId: ground.id, closedAt: null, kind: { in: RULE_KINDS } }, select: { id: true, kind: true, text: true, saidAs: true, audience: true } })).catch(() => [])) ?? []) as any[];
  for (const c of context) {
    const says = String(c.saidAs ?? c.text ?? '').replace(/\s+/g, ' ').trim();
    if (says) out.push({ id: `context:${c.id}`, says, shared: String(c.audience ?? 'EVERYONE') === 'EVERYONE' });
  }
  return out;
}

export interface TheRiskWritersReading {
  content: string;
  today: string;
  itemIds: Set<string>;
  people: Set<string>;
  /** Each rule or lesson's id, and whether the team may read it. */
  rules: Map<string, { shared: boolean }>;
  items: { id: string; fields: any }[];
  /** The open differences the documents show and what the latest report leaves open on no item, by id, so a risk about one is told with it as one. */
  differenceIds?: Set<string>;
  /** The waits and the promises still open, by id, so a risk on the item a wait or a promise is for is told with it as one (retest 14, D-02-R14-08). */
  waitIds?: Set<string>;
  /**
   * What everybody in the check-in may read, and nothing else: the items, what people said, the rules shared with everyone, and what a
   * person in it just said. No brief, no history, no document kept for the lead, no difference worked out from her documents. The team's
   * sentences are written from this alone (THE_TEAM_SENTENCE_PROMPT).
   */
  forTheTeam: string;
  /** The account the lead's sentences are checked against, each item's cut for the team's, and who each person is called in them. */
  account: TheAccount;
  teamCut: (itemId: string) => TheAccount | null;
  who: WhoIsWho;
}

/**
 * A DAY AS PEOPLE READ IT, "Saturday 7 November 2026", in everything the model is handed (Msingi round 7, R7-9). It was handed
 * "due 2026-11-07" and "On 2026-11-04", and Baraka's morning, letter and emails read "due tomorrow, 2026-11-07". A day it is never shown in
 * figures it never copies in figures. A day in this year has no year, as the shared date rule writes it (theYearIfNotThisOne; D-03-R17-04).
 */
const aDayForTheModelIn = (d: string, thisYear: string) => `${aDayInWords(d)}${d.slice(0, 4) === thisYear ? '' : ` ${d.slice(0, 4)}`}`;
const theDaysInWordsIn = (t: string, thisYear: string) => t.replace(/\b\d{4}-\d{2}-\d{2}\b/g, (d) => (isARealDay(d) ? aDayForTheModelIn(d, thisYear) : d));

/**
 * WHAT THE DOCUMENTS KEPT WITH THE CHECK-IN SAY, as the lead may read them (Msingi rounds 5 to 8: the Sokoware letter kept on no item, and
 * Fatuma's sheet filed on the week's spend, were never read beside the items they change). By the account's id and one name; a document
 * taken back is not in the account, so it is not read.
 */
async function whatTheDocumentsSay(db: any, ground: { id: string; initiatorId?: string | null; participants?: any[] }, account: TheAccount, thisYear: string): Promise<{ id: string; says: string }[]> {
  const kept = new Map(account.documents.map((d) => [d.id, d]));
  if (!kept.size) return [];
  const docs: any[] = ((await Promise.resolve(db?.groundDocument?.findMany?.({
    where: { groundId: ground.id, isConversation: false, id: { in: [...kept.keys()] } },
    select: { id: true, participantId: true, visibility: true, holds: true, synthesis: true, content: true },
    orderBy: { createdAt: 'asc' },
  })).catch(() => [])) ?? []) as any[];
  const theLeads = new Set(((ground.participants ?? []) as any[]).filter((p) => p.userId && p.userId === ground.initiatorId).map((p) => String(p.id)));
  return docs
    .filter((d) => kept.has(String(d.id)) && (String(d.visibility ?? '') === 'OPEN' || theLeads.has(String(d.participantId ?? ''))))
    .slice(-20)
    .map((d) => {
      const holds = (d.holds && typeof d.holds === 'object' ? d.holds : {}) as Record<string, any>;
      const dates = (Array.isArray(holds.dates) ? holds.dates : []).map((x: any) => `${String(x?.what ?? '').trim()} ${String(x?.when ?? '').trim()}`.trim()).filter(Boolean);
      const body = withoutBankDetails(cleanText(String(d.synthesis ?? '').trim() || String(d.content ?? ''))).replace(/\s+/g, ' ').trim().slice(0, 2_500);
      return { id: String(d.id), says: theDaysInWordsIn(`[${d.id}] ${kept.get(String(d.id))!.name}${dates.length ? `. Its dates: ${dates.join('; ')}` : ''}.${body ? ` It says: ${body}` : ''}`, thisYear) };
    });
}

/** Everything the model is given, read from the record, and what the code checks its answer against. Null where the check-in is not found. */
export async function whatTheRiskWriterReads(doors: TheRiskWritersDoors, groundId: string, now: Date, heard?: WhatJustCameIn | null): Promise<TheRiskWritersReading | null> {
  const db = doors.prisma;
  const ground: any = await Promise.resolve(db?.ground?.findUnique?.({
    where: { id: groundId },
    select: { id: true, label: true, organizationId: true, initiatorId: true, brief: true, whatACompleteAnswerHolds: true, whoSeesTargets: true, participants: { select: { id: true, userId: true, nameGiven: true, leftAt: true, managingOnly: true, user: { select: { firstName: true } } } } },
  })).catch(() => null);
  if (!ground) return null;
  const account = await theAccountOf(db, groundId, now);
  /*
   * EVERY ITEM IS READ, DONE ONES TOO (Msingi round 9, R9-4). A stage is a reading of somebody's words, so "Done" is somebody's word that it
   * is done, and the account says so (`stands`). Whether a done item still carries a risk is the model's to judge from the record.
   */
  const read = account.items.slice(-150);
  const zone = (await theOrganisationsZone(db, ground.organizationId).catch(() => null)) ?? THE_PRODUCTS_OWN_ZONE;
  const today = theDayIn(now, zone);
  const thisYear = today.slice(0, 4);
  const aDay = (d: Date | null | undefined) => (d ? aDayForTheModelIn(theDayIn(new Date(d), zone), thisYear) : null);
  const theDaysInWords = (t: string) => theDaysInWordsIn(t, thisYear);
  const people = ((ground.participants ?? []) as any[]).filter((p) => !p.leftAt);
  const nameOf = (pid: string | null) => firstName(people.find((p) => p.id === pid)) ?? 'somebody';
  const leadsPlace = people.find((p) => p.userId === ground.initiatorId)?.id ?? null;
  const who = (pid: string | null | undefined) => (pid ? `[${pid}] ${nameOf(pid)}` : null);
  const theirRules = await theLeadsOwnRules(db, ground);
  const history = await (doors.history ? doors.history(ground.organizationId, ground.initiatorId) : theHistoryAsTheLeadReadsIt(db, ground.organizationId, ground.initiatorId)).catch(() => null);
  const differences = (await theDifferencesOf(db, groundId).catch(() => [])).filter(stillOpen);
  /* The latest report's differences, each with the id the board serves it with, so a risk says which are its own (Q7). */
  const leftOpen = whatTheReportLeavesOpenOnNoItem(await Promise.resolve(db?.report?.findUnique?.({ where: { groundId }, select: { divergences: true } })).catch(() => null));
  /* Where each target stands now and what each promise came to, from the one builder every writer reads (where-each-thing-stands-now.ts;
     fix plan 13, Q1, D-02-R13-01). */
  const standsNow = await whereEachThingStandsNow(db, groundId);
  /* What people in the check-in passed to each other through Groundwork, the lead's decisions among them (R11-13), from the one owner
     (whatWasPassedOnInTheCheckIn), for the lead's reading only: never in the team's. */
  const sent = await whatWasPassedOnInTheCheckIn(db, ground);
  const documents = await whatTheDocumentsSay(db, ground, account, thisYear);

  /*
   * A PATTERN THAT HOLDS WORK UP IS A RISK (channels month, run 12, R12-18). Juma's estate gate was locked in Bamburi and twice in Mtwapa, and
   * held up his routes each time, and the lead's morning never said it: the writer read each item alone, never the patterns kept across the
   * items (the-patterns-in-an-offices-items.ts) nor what people sent while no check-in was running. It reads both now, for the lead alone,
   * and the risk is kept on the item, one risk to an item, so a repeat rewrites that risk and the morning reads it as it reads every risk.
   */
  const names = new Map(people.map((p) => [String(p.id), nameOf(p.id)]));
  const said = (s: ASentenceKept) => theFactsFilledIn(s, account, names);
  const patternsKept = [...new Map(read.flatMap((i) => i.patterns).map((p) => [said(p.title), `- ${said(p.title)} ${said(p.says)} The items that show it: ${p.items.map((id) => { const x = read.find((y) => y.id === id); return x ? `[${x.id}] ${x.name}` : null; }).filter(Boolean).join(', ')}.`])).values()];
  const sentOutside: string[] = [];
  for (const p of people.filter((x) => x.userId)) {
    const person: any = await Promise.resolve(db?.person?.findFirst?.({ where: { organizationId: ground.organizationId, linkedUserId: p.userId }, select: { id: true } })).catch(() => null);
    const said = person?.id ? await whatYouSentThatNoCheckInHeld(db, ground.organizationId, person.id, ground.initiatorId ?? '-').catch(() => null) : null;
    if (said) sentOutside.push(`From [${p.id}] ${nameOf(p.id)} ("you" here is ${nameOf(p.id)}):`, theDaysInWords(said));
  }

  /*
   * WHAT TO COACH EACH PERSON TOWARDS, FOR THE LEAD ALONE (R12-19): the coaching the model wrote from each person's record, the same line the
   * lead's board and Ask read (whatToCoachThemTowards), so the morning, which reads this store, can carry it. Never in the team's reading.
   */
  const coachingLines: string[] = [];
  if (await thePersonJudgementsAreOn(db, ground.organizationId)) {
    for (const p of people.filter((x) => x.userId !== ground.initiatorId && !x.managingOnly)) {
      const stored = await readThePersonsRecord(db, p.id, THE_LEAD);
      const line = stored && stored.groundId === groundId ? whatToCoachThemTowards(stored, nameOf(p.id), String(ground.label ?? 'this check-in')) : null;
      if (line) coachingLines.push(`- [${p.id}] ${nameOf(p.id)}: ${line}`);
    }
  }

  const rules = new Map<string, { shared: boolean }>(theirRules.map((r) => [r.id, { shared: r.shared }]));
  const ruleLines = theirRules.map((r) => `[${r.id}] ${r.says}`);
  if (history) rules.set('history', { shared: false });

  /* The next check-in's day from the schedule, the rows the board reads (fix plan 17, W4), given as a fact. */
  const nextOpens = await whenTheTeamsNextCheckInOpens(db, groundId, now);
  const opening = [
    `TODAY: ${today}, ${aDayInWords(today)} ${thisYear}.`,
    `THE CHECK-IN: ${ground.label}.`,
    nextOpens ? `THE NEXT CHECK-IN OPENS ON: ${aDay(nextOpens)}.` : 'THE NEXT CHECK-IN: none is scheduled.',
  ];
  const thePeople = [
    'THE PEOPLE IN THE CHECK-IN:',
    ...(leadsPlace ? [`[${leadsPlace}] ${nameOf(leadsPlace)}, who runs it`] : []),
    ...people.filter((p) => p.userId !== ground.initiatorId && !p.managingOnly).map((p) => `[${p.id}] ${nameOf(p.id)}`),
  ];
  const everybodyMay = (t: any) => targetsFor([t as any], null, ground.whoSeesTargets === 'EVERYBODY' ? 'everybody' : 'their own').shown.length > 0;
  const targetsNow = (mayBeRead?: (t: any) => boolean) => whereEachTargetStandsSaid(standsNow.targets, (t) => t, (pid) => (pid ? `[${pid}] ${nameOf(pid)}` : null), mayBeRead);
  const promisesNow = whatEachPromiseCameToSaid(standsNow.promises.filter((c) => people.some((p) => p.id === c.participantId)), (pid) => who(pid)!, (d) => aDay(d)!);
  const justSaid = heard?.words?.trim() ? ['', `JUST SAID IN A CHECK-IN, on ${aDay(heard.on)}, by ${heard.participantId ? `[${heard.participantId}] ${nameOf(heard.participantId)}` : 'somebody'}: ${theDaysInWords(heard.words.replace(/\s+/g, ' ').trim())}`] : [];
  const content = [
    ...opening,
    '',
    'THE LEAD\'S OWN RULES, in the lead\'s own words:',
    ...(ruleLines.length ? ruleLines : ['None written down.']),
    '',
    'THE ORGANISATION\'S HISTORY, with its lessons and rules agreed, as id [history]:',
    history ? history.slice(0, 12_000) : 'None kept.',
    '',
    ...thePeople,
    '',
    'THE CHECK-IN\'S RECORD, its items, done ones too, and what people said, oldest first:',
    theAccountAsAWriterReadsIt(account, read, { day: aDay, who, inWords: theDaysInWords, forTheLead: true, also: (i) => { const r = theRiskKeptOn(i.record.fields); return r ? { itsRiskWasKeptWithTheLatestUsefulDay: aDay(new Date(`${r.actBy}T12:00:00Z`)), ...(r.inShort ? { whatItsRiskSaidWasAtStake: theDaysInWords(r.inShort) } : {}) } : {}; } }),
    ...[targetsNow(), promisesNow].filter((x): x is string => !!x).flatMap((x) => ['', x]),
    ...(sent.length ? ['', 'WHAT PEOPLE IN THE CHECK-IN TOLD EACH OTHER THROUGH GROUNDWORK, oldest first, each with the day it went. Each is something its sender said in this check-in, and what the lead sent is the lead\'s own decision or instruction:', ...sent.map((s) => `- On ${aDay(s.on)}, ${who(s.byParticipantId)} told ${who(s.toParticipantId)}: ${theDaysInWords(s.words)}`)] : []),
    ...(documents.length ? ['', 'WHAT THE DOCUMENTS KEPT WITH THE CHECK-IN SAY, for the lead alone, each with its id (the id its item\'s files give, where it is filed on one):', ...documents.map((d) => `- ${d.says}`)] : []),
    ...(differences.length ? ['', 'WHAT THE DOCUMENTS DO NOT AGREE ON, worked out line by line with code, still open, each with its id:', ...differences.map((d) => `- [${d.id}] ${theDaysInWords(theDifferenceSaid(d).title)}`)] : []),
    ...(leftOpen.length ? ['', 'WHAT THE LATEST REPORT LEAVES OPEN ON NO ITEM, each with its id (the report calls people Participant A, B and so on, and the lead "the initiator"):', ...leftOpen.map((o) => `- [${o.id}] ${theDaysInWords(o.says)}`)] : []),
    ...(patternsKept.length ? ['', 'WHAT KEEPS HAPPENING ACROSS THE ITEMS, each with the items that show it:', ...patternsKept] : []),
    ...(sentOutside.length ? ['', 'WHAT PEOPLE IN THE CHECK-IN SENT WHILE NO CHECK-IN OF THEIRS WAS RUNNING, each with its day:', ...sentOutside] : []),
    ...(coachingLines.length ? ['', 'WHAT TO COACH EACH PERSON TOWARDS, for the lead alone, from their record:', ...coachingLines] : []),
    ...justSaid,
  ].join('\n');
  /* WHAT THE TEAM'S SENTENCES ARE WRITTEN FROM: each item as the person whose record it is reads it (the one cut), the shared rules, and what
     a person in the check-in other than the lead just said. An item that is nobody's or the lead's is read by no one in the team. */
  const cuts = new Map<string, TheAccount>();
  const theirCut = (pid: string) => cuts.get(pid) ?? cuts.set(pid, theAccountForThisReader(account, { participantId: pid, runsIt: false })).get(pid)!;
  const teamCut = (itemId: string): TheAccount | null => { const w = read.find((i) => i.id === itemId)?.whose; return w && w !== leadsPlace ? theirCut(w) : null; };
  const asTheirs = read.flatMap((i) => teamCut(i.id)?.items.filter((x) => x.id === i.id) ?? []);
  const sharedRules = theirRules.filter((r) => r.shared).map((r) => `[${r.id}] ${r.says}`);
  const forTheTeam = [
    ...opening,
    '',
    'THE LEAD\'S RULES SHARED WITH EVERYONE IN THE CHECK-IN:',
    ...(sharedRules.length ? sharedRules : ['None.']),
    '',
    ...thePeople,
    '',
    'THE CHECK-IN\'S RECORD, each item as the person whose work it is reads it, and what people said, oldest first:',
    theAccountAsAWriterReadsIt(account, asTheirs, { day: aDay, who, inWords: theDaysInWords, forTheLead: false }),
    ...[targetsNow(everybodyMay)].filter((x): x is string => !!x).flatMap((x) => ['', x]),
    ...(heard?.participantId && heard.participantId !== leadsPlace ? justSaid : []),
  ].join('\n');
  return {
    content, forTheTeam, today, account, teamCut,
    who: names,
    itemIds: new Set(read.map((i) => i.id)),
    people: new Set(people.filter((p) => p.userId !== ground.initiatorId).map((p) => String(p.id))),
    rules,
    items: read.map((i) => ({ id: i.id, fields: i.record.fields })),
    differenceIds: new Set([...differences.map((d) => String(d.id ?? '')), ...leftOpen.map((o) => o.id)].filter(Boolean)),
    waitIds: new Set([...account.waits.map((w) => w.id), ...standsNow.promises.filter((c) => c.status === 'UNKNOWN').map((c) => String(c.id))]),
  };
}

/** Only what holds: an item that was read, a real day, a real figure in its own currency, a rule that was given, and somebody in the check-in. One for each item. */
export function onlyTheRisksThatHold(
  offered: { item?: string; says_to_the_lead?: unknown; in_short?: string; in_short_day?: string; in_short_once_passed?: string; latest_useful_date?: string; cost?: { amount?: number; currency?: string; per?: string } | null; rests_on?: string; rests_on_says_to_the_lead?: string; who_acts?: string; from_what_was_just_said?: boolean; differences?: string[]; waits?: string[]; also_items?: string[]; day_moved_by?: string }[] | null | undefined,
  reading: Pick<TheRiskWritersReading, 'itemIds' | 'people' | 'rules' | 'differenceIds' | 'waitIds'> & Partial<Pick<TheRiskWritersReading, 'items' | 'account'>>,
  now: Date,
  heard?: WhatJustCameIn | null,
  /** The team's sentences, from the second reading (theTeamsSentences). Absent, every risk is the lead's alone. */
  forTheTeam?: { item?: string; says_to_the_team?: unknown; rests_on_says_to_the_team?: string }[] | null,
): Map<string, ARiskKept> {
  const out = new Map<string, ARiskKept>();
  const teams = new Map<string, { says: ASaid[]; restsOn: string }>();
  for (const t of forTheTeam ?? []) {
    const item = String(t?.item ?? '').trim();
    const says = theSentencesGiven(t?.says_to_the_team, reading.account);
    if (item && says && !teams.has(item)) teams.set(item, { says, restsOn: sentence(t?.rests_on_says_to_the_team) });
  }
  for (const o of offered ?? []) {
    const item = String(o?.item ?? '').trim();
    const team = teams.get(item);
    const toTheLead = theSentencesGiven(o?.says_to_the_lead, reading.account);
    const says: ToTheLeadAndToTheTeam | null = toTheLead ? { toTheLead, toTheTeam: team?.says || null } : null;
    /*
     * A RISK KEEPS THE DAY IT WAS FIRST GIVEN (Msingi round 9, R9-14). The Nakuru cold room's latest useful day was Wednesday 11 November,
     * then Thursday 12, Friday 13 and Saturday 14: each rewrite was read against a new today and gave today, so the day never passed and
     * "was ..., so it needs acting on now" was never said. The day kept with the risk is its one source; only a new thing on the record,
     * which the model names in day_moved_by, moves it.
     */
    const keptDay = theRiskKeptOn(reading.items?.find((i) => i.id === item)?.fields)?.actBy ?? null;
    const actBy = keptDay && !String(o?.day_moved_by ?? '').trim() ? keptDay : String(o?.latest_useful_date ?? '').trim();
    /* One thing, one risk: an item another risk already says it is on has no second one (alsoOn). */
    const alsoOn = [...new Set((Array.isArray(o?.also_items) ? o.also_items : []).map((x: unknown) => String(x ?? '').trim().replace(/^\[|\]$/g, '')))].filter((x) => x !== item && reading.itemIds.has(x));
    const told = (id: string) => out.has(id) || [...out.values()].some((r) => r.alsoOn.includes(id));
    if (!reading.itemIds.has(item) || !says || !isARealDay(actBy) || told(item) || alsoOn.some(told)) continue;
    const restsOnId = String(o?.rests_on ?? '').trim();
    const rule = reading.rules.get(restsOnId);
    const leadsRule = rule ? sentence(o?.rests_on_says_to_the_lead) : '';
    /* The team's sentence of a rule only for a rule shared with everyone: the second reading was never shown any other. */
    const restsOn: ToTheLeadAndToTheTeam | null = leadsRule ? { toTheLead: leadsRule, toTheTeam: rule?.shared && team?.restsOn ? team.restsOn : null } : null;
    const acts = String(o?.who_acts ?? '').trim();
    const cost = aCost(o?.cost);
    const ids = (xs: unknown) => [...new Set((Array.isArray(xs) ? xs : []).map((w: unknown) => String(w ?? '').trim().replace(/^\[|\]$/g, '')))];
    out.set(item, {
      key: aKey(item), says, actBy,
      inShort: sentence(o?.in_short) || null,
      inShortOncePassed: sentence(o?.in_short_once_passed) ? { day: isARealDay(String(o?.in_short_day ?? '')) ? String(o?.in_short_day) : actBy, says: sentence(o?.in_short_once_passed) } : null,
      cost,
      restsOn,
      restsOnShared: restsOn ? !!rule?.shared && !!restsOn.toTheTeam : true,
      actsParticipantId: reading.people.has(acts) ? acts : null,
      ...(acts === 'nobody' ? { actsLabel: '' } : {}),
      cameFrom: o?.from_what_was_just_said === true && heard?.words?.trim() ? heard.on.toISOString() : null,
      aboutDifferences: ids(o?.differences).filter((d) => reading.differenceIds?.has(d)),
      /* And every wait the record ties to the items it is on (recording 14, F4.E4): Tunde's wait for the spare parts IDEC was said again below
         its own risk when the writer did not name it. */
      aboutWaits: [...new Set([...ids(o?.waits).filter((w) => reading.waitIds?.has(w)), ...(reading.account?.waits ?? []).filter((w) => !!w.workItemId && (w.workItemId === item || alsoOn.includes(w.workItemId))).map((w) => w.id)])],
      alsoOn,
      writtenOn: now.toISOString(), writtenWith: RISK_WRITER_VERSION,
    });
  }
  return out;
}

/**
 * THE SECOND READING: the team's sentence for each risk the lead's reading found, written from `forTheTeam` and each risk's item, day,
 * who acts and shared rule, never its sentences to the lead. Null where the model gave nothing: every risk is then the lead's alone.
 */
export async function theTeamsSentences(
  doors: Pick<TheRiskWritersDoors, 'anthropic'>,
  reading: Pick<TheRiskWritersReading, 'forTheTeam' | 'rules' | 'today' | 'teamCut' | 'who'>,
  risks: Map<string, ARiskKept>,
  /** The id of the rule each risk rests on, as the lead's reading gave it; only a rule shared with everyone is named. */
  restsOnIdOf: Map<string, string> = new Map(),
): Promise<{ item?: string; says_to_the_team?: unknown; rests_on_says_to_the_team?: string }[] | null> {
  if (!doors.anthropic?.extract || !risks.size) return null;
  const found = [...risks.entries()].filter(([item]) => reading.teamCut(item)).map(([item, r]) => {
    const who = r.actsParticipantId ? `[${r.actsParticipantId}] should act` : r.actsLabel === '' ? 'nobody is named yet to act' : 'the lead should act';
    const ruleId = restsOnIdOf.get(item) ?? '';
    const rule = ruleId && reading.rules.get(ruleId)?.shared ? `; it rests on the shared rule [${ruleId}]` : '';
    return `- on [${item}]: the latest useful day to act is ${aDayForTheModelIn(r.actBy, reading.today.slice(0, 4))}; ${who}${rule}.`;
  });
  if (!found.length) return null;
  const answer = await doors.anthropic!.extract<{ risks?: any[] }>(THE_TEAM_SENTENCE_PROMPT, [{ role: 'user', content: [reading.forTheTeam, '', 'THE RISKS FOUND, each on one item:', ...found].join('\n') }], THE_TEAM_SENTENCE_SCHEMA);
  const first = answer && Array.isArray(answer.risks) ? answer.risks : null;
  const key = (t: any) => String(t?.item ?? '').trim();
  const offered = first?.filter((t) => reading.teamCut(key(t))) ?? null;
  if (offered) await theCheckLogged('The team\'s risk sentences', offered.map((t) => ({ cut: reading.teamCut(key(t)), sentences: theSentencesGiven(t?.says_to_the_team) ?? [] })), doors.anthropic!, reading.who);
  return offered;
}

/**
 * WRITE THE RISKS FOR ONE CHECK-IN: the model reads, the code checks, and each item read keeps its risk under `_risk`, or loses the one it
 * had. Best effort: where the model gives nothing, what was kept stays as it was. Returns how many risks are kept now, or null.
 */
export async function writeTheRisks(doors: TheRiskWritersDoors, groundId: string, now: Date = new Date(), heard?: WhatJustCameIn | null, only?: ReadonlySet<string> | null): Promise<number | null> {
  const db = doors.prisma;
  if (!doors.anthropic?.extract) return null;
  try {
    const reading = await whatTheRiskWriterReads(doors, groundId, now, heard);
    if (!reading) return null;
    const answer = reading.itemIds.size ? await doors.anthropic!.extract<{ risks?: any[] }>(THE_RISK_WRITER_PROMPT, [{ role: 'user', content: reading.content }], THE_RISK_WRITER_SCHEMA) : { risks: [] };
    const risks = answer && Array.isArray(answer.risks) ? answer.risks : null;
    if (!risks) return null;
    await theCheckLogged('The risk writer', [{ cut: reading.account, sentences: risks.flatMap((o: any) => theSentencesGiven(o?.says_to_the_lead) ?? []) }], doors.anthropic!, reading.who);
    const forTheLead = onlyTheRisksThatHold(risks, reading, now, heard);
    const restsOnIdOf = new Map<string, string>(risks.map((o: any) => [String(o?.item ?? '').trim(), String(o?.rests_on ?? '').trim()] as [string, string]));
    const forTheTeam = forTheLead.size ? await theTeamsSentences(doors, reading, forTheLead, restsOnIdOf).catch(() => null) : null;
    const held = onlyTheRisksThatHold(risks, reading, now, heard, forTheTeam);
    /* Every item of the check-in keeps the risk read now, or none; where only some items moved, only theirs is written (the record changed). */
    const all: any[] = ((await Promise.resolve(db.workItem.findMany({ where: { groundId, ...(only ? { id: { in: [...only] } } : {}) }, select: { id: true, stage: true, fields: true } })).catch(() => [])) ?? []) as any[];
    for (const i of all) {
      const before = theRiskKeptOn(i.fields);
      const risk = held.get(String(i.id)) ?? null;
      /* Something had come in since it was last read, and this read has weighed it: kept as read now, and written on its first day where it says the same. */
      if (before && !itStillStands(i, before, reading.account)) {
        const same = !!risk && before.key === risk.key && JSON.stringify(before.says) === JSON.stringify(risk.says);
        await keepOnTheItem(db, i.id, RISK_KEPT, risk && { ...risk, ...(same ? { writtenOn: before.writtenOn, readOn: now.toISOString() } : {}) }, i.fields);
        continue;
      }
      if (!before && !risk) continue;
      if (before && risk && before.key === risk.key && before.actBy === risk.actBy && JSON.stringify(before.says) === JSON.stringify(risk.says) && JSON.stringify(before.cost) === JSON.stringify(risk.cost) && JSON.stringify(before.restsOn) === JSON.stringify(risk.restsOn) && before.actsParticipantId === risk.actsParticipantId && before.actsLabel === risk.actsLabel && before.cameFrom === risk.cameFrom && JSON.stringify(before.aboutDifferences) === JSON.stringify(risk.aboutDifferences) && JSON.stringify(before.aboutWaits) === JSON.stringify(risk.aboutWaits) && JSON.stringify(before.alsoOn) === JSON.stringify(risk.alsoOn)) continue;
      await keepOnTheItem(db, i.id, RISK_KEPT, risk, i.fields);
    }
    logger.log(`Kept ${held.size} risk(s) on the items of ${groundId}, read against ${reading.today}.`);
    return held.size;
  } catch (err: any) {
    logger.warn(`Writing the risks for ${groundId} failed: ${err?.message}`);
    return null;
  }
}

/* ------------------------------------------------------------------------------------------------------------------ when it runs */

const running = new Map<string, Promise<unknown>>();
/** The longest a model call may take, for the engine of the write under way on each check-in. */
const theLongestCallOf = new Map<string, number | undefined>();
const waiting = new Map<string, { heard: WhatJustCameIn | null; everything: boolean; theStoryToo: boolean }>();

/**
 * THE ONE FOLLOWER OF "THE RECORD CHANGED" (one-source plan, step 3; account/the-record-changed.ts). Run by the event alone, one run at a time
 * for a check-in; changes that come in before a run starts, or while one runs, are read together by the next. A run starts once the
 * check-in's documents still being read are read (R11-18), then, in order: the waits the record has ended (F2.3: a risk never rests on a wait
 * the record has ended); each person's record, which writes nothing when nothing moved; the patterns across an office's items, and the
 * risks of the items whose fingerprint moved, or
 * of every item where words were heard (a probe's finding, a correction of a risk's own sentence) or what they rest on outside the record
 * changed; and the story, where its fingerprint moved or a write of everything that is not Groundwork's own reading asked for it. Never throws.
 */
export function afterTheRecordChanged(doors: TheRiskWritersDoors, groundId: string, heard?: WhatJustCameIn | null, everything = false, theStoryToo = everything): Promise<number | null> {
  if (!groundId) return Promise.resolve(null);
  /* What code alone writes from the record (the running week, each person's record) is written for this change at once, never behind the
     model writes of a run, which take minutes (recording 14, F2.3), nor behind this run's own read of the waits: Kevin's person block said his
     wait was still open twelve minutes after it was cleared (retest 29, D-02-R29-09). Written again in the run, once the waits are read. */
  const theCodeOnlyWrites = () => Promise.all([doors.first?.(groundId), rebuildThePersonsRecords(doors.prisma, groundId)].map((w) => Promise.resolve(w).catch(() => null)));
  void theCodeOnlyWrites();
  const queued = waiting.has(groundId);
  /* What was heard is kept for the next run; two things heard before it runs are read together. */
  const before = waiting.get(groundId) ?? { heard: null, everything: false, theStoryToo: false };
  waiting.set(groundId, {
    heard: heard?.words?.trim() ? (before.heard ? { participantId: heard.participantId, words: `${before.heard.words} ${heard.words}`, on: heard.on } : heard) : before.heard,
    everything: before.everything || everything,
    theStoryToo: before.theStoryToo || theStoryToo,
  });
  if (queued) return (running.get(groundId) ?? Promise.resolve(null)) as Promise<number | null>;
  const prior = running.get(groundId) ?? Promise.resolve();
  const engine = { ...doors, anthropic: doors.anthropic ?? theEngine };
  const next = prior.catch(() => undefined).then(() => whenTheDocumentsBeingReadAreDone(groundId)).then(async () => {
    const said = waiting.get(groundId) ?? { heard: null, everything: false, theStoryToo: false };
    waiting.delete(groundId);
    const prints = () => theFingerprintsOf(doors.prisma, groundId).catch(() => null);
    const kept = await theFingerprintsKept(doors.prisma, groundId);
    let now = await prints();
    /* The waits are read again only where something moved since the story was written, or words were heard: an hour with nothing new asks nothing. */
    if (said.heard || said.everything || !now || now.story !== kept?.story) {
      await clearTheWaitsTheRecordEnds(doors.prisma, engine.anthropic as any, null, groundId).catch(() => null);
      /* And the day a wait began, where the words it was raised in were put right since (retest 34, D-20-R33-01). */
      await theDaysTheWaitsBeganPutRight(doors.prisma, engine.anthropic as any, groundId).catch(() => 0);
      now = await prints();
    }
    /* After the waits are read and before the risks, so What needs you never keeps an ended wait (recordings 10 and 13). */
    await theCodeOnlyWrites();
    /*
     * AND THE STORY, ONCE THE WAITS ARE READ, NEVER BEHIND THE PATTERNS AND THE RISKS (fix round 31, B: D-17-R31-02, D-02-R31-03). The report
     * reads neither, but its write was started only once both were read again, which took ten to thirty minutes on the 20-day bed: Omari's
     * "14,200, not 12,400" reached Ask and the items at once, and the judgement and Today still said 12,400 when the run ended. The story
     * is started here (its door never waits for the model's write); a write the record moved past stops at its next step.
     */
    /* A write of everything writes the story too (retest 33, D-02-R31-02, D-02-R31-03, D-20-R33-01): asked for after a change to how the
       story is written, it skipped every report whose record had not moved, so the D2U2 report kept the network picture and the shared
       picture the old code wrote, and the run that "wrote all 75 reports again" wrote 13. A history kept by Ask is read by the risks,
       not the story, so it asks for everything but the story. */
    if (doors.story && now && (said.theStoryToo || now.story !== kept?.story)) await doors.story(groundId, said.theStoryToo).catch(() => null);
    const moved = now && !said.heard && !said.everything ? new Set(Object.keys(now.items).filter((id) => now.items[id] !== kept?.items?.[id])) : null;
    /* The patterns across an office's items rest on the same items, so they are read again when an item moved, before the risks, which read them. */
    if (!moved || moved.size) await readThePatternsInAnOfficesItems({ prisma: doors.prisma, anthropic: engine.anthropic as any }, groundId).catch(() => null);
    const risks = !moved || moved.size ? await writeTheRisks(engine, groundId, new Date(), said.heard, moved) : null;
    if (now && (risks !== null || moved?.size === 0)) await keepTheFingerprints(doors.prisma, groundId, { items: now.items });
    return risks;
  }).catch(() => null).finally(() => { if (running.get(groundId) === next) running.delete(groundId); });
  running.set(groundId, next);
  theLongestCallOf.set(groundId, (engine.anthropic as { theLongestCall?: number } | null | undefined)?.theLongestCall);
  return next as Promise<number | null>;
}

/** Whether a write of this check-in's risks is under way now: a sender that runs again soon sends from what is kept once it is done. */
export const aRiskWriteIsUnderWay = (groundId: string): boolean => running.has(groundId);
/** The write under way, waited for at most the longest a model call may take: only for a sender run by an event, never by the clock. */
export async function whenTheRiskWriteUnderWayIsDone(groundId: string): Promise<void> {
  const cap = theLongestCallOf.get(groundId) ?? 0;
  let timer: ReturnType<typeof setTimeout> | undefined;
  if (running.has(groundId) && cap > 0) await Promise.race([running.get(groundId)!.catch(() => undefined), new Promise<void>((go) => { timer = setTimeout(go, cap); })]);
  clearTimeout(timer);
}

/**
 * A PROBE'S FINDING ABOUT A RISK (Halden round 3, group 12). What somebody says in their own check-in while a risk on their own work is in
 * front of them is written through the one entry point, with their words, so the writer reads it against the record and the lead hears what
 * changed through the risk's one store and its same-day message. Fire and forget: the check-in never waits for it.
 */
export function aProbesFindingIsWritten(groundId: string, participantId: string | null, words: string, on: Date = new Date()): void {
  if (!groundId || !String(words ?? '').trim()) return;
  void theRecordChanged(groundId, { participantId, words: withoutBankDetails(String(words)), on });
}

/*
 * THE ENGINE, FOR A CHANGE THAT COMES FROM A PART WITHOUT ONE. The board listener, which reads the items with the model, hands its engine
 * over when it starts; the memory writer, which builds the history with code alone, then asks for a run once history.md is written.
 */
let theEngine: TheRiskWritersDoors['anthropic'] = null;
export function theRiskWriterReadsWith(engine: TheRiskWritersDoors['anthropic']): void {
  if (engine?.extract) theEngine = engine;
}

/** The history changed (history.md was built again): every running check-in of the organisation that keeps items is read again. */
export async function afterTheHistoryChanged(prisma: any, organizationId: string): Promise<void> {
  if (!theEngine || !organizationId) return;
  const grounds: any[] = ((await Promise.resolve(prisma?.ground?.findMany?.({ where: { organizationId, closedAt: null, workItems: { some: {} } }, select: { id: true } })).catch(() => [])) ?? []) as any[];
  for (const g of grounds) void theRecordChanged(g.id, null, { everything: true, derived: true });
}

/** Once each morning, before the morning summary: every check-in that is running and keeps items. Returns how many check-ins were read. */
export async function writeTheRisksEachMorning(doors: TheRiskWritersDoors, now: Date = new Date()): Promise<number> {
  const grounds: any[] = ((await Promise.resolve(doors.prisma?.ground?.findMany?.({
    where: { closedAt: null, workItems: { some: {} } },
    select: { id: true },
  })).catch(() => [])) ?? []) as any[];
  let n = 0;
  for (const g of grounds) {
    if ((await writeTheRisks(doors, g.id, now)) !== null) n += 1;
  }
  return n;
}

/** The days between two YYYY-MM-DD days. */
export const daysBetween = (a: string, b: string) => Math.round((new Date(`${b}T12:00:00Z`).getTime() - new Date(`${a}T12:00:00Z`).getTime()) / DAY);

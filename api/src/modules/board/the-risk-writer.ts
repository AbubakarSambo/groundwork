import { createHash } from 'crypto';
import { Logger } from '@nestjs/common';
import { PLAIN_WORDS } from '../conversation/plain-words';
import { KINDS_THAT_ARE_NOT_WORK } from './the-kind-of-work';
import { targetsFor, UNLESS_SOMEBODY_SAYS } from './whose-number-is-whose-business';
import { theOrganisationsZone, THE_PRODUCTS_OWN_ZONE } from '../../common/the-organisations-own-day';
import { theDifferencesOf } from '../alignment/the-reconciliation-runs';
import { stillOpen, theDifferenceSaid } from '../alignment/a-statement-and-a-cash-book-are-reconciled';
import { withoutBankDetails } from '../documents/bank-details-are-never-kept';
import { currencyIn, anAmountAsDocumentsWriteIt, type AMoney } from '../principal-work/the-money';
import { theyMayReadThisRecord, theyMayReadThisName, theCheckInsWallFor, whoseRecordItIs } from './who-may-read-a-record';
import { mayReadTheLine, EVERYBODY } from '../conversation/who-may-read-a-line';
import { anItemWithItsHistory, whereItStands, whenALineWasSaid } from '../reports/an-item-and-its-history';
import { cleanText } from '../reports/what-the-record-actually-holds';
import { theStagesKept } from './a-deals-stages-are-kept';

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
export const RISK_WRITER_VERSION = 'the-risk-writer.ts, group 11, round 10 R9-4 (a stage that reads done is read against the record like any other)';

export type ACostPer = 'day' | 'year' | 'once';

/**
 * ONE THING SAID TWICE, BY THE MODEL: ONCE TO THE LEAD AND ONCE TO THE TEAM (Msingi round 2; "if you asks"). Each reader once read the same
 * sentence with "the lead" swapped for "you" or her name by code, which broke the grammar ("if the lead asks" read "if you asks") and was a word
 * swap where the model should write (rule 4). Now the model writes both: to the lead as "you", and to the team about "the lead". Nothing in
 * code rewrites either. Neither names anybody, so a risk is still stored without names.
 */
export interface ToTheLeadAndToTheTeam {
  toTheLead: string;
  /** Null for a risk kept before the model wrote both: it was written for the lead, so only the lead reads it until the writer runs again. */
  toTheTeam: string | null;
}

export interface ARiskKept {
  /** Stable for one item and one latest useful date, so the same risk is told once however its words are written again. */
  key: string;
  /**
   * What the risk is, one or two full sentences, naming nobody: to the lead as "you", and to the team about "the lead". The team's sentence is
   * written from the item's own facts on record only (no rule, no earlier incident, nothing from her brief or the history), and it is the one
   * sentence about the risk a person in the check-in reads.
   */
  says: ToTheLeadAndToTheTeam;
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
  /**
   * When the model wrote it from what was just said or sent (an email, a person's words), that thing's time, so the message that brought it
   * tells its own risk and never another item's (Msingi round 5: the Ledgerline invoice was told the Kisumu count's passed day). Null otherwise.
   */
  cameFrom: string | null;
  /**
   * The difference the documents do not agree on that it comes from, where it comes from one (Msingi round 7, the forklift line), so every
   * reader that says the risks and the differences together says the two as one. Null otherwise.
   */
  aboutDifference: string | null;
  /**
   * The waits on record it is about, by id, where the model read that a wait is on this item (round 8 review: the Mombasa scanners were said
   * three times on Today, as the risk on the item and as two waits for the same scanners). Every reader that says the risks and the waits
   * together says the item's risk and its waits as one. Empty otherwise.
   */
  aboutWaits: string[];
  writtenOn: string;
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
- the check-in's items, done ones too, each with its id, its stage and the stage before it, its owner, the day it is due, its details as they were said, such as an ETA, an expiry, a cost per day, an amount at stake, who sent it and who it is addressed to, the words it came from with who said them and when, and what is filed on it;
- what the people in the check-in said, oldest first, each line with who said it and the day they said it;
- the lead's own rules, in the lead's own words, from the brief and the check-in's context, each with an id;
- the lessons and rules from the organisation's history, where there is one;
- the documents kept with the check-in, such as a spend sheet, a letter or an invoice kept for the lead, each with the items it is filed on, what it holds and its dates;
- what the documents do not agree on, worked out line by line, still open, each with an id;
- what people in the check-in are still waiting on, each with an id;
- what was just said in a check-in, where something was.

What people said is the record. An item's stage is only a reading of their words, written down when their words were read, and it may lag behind what they said since. So read each item against what was said about it after it was written down. When somebody said a thing is done, live, moved or changed, read the risk from what they said: a thing somebody said is done, with nothing filed to show it, is said and not yet proven, and it is never missed or late; a day somebody moved (a delivery moved to a later week) replaces the day it had before; and an item whose risk is over by what was said has none.

A stage that reads done is only somebody's word that it is done. Where a thing rests on that one person's word, and a day, money or somebody else's work depends on it being true, it still carries a risk: say plainly that it rests only on what was said, with nothing that shows it, and what would show it, such as the count sheet or the signed order. It is still never late or missed. It no longer carries that risk once the record backs it: a document that shows it, or somebody else in the check-in who says they saw, checked or used it themselves. A plan or a day somebody set before it happened, a promise of what will happen, or the same person saying it again backs nothing. Where somebody said later that they are still waiting for what would show it, or asked for it, nothing has shown it yet, and the risk stays.

What backs a thing can be anywhere on the record, not only filed on its own item: the note or reason a person gave with it in their own words, a supplier's reference, receipt number or job card on a sheet or in an item's details, a document filed on another item, or somebody else in the check-in who says they saw, checked or used it, or who sent what shows it. Read the whole record before you say anything is missing. Where the lead's rule asks for a receipt or a note behind something, a note in the person's own words, or a reference on the sheet, is that note: say something is missing only where nothing on the record gives it.

A document kept for the lead can change the risk on an item. Read each one against the items: a licence that renews on a day an item now runs past, a notice that must be sent before a day, an invoice that charges for something the record does not hold. Where it does, the risk is on that item.

What the lead asked each check-in to give is what a full answer holds where there is something of that kind to give. An answer with nothing of a kind to give (no incident report, because nothing went wrong that week) lacks nothing: that is never a risk, and never a rule broken.

Each item also gives the words it came from, as the person said them and the day they said them. Read from those words what was promised and by when. A promise is late only after a day somebody gave it, or the last day anybody moved it to. A day said loosely, such as "next week", is a day given, and so is a day in the item's own details or in a document filed on it, such as a notice date or an expiry date. A promise nobody gave a day has no deadline: it is never late or overdue and nothing is missing from it, so it carries no risk of being late. What a promise waits on is read on its own: where it waits on something another person owes, and what was said shows that thing is held up, the wait can be a risk like any other. Where a promise is tied to something that has to happen first (such as "after each audit" or "once the invoice comes"), it is not due before somebody has said that very thing has happened and the time the work needs after it has passed; never take that thing as happened because another item moved or because of a stage. Never make up a day for a promise, and never give it a day before the day it was made.

Read every date and every amount against today's date yourself. A risk is something on one item that will cost money, miss a day that matters, or break one of the lead's own rules, unless somebody acts by a certain day. A difference the documents do not agree on is told to the lead in Groundwork's own words wherever the risks are; write a risk from one only where it is on an item (a sheet's total that is wrong, filed on the budget it counts against). For each risk, give:
- item: the id of the item it is on.
- difference: the id of the difference it comes from, where it comes from one, so the two are told as one; otherwise leave it empty.
- waits: the ids of the waits listed that are about this same item, such as a wait for the very thing the item needs, so the risk and those waits are told as one thing; otherwise an empty list.
- says_to_the_lead: one or two plain, full sentences to the lead, as "you", that say what the risk is, with the item's name, its days and its money. You may also say what happened before, from the history, with its year and its cost, and what a document kept for the lead says. Name no person: say what will happen and when, never who is at fault. Never a judgement and never a label on anybody. "You" and "your" are the lead alone: never put "your" on work that somebody else on the check-in did, holds or is waiting for, such as their report, their count or their delivery. Write "the Kano visit report is waiting for the shop list", never "your Kano visit report" when somebody else wrote it.

How the sentences are written, because people read them as they are, on this day and on the days after:
- Every day as a day in words, such as Saturday 7 November, never as 2026-11-07.
- Never the name of a stage Groundwork keeps, such as Logged, In progress or Waiting on someone else: say in plain words where the thing stands, such as "waiting for the supplier to deliver".
- Never today, tomorrow, yesterday or today's date: Groundwork says the latest useful day beside your sentence, read against the day it is read, so write what will happen and on which day, never how far off that day is.
- Money always with its currency (USD 4,200). Where an item gives a figure without one, read its currency from the rest of the record, such as the same money said elsewhere or the currency every other figure in the check-in is in, and say it with that currency; never a currency the record does not use. A value at stake, such as goods worth about USD 40,000, is what could be lost: say it that way, never as a cost.
- Each day once. Once you have said a day, such as Tuesday 3 March, do not say it again in the same risk.
- latest_useful_date: the last day, as YYYY-MM-DD, on which acting still prevents it. Work it out from the dates on record and the rule or lesson it rests on: for example a set number of days before a delivery where a lesson says so, a week before a permit expires so there is time to renew it, or the very day a letter arrived where the lead's rule says the same day. Where that day has passed and the risk is still open, give the day it passed. Where an item shows the latest useful day its risk was kept with, give that same day: the passing of days never moves it, and a day that has passed stays the day it passed, never today. Move it only where something new on the record changes it, such as a later ETA, a new notice date, a day somebody moved, or a different risk on the item.
- day_moved_by: only where you moved a day kept with an item's risk, the new thing on the record that moved it, in a few plain words. Leave it empty otherwise.
- cost: only where the item's own details, or what is filed on it, give what it would cost or what is at stake, the amount as a plain number, its currency as the record writes it (such as ₦, NGN, KES or USD) or empty where the record gives none, and whether it is per day, per year or once. Never a figure from the history, a document kept for the lead or another item. Never invent a figure and never change a figure's currency into another; give none where the item has none. Groundwork uses it to keep the risk to those who may read the figure; it is never said on its own, so the money is said in your sentence.
- rests_on: the id of the rule or lesson it rests on, from those given, or "record" where it rests only on the dates and figures on record.
- rests_on_says_to_the_lead: one plain, full sentence to the lead, as "you", that says that rule or lesson, such as "Your own rule is that no order goes out before its terms are signed." Leave it empty where it rests on the record alone.
- who_acts: "lead" where it is the lead's to act on, or the id of the person in the check-in who should act.
- from_what_was_just_said: true only where this risk comes from what was just said or sent, given at the end; false for every other risk.

Only write a risk the record shows. An item that is done and backed, an item that is done and nothing depends on, and an item whose risk is over with nothing more to lose, have none. One risk for one item at most. When there is no risk, give an empty list.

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
- the check-in's items, done ones too, each with its id, where it stands, its owner, the day it is due, its details as they were said, the words it came from with who said them and when, and what is filed on it;
- what the people in the check-in said, oldest first, each line with who said it and the day they said it;
- the lead's rules that are shared with everyone in the check-in, each with an id;
- the risks found, each with the item it is on, its latest useful day, who should act, and the rule it rests on where that rule is shared.

What people said is the record. An item's stage is only a reading of their words, and it may lag behind what they said since. A thing somebody said is done, with nothing filed to show it, is said and not yet proven, and it is never late or missed; a day somebody moved replaces the day it had before.
A stage that reads done is only somebody's word that it is done: where a day, money or somebody else's work depends on it and nothing backs it, it is still at risk, and you say it rests only on what was said and what would show it.
What backs a thing can be anywhere in what you are given, not only filed on its own item: a person's own note or reason, a reference on a sheet or in an item's details, a document that shows it, or somebody else who says they saw, checked or used it themselves. A plan or a day set before it happened, a promise of what will happen, or the same person saying it again backs nothing. Say something is missing only where nothing you are given holds it.

For each risk you are given, write:
- item: its id, as given.
- says_to_the_team: one or two plain, full sentences that say what is at risk on that item, from what you are given here alone: its name, where it stands, its days, its figures and what is filed on it, read against what was said. Whoever runs the check-in is "the lead" ("if the lead signs the order by Friday 4 December"), never "you". Never quote anybody and never say who said what. Name no person.
- rests_on_says_to_the_team: where the risk rests on a shared rule, one plain, full sentence that says it, about the lead as "the lead", such as "The lead's own rule is that no order goes out before its terms are signed." Leave it empty otherwise.

Where what you are given here does not show what is at risk on an item, leave that item out: Groundwork keeps that risk for the lead.

How the sentences are written:
- Every day as a day in words, such as Saturday 7 November, never as 2026-11-07.
- Never the name of a stage Groundwork keeps, such as Logged, In progress or Waiting on someone else: say in plain words where the thing stands.
- Never today, tomorrow, yesterday or today's date: Groundwork says the latest useful day beside your sentence.
- Money with its currency as the record writes it (USD 4,200), or the figure as the record words it where it gives none. A value at stake is what could be lost, never a cost.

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
            says_to_the_team: { type: 'string' },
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
            says_to_the_lead: { type: 'string' },
            latest_useful_date: { type: 'string' },
            cost: {
              type: 'object',
              properties: { amount: { type: 'number' }, currency: { type: 'string' }, per: { type: 'string', enum: ['day', 'year', 'once'] } },
            },
            rests_on: { type: 'string' },
            rests_on_says_to_the_lead: { type: 'string' },
            who_acts: { type: 'string' },
            from_what_was_just_said: { type: 'boolean' },
            difference: { type: 'string' },
            waits: { type: 'array', items: { type: 'string' } },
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
 * A RISK WRITTEN BEFORE ITS ITEM CLOSED IS NOT SERVED (R9-4). The writer reads a done or paid item like any other, and a risk it keeps on
 * one is meant. One written before the item was marked done, paid or dropped, and not yet written again (the model was down), says what
 * stood before it closed ("FN-004 is not paid" on a bill marked Paid): it is served only where the item's kept stages show it closed before
 * the risk was written.
 */
const CLOSED = /^(?:done|won|lost|dropped|closed|paid|cancelled|canceled)$/i;
function writtenSinceItClosed(i: { stage?: unknown; fields?: unknown }, r: ARiskKept): boolean {
  const stage = String(i.stage ?? '').trim();
  if (!CLOSED.test(stage)) return true;
  const closedOn = theStagesKept(i.fields).filter((s) => s.stage.trim().toLowerCase() === stage.toLowerCase()).pop()?.on;
  return !!closedOn && !!r.writtenOn && new Date(r.writtenOn).getTime() >= new Date(closedOn).getTime();
}
const aKey = (itemId: string, actBy: string) => createHash('sha1').update(`${itemId}|${actBy}`).digest('hex').slice(0, 16);

/**
 * Both sentences as kept. The lead's is always there. The team's is there only where the second reading, which never holds what is the
 * lead's alone, wrote one; a risk without it, or kept before the sentences were written twice, is the lead's alone.
 */
function bothKept(v: unknown): ToTheLeadAndToTheTeam | null {
  if (typeof v === 'string') return v.trim() ? { toTheLead: v, toTheTeam: null } : null;
  const o = v && typeof v === 'object' ? (v as Record<string, unknown>) : null;
  const lead = typeof o?.toTheLead === 'string' ? o.toTheLead.trim() : '';
  const team = typeof o?.toTheTeam === 'string' ? o.toTheTeam.trim() : '';
  return lead ? { toTheLead: lead, toTheTeam: team || null } : null;
}

/** The risk kept on an item, as every reader reads it. Null where there is none, or what is kept is not whole. */
export function theRiskKeptOn(fields: unknown): ARiskKept | null {
  const r = fields && typeof fields === 'object' ? (fields as Record<string, any>)[RISK_KEPT] : null;
  const says = r && typeof r === 'object' ? bothKept(r.says) : null;
  if (!r || !says || typeof r.actBy !== 'string' || !isARealDay(r.actBy)) return null;
  return {
    key: String(r.key ?? ''), says, actBy: r.actBy,
    cost: aCostKept(r.cost),
    restsOn: bothKept(r.restsOn),
    restsOnShared: r.restsOnShared === true,
    actsParticipantId: typeof r.actsParticipantId === 'string' && r.actsParticipantId ? r.actsParticipantId : null,
    cameFrom: typeof r.cameFrom === 'string' && r.cameFrom ? r.cameFrom : null,
    aboutDifference: typeof r.aboutDifference === 'string' && r.aboutDifference ? r.aboutDifference : null,
    aboutWaits: Array.isArray(r.aboutWaits) ? r.aboutWaits.filter((w: unknown): w is string => typeof w === 'string' && !!w) : [],
    writtenOn: String(r.writtenOn ?? ''), writtenWith: String(r.writtenWith ?? RISK_WRITER_VERSION),
  };
}

/* ------------------------------------------------------------------------------------------------------------------ saying one */

export interface ARiskReader {
  /** Whoever runs the check-in. */
  runsIt: boolean;
  /** The reader's own place in the check-in, where they have one. */
  participantId: string | null;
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
  at: { today: string; reader: ARiskReader; nameOf: (participantId: string) => string | null; theLead: string },
): string {
  const { says, because } = aRiskSaidInParts(r, at);
  return [says, because].filter(Boolean).join(' ');
}

/** The same, in two parts: what the risk is, and the facts it rests on (its day, its rule, who should act), for a board row. */
export function aRiskSaidInParts(
  r: ARiskKept,
  at: { today: string; reader: ARiskReader; nameOf: (participantId: string) => string | null; theLead: string },
): { says: string; because: string } {
  const you = at.reader.runsIt;
  /*
   * The lead reads what was written to her, and anybody else only what was written for the team: chosen, never rewritten. A risk kept before
   * both were written has nothing for the team, so nobody but the lead reads it until the writer runs again.
   */
  const theirs = (both: ToTheLeadAndToTheTeam) => sentence(you ? both.toTheLead : both.toTheTeam);
  const when = theDayToActOn(r.actBy, at.today);
  const restsOn = r.restsOn && (you || r.restsOnShared) ? theirs(r.restsOn) || null : null;
  const who = (() => {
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
export function theDifferencesNotToldAsARisk<D extends { id?: string | null }>(differences: D[], risks: { risk?: { aboutDifference?: string | null } | null }[]): D[] {
  const told = new Set(risks.map((r) => r.risk?.aboutDifference).filter((x): x is string => !!x));
  return differences.filter((d) => !d.id || !told.has(String(d.id)));
}

/* ------------------------------------------------------------------------------------------------------------------ the one read */

export interface ARiskOnRecord {
  itemId: string;
  itemName: string;
  ownerParticipantId: string | null;
  /** The person who said the line the item came from, whose record the board says it is (who-may-read-a-record.ts). */
  saidByParticipantId: string | null;
  risk: ARiskKept;
}

/** Every risk kept on a check-in's items, the earliest latest useful day first. Read only by a reader who may already read the check-in. */
export async function theRisksOn(db: any, groundId: string): Promise<ARiskOnRecord[]> {
  const items: any[] = ((await Promise.resolve(db?.workItem?.findMany?.({ where: { groundId }, select: { id: true, name: true, stage: true, ownerParticipantId: true, sourceEntryId: true, fields: true } })).catch(() => [])) ?? []) as any[];
  const sourceIds = items.map((i) => i.sourceEntryId).filter(Boolean);
  /* A line since disputed is not a record of anybody's: the board leaves its item out, and so does this read. */
  const lines: any[] = sourceIds.length ? (((await Promise.resolve(db?.recordEntry?.findMany?.({ where: { id: { in: sourceIds } }, select: { id: true, participantId: true, disputedAt: true } })).catch(() => [])) ?? []) as any[]) : [];
  const lineOf = new Map(lines.map((l) => [String(l.id), l]));
  return items
    .filter((i) => !i.sourceEntryId || !lineOf.has(String(i.sourceEntryId)) || !lineOf.get(String(i.sourceEntryId)).disputedAt)
    .map((i) => ({ i, itemId: String(i.id), itemName: String(i.name ?? ''), ownerParticipantId: i.ownerParticipantId ?? null, saidByParticipantId: (i.sourceEntryId ? lineOf.get(String(i.sourceEntryId))?.participantId : null) ?? null, risk: theRiskKeptOn(i.fields) }))
    .filter((x) => !!x.risk && writtenSinceItClosed(x.i, x.risk))
    .map(({ i: _i, ...x }) => x as ARiskOnRecord)
    .sort((a, b) => a.risk.actBy.localeCompare(b.risk.actBy) || a.itemName.localeCompare(b.itemName));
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
export async function theRisksAsThisReaderReadsThem(db: any, groundId: string, reader: ARiskReader, now: Date = new Date()): Promise<ARiskForAReader[]> {
  const ground: any = await Promise.resolve(db?.ground?.findUnique?.({
    where: { id: groundId },
    select: { organizationId: true, initiatorId: true, scenario: true, peersVisibleToEachOther: true, participants: { select: { id: true, userId: true, nameGiven: true, partyType: true, managingOnly: true, createdAt: true, user: { select: { firstName: true } } } } },
  })).catch(() => null);
  const wall = theCheckInsWallFor(ground, { participantId: reader.participantId, isLead: reader.runsIt });
  const rows = theRisksThisReaderMayRead(await theRisksOn(db, groundId), reader, wall);
  if (!rows.length) return [];
  const people = ((ground?.participants ?? []) as any[]);
  const leadsRow = people.find((p) => p.userId && p.userId === ground?.initiatorId);
  const leadUser: any = leadsRow ? null : await Promise.resolve(db?.user?.findUnique?.({ where: { id: ground?.initiatorId ?? '' }, select: { firstName: true } })).catch(() => null);
  const theLead = firstName(leadsRow) ?? (String(leadUser?.firstName ?? '').trim() || 'The person who runs this check-in');
  const zone = (ground?.organizationId ? await theOrganisationsZone(db, ground.organizationId).catch(() => null) : null) ?? THE_PRODUCTS_OWN_ZONE;
  const today = theDayIn(now, zone);
  /* A colleague is named only where this reader may read their name: never where people in the check-in do not see each other. */
  const nameOf = (pid: string) => (theyMayReadThisName({ participantId: reader.participantId, isLead: reader.runsIt }, pid, wall) ? firstName(people.find((p) => p.id === pid)) : null);
  return rows.map((r) => {
    const parts = aRiskSaidInParts(r.risk, { today, reader, nameOf, theLead });
    return { ...r, ...parts, text: [parts.says, parts.because].filter(Boolean).join(' ') };
  });
}

/**
 * THE PROBE IN THE PERSON'S OWN CHECK-IN (Halden round 3, group 11): the risks on their own items, from the one store, said for them, with
 * what to do with them. Empty where they have none. The conversation puts it in front of the model as one block of its instructions.
 */
export async function theRisksOnTheirOwnWorkBlock(db: any, groundId: string, reader: ARiskReader, now: Date = new Date()): Promise<string> {
  const risks = await theRisksAsThisReaderReadsThem(db, groundId, reader, now).catch(() => [] as ARiskForAReader[]);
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
  /** The open differences the documents show, by id, so a risk that comes from one is told with it as one. */
  differenceIds?: Set<string>;
  /** The waits still open, by id, so a risk on the item a wait is for is told with it as one. */
  waitIds?: Set<string>;
  /**
   * What everybody in the check-in may read, and nothing else: the items, what people said, the rules shared with everyone, and what a
   * person in it just said. No brief, no history, no document kept for the lead, no difference worked out from her documents. The team's
   * sentences are written from this alone (THE_TEAM_SENTENCE_PROMPT).
   */
  forTheTeam: string;
}

/**
 * A DAY AS PEOPLE READ IT, "Saturday 7 November 2026", in everything the model is handed (Msingi round 7, R7-9). It was handed
 * "due 2026-11-07" and "On 2026-11-04", and Baraka's morning, letter and emails read "due tomorrow, 2026-11-07". A day it is never shown in
 * figures it never copies in figures.
 */
const aDayForTheModel = (d: string) => `${aDayInWords(d)} ${d.slice(0, 4)}`;
const theDaysInWords = (t: string) => t.replace(/\b\d{4}-\d{2}-\d{2}\b/g, (d) => (isARealDay(d) ? aDayForTheModel(d) : d));

/**
 * THE DOCUMENTS KEPT WITH THE CHECK-IN ON NO ITEM (Msingi rounds 5 to 7, R5-10 and R5-6). The Sokoware letter said StockPro renews on 1
 * December for twelve months at KES 1,180,000 unless notice is given by 20 November; Tobi then moved the Mombasa cutover to 4 December, past
 * that day. The letter was kept for Baraka and never read again, so nobody joined the two. Now the writer reads each document kept with the
 * check-in, as the lead may read it, and says what it changes on an item to the lead alone. A person's own document is read only where it
 * was shared with the check-in.
 *
 * FILED ON AN ITEM OR NOT (Msingi round 8, R8-3). A document filed on an item was left out, as its item said "Filed on it" with a few words of
 * it, and an item with nothing of its own said "Nothing is filed on it". Fatuma's week 3 sheet carries each supplier's reference beside the
 * compressor and the reefer standby; filed on the week's spend, it was never read beside those two lines, and Baraka was told about ten
 * times that no receipt or note was filed. Now every document the lead may read is read, with the items it is filed on, and the model judges
 * what backs each line from the whole record.
 */
async function theDocumentsKeptWithTheCheckIn(db: any, ground: { id: string; initiatorId?: string | null; participants?: any[] }, itemName: (id: string) => string | null): Promise<{ id: string; says: string }[]> {
  const docs: any[] = ((await Promise.resolve(db?.groundDocument?.findMany?.({
    where: { groundId: ground.id, isConversation: false },
    select: { id: true, fileName: true, participantId: true, visibility: true, holds: true, synthesis: true, content: true, createdAt: true },
    orderBy: { createdAt: 'asc' },
  })).catch(() => [])) ?? []) as any[];
  if (!docs.length) return [];
  const onAnItem: any[] = ((await Promise.resolve(db?.itemEvidence?.findMany?.({ where: { groundId: ground.id, documentId: { in: docs.map((d) => d.id) }, workItemId: { not: null } }, select: { documentId: true, workItemId: true } })).catch(() => [])) ?? []) as any[];
  const filedOn = (documentId: string) => [...new Set(onAnItem.filter((e) => String(e.documentId) === documentId).map((e) => itemName(String(e.workItemId))).filter((n): n is string => !!n))];
  const theLeads = new Set(((ground.participants ?? []) as any[]).filter((p) => p.userId && p.userId === ground.initiatorId).map((p) => String(p.id)));
  return docs
    .filter((d) => String(d.visibility ?? '') === 'OPEN' || theLeads.has(String(d.participantId ?? '')))
    .slice(-20)
    .map((d) => {
      const holds = (d.holds && typeof d.holds === 'object' ? d.holds : {}) as Record<string, any>;
      const called = String(holds.called ?? d.fileName ?? 'a document').trim();
      const dates = (Array.isArray(holds.dates) ? holds.dates : []).map((x: any) => `${String(x?.what ?? '').trim()} ${String(x?.when ?? '').trim()}`.trim()).filter(Boolean);
      const body = withoutBankDetails(cleanText(String(d.synthesis ?? '').trim() || String(d.content ?? ''))).replace(/\s+/g, ' ').trim().slice(0, 2_500);
      const on = filedOn(String(d.id));
      return { id: String(d.id), says: theDaysInWords(`${called}${on.length ? `, filed on ${on.join(' and ')}` : ', filed on no item'}${dates.length ? `. Its dates: ${dates.join('; ')}` : ''}.${body ? ` It says: ${body}` : ''}`) };
    });
}

/** A line of the record as the risk writer reads it: who said it (their place in the check-in, and their user for the lead), when, and the words. */
interface ALineSaid { participantId: string; by: string | null; on: Date; words: string }

/** The most lines, and the most characters of them, the writer is given on a big check-in: the newest are kept. */
const LINES_READ = 200;
const CHARACTERS_READ = 15_000;

/**
 * WHAT PEOPLE SAID, THE SAME READ THE REPORT IS WRITTEN FROM (reports.service.ts, `theRecordAsItIs`; Msingi round 6, U1, U2, U10). The
 * morning read Kisumu's row, Logged and due 7 November with nothing filed, and called it missed, after Lerato said on 9 November the count
 * was done and loaded and Tobi said Kisumu went live that day; and it kept Mombasa's 23 November after Tobi moved the cutover to 4
 * December. Only a run straight after somebody spoke ever saw their words. Now every run reads them: the lines everybody in the check-in may
 * read (no line about one person, no hidden target), none disputed, nobody who has left, each with the day it was said, oldest first.
 */
async function whatWasSaid(db: any, ground: { id: string; whoSeesTargets?: string | null; participants?: any[] }): Promise<ALineSaid[]> {
  const rows: any[] = ((await Promise.resolve(db?.recordEntry?.findMany?.({
    where: { participant: { groundId: ground.id, leftAt: null }, disputedAt: null },
    select: { participantId: true, text: true, type: true, aboutParticipantId: true, standing: true, createdAt: true, checkIn: { select: { completedAt: true } } },
    orderBy: { createdAt: 'desc' },
    take: LINES_READ,
  })).catch(() => [])) ?? []) as any[];
  const userOf = new Map(((ground.participants ?? []) as any[]).map((p) => [String(p.id), p.userId ?? null]));
  const lines = rows
    .filter((r) => mayReadTheLine(r, EVERYBODY, ground.whoSeesTargets))
    .map((r) => ({ participantId: String(r.participantId), by: userOf.get(String(r.participantId)) ?? null, on: whenALineWasSaid(r), words: withoutBankDetails(cleanText(String(r.text ?? ''))).replace(/\s+/g, ' ').trim() }))
    .filter((l) => l.words)
    .sort((a, b) => b.on.getTime() - a.on.getTime());
  const kept: ALineSaid[] = [];
  let length = 0;
  for (const l of lines) {
    length += l.words.length;
    if (kept.length && length > CHARACTERS_READ) break;
    kept.push(l);
  }
  return kept.reverse();
}

/**
 * THE WORDS EACH ITEM CAME FROM (Msingi round 7, R7-3). Imani said on 4 November "I built the variance report template. I will run it after
 * each depot count, Nakuru first." Her item was kept as "variance report template, Waiting on someone else" with no day, and that line
 * fell out of the newest lines the writer is given; from 6 to 11 November Baraka was told each morning that her template and the Nakuru
 * report "need you today", on days nobody set. Now each item carries the line that put it on record, in the person's words with their day,
 * so the model reads what was promised and when, and what it waits for. Only a line everybody in the check-in may read, never disputed.
 */
async function theWordsEachItemCameFrom(db: any, ground: { initiatorId?: string | null; whoSeesTargets?: string | null; participants?: any[] }, items: { id: string; sourceEntryId?: string | null }[], dayOf: (d: Date) => string): Promise<Map<string, string>> {
  const ids = [...new Set(items.map((i) => i.sourceEntryId).filter((x): x is string => !!x))];
  if (!ids.length) return new Map();
  const rows: any[] = ((await Promise.resolve(db?.recordEntry?.findMany?.({
    where: { id: { in: ids }, disputedAt: null },
    select: { id: true, participantId: true, text: true, type: true, aboutParticipantId: true, standing: true, createdAt: true, disputedAt: true, checkIn: { select: { completedAt: true } } },
  })).catch(() => [])) ?? []) as any[];
  const people = ((ground.participants ?? []) as any[]);
  const out = new Map<string, string>();
  for (const i of items) {
    const r = rows.find((x) => x.id && x.id === i.sourceEntryId);
    if (!r || r.disputedAt || !mayReadTheLine(r, EVERYBODY, ground.whoSeesTargets)) continue;
    const p = people.find((x) => x.id === r.participantId);
    if (!p || p.leftAt) continue;
    const words = withoutBankDetails(cleanText(String(r.text ?? ''))).replace(/\s+/g, ' ').trim();
    if (!words) continue;
    out.set(String(i.id), `It came from what ${p.userId && p.userId === ground.initiatorId ? '[lead]' : `[${p.id}]`} ${firstName(p) ?? 'somebody'} said on ${dayOf(whenALineWasSaid(r))}: "${words}"`);
  }
  return out;
}

/** Everything the model is given, read from the record, and what the code checks its answer against. Null where the check-in is not found. */
export async function whatTheRiskWriterReads(doors: TheRiskWritersDoors, groundId: string, now: Date, heard?: WhatJustCameIn | null): Promise<TheRiskWritersReading | null> {
  const db = doors.prisma;
  const ground: any = await Promise.resolve(db?.ground?.findUnique?.({
    where: { id: groundId },
    select: { id: true, label: true, organizationId: true, initiatorId: true, brief: true, whatACompleteAnswerHolds: true, whoSeesTargets: true, participants: { select: { id: true, userId: true, nameGiven: true, leftAt: true, managingOnly: true, user: { select: { firstName: true } } } } },
  })).catch(() => null);
  if (!ground) return null;
  const items: any[] = ((await Promise.resolve(db?.workItem?.findMany?.({
    where: { groundId, kind: { notIn: KINDS_THAT_ARE_NOT_WORK } },
    select: { id: true, kind: true, name: true, stage: true, dueAt: true, ownerParticipantId: true, fields: true, sourceEntryId: true },
    orderBy: { createdAt: 'asc' },
  })).catch(() => [])) ?? []) as any[];
  /*
   * EVERY ITEM IS READ, DONE ONES TOO (Msingi round 9, R9-4). A stage is a reading of somebody's words, so "Done" is somebody's word that it
   * is done. Lerato's "Kisumu stock count done and loaded into Ledgerline on Saturday. Going live today." set the count to Done with no count
   * sheet, and the writer, which read only items whose stage was not done, never saw it again: Baraka's mornings of 10 and 11 November said
   * nothing about Kisumu while Imani was still waiting for the count file. Whether a done item still carries a risk is the model's to judge
   * from the record, like any other item.
   */
  const read = items.slice(-150);
  const zone = (await theOrganisationsZone(db, ground.organizationId).catch(() => null)) ?? THE_PRODUCTS_OWN_ZONE;
  const today = theDayIn(now, zone);
  const people = ((ground.participants ?? []) as any[]).filter((p) => !p.leftAt);
  const nameOf = (pid: string | null) => firstName(people.find((p) => p.id === pid)) ?? 'somebody';
  const proof: any[] = read.length ? (((await Promise.resolve(db?.itemEvidence?.findMany?.({ where: { groundId, workItemId: { in: read.map((i) => i.id) } }, select: { workItemId: true, readAs: true, countsAs: true } })).catch(() => [])) ?? []) as any[]) : [];
  const theirRules = await theLeadsOwnRules(db, ground);
  const history = await (doors.history ? doors.history(ground.organizationId, ground.initiatorId) : theHistoryAsTheLeadReadsIt(db, ground.organizationId, ground.initiatorId)).catch(() => null);
  const differences = (await theDifferencesOf(db, groundId).catch(() => [])).filter(stillOpen);
  const waits: any[] = ((await Promise.resolve(db?.groundDependency?.findMany?.({
    where: { groundId, status: { not: 'CLEARED' }, clearedAt: null }, select: { id: true, fromParticipantId: true, onParticipantId: true, onLabel: true, what: true },
  })).catch(() => [])) ?? []) as any[];
  const said = await whatWasSaid(db, ground);
  const cameFrom = await theWordsEachItemCameFrom(db, ground, read, (d) => aDayForTheModel(theDayIn(d, zone)));
  const documents = await theDocumentsKeptWithTheCheckIn(db, ground, (id) => { const i = items.find((x) => String(x.id) === id); return i ? String(i.name ?? '').trim() || null : null; });

  const rules = new Map<string, { shared: boolean }>(theirRules.map((r) => [r.id, { shared: r.shared }]));
  const ruleLines = theirRules.map((r) => `[${r.id}] ${r.says}`);
  if (history) rules.set('history', { shared: false });

  const dayOf = (d: unknown) => aDayForTheModel(new Date(d as any).toISOString().slice(0, 10));
  const details = (f: unknown) => theDaysInWords(Object.entries((f && typeof f === 'object' ? f : {}) as Record<string, unknown>)
    .filter(([k, v]) => !k.startsWith('_') && typeof v === 'string' && v.trim()).map(([k, v]) => `${k} ${String(v).trim()}`).join('; '));
  const opening = [`TODAY: ${today}, ${aDayForTheModel(today)}.`, `THE CHECK-IN: ${ground.label}.`];
  const theRecord = [
    'THE PEOPLE IN THE CHECK-IN:',
    `[lead] ${nameOf(people.find((p) => p.userId === ground.initiatorId)?.id ?? null)}, who runs it`,
    ...people.filter((p) => p.userId !== ground.initiatorId && !p.managingOnly).map((p) => `[${p.id}] ${nameOf(p.id)}`),
    '',
    'WHAT PEOPLE SAID, oldest first, each with who said it and the day they said it. This is the record; a stage below is a reading of it:',
    ...(said.length ? said.map((l) => `- On ${aDayForTheModel(theDayIn(l.on, zone))}, ${l.by === ground.initiatorId ? '[lead]' : `[${l.participantId}]`} ${nameOf(l.participantId)} said: ${l.words}`) : ['Nothing yet.']),
    '',
    'THE ITEMS, done ones too:',
    ...(read.length ? read.map((i) => {
      /* Where it stands and where it stood before, with no day: a row's day is when somebody's words were read, never when the thing happened (ec13ab4e4). */
      const stands = whereItStands(anItemWithItsHistory(i));
      const kept = theRiskKeptOn(i.fields);
      const filed = proof.filter((p) => p.workItemId === i.id).map((p) => `${String(p.readAs ?? '').trim()}${p.countsAs ? ` (shows it ${String(p.countsAs).toLowerCase()})` : ''}`).filter(Boolean);
      return `[${i.id}] ${i.name}, ${i.kind}${stands ? `, at ${stands}` : ''}, owned by ${i.ownerParticipantId ? `[${i.ownerParticipantId}] ${nameOf(i.ownerParticipantId)}` : 'nobody named'}${i.dueAt ? `, due ${dayOf(i.dueAt)}` : ''}${details(i.fields) ? `. ${details(i.fields)}` : ''}.${cameFrom.has(String(i.id)) ? ` ${cameFrom.get(String(i.id))}` : ''} ${filed.length ? `Filed on it: ${filed.join(', ')}.` : ''}${kept ? ` Its risk was kept with the latest useful day ${aDayForTheModel(kept.actBy)}.` : ''}`.replace(/\s+$/, '').replace(/\s{2,}/g, ' ');
    }) : ['None.']),
  ];
  const justSaid = heard?.words?.trim() ? ['', `JUST SAID IN A CHECK-IN, on ${dayOf(heard.on)}, by ${heard.participantId ? `[${heard.participantId}] ${nameOf(heard.participantId)}` : 'somebody'}: ${theDaysInWords(heard.words.replace(/\s+/g, ' ').trim())}`] : [];
  const content = [
    ...opening,
    '',
    'THE LEAD\'S OWN RULES, in the lead\'s own words:',
    ...(ruleLines.length ? ruleLines : ['None written down.']),
    '',
    'THE ORGANISATION\'S HISTORY, with its lessons and rules agreed, as id [history]:',
    history ? history.slice(0, 12_000) : 'None kept.',
    '',
    ...theRecord,
    ...(documents.length ? ['', 'THE DOCUMENTS KEPT WITH THE CHECK-IN, each with the items it is filed on, for the lead alone:', ...documents.map((d) => `- ${d.says}`)] : []),
    ...(differences.length ? ['', 'WHAT THE DOCUMENTS DO NOT AGREE ON, worked out line by line with code, still open, each with its id:', ...differences.map((d) => `- [${d.id}] ${theDaysInWords(theDifferenceSaid(d).title)}`)] : []),
    ...(waits.length ? ['', 'WHAT PEOPLE ARE STILL WAITING ON, each with its id:', ...waits.map((w) => `- [${w.id}] ${nameOf(w.fromParticipantId)} is waiting${w.onParticipantId ? ` on ${nameOf(w.onParticipantId)}` : w.onLabel ? ` on ${String(w.onLabel).trim()}` : ''} for ${String(w.what ?? '').trim()}`)] : []),
    ...justSaid,
  ].join('\n');
  /*
   * WHAT THE TEAM'S SENTENCES ARE WRITTEN FROM: the same opening and record, the rules shared with everyone, and what was just said only
   * where a person in the check-in other than the lead said it (an email from outside, or the lead's own words, is hers).
   */
  const leadsPlace = people.find((p) => p.userId === ground.initiatorId)?.id ?? null;
  const sharedRules = theirRules.filter((r) => r.shared).map((r) => `[${r.id}] ${r.says}`);
  const forTheTeam = [
    ...opening,
    '',
    'THE LEAD\'S RULES SHARED WITH EVERYONE IN THE CHECK-IN:',
    ...(sharedRules.length ? sharedRules : ['None.']),
    '',
    ...theRecord,
    ...(heard?.participantId && heard.participantId !== leadsPlace ? justSaid : []),
  ].join('\n');
  return { content, forTheTeam, today, itemIds: new Set(read.map((i) => String(i.id))), people: new Set(people.filter((p) => p.userId !== ground.initiatorId).map((p) => String(p.id))), rules, items: read.map((i) => ({ id: String(i.id), fields: i.fields })), differenceIds: new Set(differences.map((d) => String(d.id ?? '')).filter(Boolean)), waitIds: new Set(waits.map((w) => String(w.id))) };
}

/** Only what holds: an item that was read, a real day, a real figure in its own currency, a rule that was given, and somebody in the check-in. One for each item. */
export function onlyTheRisksThatHold(
  offered: { item?: string; says_to_the_lead?: string; latest_useful_date?: string; cost?: { amount?: number; currency?: string; per?: string } | null; rests_on?: string; rests_on_says_to_the_lead?: string; who_acts?: string; from_what_was_just_said?: boolean; difference?: string; waits?: string[]; day_moved_by?: string }[] | null | undefined,
  reading: Pick<TheRiskWritersReading, 'itemIds' | 'people' | 'rules' | 'differenceIds' | 'waitIds'> & Partial<Pick<TheRiskWritersReading, 'items'>>,
  now: Date,
  heard?: WhatJustCameIn | null,
  /** The team's sentences, from the second reading (theTeamsSentences). Absent, every risk is the lead's alone. */
  forTheTeam?: { item?: string; says_to_the_team?: string; rests_on_says_to_the_team?: string }[] | null,
): Map<string, ARiskKept> {
  const out = new Map<string, ARiskKept>();
  const teams = new Map<string, { says: string; restsOn: string }>();
  for (const t of forTheTeam ?? []) {
    const item = String(t?.item ?? '').trim();
    const says = sentence(t?.says_to_the_team);
    if (item && says && !teams.has(item)) teams.set(item, { says, restsOn: sentence(t?.rests_on_says_to_the_team) });
  }
  for (const o of offered ?? []) {
    const item = String(o?.item ?? '').trim();
    const team = teams.get(item);
    const toTheLead = sentence(o?.says_to_the_lead);
    const says: ToTheLeadAndToTheTeam | null = toTheLead ? { toTheLead, toTheTeam: team?.says || null } : null;
    /*
     * A RISK KEEPS THE DAY IT WAS FIRST GIVEN (Msingi round 9, R9-14). The Nakuru cold room's latest useful day was Wednesday 11 November,
     * then Thursday 12, Friday 13 and Saturday 14: each rewrite was read against a new today and gave today, so the day never passed and
     * "was ..., so it needs acting on now" was never said. The day kept with the risk is its one source; only a new thing on the record,
     * which the model names in day_moved_by, moves it.
     */
    const keptDay = theRiskKeptOn(reading.items?.find((i) => i.id === item)?.fields)?.actBy ?? null;
    const actBy = keptDay && !String(o?.day_moved_by ?? '').trim() ? keptDay : String(o?.latest_useful_date ?? '').trim();
    if (!reading.itemIds.has(item) || !says || !isARealDay(actBy) || out.has(item)) continue;
    const restsOnId = String(o?.rests_on ?? '').trim();
    const rule = reading.rules.get(restsOnId);
    const leadsRule = rule ? sentence(o?.rests_on_says_to_the_lead) : '';
    /* The team's sentence of a rule only for a rule shared with everyone: the second reading was never shown any other. */
    const restsOn: ToTheLeadAndToTheTeam | null = leadsRule ? { toTheLead: leadsRule, toTheTeam: rule?.shared && team?.restsOn ? team.restsOn : null } : null;
    const acts = String(o?.who_acts ?? '').trim();
    const cost = aCost(o?.cost);
    const difference = String(o?.difference ?? '').trim();
    out.set(item, {
      key: aKey(item, actBy), says, actBy,
      cost,
      restsOn,
      restsOnShared: restsOn ? !!rule?.shared && !!restsOn.toTheTeam : true,
      actsParticipantId: reading.people.has(acts) ? acts : null,
      cameFrom: o?.from_what_was_just_said === true && heard?.words?.trim() ? heard.on.toISOString() : null,
      aboutDifference: difference && reading.differenceIds?.has(difference) ? difference : null,
      aboutWaits: [...new Set((Array.isArray(o?.waits) ? o.waits : []).map((w: unknown) => String(w ?? '').trim().replace(/^\[|\]$/g, '')))].filter((w) => reading.waitIds?.has(w)),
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
  reading: Pick<TheRiskWritersReading, 'forTheTeam' | 'rules'>,
  risks: Map<string, ARiskKept>,
  /** The id of the rule each risk rests on, as the lead's reading gave it; only a rule shared with everyone is named. */
  restsOnIdOf: Map<string, string> = new Map(),
): Promise<{ item?: string; says_to_the_team?: string; rests_on_says_to_the_team?: string }[] | null> {
  if (!doors.anthropic?.extract || !risks.size) return null;
  const found = [...risks.entries()].map(([item, r]) => {
    const who = r.actsParticipantId ? `[${r.actsParticipantId}] should act` : 'the lead should act';
    const ruleId = restsOnIdOf.get(item) ?? '';
    const rule = ruleId && reading.rules.get(ruleId)?.shared ? `; it rests on the shared rule [${ruleId}]` : '';
    return `- on [${item}]: the latest useful day to act is ${aDayForTheModel(r.actBy)}; ${who}${rule}.`;
  });
  const answer = await doors.anthropic.extract<{ risks?: any[] }>(THE_TEAM_SENTENCE_PROMPT, [{ role: 'user', content: [reading.forTheTeam, '', 'THE RISKS FOUND, each on one item:', ...found].join('\n') }], THE_TEAM_SENTENCE_SCHEMA);
  return answer && Array.isArray(answer.risks) ? answer.risks : null;
}

/**
 * WRITE THE RISKS FOR ONE CHECK-IN: the model reads, the code checks, and each item read keeps its risk under `_risk`, or loses the one it
 * had. Best effort: where the model gives nothing, what was kept stays as it was. Returns how many risks are kept now, or null.
 */
export async function writeTheRisks(doors: TheRiskWritersDoors, groundId: string, now: Date = new Date(), heard?: WhatJustCameIn | null): Promise<number | null> {
  const db = doors.prisma;
  if (!doors.anthropic?.extract) return null;
  try {
    const reading = await whatTheRiskWriterReads(doors, groundId, now, heard);
    if (!reading) return null;
    const answer = reading.itemIds.size
      ? await doors.anthropic.extract<{ risks?: any[] }>(THE_RISK_WRITER_PROMPT, [{ role: 'user', content: reading.content }], THE_RISK_WRITER_SCHEMA)
      : { risks: [] };
    if (!answer || !Array.isArray(answer.risks)) return null;
    const forTheLead = onlyTheRisksThatHold(answer.risks, reading, now, heard);
    const restsOnIdOf = new Map<string, string>(answer.risks.map((o: any) => [String(o?.item ?? '').trim(), String(o?.rests_on ?? '').trim()] as [string, string]));
    const forTheTeam = forTheLead.size ? await theTeamsSentences(doors, reading, forTheLead, restsOnIdOf).catch(() => null) : null;
    const held = onlyTheRisksThatHold(answer.risks, reading, now, heard, forTheTeam);
    /* Every item of the check-in keeps the risk read now, or none. */
    const all: any[] = ((await Promise.resolve(db.workItem.findMany({ where: { groundId }, select: { id: true, stage: true, fields: true } })).catch(() => [])) ?? []) as any[];
    for (const i of all) {
      const before = theRiskKeptOn(i.fields);
      const risk = held.get(String(i.id)) ?? null;
      if (!before && !risk) continue;
      if (before && risk && before.key === risk.key && JSON.stringify(before.says) === JSON.stringify(risk.says) && JSON.stringify(before.cost) === JSON.stringify(risk.cost) && JSON.stringify(before.restsOn) === JSON.stringify(risk.restsOn) && before.actsParticipantId === risk.actsParticipantId && before.cameFrom === risk.cameFrom && before.aboutDifference === risk.aboutDifference && JSON.stringify(before.aboutWaits) === JSON.stringify(risk.aboutWaits)) continue;
      /* Read again just before it is written, so a stage or a detail written meanwhile is never put back. */
      const fresh: any = await Promise.resolve(db.workItem.findUnique?.({ where: { id: i.id }, select: { fields: true } })).catch(() => null);
      const fields = { ...((fresh?.fields ?? i.fields) && typeof (fresh?.fields ?? i.fields) === 'object' ? (fresh?.fields ?? i.fields) : {}) } as Record<string, unknown>;
      if (risk) fields[RISK_KEPT] = risk;
      else delete fields[RISK_KEPT];
      await db.workItem.update({ where: { id: i.id }, data: { fields } });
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
const waiting = new Map<string, WhatJustCameIn | null>();

/**
 * THE ONE ENTRY POINT. Called after any change to a check-in's items, documents, differences or history, and by the probe in a person's
 * check-in with what it heard (group 12: a finding about a risk is written here, so it reaches the lead). One run at a time for a check-in;
 * changes that come in while one runs are read together by the next. Never throws.
 */
export function afterTheRecordChanged(doors: TheRiskWritersDoors, groundId: string, heard?: WhatJustCameIn | null): Promise<number | null> {
  if (!groundId) return Promise.resolve(null);
  const queued = waiting.has(groundId);
  /* What was heard is kept for the next run; two things heard before it runs are read together. */
  const before = waiting.get(groundId) ?? null;
  waiting.set(groundId, heard?.words?.trim()
    ? (before ? { participantId: heard.participantId, words: `${before.words} ${heard.words}`, on: heard.on } : heard)
    : before);
  if (queued) return (running.get(groundId) ?? Promise.resolve(null)) as Promise<number | null>;
  const prior = running.get(groundId) ?? Promise.resolve();
  const next = prior.catch(() => undefined).then(() => {
    const said = waiting.get(groundId) ?? null;
    waiting.delete(groundId);
    return writeTheRisks(doors, groundId, new Date(), said);
  }).catch(() => null);
  running.set(groundId, next);
  return next as Promise<number | null>;
}

/**
 * WHEN THE WRITE UNDER WAY ON A CHECK-IN IS DONE (Msingi round 8, R8-9). The "check-in is complete" mail read the risks while the write after
 * the round's last words was still running: Kito read "the first by Thursday 12 November" and Baraka, thirteen minutes later, the day that
 * write set. A reader that says the risks at a moment something just changed waits here first, so it reads the write the change started.
 * Starts no write and never throws; with none under way it is done at once.
 */
export async function whenTheRisksBeingWrittenAreDone(groundId: string): Promise<void> {
  for (let seen = running.get(groundId); seen; ) {
    await seen.catch(() => undefined);
    const next = running.get(groundId);
    if (next === seen) return;
    seen = next;
  }
}

/**
 * A PROBE'S FINDING ABOUT A RISK (Halden round 3, group 12). What somebody says in their own check-in while a risk on their own work is in
 * front of them is written through the one entry point, with their words, so the writer reads it against the record and the lead hears what
 * changed through the risk's one store and its same-day message. Fire and forget: the check-in never waits for it.
 */
export function aProbesFindingIsWritten(doors: TheRiskWritersDoors, groundId: string, participantId: string | null, words: string, on: Date = new Date()): void {
  if (!groundId || !String(words ?? '').trim() || !doors.anthropic?.extract) return;
  void afterTheRecordChanged(doors, groundId, { participantId, words: withoutBankDetails(String(words)), on }).catch(() => null);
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
  for (const g of grounds) void afterTheRecordChanged({ prisma, anthropic: theEngine }, g.id);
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

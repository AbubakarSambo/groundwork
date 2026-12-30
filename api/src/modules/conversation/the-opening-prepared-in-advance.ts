import { whatIsOpenFor, theOpeningFrom } from './the-one-thing-today';
import { ONE_VOICE } from './prompt-library';
import { theOrganisationsZone, THE_PRODUCTS_OWN_ZONE } from '../../common/the-organisations-own-day';
import { theQuietHoursNow } from '../../common/the-clock';
import { whereTheCheckInsWorkStands } from './where-the-check-ins-work-stands';

/**
 * EACH PERSON'S OPENER AND FIRST QUESTION, PREPARED IN ADVANCE (Hafsah, 3 November 2026 night, answers 1 to 3; fix plan, release batch 1,
 * group 7, item 1).
 *
 * Opening a check-in made two model calls while the person waited: the session plan (about 4.3 seconds) and then the opener (about 2.7).
 * Now, at the end of a session, and again when something relevant changes before the next one, the opener and the first question of
 * that person's next session are prepared from the record and the session plan, and stored with a note of what they were based on.
 *
 * - It is a stored draft only. It sits on the next session's own row, inside its plan, which already exists and is NOT_STARTED; nothing
 *   here starts a session, writes a turn or counts as a round.
 * - When the person opens the check-in and nothing has changed since the draft, the opener and first question are shown straight away,
 *   with no model call. If something has, a plain fact line from the record is shown straight away and the question is prepared fresh.
 * - The opener is one plain fact from the record, by name ("Joseph, Juja Hardware said they would pay the deposit today."). It is always
 *   followed by the first question, and never stands alone.
 * - With nothing of that kind on record, in a person's first session the model writes the whole opening from the record, which says what
 *   the check-in is. From their second session on the opener is their name ("Hi Tunde.") and the first question is the model's own, from
 *   the whole record: their own risks first, what moved since last time (the 19 December demo recording, issue 3). The product used to say "Joseph,
 *   nothing is open from last time." here, which was untrue whenever the open thing was one this short list does not read (release test,
 *   21 November 2026, bugs 6 and 11), so the line says nothing about the record.
 *
 * Only the sessions of somebody it waits on are prepared: the lead of a team checks in when she chooses, so she has no next session to prepare.
 */

/** What the draft was based on, so an open can tell whether anything relevant changed since. */
export interface WhatItRestsOn {
  /** The fact line as the record gave it then. It changes with a new wait, a payment, a deal or a promise carried over. */
  line: string;
  /** The record's own question after the line, or null with nothing open. Not compared: the line and the things already carry it. */
  asks?: string | null;
  /** The things on record behind it, by key. */
  things: string[];
  /**
   * Each thing's facts as the check-in's account said them then (one-source plan, step 4): where it stands, its due day, what is filed on it, its
   * waits and what was said of it since. A draft kept before these were is read as changed, and prepared again.
   */
  facts?: string[];
  /** The lead's latest decision about them: praise, a plan, a deadline or a reassignment. The account does not hold these. */
  lastLeadDecisionAt: string | null;
  /**
   * The day it was prepared for, where the office is (the 19 December demo recording, issue 2). A reply due today is due today only on that
   * day: a draft written the night before asked Tunde about something else on the morning the packaging machinery reply was due, and a
   * draft from a day he did not answer was kept for the next. A new day is a change, so the question is asked again from the day's record.
   */
  day?: string;
}

export interface APreparedOpening {
  /** The fact line, from the record, by name. Empty for a first opening the model wrote whole (whatAFirstOpeningRestsOn). */
  line: string;
  /** The first question, from the record and the session plan, building on the line; or, with no line, the whole first opening. */
  question: string;
  preparedAt: string;
  /** A note of what it was based on, in plain words, for whoever reads the row. */
  basedOn: string;
  restsOn: WhatItRestsOn;
}

/** The key it is kept under inside the next session's plan. */
export const KEPT_IN_THE_PLAN_AS = 'preparedOpening';


/** The opener as the person reads it: the fact line, then the first question. Never the line alone. */
export function theOpeningAsRead(line: string, question: string): string {
  return `${line.trim()} ${question.trim()}`.trim();
}

const latest = (rows: { at?: Date | string | null }[]): string | null => {
  const times = rows.map((r) => (r?.at ? new Date(r.at).getTime() : NaN)).filter((t) => Number.isFinite(t));
  return times.length ? new Date(Math.max(...times)).toISOString() : null;
};

/**
 * What a draft for this person would rest on, read from the record now. Null where no draft is made (see whatIsOpenFor), and null where
 * nothing on the record's short list is open: then the model writes the opening from the whole record.
 */
export async function whatItWouldRestOn(
  prisma: any,
  who: { groundId: string; participantId: string; sessionNumber?: number | null; now?: Date },
): Promise<WhatItRestsOn | null> {
  const open = await whatIsOpenFor(prisma, who);
  /*
   * WITH NOTHING ON THE SHORT LIST, A GREETING BY NAME, AND THE MODEL'S OWN FIRST QUESTION FROM THE WHOLE RECORD (the 19 December demo recording,
   * issue 3), from their second session on: the first keeps the model's whole opener, which says what the check-in is. So every session
   * after the first opens with a real question, prepared in advance and sent as the opening message itself.
   */
  const opening = open ? theOpeningFrom(open.firstName, open.things, !!open.late, open.label ?? 'your check-in')
    ?? (open.hadASessionBefore ? { line: open.firstName ? `Hi ${open.firstName}.` : 'Hello.', question: null } : null) : null;
  if (!open || !opening) return null;
  return theDayAndTheLeadsLastWord(prisma, who, open.organizationId, { line: opening.line, asks: opening.question, things: open.things.map((t) => t.key), facts: open.facts });
}

/**
 * WHAT A FIRST OPENING, WRITTEN WHOLE BY THE MODEL, RESTS ON (recording 18, F1.8). With nothing on the short list in a person's first
 * session, the model writes the whole opening from the record, which says what the check-in is. Tunde opened his first check-in and
 * waited 39 seconds for that first line, because it was only ever written while he waited. It is prepared in advance like every other
 * opening, and rests on what it was written from: the brief as he may read it, his role, and where the check-in's work stands for him.
 * Null where this is not such an opening (whatItWouldRestOn gives one, or no opening is prepared for them at all).
 */
export async function whatAFirstOpeningRestsOn(
  prisma: any,
  who: { groundId: string; participantId: string; checkInId: string; sessionNumber?: number | null; now?: Date },
): Promise<WhatItRestsOn | null> {
  const open = await whatIsOpenFor(prisma, who);
  if (!open || open.hadASessionBefore || theOpeningFrom(open.firstName, open.things, !!open.late, open.label ?? 'your check-in')) return null;
  const [ground, them, theRecord] = await Promise.all([
    Promise.resolve(prisma?.ground?.findUnique?.({ where: { id: who.groundId }, select: { brief: true, toldToParticipants: true } })).catch(() => null),
    Promise.resolve(prisma?.groundParticipant?.findUnique?.({ where: { id: who.participantId }, select: { roleAsDescribed: true } })).catch(() => null),
    whereTheCheckInsWorkStands(prisma, { groundId: who.groundId, participantId: who.participantId, id: who.checkInId }).catch(() => ''),
  ]);
  const facts = [(ground as any)?.brief, (ground as any)?.toldToParticipants, (them as any)?.roleAsDescribed, theRecord].map((f) => String(f ?? ''));
  return theDayAndTheLeadsLastWord(prisma, who, open.organizationId, { line: '', asks: null, things: [], facts });
}

/** The day it is prepared for, where the office is, and the lead's latest decision about them: what every opening rests on besides its facts. */
async function theDayAndTheLeadsLastWord(
  prisma: any,
  who: { participantId: string; now?: Date },
  organizationId: string,
  rest: Omit<WhatItRestsOn, 'day' | 'lastLeadDecisionAt'>,
): Promise<WhatItRestsOn> {
  const decisions = await Promise.resolve(prisma?.personLeadAction?.findFirst?.({ where: { participantId: who.participantId }, orderBy: { createdAt: 'desc' }, select: { createdAt: true } })).catch(() => null);
  const zone = (await theOrganisationsZone(prisma, organizationId).catch(() => null)) ?? THE_PRODUCTS_OWN_ZONE;
  return {
    day: new Intl.DateTimeFormat('en-CA', { timeZone: zone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(who.now ?? theQuietHoursNow()),
    ...rest,
    lastLeadDecisionAt: latest([{ at: (decisions as any)?.createdAt }]),
  };
}

/** Nothing relevant changed since the draft: the same fact line, the same things, and no update, decision or wait change since. */
export function nothingChangedSince(prepared: APreparedOpening, now: WhatItRestsOn): boolean {
  const was = prepared.restsOn;
  return was.line === now.line
    && was.day === now.day
    && was.things.join('|') === now.things.join('|')
    && !!was.facts && was.facts.join('\n') === (now.facts ?? []).join('\n')
    && was.lastLeadDecisionAt === now.lastLeadDecisionAt;
}

/** The plain note kept with it: what it was written from, and when. */
export function whatItWasBasedOn(restsOn: WhatItRestsOn, preparedAt: Date, planned: boolean): string {
  const from = [
    restsOn.things.length ? `the record's ${restsOn.things.length === 1 ? 'one open thing' : `${restsOn.things.length} open things`}` : 'the record, with nothing open',
    restsOn.lastLeadDecisionAt ? `the lead's decisions up to ${restsOn.lastLeadDecisionAt}` : null,
    planned ? 'the session plan' : null,
  ].filter(Boolean).join(', ');
  return `Prepared on ${preparedAt.toISOString()} from ${from}.`;
}

/** The draft kept inside a session's plan, or null. */
export function thePreparedOpeningIn(sessionPlan: unknown): APreparedOpening | null {
  const p = (sessionPlan as any)?.[KEPT_IN_THE_PLAN_AS];
  return p && typeof p.line === 'string' && typeof p.question === 'string' && p.question.trim() && p.restsOn ? p as APreparedOpening : null;
}

/**
 * The draft on this person's next session that nothing relevant has changed since, or null. The one reading of a ready draft, for the
 * check-in, the screen's first line and the notices sent before it opens.
 */
export async function theDraftNothingHasChangedSince(
  prisma: any,
  who: { groundId: string; participantId: string; sessionNumber?: number | null; now?: Date },
): Promise<APreparedOpening | null> {
  const row = await Promise.resolve(prisma?.checkIn?.findFirst?.({
    where: { groundId: who.groundId, participantId: who.participantId, status: 'NOT_STARTED', isSetup: false, isSelfCorrection: false, ...(who.sessionNumber != null ? { sessionNumber: who.sessionNumber } : {}) },
    orderBy: { sessionNumber: 'asc' }, select: { sessionPlan: true },
  })).catch(() => null);
  const prepared = thePreparedOpeningIn((row as any)?.sessionPlan);
  if (!prepared) return null;
  const now = await whatItWouldRestOn(prisma, who).catch(() => null);
  return now && nothingChangedSince(prepared, now) ? prepared : null;
}

/**
 * What the model is told when only the question is to be written: the line is already said, first, and its question follows it. The line
 * is the product's (it carries the dates the model must not quote); the question is the model's, about what that line names. Its freedom
 * to ask "a better one the session plan gives you" let it ask about another item: Tunde's line named the packaging machinery reply that
 * was due, and the question asked about the spare parts (the 20 December demo run, F5.E4). The record's own question is context only.
 */
export function writeOnlyTheQuestion(line: string, recordsQuestion?: string | null): string {
  return [
    'THE OPENING LINE IS ALREADY WRITTEN, FROM THE RECORD, AND IS SAID FIRST, WORD FOR WORD:',
    `"${line}"`,
    'Write only the first question that follows it: one plain sentence, in your own words, ending in a question mark. It asks about what that line names, and where the line names more than one thing, about each of them. Ask about nothing the line does not name.',
    ...(recordsQuestion ? [`For context, the record's own question about the same thing is "${recordsQuestion}". Ask about the same thing, in your own words.`] : []),
    'Do not repeat the line, do not greet them, and do not say what this check-in is for.',
    /* The opener speaks as "I", never "we" (round 51: "what happened with Carrefour Junction since we last spoke?"). */
    ONE_VOICE,
  ].join('\n');
}

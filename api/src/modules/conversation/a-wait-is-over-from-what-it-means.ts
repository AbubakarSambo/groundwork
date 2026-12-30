import { whenAWaitBegan } from '../grounds/when-a-wait-began';
import { isEvaluationCheckIn } from '../reports/is-this-an-evaluation-check-in';
import { theMessagesSentThroughGroundwork } from './what-was-sent-through-groundwork';
import { theDayTheyMeant } from '../grounds/when-a-handoff-is-due';
import { theOpenWaits } from '../account/a-wait-is-open';
import { theAccountOf } from '../account/the-account';
import { theLinesALaterWordReplaced } from './who-may-read-a-line';

/**
 * A WAIT IS OVER FROM WHAT THE RECORD MEANS, NOT FROM ITS WORDS (Hafsah, 29 October 2026; two-week check, FN-007).
 *
 * Aisha waited on Njeri for "confirmation that FN-007 has been raised". Njeri said on 16 October that Jamii Clinics paid FN-007, and
 * said it again, in other words, more than twenty times over three months. Njeri was still told on 19 January "Aisha is waiting on you
 * for confirmation that FN-007 has been raised, since 19 October". Three word rules read the wait and the lines (a-wait-said-done-is-
 * cleared, a-wait-is-over-across-the-organisation), and none of them knew that a fee note paid was a fee note raised. Every new way of
 * saying it needed a new rule, and the next way of saying it was always missed.
 *
 * Now the model reads each open wait against the record, the way a good manager would: the lines said about it in any of the
 * organisation's check-ins (never one about a single person), by anybody, before or after it was raised (never what the conversation that raised it said up to then), and
 * any correction that was backed. It decides whether the wait is over, and which line or item shows it. The product writes only that the
 * wait is over, on the day of that line; nobody's words move between check-ins. Nothing here approves or writes money or leave: those
 * keep their fixed rules. A wait the model does not end stays open, and when the model cannot be reached it stays open until the next read.
 *
 * THE ONLY WAY A WAIT ENDS (fix plan 15, U2; D-02-R14-05, D-12-R14-02). Besides this reading, the reading of the conversation itself could write
 * a wait as over (its status), and word rules ran when the model was out. Musa's promise to forward the insurance PDF was read as the wait on it
 * over, and the weekly report said Achieng was no longer waiting while every other page said the PDF was missing; Mercy's wait for Peter's
 * re-inspection of Chemka 2 was written already over, at the moment it was raised, eight hours before Peter passed it. Now a wait ends here
 * only, on a line that says the thing was done or answered, named by its id, or by the lead's own answer to a wait on her (the board's yes).
 *
 * WHEN IT IS DUE FOLLOWS THE NEWEST WORD (D-02-R15-02). Achieng said finance would sign the valuation "on Tuesday", and later "finance now
 * signs the valuation on Wednesday, not Tuesday". The same reading says when a later line moves the time a wait is due, in that line's own
 * words, so every page says Wednesday. The words are kept only when they are in that line.
 */

export interface AWaitToJudge {
  id: string;
  groundId: string;
  fromParticipantId: string;
  onParticipantId: string | null;
  onLabel: string | null;
  what: string;
  createdAt: Date | string;
  waitingSince?: Date | string | null;
  /** The conversation it was read from. */
  sourceCheckInId?: string | null;
  /** When it is due, in the words said. */
  dueSaid?: string | null;
  /** What happens once it ends, as written with what it is for. */
  then?: string | null;
  /** The item it is about: the reading of that item's lines says when it ends, never this one. */
  workItemId?: string | null;
}
export interface AWitness {
  /** A line on record, or a correction that was backed. */
  id: string;
  who: string;
  /** Kind of line ("what happened", "a worry", "a promise"), or "correction". */
  kind: string;
  where: string;
  on: Date | string;
  text: string;
  /**
   * What Groundwork read the line to mean, with the question it answered (the record line's summary, D-238). "Done." said to "Has the reply
   * on the packaging machinery come?" names nothing on its own (the 21 December demo run, F2.7; bcf460a48).
   */
  meant?: string | null;
  /** People this is by, as user ids (one person in several check-ins is one person). */
  byUserId?: string | null;
  /** The conversation a line was said in; none for a correction. */
  checkInId?: string | null;
  /** Whose line it is, as their place in its check-in; none for anything but a line. */
  participantId?: string | null;
}
/** `saidBy`: the person whose line it was (their place in that check-in), for a line said in a check-in. */
export interface AWaitOver { id: string; clearedAt: Date; witnessId: string; saidBy?: string | null }
/** A wait whose time a later line moved: the new time in that line's own words, and when that line was said. */
export interface AWaitMoved { id: string; dueSaid: string; saidOn: Date; witnessId: string }
/** A wait that still stands for what a later line says it is for: what it is for and what happens once it ends, both from that line. */
export interface AWaitReworded { id: string; what: string; then: string | null; witnessId: string }

export const WAIT_OVER_PROMPT_KEY = 'record.a-wait-is-over';
export const WAIT_OVER_PROMPT = `You keep the record of a team's work. Each wait below is somebody waiting on somebody else, or on something outside the team, for a thing. Decide for each wait whether the record now shows it is over, the way a sharp, fair manager would read it.

A wait is over when the record shows the thing came, happened, was done, was given, was decided, or is no longer needed, in any words: a fee note paid was raised, a reply filed means the revisions to it were done, "Jamii paid FN-007" ends a wait for confirmation that FN-007 was raised, "I approved the KES 4,500 price" ends a wait for a decision on that price. It is also over when the one waiting says they are not waiting for it any more, or the one it waits on says, believably, that nothing is owed.

Read how each wait was raised to know what was asked. When what was asked was somebody's answer, yes or agreement, it is over when they gave it, whoever reports it: when the wait was raised as "I asked Achieng for the second check on the 21st", "Achieng said yes to the 21st" ends it. When what was asked is a thing to be sent, made, changed or done, a yes is only a promise and the wait stays open until a line shows the thing was done: "I got it, I will have the form retyped on Monday" and "Yes, you get the PDF from me at the handover on Tuesday" leave the form and the PDF still waited for.

A wait is not over when the record only shows a promise, a plan, a hope, a reminder or a chase, or when only part of the thing came: one person's proof does not end a wait on the whole team. It is not over from a line about a different thing, a different customer or a different deal (FN-006 is not FN-007; a sale to Juja Hardware says nothing about a price somebody else is waiting on). Something else that happened to the same thing does not answer what was asked about it: a fee note raised does not give the day it will be paid, and a promise to tell somebody is not telling them. When lines disagree, the newest line from somebody who would know wins, and a line with a document or a slip weighs more than a line without. But one person's word never ends a wait another person is in when the one waiting has said otherwise that same day or later: Hamid saying the electrician came on Wednesday does not end Wairimu's wait when she said that morning the electrician still has not come. That wait stays open until a document shows it, or the one waiting says it came; the difference between them is raised in the check-in, never settled by one of them. The one waiting can always end their own wait.

Name, for each wait you end, the one line or item that shows it, by its id from the list, and say in one short sentence why that line ends that wait. Never end a wait without one. When you are not sure, leave it open.

For a wait that stays open, when a later line moves the time it is due ("finance now signs on Wednesday, not Tuesday"), give it under "moved": the wait's id, the line's id, and the new time copied word for word from that line ("on Wednesday"). Only when the line says the new time.

A wait is not over when a later line only says the thing was named wrongly and the same need stands for the right thing: "there is no controller to buy, what I need approved is 8,500 for a pressure switch" leaves the approval of 8,500 waited for. Give it under "reworded": the wait's id, the line's id, and what the wait is for now, in a few plain words from that line, in the way the wait is written ("approval of 8,500 shillings to buy a pressure switch for Chemka 2"), and what happens once it ends, from that line, in the same way ("the pressure switch can be bought and Chemka 2 can pump again"). The wait is rewritten whole from that line: leave "then" empty when the line does not say what follows, and never keep a thing the line says was named wrongly.`;

export const WAIT_OVER_SCHEMA = {
  name: 'the_waits_that_are_over',
  description: 'For each wait the record shows is over, its id and the id of the line or item that shows it.',
  input_schema: {
    type: 'object',
    properties: {
      over: {
        type: 'array',
        items: {
          type: 'object',
          properties: { waitId: { type: 'string' }, shownBy: { type: 'string' }, why: { type: 'string' } },
          required: ['waitId', 'shownBy', 'why'],
        },
      },
      moved: {
        type: 'array',
        items: {
          type: 'object',
          properties: { waitId: { type: 'string' }, shownBy: { type: 'string' }, when: { type: 'string' } },
          required: ['waitId', 'shownBy', 'when'],
        },
      },
      reworded: {
        type: 'array',
        items: {
          type: 'object',
          properties: { waitId: { type: 'string' }, shownBy: { type: 'string' }, what: { type: 'string' }, then: { type: 'string' } },
          required: ['waitId', 'shownBy', 'what', 'then'],
        },
      },
    },
    required: ['over'],
  },
};

const day = (d: Date | string) => new Date(d).toISOString().slice(0, 10);

/** What the model is handed: the waits, and the lines and items that may bear on them, each by id. */
export function theWaitsAsked(waits: { w: AWaitToJudge; waiting: string; on: string; where: string; raisedAs?: string[] }[], witnesses: AWitness[]): string {
  const ws = waits.map(({ w, waiting, on, where, raisedAs }) => {
    const due = String(w.dueSaid ?? '').trim() ? `, due "${String(w.dueSaid).trim()}"` : '';
    const as = (raisedAs ?? []).length ? `, raised as "${raisedAs!.map((t) => String(t).replace(/\s+/g, ' ').trim()).join(' ').slice(0, 400)}"` : '';
    const then = String(w.then ?? '').trim() ? `, and once it ends "${String(w.then).trim()}"` : '';
    return `- ${w.id}: ${waiting} is waiting on ${on} for "${w.what}"${then}${due}, since ${day(whenAWaitBegan(w)!)}, in ${where}${as}`;
  }).join('\n');
  const ls = witnesses
    .slice()
    .sort((a, b) => new Date(a.on).getTime() - new Date(b.on).getTime())
    .map((x) => `- ${x.id}: ${x.who}, ${x.kind}, in ${x.where}, on ${day(x.on)}: "${String(x.text).replace(/\s+/g, ' ').slice(0, 400)}"${x.meant ? ` (as Groundwork read it, with the question it answered: ${String(x.meant).replace(/\s+/g, ' ').slice(0, 300)})` : ''}`)
    .join('\n');
  return `The waits still open:\n${ws}\n\nWhat the record holds that may bear on them, oldest first:\n${ls || '- nothing'}`;
}

/** What the model said, made safe: only a wait it was handed, only with a witness it was handed, cleared on the later of the two days. */
export function theWaitsOverMadeSafe(raw: any, waits: AWaitToJudge[], witnesses: AWitness[]): AWaitOver[] | null {
  if (!raw || typeof raw !== 'object' || !Array.isArray(raw.over)) return null;
  const byWait = new Map(waits.map((w) => [w.id, w]));
  const byWitness = new Map(witnesses.map((x) => [x.id, x]));
  const out: AWaitOver[] = [];
  for (const o of raw.over) {
    const w = byWait.get(String(o?.waitId ?? ''));
    const x = byWitness.get(String(o?.shownBy ?? ''));
    if (!w || w.workItemId || !x || !String(o?.why ?? '').trim() || out.some((y) => y.id === w.id)) continue;
    const clearedAt = new Date(Math.max(new Date(w.createdAt).getTime(), new Date(x.on).getTime()));
    out.push({ id: w.id, clearedAt, witnessId: x.id, ...(x.participantId ? { saidBy: x.participantId } : {}) });
  }
  return out;
}

/** The times the model said a later line moved, made safe: only a wait it was handed and did not end, only with a line it was handed, and only words in that line. */
export function theWaitsMovedMadeSafe(raw: any, waits: AWaitToJudge[], witnesses: AWitness[], over: readonly AWaitOver[]): AWaitMoved[] {
  if (!raw || typeof raw !== 'object' || !Array.isArray(raw.moved)) return [];
  const byWait = new Map(waits.map((w) => [w.id, w]));
  const byWitness = new Map(witnesses.map((x) => [x.id, x]));
  const out: AWaitMoved[] = [];
  for (const m of raw.moved) {
    const w = byWait.get(String(m?.waitId ?? ''));
    const x = byWitness.get(String(m?.shownBy ?? ''));
    const when = String(m?.when ?? '').replace(/\s+/g, ' ').trim();
    if (!w || !x || !when || when.length > 80 || over.some((o) => o.id === w.id) || out.some((y) => y.id === w.id)) continue;
    if (!String(x.text ?? '').replace(/\s+/g, ' ').toLowerCase().includes(when.toLowerCase())) continue;
    if (when.toLowerCase() === String(w.dueSaid ?? '').trim().toLowerCase()) continue;
    out.push({ id: w.id, dueSaid: when, saidOn: new Date(x.on), witnessId: x.id });
  }
  return out;
}

/**
 * WHAT A WAIT IS FOR FOLLOWS THE NEWEST WORD, AND IS NEVER AN END (retest 22, D-12-R22-02). Daniel said there was no controller to buy and the
 * 8,500 he needs approved is for a pressure switch; the reading ended his wait, so the approval he still needs went from Lilian's board. This
 * reading is the one owner of what a wait is for: only a wait it was handed and did not end, only with a line it was handed. It is rewritten
 * whole, its "then" with its "what" (retest 23, D-12-R23-01: the Blockers row still said "the replacement pump controller can be bought").
 */
export function theWaitsRewordedMadeSafe(raw: any, waits: AWaitToJudge[], witnesses: AWitness[], over: readonly AWaitOver[]): AWaitReworded[] {
  if (!raw || typeof raw !== 'object' || !Array.isArray(raw.reworded)) return [];
  const byWait = new Map(waits.map((w) => [w.id, w]));
  const byWitness = new Map(witnesses.map((x) => [x.id, x]));
  const out: AWaitReworded[] = [];
  for (const r of raw.reworded) {
    const w = byWait.get(String(r?.waitId ?? ''));
    const x = byWitness.get(String(r?.shownBy ?? ''));
    const what = String(r?.what ?? '').replace(/\s+/g, ' ').trim().replace(/[.]+$/, '');
    if (!w || !x || !what || what.length > 200 || over.some((o) => o.id === w.id) || out.some((y) => y.id === w.id)) continue;
    if (what.toLowerCase() === String(w.what ?? '').trim().toLowerCase()) continue;
    const then = String(r?.then ?? '').replace(/\s+/g, ' ').trim().replace(/[.]+$/, '');
    out.push({ id: w.id, what, then: then && then.length <= 200 ? then : null, witnessId: x.id });
  }
  return out;
}

/* The words that name a thing: a reference ("FN-007") or a word of four letters or more that is not one every wait has. */
const COMMON = new Set(['confirmation', 'update', 'updates', 'decision', 'reply', 'response', 'answer', 'about', 'their', 'there', 'from', 'with', 'that', 'this',
  'have', 'been', 'what', 'when', 'some', 'into', 'they', 'them', 'your', 'will', 'still', 'waiting', 'next', 'more', 'information', 'word', 'news']);
export const theNamingWords = (t: string): string[] => {
  const refs = (String(t ?? '').match(/\b[A-Za-z]{1,6}-?\d{2,8}\b/g) ?? []).map((r) => r.toLowerCase().replace(/-/g, ''));
  const words = String(t ?? '').toLowerCase().replace(/[^a-z0-9' -]+/g, ' ').split(/[\s-]+/).map((w) => w.replace(/'s$/, '').replace(/s$/, ''))
    .filter((w) => w.length >= 4 && !COMMON.has(w) && !/^\d/.test(w));
  return [...new Set([...refs, ...words])];
};

/**
 * Which lines and items to hand the model for these waits. Not a decision, only what to read: the lines of the people in each wait,
 * in any check-in, and any line or item that names the same thing or the same people.
 */
export function theWitnessesFor(waits: { w: AWaitToJudge; names: string[]; userIds: string[]; waiterUserId?: string | null }[], all: AWitness[], perWait = 30): AWitness[] {
  const chosen = new Map<string, AWitness>();
  for (const { w, names, userIds, waiterUserId } of waits) {
    /*
     * ONLY WHAT WAS SAID AFTER IT WAS RAISED, OR BY SOMEBODY ELSE (release test, 21 November 2026, bugs 35 and 40; retest 14, D-02-R14-03 and
     * D-02-R14-05). What the conversation that raised a wait said up to that moment, and what the one waiting had said before it, is what they
     * knew when they said they were waiting: it never ends the wait. Wairimu's "a second Kilimani run is possible from 1 December" beside her
     * wait for delivery slots, and Achieng's "The certificate itself landed yesterday" before she said she was waiting for Musa to forward the
     * PDF on Tuesday, are not handed back. What anybody says after it is, the same conversation included: Hamid said he asked Achieng for the
     * second plug check, and a minute later "Achieng said yes to the 21st".
     */
    const raised = new Date(w.createdAt).getTime();
    const knownWhenRaised = (x: AWitness) => new Date(x.on).getTime() <= raised
      && ((!!w.sourceCheckInId && !!x.checkInId && x.checkInId === w.sourceCheckInId) || (!!waiterUserId && x.byUserId === waiterUserId));
    const elsewhere = all.filter((x) => !knownWhenRaised(x));
    const thing = theNamingWords(w.what);
    const people = names.flatMap((n) => theNamingWords(n));
    const scored = elsewhere
      .map((x) => {
        const said = new Set(theNamingWords(`${x.text} ${x.meant ?? ''}`));
        const thingHits = thing.filter((t) => said.has(t)).length;
        const byThem = !!x.byUserId && userIds.includes(x.byUserId);
        const names = people.some((p) => said.has(p));
        const score = thingHits * 3 + (byThem ? 2 : 0) + (names ? 1 : 0) + (x.kind === 'correction' ? 5 : 0);
        return { x, score, relevant: thingHits > 0 || (byThem && new Date(x.on).getTime() >= new Date(w.createdAt).getTime()) || x.kind === 'correction' };
      })
      .filter((s) => s.relevant)
      .sort((a, b) => b.score - a.score || new Date(b.x.on).getTime() - new Date(a.x.on).getTime())
      .slice(0, perWait);
    for (const s of scored) chosen.set(s.x.id, s.x);
  }
  return [...chosen.values()];
}

type Engine = { extract: (p: string, h: { role: 'user' | 'assistant'; content: string }[], t: any, o?: any) => Promise<any> };
type Prompts = { getActive: (key: string) => Promise<{ content: string } | null> } | null | undefined;

const KIND: Record<string, string> = {
  PROGRESS: 'what happened', WORRY: 'a worry', COMMITMENT: 'a promise', INTENT: 'what they mean to do', TENSION: 'a disagreement',
  TOLERANCE: 'what they will put up with', ASK: 'something they asked for', TIMEFRAME: 'a time they gave', SUCCESS_DEFINITION: 'what success looks like',
  OPERATING_DIFFERENCE: 'how they work',
};

let whatFollows: ((over: AWaitOver) => Promise<unknown>) | null = null;
/** What follows a wait's end, whoever's reading ends it: set once, by the conversation (the line its waiter's own word confirms). */
export function whatFollowsTheEndOfAWait(fn: (over: AWaitOver) => Promise<unknown>): void {
  whatFollows = fn;
}

/**
 * A WAIT ENDS HERE ONLY (recording 18, F4.E5). Two readings ended waits: this one, from what the record means, and the reading of an item's
 * lines, which moves the item. The packaging machinery's wait was ended here at 07:22 while the item's reading left the item waiting, and
 * Ask said in two sentences that it was still waiting and that its wait had ended. A wait about an item now ends with that item's reading,
 * a wait about no item ends with this one, and both write it here, with what follows.
 */
export async function endTheWait(prisma: any, over: AWaitOver): Promise<boolean> {
  const done = await prisma.groundDependency.updateMany({ where: { id: over.id, clearedAt: null }, data: { status: 'CLEARED', clearedAt: over.clearedAt, endedByLineId: over.witnessId } });
  if (!done?.count) return false;
  await Promise.resolve(whatFollows?.(over)).catch(() => undefined);
  return true;
}

/** What each batch of waits was last read with, for each database, so a wait is not asked about again until something new bears on it. */
const lastReadIn = new WeakMap<object, Map<string, string>>();

/**
 * Reads every open wait in the organisation of this check-in against the record, and clears those the model shows are over. `extra`
 * is a correction somebody made that was backed (in Ask), read as one more line. Returns the waits cleared, or null when the model
 * could not be reached, so the caller may fall back to the word rules.
 */
export async function clearTheWaitsTheRecordEnds(
  prisma: any,
  engine: Engine | null | undefined,
  prompts: Prompts,
  groundId: string,
  extra: AWitness[] = [],
): Promise<(AWaitOver[] & { reworded?: AWaitReworded[] }) | null> {
  if (!engine?.extract) return null;
  const here = await Promise.resolve(prisma.ground?.findUnique?.({ where: { id: groundId }, select: { organizationId: true } })).catch(() => null);
  const grounds: any[] = here?.organizationId
    ? ((await Promise.resolve(prisma.ground?.findMany?.({ where: { organizationId: here.organizationId }, select: { id: true, scenario: true, label: true } })).catch(() => [])) ?? [])
    : ((await Promise.resolve(prisma.ground?.findMany?.({ where: { id: groundId }, select: { id: true, scenario: true, label: true } })).catch(() => [])) ?? []);
  const shared = grounds.filter((g) => !isEvaluationCheckIn(g.scenario));
  const ids = shared.map((g) => g.id);
  if (!ids.length) return [];
  const labelOf = new Map(shared.map((g) => [g.id, String(g.label ?? 'a check-in')]));
  const waits: AWaitToJudge[] = (await prisma.groundDependency.findMany({
    where: theOpenWaits({ groundId: { in: ids } }),
    select: { id: true, groundId: true, fromParticipantId: true, onParticipantId: true, onLabel: true, what: true, then: true, createdAt: true, waitingSince: true, sourceCheckInId: true, dueSaid: true, workItemId: true },
  })) ?? [];
  const people: any[] = (await prisma.groundParticipant.findMany({
    where: { groundId: { in: ids } },
    select: { id: true, groundId: true, userId: true, nameGiven: true, user: { select: { firstName: true, lastName: true } } },
  })) ?? [];
  const byId = new Map(people.map((p) => [p.id, p]));
  /* A correction reads only the waits it can bear on: those its person is in, and those about the same thing. */
  if (extra.length) {
    const said = new Set(extra.flatMap((x) => theNamingWords(x.text)));
    const users = new Set(extra.map((x) => x.byUserId).filter(Boolean));
    const bears = (w: AWaitToJudge) => theNamingWords(w.what).some((t) => said.has(t))
      || users.has(byId.get(w.fromParticipantId)?.userId) || (!!w.onParticipantId && users.has(byId.get(w.onParticipantId)?.userId));
    waits.splice(0, waits.length, ...waits.filter(bears));
  }
  if (!waits.length) return [];
  const nameOf = (pid: string | null | undefined): string => {
    const p = pid ? byId.get(pid) : null;
    return p ? ([p.user?.firstName, p.user?.lastName].filter(Boolean).join(' ') || String(p.nameGiven ?? '').trim() || 'somebody') : 'somebody';
  };
  const theirName = (userId: string): string => {
    const p = people.find((x) => x.userId === userId);
    return p ? ([p.user?.firstName, p.user?.lastName].filter(Boolean).join(' ') || String(p.nameGiven ?? '').trim() || 'somebody') : 'somebody';
  };
  const lines: any[] = (await prisma.recordEntry.findMany({
    /* A line replaced by a later word of theirs is not what they say now (T5): the later line is read instead. */
    where: { disputedAt: null, replacedAt: null, participant: { groundId: { in: ids } } },
    select: { id: true, participantId: true, checkInId: true, type: true, text: true, summary: true, createdAt: true, participant: { select: { groundId: true, userId: true } } },
  })) ?? [];
  /*
   * NO WORK ITEMS (release test, 22 November 2026, bug 19). A work item's stage is built from the very lines read here, so it said the same
   * thing twice, and a deal's stage was read as the end of a wait about that deal: "Naivas is at the stage Quoted" ended Chidi's wait for
   * Fatuma's pricing approval two minutes after he said it was still with her, and Today told Wairimu he was no longer waiting. The lines
   * people said are the one source.
   */
  const all: AWitness[] = [
    ...lines.map((l) => ({
      id: l.id, who: nameOf(l.participantId), kind: KIND[String(l.type)] ?? 'a line', where: labelOf.get(l.participant?.groundId) ?? 'a check-in',
      on: l.createdAt, text: String(l.text ?? '').replace(/\[INFERRED:[^\]]*\]/g, '').trim(), meant: l.summary ?? null, byUserId: l.participant?.userId ?? null, checkInId: l.checkInId ?? null, participantId: l.participantId ?? null,
    })),
    /* What people told each other through Groundwork is what they said, read where it is kept (R12-6): a lead's yes sent to the person
       waiting on it ends that wait like a line said in a check-in would. */
    ...(await theMessagesSentThroughGroundwork(prisma, { organizationId: here?.organizationId })).map((m) => ({
      id: m.id, who: theirName(m.byUserId), kind: 'a message sent through Groundwork', where: `a message to ${theirName(m.toUserId)}`,
      on: m.on, text: m.words, byUserId: m.byUserId, checkInId: null,
    })),
    ...extra,
  ];
  /* The version that runs: the one stored and in use, read through the prompts service or, from a part without one (the risk writer), from the same table. */
  const version = await Promise.resolve(prompts ? prompts.getActive(WAIT_OVER_PROMPT_KEY) : prisma.promptVersion?.findFirst?.({ where: { key: WAIT_OVER_PROMPT_KEY, isActive: true }, orderBy: { version: 'desc' } })).catch(() => null);
  const prompt = version?.content ?? WAIT_OVER_PROMPT;
  const cleared: AWaitOver[] & { reworded?: AWaitReworded[] } = Object.assign([] as AWaitOver[], { reworded: [] as AWaitReworded[] });
  let reached = false;
  const lastRead = lastReadIn.get(prisma) ?? new Map<string, string>();
  lastReadIn.set(prisma, lastRead);
  const BATCH = 12;
  for (let i = 0; i < waits.length; i += BATCH) {
    const batch = waits.slice(i, i + BATCH);
    const framed = batch.map((w) => {
      const onUser = w.onParticipantId ? byId.get(w.onParticipantId)?.userId : null;
      return {
        w, waiting: nameOf(w.fromParticipantId), on: w.onParticipantId ? nameOf(w.onParticipantId) : (String(w.onLabel ?? '').trim() || 'somebody outside the team'),
        where: labelOf.get(w.groundId) ?? 'a check-in',
        names: [nameOf(w.fromParticipantId), w.onParticipantId ? nameOf(w.onParticipantId) : String(w.onLabel ?? '')],
        userIds: [byId.get(w.fromParticipantId)?.userId, onUser].filter(Boolean) as string[],
        waiterUserId: byId.get(w.fromParticipantId)?.userId ?? null,
        /* How it was raised: the lines of the message it was raised in, which are dated by that message as the wait is. */
        raisedAs: lines.filter((l) => l.participantId === w.fromParticipantId && new Date(l.createdAt).getTime() === new Date(w.createdAt).getTime()).map((l) => String(l.text ?? '')),
      };
    });
    const witnesses = theWitnessesFor(framed, all);
    const key = batch.map((w) => w.id).join(',');
    const seen = witnesses.map((x) => x.id).sort().join(',');
    if (!extra.length && lastRead.get(key) === seen) { reached = true; continue; }
    /* Part of the read, which an answer waits for, so it never queues behind a report (a-person-never-waits-behind-a-report.ts). */
    const raw = await engine.extract(prompt, [{ role: 'user', content: theWaitsAsked(framed, witnesses) }], WAIT_OVER_SCHEMA, { theRecord: true }).catch(() => null);
    const safe = theWaitsOverMadeSafe(raw, batch, witnesses);
    if (!safe) continue;
    reached = true;
    lastRead.set(key, seen);
    for (const o of safe) if (await endTheWait(prisma, o)) cleared.push(o);
    for (const m of theWaitsMovedMadeSafe(raw, batch, witnesses, safe)) {
      await prisma.groundDependency.updateMany({ where: { id: m.id, clearedAt: null }, data: { dueSaid: m.dueSaid, dueOn: theDayTheyMeant(m.dueSaid, m.saidOn) } });
    }
    for (const r of theWaitsRewordedMadeSafe(raw, batch, witnesses, safe)) {
      const done = await prisma.groundDependency.updateMany({ where: { id: r.id, clearedAt: null }, data: { what: r.what, then: r.then } });
      if (done?.count) cleared.reworded!.push(r);
    }
  }
  return reached ? cleared : null;
}

/*
 * THE DAY A WAIT BEGAN, PUT RIGHT WITH THE WORDS IT WAS RAISED IN (retest 34, D-20-R33-01). A wait's first day is read from the words it was
 * raised in, when it is raised, and kept. Omari raised his wait on Equity as "I sent the bank confirmation requests to KCB and Equity on
 * Monday", put it right in Ask to "on Tuesday 12 January", and the line was replaced; the wait kept 11 January, so Zuri's board said he
 * waited on Equity from 11 January. A wait raised in words a correction replaced since it was last written is read again, once, from the
 * words now in their place, by the same reader of waits.
 */
export const THE_DAY_A_WAIT_BEGAN_PROMPT = 'Each wait below was raised in words the person who raised it has since put right. Read the words now in their place, said on the day given, and give the day the wait began as those words say it, as YYYY-MM-DD. Leave the day empty where the words now in their place do not say when it began.';
export const THE_DAY_A_WAIT_BEGAN_SCHEMA = {
  name: 'the_day_each_wait_began',
  description: 'For each wait, its id and the day it began as the words now in place say it.',
  input_schema: {
    type: 'object',
    properties: {
      began: { type: 'array', items: { type: 'object', properties: { waitId: { type: 'string' }, day: { type: 'string', description: 'YYYY-MM-DD, or empty.' } }, required: ['waitId', 'day'] } },
    },
    required: ['began'],
  },
} as const;

export async function theDaysTheWaitsBeganPutRight(prisma: any, engine: Engine | null | undefined, groundId: string): Promise<number> {
  if (!engine?.extract || !groundId) return 0;
  const replaced = await theLinesALaterWordReplaced(prisma, groundId);
  if (!replaced.length) return 0;
  const account = await theAccountOf(prisma, groundId, new Date()).catch(() => null);
  if (!account) return 0;
  const asked = account.waits.map((w: any) => {
    const raisedIn = replaced.filter((r) => r.participantId === w.fromParticipantId && r.on.getTime() === new Date(w.createdAt).getTime()
      && r.replacedAt.getTime() > new Date(w.updatedAt ?? 0).getTime());
    const now = raisedIn.flatMap((r) => account.lines.filter((l: any) => l.checkInId === r.checkInId && l.participantId === r.participantId && new Date(l.createdAt).getTime() === r.replacedAt.getTime()));
    return { w, said: raisedIn[0]?.on ?? null, raisedAs: raisedIn.map((r) => r.text), now: now.map((l: any) => String(l.text)) };
  }).filter((x) => x.now.length && x.said);
  if (!asked.length) return 0;
  const read: any = await engine.extract(THE_DAY_A_WAIT_BEGAN_PROMPT, [{ role: 'user', content: asked.map((x) => `- ${x.w.id}: waiting for "${x.w.what}", raised on ${day(x.said!)} as "${x.raisedAs.join(' ')}". The words now in their place: "${x.now.join(' ')}"`).join('\n') }], THE_DAY_A_WAIT_BEGAN_SCHEMA).catch(() => null);
  if (!read) return 0;
  let n = 0;
  for (const x of asked) {
    const given = String((Array.isArray(read?.began) ? read.began : []).find((b: any) => String(b?.waitId) === x.w.id)?.day ?? '').trim();
    const began = /^\d{4}-\d{2}-\d{2}$/.test(given) ? new Date(`${given}T00:00:00.000Z`) : null;
    /* Never after the day it was said, as when it was raised (D-315A). Read once: the write moves updatedAt past the correction. */
    const waitingSince = began && !Number.isNaN(began.getTime()) && began.getTime() <= x.said!.getTime() ? began : x.w.waitingSince ?? null;
    const done = await Promise.resolve(prisma.groundDependency.updateMany({ where: { id: x.w.id }, data: { waitingSince } })).catch(() => null);
    if (done?.count && began) n += 1;
  }
  return n;
}

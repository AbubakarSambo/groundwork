/**
 * A CORRECTION, IN ANY WORDS, IS CHECKED LIKE A CLAIM (the first principle, 22 October; Hafsah, 27 October 2026; fix plan, pattern 2).
 *
 * "That's not right, I sent the Kilele proof on Monday." Groundwork checks the record and the proof, asks for the proof naturally when it
 * is not there, never accuses, and when it holds up says plainly what it changed. What changes is the record itself, not a line kept
 * beside it: a promise it holds is marked done or not done, or a line of theirs is taken off, and every page reads the record, so the
 * board, the lead's morning, My work and Ask all say the new thing, and it is never said again. A number Groundwork worked out is
 * answered with how it was counted and from what; where the person is right, the thing it was counted from is corrected, and the
 * count follows. Nothing they type in Ask is written to the record as their words (Ask is private, always).
 *
 * The model reads; the product writes. Only an id from the list the model was handed can be changed, and only on a verdict of "backed".
 * The check never writes the reply: it says what it found, the writes run, and the reply is written afterwards from what they changed
 * (the-reply-to-a-correction.ts; retest 22, D-02-R22-01).
 *
 * A CORRECTION THAT HOLDS CLOSES EVERYTHING IT SETTLES (Halden round 3, group 8; "errors get fixed in the conversation", point 3; "once
 * fixed stays fixed"). It could close one promise, one line or one wait, the one the check named, so a disagreement it settled was said
 * again and an item it showed done stayed waiting. It now names every promise, line, wait and item it settles, and each is written.
 */
import { theDayInItsSentence } from '../grounds/when-a-wait-began';
import { theDayTheReadingGave } from '../conversation/what-happened-to-what-they-said';
import { A_REMARK_ABOUT_A_PERSON, A_FACT_ABOUT_THE_WORK } from '../conversation/the-assessment';

/** `who`: somebody else's promise, in a check-in they run (retest 21, D-02-R21-01); their own has none. */
/** `settledOn`: the day a settled promise is kept as done or not done, so a day put wrong can be put right (D-02-R23-02). */
export interface APromiseTheyMade { id: string; table: 'commitment' | 'todo'; text: string; status: 'DONE' | 'NOT_DONE' | 'UNKNOWN' | 'DROPPED'; checkIn: string; madeOn: string; who?: string; settledOn?: string; due?: string }
/** What a correction shows a promise now is: ended one of three ways, or OPEN again, still to do (retest 32, D-17-R32-02). */
export type WhatAPromiseNowIs = 'DONE' | 'NOT_DONE' | 'DROPPED' | 'OPEN';
const WHAT_A_PROMISE_NOW_IS: readonly WhatAPromiseNowIs[] = ['DONE', 'NOT_DONE', 'DROPPED', 'OPEN'];
export interface ALineOfTheirs { id: string; text: string; checkIn: string; on: string; proof: boolean }
export interface ANumberShownThem { name: string; says: string; howItIsCounted: string }
/**
 * A wait the person is in: somebody waiting on them, or them waiting on somebody, as it stands now. `endedOn`: the day it ended, where it has
 * (retest 23, D-02-R23-01: Otieno's wait for the electrician's number had ended, and was handed over only by being left out, so the check read
 * his line asking for it and asked Achieng for proof of what was already settled).
 */
export interface AWaitOfTheirs {
  id: string;
  /** Somebody is waiting on them (true), or they are waiting on somebody (false). */
  onYou: boolean;
  what: string;
  checkIn: string;
  /** The day it began, or the day it was said where nobody gave one (theDayOfAWait). */
  since?: string | null;
  saidOn?: string | null;
  /** The day it ended, said; '' where it ended on a day not kept; null while it is still open. */
  endedOn?: string | null;
}

/**
 * A WAIT AS A SENTENCE, the one way it is said to the model, so what the model says back reads as a person would say it (recording 16,
 * F1.10: handed "You are waiting on somebody for the ministry's approval, since 14 October 2026, still open", Ask told Tunde "I also have
 * your wait for the ministry's approval starting from 14 October 2026"). "You have been waiting for the ministry's approval since 14
 * October 2026, in the Federal requests check-in." Handed that, the check still wrote "your wait for IDEC approval ... starting on Wednesday
 * 14 October 2026" in found, which the reply repeats (recording 17, F1.10), so the prompt says to name a wait the way it is given.
 */
export function aWaitSaid(w: AWaitOfTheirs): string {
  const where = w.checkIn.trim() ? `, in the ${w.checkIn.trim().replace(/^the\s+/i, '').replace(/\s+check-?in$/i, '')} check-in` : '';
  const { since, told } = theDayInItsSentence(w, w.onYou ? 'They' : 'You');
  if (w.endedOn == null) return `${w.onYou ? `Somebody has been waiting on you for ${w.what}` : `You have been waiting for ${w.what}`}${since}${where}.${told}`;
  const until = w.endedOn ? ` until ${w.endedOn}` : '';
  return `${w.onYou ? `Somebody waited on you for ${w.what}` : `You waited for ${w.what}`}${w.since ? ` from ${w.since}` : ''}${until}${where}.${told} That wait has ended.`;
}
/** What they told Groundwork in Ask before this message, newest first: their own words, read only for them. */
export interface WhatTheyToldAskBefore { on: string; says: string }
/** The kinds a line on the record may be, read from its own words. */
export const THE_KINDS_OF_A_LINE = ['PROGRESS', 'COMMITMENT', 'ASK', 'WORRY', 'INTENT', 'TENSION'] as const;
export type AKindOfLine = (typeof THE_KINDS_OF_A_LINE)[number];

/**
 * A line from an assessment: id is "<checkInId>#<itemId>", with the check-in it was said in (retest 22, D-12-R22-01: Daniel's pump check-in
 * lines were read as his S3-12 lines, and Ask told him S3-12 "already says" the pressure switch).
 */
export interface ALineShown { id: string; says: string; who: string; on: string; checkIn?: string }
/**
 * An item on a board: theirs, or any item in a check-in they run (retest 22, D-08-R22-01: Amani's "Thursday" stakeholder was not in the list,
 * so Ask said four times that no such row existed). Where it stands, the stages it may be put at, and who keeps it. `runsIt`: their name or
 * keeper may be corrected, as the lead corrects them on the board.
 */
export interface AnItemOfTheirs { id: string; name: string; stage: string | null; stages: string[]; checkIn: string; kind?: string; keeper?: string | null; runsIt?: boolean; groundId?: string }
/** Somebody in a check-in they run, who may keep an item there. */
export interface APersonTheyLead { id: string; name: string; checkIn: string }

export interface WhatTheRecordHolds {
  promises: APromiseTheyMade[];
  lines: ALineOfTheirs[];
  numbers: ANumberShownThem[];
  /** The waits they are in, as they stand: open, or ended and when (two-week check: "Aisha is waiting on you for FN-007" months after it was paid). */
  waits?: AWaitOfTheirs[];
  /** What they told Groundwork in Ask before, so what they already said and Groundwork already settled is not asked about again (D-02-R23-01). */
  toldAskBefore?: WhatTheyToldAskBefore[];
  /** Today, as their organisation says it, so a day they give in words ("Monday afternoon") can be read as a date. */
  today?: string;
  /** Lines Groundwork showed them from the assessments, that they may read: the line a "That's not right" is about is among these. */
  facts?: ALineShown[];
  /** Items on the boards that are theirs, and every item in the check-ins they run, with where each stands and who keeps it. */
  items?: AnItemOfTheirs[];
  /** The people in each check-in they run, by their place in it: who may keep an item there. */
  people?: APersonTheyLead[];
  /** In check-ins they run: each question Groundwork still means to ask and each claim it still wants proof of, so "that is settled" can close it. */
  asks?: AnAskStillOpen[];
  /** In check-ins they run: what each other person said, not yet confirmed, so "it reached me, I have it" confirms that line (D-04-R1-01). */
  received?: ALineTheyMayConfirm[];
  /**
   * What they sent Groundwork, newest first: each file they added and each email or message they wrote it, by name or subject, with the day and
   * the time it came. It was always empty, so "I sent the meter report on Monday evening" could never be found (channels month, run 13, R13-10).
   */
  documents: ADocumentTheySent[];
  /** By email, the mail from Groundwork they replied to: what they are most likely correcting. */
  repliedTo?: string | null;
  /** Who runs each check-in they are in and do not run, by name: whose decision a day off, or anything else that is not theirs to settle, is. */
  runBy?: { name: string; checkIn: string }[];
  firstName: string;
}

/**
 * A file or message they sent, with what it holds where it is text (HALIMA'S SHEET, channels month, run 14, R14-12). "The sheet I sent on
 * Monday adds to 15.92" was checked against a file name: the check could not add the sheet up, thought for ninety seconds and more, and
 * then said it did not have the sheet. What the file holds is given with it, so the check reads it as a manager would.
 */
export interface ADocumentTheySent { name: string; on: string; says?: string; /** Set for a file kept on a check-in, so a correction of what Groundwork read from it is kept on it. */ id?: string }

export interface AnAskStillOpen { id: string; who: string; says: string; checkIn: string }
/** A line somebody else said in a check-in they run, with their own place in that check-in, which is who confirms it. */
export interface ALineTheyMayConfirm { id: string; who: string; says: string; checkIn: string; on: string; byParticipantId: string }

/**
 * already_held: the record already says what they say, so nothing was wrong and nothing changes (the 21 December demo run, F1.10).
 * new_fact: nothing on record speaks of it, so there is no line to put right, and what they say is taken as given. "I'm going to be off TUESDAY
 * 12 january. fix it" was said two minutes after "can i get friday off", and he was asked which line he meant (31 December 2026).
 */
export type AVerdict = 'backed' | 'already_held' | 'contradicted' | 'needs_proof' | 'new_fact' | 'unclear';

export interface TheCorrectionChecked {
  verdict: AVerdict;
  /**
   * What the check found in the record, in plain sentences, for the reply that is written after the writes (the-reply-to-a-correction.ts):
   * what it checked, what it found and when, and what would show it. Never what changed: nothing has been written when the check decides.
   */
  found: string;
  /**
   * Only on "backed": every promise of theirs whose state the correction shows: done, not done, or called off (DROPPED, the promise store's own
   * ending for a promise that will not happen and that nobody failed; D-12-R23-04), or OPEN again, where Groundwork showed it ended and they say it
   * is still to do (D-17-R32-02). `on`: the day it happened, where the speaker gave one (D-02-R23-02: Achieng's "Monday afternoon").
   */
  promises: { id: string; nowIs: WhatAPromiseNowIs; on?: Date; due?: Date; says?: string; sameAs?: string }[];
  /** Only on "backed": every line of theirs they take back or say is not true, which comes off the record. Never a line that only rested on it (fix round 30, DB). */
  linesOff: string[];
  /**
   * Only on "backed": every item whose stage the correction shows, at one of its own stages, or, in a check-in they run, whose name or keeper it
   * corrects, or that they take off its board (`off`; D-08-R23-02: a milestone read from "Thursday" and one from a person's name, "Halima").
   */
  items: { id: string; stage?: string; name?: string; keeper?: string; off?: boolean }[];
  /** Each line Groundwork showed that was wrong, and what it should say, with the kind its new words are: kept on that line as held up (backed) or unproven. */
  lines: { id: string; nowSays: string; kind: AKindOfLine }[];
  /**
   * Only on "backed": how their own work stands now (how far it has got, that it will be late), each as a new line about the promise or line it
   * is about, never in place of it (retest 23, D-03-R23-01: Moses's progress replaced his plan and his promise went with it). `about` is the id of
   * that promise or line; `kind` is what the new words are.
   */
  news: { about: string; says: string; kind: AKindOfLine }[];
  /** Only on "backed": every ask still open in a check-in they run that they say is settled. */
  settled: string[];
  /** Only on "backed": every line somebody else said in a check-in they run that they say reached them, confirmed by them. */
  received: string[];
  /** Ids the check named that are not on the lists it was handed, so nothing could be written for them. */
  notOnRecord: string[];
  /** Only on "backed": every file they sent whose reading the correction puts right, and what is true about it, in one full sentence. */
  documents: { id: string; nowSays: string }[];
}

export const CORRECTION_PROMPT_KEY = 'ask.check-a-correction';
export const CORRECTION_PROMPT = `Somebody has told Groundwork, a work assistant, that something it showed them is wrong, or given the true fact or figure instead, or told it how their work stands now, or, as the lead, how their team's work stands: something done, delivered or received, a promise kept or not kept, how far something has got, or that it will be late. You check it against their own record, the way a good manager would: calmly, without accusing anybody, and only from what the record holds.

First, in holds, name what the record below holds about the very thing they mean, whichever way it says it: the id of each promise, line, wait, item, ask or file, or the name of a number or of a file with no id, exactly as it is given. The email they are replying to is what Groundwork said to them, not the record. Leave holds empty when the record holds nothing about it. Then decide.

Decide one verdict:
- backed: the record or a document they added shows what they say, and something Groundwork held or showed them said otherwise. In found, say to them, as "you", what you checked and what you found and when.
When they say they sent something ("I sent the meter report on Monday evening", "check my email from Monday"), they mean what they sent Groundwork: look for it in what they sent. When it is there, the verdict is backed: in found, say what came and when ("Your routes file came in on Monday 25 January at 6:20 in the evening."). Never say Groundwork cannot look at their email.
- already_held: what Groundwork holds already says what they say, so nothing it held was wrong and nothing changes. In found, say what it holds and where that came from ("Your letter from the Ministry of Finance is dated 14 October 2026, and that is the date I have for it."). Never tell them they are right, as if Groundwork had it wrong.
- needs_proof: nothing on record shows it yet. In found, say what was looked for and not found, and ask, naturally and in one sentence, for the one thing that would show it (the payment message, the signed order, the email, the photo).
- contradicted: the record clearly says otherwise. In found, quote where and when it says so, kindly, and ask what is true now.
- new_fact: only when holds is empty. Nothing on record speaks of the thing they mean, one way or the other, but what they say is true now is plain: something they are telling Groundwork for the first time, or putting right in what was just said ("I said I am off on Tuesday, not Friday", with no day off on record). There is no line to put right and nothing to prove. In found, say the thing itself, once, as they gave it. Never ask which line they mean, where they saw it, or for proof. News about a promise, a line or an item on the lists below is never this: it is backed, and goes in news.
- unclear: what they say is true instead cannot be told from their words, or it could be about more than one thing on record. In found, ask which line or number they mean.

Nothing has been written while you decide. What you name below is written afterwards, and the reply to them is written from what was actually written, by another step. So found says only what the record shows: never that anything was or will be changed, noted, marked, settled, ended or kept.

When they question a number, say how it was counted and from what (you are given this), then decide as above.

When they correct what Groundwork read from a file they sent (a date, an amount, a name, what is due), read the file and what Groundwork read from it. What Groundwork held is that reading and the record, never what their message says it held, the day the file came or a day in the file's name. When the reading says otherwise and the file shows what they say, or the file does not show that thing at all, their word about their own file is backed. When the file says otherwise, it is contradicted.

Whoever runs a check-in decides what its board holds: when they say an item there is not a piece of work at all, such as a day or a person read as a milestone, or that it should not be there, that is backed, and the item comes off.

How their own work stands now, in their own words (how far it has got, that it will be late, that it is done or did not happen), is their word about their own work, as they would give it in a check-in, so it is backed and needs no proof. It is news, not a correction: what they said before was true when they said it, and it stays. Put each piece of news in news, as a new line about the promise, line or item it is about (its id), in one full sentence that says what they told you, by their name, with everybody in it named ("Moses says he has fixed two more of the nine tanks, and that he will not finish them all by 26 February.", "Achieng says she handed Faith a new gate book on Wednesday, and Faith is already writing seal numbers in it."). It is the record's sentence about what they said, never their words: it never starts with "I", and never says "her" or "him" for somebody it has not named. Give it with the kind its own words are: PROGRESS for what happened or how far it has got, COMMITMENT only for a new promise of what they will do, ASK for something they need from somebody, WORRY for a risk. Name a promise in promises only when the news settles it: done, or did not happen. A promise that is not yet due and that they say will be late is still open: it stays as it is, and the news says where it stands. A remark about somebody other than the person speaking, rather than a fact about the work, is never news, nor anything else you name below: ${A_REMARK_ABOUT_A_PERSON}. It is what they think of that person, told to Groundwork alone, so it goes on no record anybody else reads. A fact about the work is news even when it names somebody or it is their work: ${A_FACT_ABOUT_THE_WORK}.
When the lead says somebody on her team did what they promised, or that it did not happen, from what she saw or received herself (the customer's signed delivery note in her hand, the call she took), she is the person who received it, as with what other people said that reached her: it is backed, and that promise is settled on her word. Name it, and in found ask her to add what shows it (the signed delivery note), so it is proven.
A promise ends three ways: DONE, NOT_DONE when it was due and did not happen, and DROPPED when it is called off, because the plan changed or what it rested on was taken back, so nobody failed it. A promise Groundwork shows as ended that they say is still to do ("I never called that off, I'll still send the photo on Monday") is OPEN again: what they will still do is their word about their own work, so it is backed. Where they say the day it happened ("on Monday afternoon", "yesterday"), give that day as a date, from today's date below, in on. Where they give no day, give none.

Only when they say a line Groundwork showed is wrong (they may quote it), or take back what it says, is it a correction: name each such line's id and what it should say instead in lines, on any verdict, with the kind the new words are. Each is kept as unproven unless the verdict is backed. A disagreement the correction settles is one of these lines. News about how the work has moved on since is never a line here.

When they take back something they said themselves (they made it up, it was a mistake, forget it), their word is enough, so it is backed. Name in lines every line that holds it, never none, and let nowSays be what is left of that line once everything they took back is gone. An amount they made up for a payment takes the payment with it: "Lot 3 has not been paid, and Lot 4 was paid 900" becomes "Lot 3 has not been paid, and no payment is known for Lot 4.", never "Lot 4 was paid".

What they told Groundwork before is below, with the waits as they stand, open or ended. A wait that has ended is settled: nobody waits for it now, so never ask for proof of it, never say it is still owed, and never treat a line asking for it as still open. Something they already told Groundwork is not asked about again as if it were new.

Only on "backed", name everything the correction settles, from the lists you are given, never only the first: each promise whose state is now known (its id, DONE, NOT_DONE, DROPPED or OPEN, and on where they gave a day), each line of theirs they take back or say is not true (its id, and no other line), each item whose stage it shows (its id, and one of that item's own stages), each item in a check-in they run whose name or keeper they correct (its id, and its right name, or the id of the person who keeps it, from the people of that check-in), each item in a check-in they run that they say is not a piece of work at all or should not be there (its id, and off), each ask still open in a check-in they run that they say is settled (its id), each line somebody else said in a check-in they run that they say reached them or that they have (its id, in received), and each file they sent whose reading it puts right (its id, in documents, with what is true about it in one full sentence that names the file and the true fact). Never any other id.

Write found to them as "you", in short, plain, full sentences that people with basic English understand. Use names. No lists, no colons, no work jargon. Never more than four sentences. Each wait is given to you as a sentence a person would say ("You have been waiting for the ministry's approval since 14 October 2026"): when you name one, say it that way, never as "your wait for" something "starting on" a day.`;

export const CORRECTION_SCHEMA = {
  name: 'the_correction_checked',
  description: 'The verdict on a correction, what the check found in the record, and everything on record it settles, if backed.',
  input_schema: {
    type: 'object',
    properties: {
      holds: { type: 'array', items: { type: 'string' }, description: 'The id, or the name where it has no id, of each thing on the record about the very thing they mean. Empty when the record holds nothing about it.' },
      verdict: { type: 'string', enum: ['backed', 'already_held', 'contradicted', 'needs_proof', 'new_fact', 'unclear'] },
      found: { type: 'string', description: 'What you checked and what the record shows, in plain sentences. Never what was or will be changed.' },
      promises: { type: 'array', items: { type: 'object', properties: { id: { type: 'string' }, is: { type: 'string', enum: [...WHAT_A_PROMISE_NOW_IS] }, on: { type: 'string', description: 'The day it happened, as YYYY-MM-DD, from their words and today\'s date: the day it was done ("they received it on Monday the 18th" is that Monday), the day it was due and did not happen, or the day it was called off ("I took that back on Tuesday" is that Tuesday); an empty string only where they give no day.' }, due: { type: 'string', description: 'Only for a promise still to do that they say itself now happens on another day ("make the brackets Thursday, not Wednesday"): it is OPEN, and this is the new day it is due, as YYYY-MM-DD, from their words and today\'s date. An empty string otherwise.' }, says: { type: 'string', description: 'Only with due: what they will do, as a short action with no day or time in it ("Ring the Birembo in-charge to check the tank is holding"), since the day is kept in due. An empty string otherwise.' }, sameAs: { type: 'string', description: 'Only where they say this promise is the same as another of theirs on the list, kept twice ("the list is on there four times, it is one promise"): the id of the one it repeats, the one to keep. An empty string otherwise.' } }, required: ['id', 'is', 'on'] } },
      linesOff: { type: 'array', items: { type: 'string' }, description: 'Only the lines they take back or say are not true. Never a line that only rested on what they corrected.' },
      items: { type: 'array', items: { type: 'object', properties: { id: { type: 'string' }, stage: { type: 'string' }, name: { type: 'string' }, keeper: { type: 'string' }, off: { type: 'boolean' } }, required: ['id'] } },
      lines: { type: 'array', items: { type: 'object', properties: { id: { type: 'string' }, nowSays: { type: 'string' }, kind: { type: 'string', enum: [...THE_KINDS_OF_A_LINE] } }, required: ['id', 'nowSays', 'kind'] } },
      news: { type: 'array', items: { type: 'object', properties: { about: { type: 'string' }, says: { type: 'string' }, kind: { type: 'string', enum: [...THE_KINDS_OF_A_LINE] } }, required: ['about', 'says', 'kind'] }, description: 'How their own work stands now: each a new line about the promise or line it is about.' },
      settled: { type: 'array', items: { type: 'string' }, description: 'The id of each ask still open in a check-in they run that they say is settled, or no longer to be asked.' },
      received: { type: 'array', items: { type: 'string' }, description: 'The id of each line somebody else said in a check-in they run that they say reached them, or that they have.' },
      documents: { type: 'array', items: { type: 'object', properties: { id: { type: 'string' }, nowSays: { type: 'string' } }, required: ['id', 'nowSays'] }, description: 'Each file they sent whose reading the correction puts right, and what is true about it.' },
    },
    required: ['holds', 'verdict', 'found'],
  },
};

/** How much of what their files hold the check is given, all files together. */
const MOST_OF_THEIR_FILES = 6_000;

/** What the model is handed: the message, and their own record, numbered by id. */
export function theCorrectionAsked(message: string, r: WhatTheRecordHolds): string {
  const promises = r.promises.map((p) => `- ${p.id}: ${p.who ? `${p.who} promised ` : ''}"${p.text}", said in ${p.checkIn} on ${p.madeOn}${p.due ? `, due ${p.due}` : ''}, now ${p.status === 'DONE' ? 'done' : p.status === 'NOT_DONE' ? 'not done' : p.status === 'DROPPED' ? 'called off' : 'open'}${p.settledOn ? `, kept as settled on ${p.settledOn}` : ''}`).join('\n') || '- none';
  const lines = r.lines.map((l) => `- ${l.id}: "${l.text}", in ${l.checkIn} on ${l.on}${l.proof ? ', with a document' : ''}`).join('\n') || '- none';
  const numbers = r.numbers.map((n) => `- ${n.name}: ${n.says} Counted from ${n.howItIsCounted}`).join('\n') || '- none';
  /* What each file holds, as much as the room allows, newest first: what a correction rests on is nearly always the newest. */
  let room = MOST_OF_THEIR_FILES;
  const docs = r.documents.map((d) => {
    const says = String(d.says ?? '').trim().slice(0, Math.max(0, room));
    room -= says.length;
    return `- ${d.id ? `${d.id}: ` : ''}${d.name}, which came on ${d.on}${says ? `. It holds:\n"""${says}"""` : ''}`;
  }).join('\n') || '- none';
  const waits = (r.waits ?? []).map((w) => `- ${w.id}: ${aWaitSaid(w)}`).join('\n') || '- none';
  const toldBefore = (r.toldAskBefore ?? []).map((t) => `- On ${t.on}: "${String(t.says).slice(0, 400)}"`).join('\n') || '- nothing';
  const facts = (r.facts ?? []).map((f) => `- ${f.id}: ${f.who} said "${f.says}"${f.checkIn ? ` in ${f.checkIn}` : ''} on ${f.on}`).join('\n') || '- none';
  const items = (r.items ?? []).map((i) => `- ${i.id}: ${i.kind ? `the ${i.kind} ` : ''}"${i.name}", in ${i.checkIn}${i.keeper ? `, kept by ${i.keeper}` : ''}${i.stages.length ? `, ${i.stage ? `now at ${i.stage}` : 'at no stage yet'}. Its stages are ${i.stages.join(', ')}.` : '.'}`).join('\n') || '- none';
  const people = (r.people ?? []).map((p) => `- ${p.id}: ${p.name}, in ${p.checkIn}`).join('\n');
  const asks = (r.asks ?? []).map((a) => `- ${a.id}: ${a.who}, in ${a.checkIn}: ${a.says}`).join('\n') || '- none';
  const received = (r.received ?? []).map((l) => `- ${l.id}: ${l.who} said "${l.says}" in ${l.checkIn} on ${l.on}`).join('\n') || '- none';
  return `${r.today ? `Today is ${r.today}.\n\n` : ''}${r.firstName} wrote: "${message}"

What they told Groundwork before this, in Ask, newest first:
${toldBefore}

Their promises, and, in the check-ins they run, every promise somebody else made (named by who made it), open, settled or called off. One they say now happens on another day, still to do, is named OPEN with the new day it is due in due. One they say is the same as another of theirs, kept twice, names the one it repeats in sameAs, and is the copy, never called off. A deadline they give for the work or a target as a whole ("all 15 by 26 March, that is the deadline Patrick set") moves none of their promises: a promise moves only when they say that promise moves. A lead who says one of these is done or did not happen, or on which day it was done, is correcting the record about her team, as she would her own:
${promises}

What they said in their check-ins. When they take back something they said themselves ("I was wrong about the burnt board, forget the 11,200"), that is their word about their own words, and it is backed: it needs no proof. A correction changes only what their words are about. Name in linesOff only each line they take back or say is not true; where they say what is true instead, name each line Groundwork showed in lines with what it now says. Every other line stays as it is, even one that rested on what they corrected, such as a plan for what to do if something did not happen, or somebody's approval of it: it was true when it was said. A promise of theirs that rested on what they took back is called off (their promise to forward the 11,200 quote they withdrew: DROPPED in promises), but only when it cannot be kept now. A promise that can still be kept stays as it is, even when it is about the same thing: a promise to send a photo of a payment voucher stands when they say the payment has not gone through yet, because the voucher is still there:
${lines}

Numbers Groundwork showed them, and how each was counted:
${numbers}

What they sent Groundwork, files and emails, newest first:
${docs}
${r.repliedTo ? `\nThe email from Groundwork they are replying to, which is most likely what they say is wrong:\n"""${String(r.repliedTo).slice(0, 2500)}"""\n` : ''}

The waits they are in, as they stand now, open or ended:
${waits}

Lines Groundwork showed them:
${facts}

Items on the boards that are theirs, and every item in the check-ins they run. In a check-in they run, a name or a keeper they say is wrong is theirs to correct, as on the board, and it is backed:
${items}${people ? `\n\nThe people in the check-ins they run, who may keep an item there:\n${people}` : ''}

In the check-ins they run, what Groundwork still means to ask and the proof it still wants. When they say one is settled, or not to be asked any more, that is their decision and it is backed: name each one it covers in settled.
${asks}

In the check-ins they run, what other people said that nobody has confirmed yet. When they say something one of these people said they sent or did reached them, or that they have it, they are the person who received it, so their word confirms it and it is backed: name each line in received. This is never a correction of their own words.
${received}`;
}

/** What the model said, made safe: an id it was not handed is dropped, and nothing changes unless the verdict is "backed". */
export function theVerdictMadeSafe(raw: any, r: WhatTheRecordHolds): TheCorrectionChecked | null {
  if (!raw || typeof raw !== 'object' || typeof raw.found !== 'string') return null;
  const verdicts: AVerdict[] = ['backed', 'already_held', 'contradicted', 'needs_proof', 'new_fact', 'unclear'];
  const said = verdicts.includes(raw.verdict) ? (raw.verdict as AVerdict) : 'unclear';
  /* A new fact is about nothing on record. Where the check names something that is, it is their word about that thing, and is backed, so its news is kept. */
  const onRecord = new Set([...r.promises, ...r.lines, ...(r.facts ?? []), ...(r.waits ?? []), ...(r.items ?? []), ...(r.asks ?? []), ...(r.received ?? []), ...r.documents].map((x) => x.id).filter(Boolean));
  const itNames = Object.values(raw).flatMap((v) => (Array.isArray(v) ? v : [])).some((x: any) => onRecord.has(typeof x === 'string' ? x : x?.about ?? x?.id));
  const verdict: AVerdict = said === 'new_fact' && itNames ? 'backed' : said;
  const found = raw.found.replace(/\s+/g, ' ').trim();
  const backed = verdict === 'backed';
  const list = (x: unknown): any[] => (backed && Array.isArray(x) ? x : []);
  const once = <T extends { id: string }>(xs: T[]): T[] => xs.filter((x, i) => xs.findIndex((y) => y.id === x.id) === i);
  const promises = once(list(raw.promises)
    .filter((p) => typeof p?.id === 'string' && r.promises.some((x) => x.id === p.id) && WHAT_A_PROMISE_NOW_IS.includes(p.is))
    .map((p) => { /* The day it happened, a day said in words is the speaker's, and the store keeps it (D-02-R23-02). */ const on = theDayTheReadingGave(p.on); /* The day it is now due is ahead, never a day it happened (retest 40, D-03-R38-01). */ const due = p.is === 'OPEN' && typeof p.due === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(p.due.trim()) ? new Date(`${p.due.trim()}T00:00:00Z`) : null; return { id: p.id as string, nowIs: p.is as WhatAPromiseNowIs, ...(on ? { on } : {}), ...(due && Number.isFinite(due.getTime()) ? { due, ...(typeof p.says === 'string' && p.says.trim() ? { says: p.says.trim() } : {}) } : {}), ...(typeof p.sameAs === 'string' && p.sameAs !== p.id && r.promises.some((x) => x.id === p.sameAs) ? { sameAs: p.sameAs } : {}) }; }));
  const kindOf = (k: unknown): AKindOfLine => ((THE_KINDS_OF_A_LINE as readonly string[]).includes(String(k)) ? (k as AKindOfLine) : 'PROGRESS');
  const linesOff = [...new Set(list(raw.linesOff).filter((id) => typeof id === 'string' && r.lines.some((l) => l.id === id)) as string[])];
  /* A stage only from the item's own stages; a name, a keeper or a take-off only in a check-in they run, a keeper only from its people. */
  const items = once(list(raw.items)
    .map((i) => ({ i, mine: (r.items ?? []).find((x) => x.id === i?.id) }))
    .filter(({ mine }) => !!mine)
    .map(({ i, mine }) => {
      const stage = typeof i?.stage === 'string' && mine!.stages.includes(i.stage.trim()) && i.stage.trim() !== mine!.stage ? i.stage.trim() : undefined;
      const name = mine!.runsIt && typeof i?.name === 'string' && i.name.trim() && i.name.trim().length <= 120 && i.name.trim() !== mine!.name ? i.name.trim() : undefined;
      const keeper = mine!.runsIt && typeof i?.keeper === 'string' && (r.people ?? []).some((p) => p.id === i.keeper && p.checkIn === mine!.checkIn) ? (i.keeper as string) : undefined;
      const off = mine!.runsIt && i?.off === true;
      const it: TheCorrectionChecked['items'][number] = off ? { id: i.id as string, off } : { id: i.id as string, ...(stage ? { stage } : {}), ...(name ? { name } : {}), ...(keeper ? { keeper } : {}) };
      return it;
    })
    .filter((i) => i.off || i.stage || i.name || i.keeper));
  /* Unclear names nothing, a new fact is about no line, and already held changes nothing, so no line is kept as unproven either. */
  const lines: TheCorrectionChecked['lines'] = ['unclear', 'new_fact', 'already_held'].includes(verdict) ? [] : once<TheCorrectionChecked['lines'][number]>((Array.isArray(raw.lines) ? raw.lines : [])
    .filter((l: any) => typeof l?.id === 'string' && (r.facts ?? []).some((f) => f.id === l.id) && typeof l?.nowSays === 'string' && l.nowSays.trim())
    .map((l: any) => ({ id: l.id as string, nowSays: (l.nowSays as string).trim().slice(0, 600), kind: kindOf(l.kind) })));
  /* News is about a promise, a line or an item they were handed: its own new line, never in place of one. The lead's word on her team's gate
     book is about the item, and was dropped for having no line of hers to sit on (fix round 25, D-02-R25-05). */
  const news = list(raw.news)
    .filter((n) => typeof n?.about === 'string' && typeof n?.says === 'string' && n.says.trim() && [...r.promises, ...r.lines, ...(r.facts ?? []), ...(r.items ?? [])].some((x) => x.id === n.about))
    .map((n) => ({ about: n.about as string, says: (n.says as string).replace(/\s+/g, ' ').trim().slice(0, 600), kind: kindOf(n.kind) }))
    .filter((n, i, xs) => xs.findIndex((y) => y.says === n.says) === i);
  const settled = [...new Set(list(raw.settled).filter((id) => typeof id === 'string' && (r.asks ?? []).some((a) => a.id === id)) as string[])];
  const received = [...new Set(list(raw.received).filter((id) => typeof id === 'string' && (r.received ?? []).some((l) => l.id === id)) as string[])];
  /* What it named that was not handed to it: nothing is written for it, and the reply hears that it was not found. */
  const handed = new Set<string>([...r.promises.map((x) => x.id), ...r.lines.map((x) => x.id), ...(r.items ?? []).map((x) => x.id), ...(r.facts ?? []).map((x) => x.id), ...(r.asks ?? []).map((x) => x.id), ...(r.received ?? []).map((x) => x.id)]);
  const named = [...list(raw.promises).map((p) => p?.id), ...list(raw.linesOff), ...list(raw.items).map((i) => i?.id), ...list(raw.settled), ...list(raw.received), ...list(raw.lines).map((l) => l?.id), ...list(raw.news).map((n) => n?.about)];
  const notOnRecord = !backed ? [] : [...new Set(named.filter((id) => typeof id === 'string' && id && !handed.has(id)) as string[])];
  const documents = once(list(raw.documents)
    .filter((d) => typeof d?.id === 'string' && r.documents.some((x) => !!x.id && x.id === d.id) && typeof d?.nowSays === 'string' && d.nowSays.trim())
    .map((d) => ({ id: d.id as string, nowSays: (d.nowSays as string).replace(/\s+/g, ' ').trim().slice(0, 600) })));
  return { verdict, found, promises, linesOff, items, lines, news, settled, received, notOnRecord, documents };
}

export async function checkTheCorrection(
  engine: { extract: (p: string, h: { role: 'user' | 'assistant'; content: string }[], t: any, o?: any) => Promise<any> },
  prompts: { getActive: (key: string) => Promise<{ content: string } | null> } | null | undefined,
  message: string,
  record: WhatTheRecordHolds,
): Promise<TheCorrectionChecked | null> {
  const version = await prompts?.getActive(CORRECTION_PROMPT_KEY).catch(() => null);
  /*
   * A PERSON WAITS FOR THIS, SO IT THINKS AS A TURN DOES (channels month, run 14, R14-12). It ran on the reports model's own thinking and
   * took 44 to 90 seconds and more, timing out five times in a row on Halima's sheet: it was trying to check a sum from a file name. Given
   * what the file holds, a turn's thinking reads the sheet and adds it up in about fifteen seconds (measured on the run 14 copy: 13 s, against
   * 31 s at a report's medium thinking and 90 s and more at its default).
   */
  const raw = await engine.extract(version?.content ?? CORRECTION_PROMPT, [{ role: 'user', content: theCorrectionAsked(message, record) }], CORRECTION_SCHEMA, { fast: true, anAnswer: true }).catch(() => null);
  return theVerdictMadeSafe(raw, record);
}

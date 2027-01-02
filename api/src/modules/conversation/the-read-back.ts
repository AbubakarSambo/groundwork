/**
 * THE READ-BACK AT THE END OF A CHECK-IN, FROM THE ASSESSMENT, ONCE (docs/fix-plan.md, batch 2 group 4; staging S5 and S6, item 5, and the
 * first principle).
 *
 * WHY. The read-back was built from the conversation's working notes while the end and every page read the close's assessment: two
 * readings of the same words, worded differently (item 5). It arrived in the same message as a new question, so it read twice and left
 * Rita's promise out (S6). And its lines had no ids, so "That's not right, it's two days" could not be tied to the line it corrects and
 * got "I am not sure what this refers to." (S5).
 *
 * NOW. When the check-in reaches its close, the conversation is assessed (the one reading every page reads), and the read-back is that
 * assessment's lines, as the person may read them (theFactsIn), each with the item id kept behind it on the stored assessment
 * (`readBack`). It is sent alone, as the last message before the close, with nothing else in it and no new question. Their reply is read
 * by the model: a correction goes through the same claim probe as any correction (checkTheCorrection, assistant/
 * a-correction-is-checked-like-a-claim.ts) against those lines, and is kept on the item it corrects, so every page changes; Groundwork
 * says plainly what it changed. Anything else goes to the conversation as before. The working-notes read-back is gone.
 *
 * Only their own lines are said back to them (the person's reader), so nothing about them from anybody else, and no judgement, reaches it.
 */
import { theFactsIn, type AFact } from './the-facts-on-record';
import { theirWordsAsSaid, theWordsAlone } from './their-words-as-said';
import type { TheAssessment } from './the-assessment';
import { asTheReader } from '../grounds/what-a-participant-is-told-about-this';

export const THE_READ_BACK_OPENS = 'Here’s what I recorded.';
export const THE_READ_BACK_ASKS = 'Is anything wrong? Tell me and I will put it right.';

/** One line read back, with the item it came from: "<checkInId>#<itemId>", as every correction names a line. */
export interface ALineReadBack { id: string; says: string }

/* What is read back: what they said about the work. Not what was compared with last time (the record already holds it), and not setup. */
const NOT_READ_BACK = /^(?:setup\.|compared\.)/;

/**
 * One line as the person reads it: the assessment's own sentence for the item, written to them, where it wrote one.
 *
 * THE SENTENCE IS THE MODEL'S, NOT STITCHED (release test, 21 November 2026, bugs 9 and 10). The line was built here from pieces: their
 * quoted words, then "which I recorded as" and the item's fields joined with commas, with a word list deciding which words were "a piece of
 * an answer". It read "which I recorded as new shop sign-ups, at One signed with order, one verbal commitment., 20 cartons.", "You said
 * “wait 5 days”." and "You answered “on tues”, which I recorded as on tues, saw Naivas." The assessment now writes each item's line as one
 * whole sentence (`saidBack`), and that is what is said. A corrected item, or one with no sentence, is said in their own words.
 */
export function aLineAsTheyReadIt(f: Pick<AFact, 'words' | 'saidWordForWord'> & { saidBack?: string | null }): string {
  const own = (f.saidBack ?? '').trim();
  if (own) return /[.!?]$/.test(own) ? own : `${own}.`;
  const w = theWordsAlone(f.words);
  if (f.saidWordForWord) return `You said ${theirWordsAsSaid(w, true)}.`;
  /* Said plainly, not quoted: the words are theirs, so "I want 9 a week" is "You want 9 a week", never Groundwork saying "I want". */
  const you = asTheReader(w);
  return `${you.charAt(0).toUpperCase()}${you.slice(1)}.`;
}

/** The read-back from the assessment, or null when it holds nothing of theirs to say back. */
export function theReadBackFrom(a: TheAssessment | null): { text: string; lines: ALineReadBack[] } | null {
  if (!a) return null;
  const theirs = theFactsIn(a, { kind: 'the person', participantId: a.about.participantId })
    .filter((f) => !NOT_READ_BACK.test(f.section) && f.participantId === a.about.participantId)
    .map((f) => ({ f, key: theWordsAlone(f.words).toLowerCase() }))
    .filter((x) => x.key);
  /*
   * ONE THING SAID ONCE, THE FULLER WAY, WHATEVER ORDER THE ITEMS CAME IN (release test, 22 November 2026, bugs 9 and 10). Amani's one
   * message was read into a wait with its whole sentence ("You are waiting on Baraka in operations for the delivery schedule...") and into a
   * number and a date made of pieces of it ("wait 5 days", "by next friday"), which were then said back as quoted fragments beside it. Only
   * a later piece was dropped before, so it depended on the order. Words that sit inside another of their items' words are that item.
   */
  const insideAnother = (x: (typeof theirs)[number], i: number) => theirs.some((y, j) => j !== i && y.key.includes(x.key)
    && (y.key.length > x.key.length || (!!y.f.saidBack && !x.f.saidBack) || (!!y.f.saidBack === !!x.f.saidBack && j < i)));
  /*
   * ONLY WHAT THE ASSESSMENT SAID AS A SENTENCE, WHERE IT SAID ANY (final run, 22 November 2026). An item the model gave no sentence for
   * was said as their quoted words, and those were the fragments still read back ("You said “mercy in procurement says friday”."). Where
   * the assessment wrote sentences, those are the read-back; the other items stay on the record and can be put right through the same
   * "Is anything wrong?". Their own words are quoted only for a conversation the assessment wrote no sentence for at all.
   */
  const kept = theirs.filter((x, i) => !insideAnother(x, i));
  const withSentences = kept.filter(({ f }) => !!f.saidBack);
  const lines: ALineReadBack[] = (withSentences.length ? withSentences : kept)
    .map(({ f }) => ({ id: `${f.checkInId}#${f.itemId}`, says: aLineAsTheyReadIt(f) }));
  if (!lines.length) return null;
  return { text: [THE_READ_BACK_OPENS, ...lines.map((l) => l.says), THE_READ_BACK_ASKS].join('\n'), lines };
}

/**
 * THE LAST MESSAGE BEFORE THE CLOSE IS THE MODEL'S, FROM THE LINES (channels month, run 11, R11-21 and R11-24). Joseph said "All good.
 * Progress is fine", then "Like I said all is fine. I will give more next week.", and read his own vagueness back, framed by two fixed
 * sentences, "Here's what I recorded." and "Is anything wrong? Tell me and I will put it right.", where a manager would have asked one easy
 * question about the Likoni routes or the pickup, or closed plainly. The lines stay the record's (kept with their ids, so a correction names
 * one); what is said around them, and whether they are said at all, is the model's, told what the record now holds. The fixed read-back
 * (theReadBackFrom) is said only when the model wrote nothing.
 */
export function theLastMessageToWrite(lines: readonly ALineReadBack[]): string {
  return [
    'YOUR LAST REPLY WAS NOT SENT TO THE PERSON. The check-in is at its close, and this is what the record now holds from what they said in it, one line each:',
    ...lines.map((l) => `- ${l.says}`),
    'Write your last message before the close, in your own words, as the whole message.',
    'If what they said is specific, say it back to them from these lines and from what they said in this conversation, as their own account of it, and ask whether any of it is wrong, so they can put it right.',
    ...HOW_AN_ACCOUNT_IS_SAID,
    'If all they said is that things are fine, or that they will say more later, do not say these lines back. Either ask one specific question that is easy to answer, drawn from what the record holds about their work, or end the session plainly with one sentence of thanks.',
    'Do not explain this instruction and do not mention it.',
  ].join('\n');
}

/**
 * EVERYTHING UNDERSTOOD, SAID BACK AS IT CLOSES (31 December 2026). The read-back above needs an assessment that has read every message, and the
 * close never waits for one, so most check-ins closed with nothing said back, after the person had been told it would be. Somebody who
 * confirmed three matters, a reply date and what she would do next read only that her check-in was complete. This is written from the
 * conversation, complete, and closes with it; what they put right after is taken as any message is.
 */
const HOW_AN_ACCOUNT_IS_SAID = [
  'Say it as a colleague who was listening would, beginning with the work itself and never with who they are or what their role is. Name every separate thing they told you or confirmed by the name they would know it by: each letter, request, batch, customer, payment or task, with its reference number where there is one. Where the same is true of several, name them all together in one sentence and say it once.',
  'Write it in short paragraphs with a blank line between them: first what was done, then what is waiting and on whom, then what comes next. Leave out a paragraph that has nothing in it, and say nothing in two of them.',
  'With each, give what they said about it: what was done and by whom, what it waits for and from whom, every date, amount and name, and that there is no amount or date yet where they said so. A date, a number or a name read from a letter they sent or pasted counts. So does what they understand, expect, rely on somebody for, worry about or have not agreed yet: say it as that, and never as settled.',
  'Keep apart whose each thing is. What they did is theirs, "you sent". What somebody else did, must do or must decide is said with that person as the one who does it, "the port has to reply", "your team lead decides". They may be reporting for a team, so never say they did, owe or decide something that is another person\'s.',
  'Then say what comes next, in the order of its days, each with its day in full and who does it, and what happens if it does not come where they said so. Leave out no step, day or condition they gave.',
  'If they put something right, say only the corrected thing.',
  'Add nothing they did not say, and never say how well they are doing.',
  'Say only what is so. Never say you will remind, chase, alert, tell or send anybody anything, unless this conversation shows it was asked for and set.',
  'Speak to them as "you". Use no headings, bullets, bold or labels with colons, and join nothing with dashes or dots. Write in the language they wrote in.',
];
export const THE_WHOLE_SAID_BACK = [
  'A work check-in between Groundwork and one person is closing. Below is all of it, and what the record already holds from it where it has been read. Write the last message to that person: their own account of it, complete, so they can see that nothing is missing and put right what is wrong.',
  ...HOW_AN_ACCOUNT_IS_SAID,
  'If all they said is that things are fine, or that they will say more later, thank them in one sentence and say nothing else.',
  'Ask nothing, and end on the last thing that comes next. They are told straight after it that the check-in is finished and what they said is saved, so say neither.',
].join('\n');
/** Said after it where they can write back. */
export const PUT_IT_RIGHT_HERE = 'If anything is missing or wrong, write it here and I will put it right.';

/** The lines read back, kept on the stored assessment, so a reply after it can name the one it is about. */
export function theReadBackKeptOn(column: unknown, lines: ALineReadBack[]): unknown {
  return column && typeof column === 'object' ? { ...(column as object), readBack: lines } : column;
}

/** The lines read back on this check-in, or none. */
export function theLinesReadBackIn(column: unknown): ALineReadBack[] {
  const r = (column as any)?.readBack;
  return Array.isArray(r) ? r.filter((l: any) => l && typeof l.id === 'string' && typeof l.says === 'string') : [];
}

/** Said to the model on the turns after the read-back, for anything that is not a correction. */
export const THE_READ_BACK_WAS_GIVEN = [
  'YOU HAVE SAID BACK WHAT WAS RECORDED AND ASKED WHETHER ANYTHING IS WRONG.',
  'If they say it is right, or have nothing to change, close now in one short sentence with [[SESSION_COMPLETE]]. If they add something new, take it and carry on.',
  'Never read the list back again.',
].join(' ');

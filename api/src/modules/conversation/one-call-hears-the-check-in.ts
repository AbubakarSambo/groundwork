import { Logger } from '@nestjs/common';
import { houseStyle, type ChatTurn } from './anthropic.service';
import { THE_ONE_CALL_RUNS_ON } from './the-model-profile';
import { SESSION_CLOSE_MARKER } from './the-close-marker';
import { PASS_IT_ON_MARKER } from './prompt-library';
import { acrossTheirSessions, nothingYet, type Claim, type WhatWeHave } from './what-we-have-so-far';
import type { AField } from './what-a-complete-answer-holds';

/**
 * ONE CALL HEARS THE CHECK-IN (1 January 2027). Until now one read noted what somebody said, a planner chose the next question from the lead's
 * form, a model wrote the reply, and more checks rewrote it. None of them held the whole conversation, so a question the form held twice was asked
 * twice, and a check-in ended on "I do not know". Here one call reads the whole chat, brings its list of the work up to date (what is known, what
 * they cannot say, what is still open), and from that list decides the next question and whether the check-in is over.
 *
 * Only for whom NEW_CONVERSATION_FOR names (the-lean-conversation.ts): nobody's live check-in runs on it until Hafsah has read its conversations and said yes.
 */

/** What a question can ask about a thing. The model says which its question is, so a question asked before is known by what it asks, not its words. */
export const WHAT_A_QUESTION_ASKS = [
  'what_it_is', 'where_it_stands', 'who_has_it', 'since_when', 'what_is_in_the_way', 'what_was_tried', 'next_step', 'by_when',
  'amount', 'proof', 'which_is_right', 'something_else_about_it', 'anything_else', 'nothing',
] as const;
export type WhatAQuestionAsks = (typeof WHAT_A_QUESTION_ASKS)[number];
/** These name no one thing, so asking one again is not asking the same question again. */
const NAMES_NO_ONE_THING: readonly string[] = ['something_else_about_it', 'anything_else', 'nothing'];

/** One thing they are handling. What is known about it is their own words, held as claims (Claim.item), so it has one home. */
export interface AnItem { id: string; item: string; notKnown: string[]; stillOpen: string[] }
/** A question that reached them: the thing it was about, and what it asked. */
export interface AQuestionPut { item: string; asks: WhatAQuestionAsks }

export const THE_ONE_TURN_SCHEMA = {
  name: 'the_next_message',
  description: 'Your list of their work brought up to date, and the message to send them now.',
  input_schema: {
    type: 'object',
    /* The list is written before the question, and the question before the message, so each follows from the one before it. */
    propertyOrdering: ['they_mean', 'items', 'now_known', 'not_answered', 'they_asked_you', 'corrected_you', 'pass_it_on', 'ends', 'next', 'reply'],
    properties: {
      they_mean: { type: 'string', description: 'What their last message means, read beside your last question, in one plain sentence.' },
      items: {
        type: 'array',
        description: 'Everything they are handling, from the whole conversation. Two names for one thing are one entry.',
        items: {
          type: 'object',
          properties: {
            id: { type: 'string', description: 'The id it has in the list so far. A new thing takes the next number: i1, i2, i3.' },
            item: { type: 'string', description: 'What it is, in a few words.' },
            known: {
              type: 'array',
              description: 'Each thing they have said about it, in any message. What they have since put right is left out.',
              items: {
                type: 'object',
                properties: {
                  words: { type: 'string', description: 'Their own words, copied exactly from one of their messages.' },
                  number: { type: 'string', description: 'The figure in those words, if there is one.' },
                  date: { type: 'string', description: 'The day in those words, if there is one.' },
                  owner: { type: 'string', description: 'Who those words say has it or does it, if they say.' },
                },
                required: ['words'],
              },
            },
            not_known: { type: 'array', items: { type: 'string' }, description: 'What they said they do not know, or that there is none of yet.' },
            still_open: { type: 'array', items: { type: 'string' }, description: 'Each part worth knowing that neither they nor the record have given and that they would know from their own work, what holds it up first. Leave out what you have asked and they have answered, however little they said, what they cannot say and what rests on it, such as the next step or the day, and what is somebody else\'s to know. When they say it is done, the one part is something that shows it, where a photo, a file or a message could and none was given. Empty when it is not theirs, or is a part of their job rather than a piece of work, such as looking after the stores.' },
          },
          required: ['id', 'item', 'known', 'not_known', 'still_open'],
        },
      },
      now_known: { type: 'array', items: { type: 'string' }, description: 'Each line under ON AN EARLIER DAY THEY SAID THEY DO NOT KNOW THESE that a message of theirs today answers, copied exactly. Saying again that they do not know is not an answer.' },
      not_answered: {
        type: 'array',
        description: 'Each question in ALREADY ASKED that they passed over. "I do not know", "not yet" and "none" are answers.',
        items: {
          type: 'object',
          properties: { item: { type: 'string', description: 'The id, as it stands there.' }, asks: { type: 'string', enum: [...WHAT_A_QUESTION_ASKS], description: 'What it asked, as it stands there.' } },
          required: ['item', 'asks'],
        },
      },
      they_asked_you: { type: 'boolean', description: 'True when their last message asks you something or asks for help.' },
      corrected_you: { type: 'boolean', description: 'True only when they say something you said, or something on their record, is wrong or was missed.' },
      pass_it_on: { type: 'boolean', description: 'True only when they ask for something to be told to, or asked of, the person who runs this check-in or somebody they name. What they will do themselves is not this.' },
      ends: {
        type: 'string',
        enum: ['no', 'they_said_they_are_done', 'they_had_nothing_to_add'],
        description: 'they_said_they_are_done: they told you to finish or that they are finished. they_had_nothing_to_add: you asked whether there is anything else, and they said there is not, or you asked it twice in a row and both answers were only that they do not know. Anything else is no, including an answer that tells you something more, even about a thing already on your list, one "I do not know", "none", waiting for somebody, saying what their job is, and asking when or how this ends.',
      },
      next: {
        type: 'object',
        description: 'The question your message asks, taken from still_open, or from not_answered when nothing else is open.',
        properties: {
          item: { type: 'string', description: 'The id of the thing it is about. Empty when it is about none of them.' },
          asks: { type: 'array', items: { type: 'string', enum: [...WHAT_A_QUESTION_ASKS] }, description: 'What it asks for. what_is_in_the_way when it asks what holds something up, in any words. by_when when it asks for a day to come, also the day of their own next step. something_else_about_it only when none of the others fits. which_is_right when two things do not agree, or a document reads differently. anything_else when it asks openly what else there is. nothing when the message asks no question.' },
        },
        required: ['item', 'asks'],
      },
      reply: { type: 'string', description: 'The message to send them. It asks the question in next, and when the check-in ends it asks nothing.' },
    },
    required: ['they_mean', 'items', 'now_known', 'not_answered', 'they_asked_you', 'corrected_you', 'pass_it_on', 'ends', 'next', 'reply'],
  },
};

/** What the call gave: the message with the marks the check-in already acts on, the list, the question it put, and whether the check-in is over. */
export interface TheOneTurn {
  raw: string;
  items: (AnItem & { known: { words: string; number?: string | null; date?: string | null; owner?: string | null }[] })[];
  put: AQuestionPut[];
  nowKnown: string[];
  asksNothing: boolean;
  correctedYou: boolean;
  /** Which of the two endings it was, or null while it stays open. */
  ends: 'they_said_they_are_done' | 'they_had_nothing_to_add' | null;
}

export interface WhatTheOneTurnIsGiven {
  system: string;
  history: ChatTurn[];
  soFar: WhatWeHave | null;
  /** What was understood has been read back to them, so a "no, that is all" is an answer to it. */
  readBack?: boolean;
  /** They named a period and the day has to be checked with them, so "by when" may be asked a second time. */
  mayAskAgain?: boolean;
}

/** The list as it is handed back to the call, kept apart from the instructions: a question taken from it is not an instruction copied out. */
export function theListSoFar(soFar: WhatWeHave | null): string {
  const items = soFar?.items ?? [];
  const put = soFar?.put ?? [];
  if (!items.length && !put.length) return '';
  const lines = items.map((i) => {
    const known = (soFar?.claims ?? []).filter((c) => c.item === i.id).map((c) => `"${c.said}"`);
    return [`${i.id}, ${i.item}.`, known.length ? `They said: ${known.join(' ')}` : '', i.notKnown.length ? `They cannot say: ${i.notKnown.join('; ')}.` : '', i.stillOpen.length ? `Still open: ${i.stillOpen.join('; ')}.` : ''].filter(Boolean).join(' ');
  });
  return [
    'YOUR LIST SO FAR, from before their last message. Keep each id, and bring the list up to date from the whole conversation.',
    ...lines,
    put.length ? `ALREADY ASKED. A question they answered is never asked again, and one they did not answer is asked once more at most: ${put.map((p) => `${p.item || 'no one thing'} ${p.asks}`).join('; ')}.` : '',
  ].filter(Boolean).join('\n');
}

/** What the lead wants to know from everybody, less what this person has given: for the list, where it bears on what they are handling. It is never a set of questions to go through. */
export const whatTheLeadWantsFoundOut = (fields: readonly Pick<AField, 'asks'>[]): string => (fields.length ? [
  'WHAT THE PERSON WHO RUNS THIS CHECK-IN WANTS FOUND OUT. It is not a list to go through. Where one of these bears on something this person is handling, keep it as still open for that thing, and ask it in your own words when its turn comes. Leave it where they or the record have already given it, in whatever words, and where somebody in their place could not know it. None of these is a reason to keep them once their own work is told.',
  ...fields.map((f) => `- ${f.asks}`),
].join('\n') : '');

/** What the record found that only this person can settle, each part as it may be said to them (every part is cut for its reader where it is written). Nothing at all when the record found nothing. */
export const toSettleWithThem = (found: readonly string[]): string => {
  const parts = found.filter((p) => p.trim());
  return parts.length ? [
    'TO BE SETTLED WITH THIS PERSON. The record found what follows. Put each on your list, as still open for the thing it is about, and ask about it once. It is settled by any answer, and "I do not know" is an answer. Say only what is written here: if they ask who said so or how it is known, and it is not written here, say that you cannot tell them that.',
    ...parts,
  ].join('\n\n') : '';
};

/** What they said on an earlier day that they do not know, for the opening and for every message after it: it is their answer, and it holds from one day to the next. The one call keeps it with each thing;
 * a check-in heard the other way keeps the id of what the lead wants from everybody (`theLeadsFields`). Either way, what they answered on a later
 * day comes off. */
export function whatTheyCouldNotSayBefore(earlier: (WhatWeHave | null)[], theLeadsFields: readonly Pick<AField, 'id' | 'asks'>[]): string {
  const ruledOut = acrossTheirSessions(earlier, null).cannotSay ?? [];
  const lines = new Set(theLeadsFields.filter((f) => ruledOut.includes(f.id)).map((f) => `- ${f.asks}`));
  for (const day of earlier) {
    for (const line of day?.nowKnown ?? []) lines.delete(`- ${line.replace(/^-\s*/, '')}`);
    for (const i of day?.items ?? []) for (const n of i.notKnown) lines.add(`- About ${i.item}: ${n}`);
  }
  const said = [...lines];
  return said.length ? ['ON AN EARLIER DAY THEY SAID THEY DO NOT KNOW THESE. That is their answer. Do not ask for any of them, in your opening or later, unless they tell you something new about that thing today. They never said they would find out, so do not ask whether they have.', ...said].join('\n') : '';
}

/** The last thing to ask, where neither try of the call asked anything that could be sent. It is the question that can end the check-in, so it never leaves them nowhere. */
export const IS_THERE_ANYTHING_ELSE = 'Is there anything else you would like to add?';
/** Whether that is what our last message asked them. */
export const weAskedForMore = (ours: string | null | undefined): boolean => !!ours?.includes(IS_THERE_ANYTHING_ELSE);
/** What is sent where the check-in stays open and nothing was asked: what was said, unless it closes, and that question after it. */
export const itStaysOpen = (said: string): { reply: string; put: AQuestionPut[] } =>
  ({ reply: [said.trim(), IS_THERE_ANYTHING_ELSE].filter(Boolean).join('\n\n'), put: [{ item: '', asks: 'anything_else' }] });

const ASKED_ALREADY = 'YOUR MESSAGE WAS NOT SENT. You have already asked them that. Leave it, and ask about something in still_open that you have not asked about. When there is nothing, ask whether there is anything else.';
const ONE_IS_NOT_ANSWERED = 'YOUR MESSAGE WAS NOT SENT. Before you ask whether there is anything else, ask once more, in other words, the question in not_answered that you have asked only once.';
const NOT_OVER_YET = 'YOUR MESSAGE WAS NOT SENT. They have not said they are done, and you have not yet asked whether there is anything else, so the check-in is not over. Ask the next thing that is still open. When there is nothing, ask whether there is anything else.';
const IT_ASKED_NOTHING = 'YOUR MESSAGE WAS NOT SENT. It asks them nothing, and by your own account the check-in is not over. If their last message says they are done, or that there is nothing else, say so in ends. Otherwise ask the next thing that is still open, and when there is nothing, ask whether there is anything else.';

/** What is wrong with this turn by what it says of itself and what was put to them before, or null. */
function whyItWasNotSent(turn: any, given: WhatTheOneTurnIsGiven): string | null {
  const put = given.soFar?.put ?? [];
  const last = put[put.length - 1];
  if (turn.ends === 'they_had_nothing_to_add' && !given.readBack && last?.asks !== 'anything_else') return NOT_OVER_YET;
  if (turn.ends !== 'no') return null;
  /* Only the answer to something they asked may end without a question: theirs was answered, and ours is still open. */
  if (turn.they_asked_you !== true && !turn.reply.includes('?') && theQuestionIn(turn).every((q) => q.asks === 'nothing')) return IT_ASKED_NOTHING;
  if (given.mayAskAgain) return null;
  /* A question they passed over stays open, and is put once more before the check-in asks whether there is anything else. */
  const same = (a: AQuestionPut) => (b: AQuestionPut) => a.item === b.item && a.asks === b.asks;
  const named = put.filter((p) => !NAMES_NO_ONE_THING.includes(p.asks));
  const passedOver = named.filter((p) => named.filter(same(p)).length === 1 && (Array.isArray(turn.not_answered) ? turn.not_answered : []).some(same(p)));
  const asks = theQuestionIn(turn);
  if (passedOver.length && asks.some((q) => q.asks === 'anything_else')) return ONE_IS_NOT_ANSWERED;
  const before = named.filter((p) => !passedOver.some(same(p)));
  const one = asks.filter((q) => !NAMES_NO_ONE_THING.includes(q.asks));
  /* One part of it is enough: "what will you do next, and on which day?" asks again what somebody has just said they do not know. */
  return one.some((q) => before.some(same(q))) ? ASKED_ALREADY : null;
}

const strings = (v: unknown): string[] => (Array.isArray(v) ? v.map((x) => String(x ?? '').trim()).filter(Boolean) : []);
function theQuestionIn(turn: any): AQuestionPut[] {
  const item = String(turn?.next?.item ?? '').trim();
  return strings(turn?.next?.asks).filter((a): a is WhatAQuestionAsks => (WHAT_A_QUESTION_ASKS as readonly string[]).includes(a)).map((asks) => ({ item, asks }));
}

const log = new Logger('TheOneCall');
/** A refusal in the log: which one it was, and what was asked of which item. Never a word of theirs or of the message. */
const theRefusalSaid = (why: string, turn: any, tries: string) => `The one call's message was refused${tries}, ${why === ASKED_ALREADY ? 'asked already' : why === ONE_IS_NOT_ANSWERED ? 'one is not answered' : why === NOT_OVER_YET ? 'not over yet' : why === IT_ASKED_NOTHING ? 'it asked nothing' : 'no message'}: ${theQuestionIn(turn).map((q) => `${q.item || 'no one thing'} ${q.asks}`).join(', ') || 'no question'}.`;

type TheModel = { extract: (system: string, history: ChatTurn[], tool: any, options?: any) => Promise<any> };

/**
 * ONE CALL FOR ONE MESSAGE. Asked a second time only where it gave no message, where by its own account its question is one already put, or where
 * it ended a check-in nobody had finished. Ended twice like that, it asks whether there is anything else: words that close are never sent while the
 * check-in is open (1 January 2027: Halima read "I will close this check-in for today then." six times, and it stayed open). Null when neither try gave a message, and at once where the call itself failed: it has had its wait.
 */
export async function theOneTurn(model: TheModel, given: WhatTheOneTurnIsGiven): Promise<TheOneTurn | null> {
  const system = [given.system, theListSoFar(given.soFar)].filter(Boolean).join('\n\n');
  const ask = async (added = '') => {
    const turn = await model.extract([system, added].filter(Boolean).join('\n\n'), given.history, THE_ONE_TURN_SCHEMA, { model: THE_ONE_CALL_RUNS_ON, aPersonWaits: true, anAnswer: true, thinkingBudget: 512 });
    return typeof turn?.reply === 'string' && turn.reply.replace(SESSION_CLOSE_MARKER, '').trim() ? turn : null;
  };
  let turn: any;
  try { turn = await ask(); } catch { return null; }
  const why = turn ? whyItWasNotSent(turn, given) : '';
  if (why !== null) {
    log.log(theRefusalSaid(why, turn, ' and asked for again'));
    const second = await ask(why).catch(() => null);
    if (second && (!turn || !whyItWasNotSent(second, given))) turn = second;
  }
  if (!turn) return null;
  const stillWrong = whyItWasNotSent(turn, given);
  if (stillWrong) log.warn(theRefusalSaid(stillWrong, turn, ' twice'));
  /* Where it ended the check-in, its words are a close and are left out. Where it only asked nothing (a refusal), they stand. */
  if (stillWrong === NOT_OVER_YET || stillWrong === IT_ASKED_NOTHING) {
    turn = { ...turn, ends: 'no', next: { item: '', asks: ['anything_else'] }, reply: itStaysOpen(stillWrong === NOT_OVER_YET ? '' : turn.reply.replace(SESSION_CLOSE_MARKER, '')).reply };
  }
  const ends: TheOneTurn['ends'] = turn.ends === 'they_said_they_are_done' || turn.ends === 'they_had_nothing_to_add' ? turn.ends : null;
  const put = ends ? [] : theQuestionIn(turn).filter((q) => q.asks !== 'nothing');
  return {
    raw: [
      houseStyle(turn.reply.replace(SESSION_CLOSE_MARKER, '').trim()),
      turn.pass_it_on === true ? PASS_IT_ON_MARKER : '', ends ? SESSION_CLOSE_MARKER : '',
    ].filter(Boolean).join(' '),
    items: (Array.isArray(turn.items) ? turn.items : []).filter((i: any) => String(i?.id ?? '').trim() && String(i?.item ?? '').trim()).map((i: any) => ({
      id: String(i.id).trim(), item: String(i.item).trim(), notKnown: strings(i.not_known), stillOpen: strings(i.still_open),
      known: (Array.isArray(i.known) ? i.known : []).filter((k: any) => String(k?.words ?? '').trim()),
    })),
    put,
    nowKnown: strings(turn.now_known),
    /* They asked something and this answers it: that stands without a question. */
    asksNothing: turn.ends === 'no' && turn.they_asked_you === true && !put.length,
    correctedYou: turn.corrected_you === true,
    ends,
  };
}

/** Their words as they stand in one of their messages, whatever the copy did to the punctuation. Null where no message of theirs holds them. */
function asTheyWroteIt(words: string, theirMessages: readonly string[]): string | null {
  const said = words.match(/[\p{L}\p{N}]+/gu);
  if (!said) return null;
  const run = new RegExp(`(?<![\\p{L}\\p{N}])${said.join('[^\\p{L}\\p{N}]+')}(?![\\p{L}\\p{N}])`, 'iu');
  for (const m of theirMessages) {
    const found = run.exec(m);
    if (found) return found[0];
  }
  return null;
}

/**
 * THE LIST AS IT IS KEPT on the check-in. It is written whole each time, from the whole chat, so nothing is added twice, and nothing stays open
 * after it was answered: kept from one message to the next, an old "still open" could be asked for again (1 January 2027). What is known is kept
 * only in words they wrote: the assessment reads those as its draft, and words somebody asks to have taken out are found by them
 * (what-was-meant-for-them-only.ts).
 */
export function withTheList(before: WhatWeHave | null, turn: TheOneTurn, theirMessages: readonly string[], session: number, wasPut: boolean): WhatWeHave {
  const state = before ?? nothingYet();
  const claims: Claim[] = turn.items.flatMap((i) => i.known.flatMap((k, n) => {
    const said = asTheyWroteIt(String(k.words), theirMessages);
    return said ? [{ id: `${i.id}-${n + 1}`, item: i.id, kind: 'FACT' as const, said, number: k.number || null, date: k.date || null, owner: k.owner || null, session }] : [];
  }));
  return {
    ...state, claims, answers: theirMessages.length,
    items: turn.items.map(({ id, item, notKnown, stillOpen }) => ({ id, item, notKnown, stillOpen })),
    put: [...(state.put ?? []), ...(wasPut ? turn.put : [])],
    nowKnown: turn.nowKnown,
  };
}

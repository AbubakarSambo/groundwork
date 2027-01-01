import { houseStyle, type ChatTurn } from './anthropic.service';
import { SESSION_CLOSE_MARKER } from './the-close-marker';
import { PASS_IT_ON_MARKER, THEY_CORRECTED_ME_MARKER } from './prompt-library';
import { nothingYet, type Claim, type WhatWeHave } from './what-we-have-so-far';

/**
 * ONE CALL HEARS THE CHECK-IN (1 January 2027). Until now one read noted what somebody said, a planner chose the next question from the lead's
 * form, a model wrote the reply, and more checks rewrote it. None of them held the whole conversation, so a question the form held twice was asked
 * twice, and a check-in ended on "I do not know". Here one call reads the whole chat, brings its list of the work up to date (what is known, what
 * they cannot say, what is still open), and from that list decides the next question and whether the check-in is over.
 *
 * Behind the test-only switch (the-lean-conversation.ts): nobody's live check-in runs on it until Hafsah has read its conversations and said yes.
 */

/** What a question can ask about a thing. The model says which its question is, so a question asked before is known by what it asks, not its words. */
export const WHAT_A_QUESTION_ASKS = [
  'what_it_is', 'where_it_stands', 'who_has_it', 'since_when', 'what_is_in_the_way', 'what_was_tried', 'next_step', 'by_when',
  'what_if_it_does_not_move', 'amount', 'proof', 'something_else_about_it', 'anything_else', 'nothing',
] as const;
export type WhatAQuestionAsks = (typeof WHAT_A_QUESTION_ASKS)[number];
/** These name no one thing, so asking one again is not asking the same question again. */
const NAMES_NO_ONE_THING: readonly string[] = ['something_else_about_it', 'anything_else', 'nothing'];

/** One thing they are handling. What is known about it is their own words, held as claims (Claim.item), so it has one home. */
export interface AnItem { id: string; item: string; notKnown: string[]; stillOpen: AnOpenPoint[] }
/** Something still to find out about a thing, and which kind of question would ask it, so an open point can be told from a question already put. */
export interface AnOpenPoint { asks: WhatAQuestionAsks; what: string }
/** A question that reached them: the thing it was about, and what it asked. */
export interface AQuestionPut { item: string; asks: WhatAQuestionAsks }

export const THE_ONE_TURN_SCHEMA = {
  name: 'the_next_message',
  description: 'Your list of their work brought up to date, and the message to send them now.',
  input_schema: {
    type: 'object',
    /* The list is written before the question, and the question before the message, so each follows from the one before it. */
    propertyOrdering: ['they_mean', 'items', 'they_asked_you', 'corrected_you', 'pass_it_on', 'ends', 'next', 'reply'],
    properties: {
      they_mean: { type: 'string', description: 'What their last message means, read beside your last question and the whole conversation, in one plain sentence.' },
      items: {
        type: 'array',
        description: 'Everything they are handling, one entry for each separate thing, written from the whole conversation. Two names for one thing are one entry.',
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
            not_known: { type: 'array', items: { type: 'string' }, description: 'What they said they do not know, or that there is none of yet. Never asked again.' },
            still_open: { type: 'array', items: { type: 'object', properties: { asks: { type: 'string', enum: WHAT_A_QUESTION_ASKS.filter((a) => a !== 'anything_else' && a !== 'nothing'), description: 'Which kind of question would ask it.' }, what: { type: 'string', description: 'What is still to find out, in a few words.' } }, required: ['asks', 'what'] }, description: 'What the lead would want to know about it that no message of theirs and nothing in the record has given, most useful first. A thing that is not finished has something open until they have told you where it stands, what they will do next and when, or have said they do not know. That somebody else has it does not close it. Empty only when there is nothing left worth asking.' },
          },
          required: ['id', 'item', 'known', 'not_known', 'still_open'],
        },
      },
      they_asked_you: { type: 'boolean', description: 'True when their last message asks you something or asks for help.' },
      corrected_you: { type: 'boolean', description: 'True only when they say something you said, or something on their record, is wrong or was missed.' },
      pass_it_on: { type: 'boolean', description: 'True only when they ask for something to be told to, or asked of, the person who runs this check-in or somebody they name. What they will do themselves is not this.' },
      ends: {
        type: 'string',
        enum: ['no', 'they_said_they_are_done', 'they_had_nothing_to_add'],
        description: 'they_said_they_are_done: they told you to finish or that they are finished. they_had_nothing_to_add: your last message asked whether there is anything else, and their answer is that there is not. Anything else is no, including an answer that tells you something, whatever it is about, an answer that does not fit the question, "I do not know", "not yet", waiting for somebody, and asking when or how this ends.',
      },
      next: {
        type: 'object',
        description: 'The question your message asks, taken from still_open.',
        properties: {
          item: { type: 'string', description: 'The id of the thing it is about. Empty when it is about none of them.' },
          asks: { type: 'array', items: { type: 'string', enum: [...WHAT_A_QUESTION_ASKS] }, description: 'What it asks for. anything_else when nothing is still open. nothing when the message asks no question.' },
        },
        required: ['item', 'asks'],
      },
      reply: { type: 'string', description: 'The message to send them, and nothing else. It asks the question in next. When the check-in ends it asks nothing.' },
    },
    required: ['they_mean', 'items', 'they_asked_you', 'corrected_you', 'pass_it_on', 'ends', 'next', 'reply'],
  },
};

/** What the call gave: the message with the marks the check-in already acts on, the list, the question it put, and whether the check-in is over. */
export interface TheOneTurn {
  raw: string;
  items: (AnItem & { known: { words: string; number?: string | null; date?: string | null; owner?: string | null }[] })[];
  put: AQuestionPut[];
  asksNothing: boolean;
  correctedYou: boolean;
  ends: boolean;
  /** Why a try was not sent, for the log: a saved run could not show whether a question was seen as a repeat. */
  notSent: string[];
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
    return [`${i.id}, ${i.item}.`, known.length ? `They said: ${known.join(' ')}` : '', i.notKnown.length ? `They cannot say: ${i.notKnown.join('; ')}.` : '', i.stillOpen.length ? `Still open: ${i.stillOpen.map((o) => o.what).join('; ')}.` : ''].filter(Boolean).join(' ');
  });
  return [
    'YOUR LIST SO FAR, from before their last message. Keep each id, and bring the list up to date from the whole conversation.',
    ...lines,
    put.length ? `ALREADY ASKED, answered or not, and never asked again: ${put.map((p) => `${p.item || 'no one thing'} ${p.asks}`).join('; ')}.` : '',
  ].filter(Boolean).join('\n');
}

/** The last thing to ask, where neither try of the call gave a message that could be sent. It is the question that can end the check-in, so it never leaves them nowhere. */
export const IS_THERE_ANYTHING_ELSE = 'Is there anything else you would like to add?';
/** What is sent where the check-in stays open and nothing was asked: what was said, unless it closes, and that question after it. */
export const itStaysOpen = (said: string): { reply: string; put: AQuestionPut[] } =>
  ({ reply: [said.trim(), IS_THERE_ANYTHING_ELSE].filter(Boolean).join('\n\n'), put: [{ item: '', asks: 'anything_else' }] });

const ASKED_ALREADY = 'YOUR MESSAGE WAS NOT SENT. You have already asked them what it asks, about the same thing. Leave that question, answered or not.';
const THERE_IS_MORE = 'YOUR MESSAGE WAS NOT SENT. It asks whether there is anything else, and by your own list there is something open that you have not asked about.';
const NOT_OVER_YET = 'YOUR MESSAGE WAS NOT SENT. They have not said they are done, and you have not yet asked whether there is anything else, so the check-in is not over. Ask the next thing that is still open. When there is nothing, ask whether there is anything else.';
const IT_ASKED_NOTHING = 'YOUR MESSAGE WAS NOT SENT. It asks them nothing, and by your own account the check-in is not over. If their last message says they are done, or that there is nothing else, say so in ends. Otherwise ask the next thing that is still open, and when there is nothing, ask whether there is anything else.';

const IN_THE_LOG: Record<string, string> = { [ASKED_ALREADY]: 'asked already', [THERE_IS_MORE]: 'more to ask', [NOT_OVER_YET]: 'not over yet', [IT_ASKED_NOTHING]: 'asked nothing', '': 'no message' };

const theOpenPoints = (item: any): AnOpenPoint[] => (Array.isArray(item?.still_open) ? item.still_open : []).filter((o: any) => String(o?.what ?? '').trim() && (WHAT_A_QUESTION_ASKS as readonly string[]).includes(o.asks)).map((o: any) => ({ asks: o.asks, what: String(o.what).trim() }));

/** What it may ask instead, from the list it has just written: each unfinished thing, what is open about it and not asked yet, and what was asked. */
function whatItMayAsk(turn: any, put: readonly AQuestionPut[]): { left: number; told: string } {
  const things = (Array.isArray(turn.items) ? turn.items : []).map((i: any) => {
    const asked = put.filter((p) => p.item === i?.id).map((p) => p.asks);
    const open = theOpenPoints(i);
    return { i, asked, open, notAsked: open.filter((o) => !asked.includes(o.asks)) };
  }).filter((t: any) => t.open.length);
  return {
    left: things.reduce((n: number, t: any) => n + t.notAsked.length, 0),
    told: things.length ? [
      'WHAT YOU MAY ASK, from your own list:',
      ...things.map((t: any) => [
        `${t.i.id}, ${t.i.item}.`,
        t.notAsked.length ? `Open and not asked yet: ${t.notAsked.map((o: AnOpenPoint) => `${o.what} (${o.asks})`).join('; ')}.` : 'Each open point has been asked.',
        t.asked.length ? `Asked already: ${[...new Set(t.asked)].join(', ')}.` : '',
      ].filter(Boolean).join(' ')),
      'Ask the one the lead most needs. Where each open point about a thing has been asked, you may ask another kind of question about that thing, if they have not told you the answer or said they do not know: what they will do next, and when. Ask whether there is anything else only when none of these is worth asking.',
    ].join('\n') : 'Nothing is open on your list. Ask whether there is anything else.',
  };
}

/** What is wrong with this turn by what it says of itself and what was put to them before, or null. */
function whyItWasNotSent(turn: any, given: WhatTheOneTurnIsGiven): string | null {
  const put = given.soFar?.put ?? [];
  const last = put[put.length - 1];
  if (turn.ends === 'they_had_nothing_to_add' && !given.readBack && last?.asks !== 'anything_else') return NOT_OVER_YET;
  if (turn.ends !== 'no') return null;
  /* Only the answer to something they asked may end without a question: theirs was answered, and ours is still open. */
  if (turn.they_asked_you !== true && !turn.reply.includes('?') && theQuestionIn(turn).every((q) => q.asks === 'nothing')) return IT_ASKED_NOTHING;
  if (given.mayAskAgain) return null;
  const question = theQuestionIn(turn);
  /* Halima named three things and was asked whether there was anything else, with two of them still open (1 January 2027). */
  if (!given.readBack && turn.they_asked_you !== true && question.length && question.every((q) => q.asks === 'anything_else') && whatItMayAsk(turn, put).left) return THERE_IS_MORE;
  /* A question of theirs leaves ours open, so it may be put back after the answer. */
  const before = turn.they_asked_you === true ? put.filter((p) => p.item !== last?.item) : put;
  const asks = question.filter((q) => !NAMES_NO_ONE_THING.includes(q.asks));
  return asks.length && asks.every((q) => before.some((p) => p.item === q.item && p.asks === q.asks)) ? ASKED_ALREADY : null;
}

const strings = (v: unknown): string[] => (Array.isArray(v) ? v.map((x) => String(x ?? '').trim()).filter(Boolean) : []);
function theQuestionIn(turn: any): AQuestionPut[] {
  const item = String(turn?.next?.item ?? '').trim();
  return strings(turn?.next?.asks).filter((a): a is WhatAQuestionAsks => (WHAT_A_QUESTION_ASKS as readonly string[]).includes(a)).map((asks) => ({ item, asks }));
}

type TheModel = { extract: (system: string, history: ChatTurn[], tool: any, options?: any) => Promise<any> };

/**
 * ONE CALL FOR ONE MESSAGE. Asked a second time only where it gave no message, where by its own account its question is one already put, or where
 * it ended a check-in nobody had finished. Where it asks again, or asks for anything else too soon, it is told what it may ask, from its own list. Refused twice, it asks whether there is anything else: a question already put is never sent again (two
 * people read the same one twice, word for word), and words that close are never sent while the check-in is open (1 January 2027: Halima read "I will close this check-in for today then." six times, and it stayed open). Null when neither try gave a message, and at once where the call itself failed: it has had its wait.
 */
export async function theOneTurn(model: TheModel, given: WhatTheOneTurnIsGiven): Promise<TheOneTurn | null> {
  const system = [given.system, theListSoFar(given.soFar)].filter(Boolean).join('\n\n');
  const ask = async (added = '') => {
    const turn = await model.extract([system, added].filter(Boolean).join('\n\n'), given.history, THE_ONE_TURN_SCHEMA, { aPersonWaits: true, anAnswer: true, thinkingBudget: 512 });
    return typeof turn?.reply === 'string' && turn.reply.replace(SESSION_CLOSE_MARKER, '').trim() ? turn : null;
  };
  let turn: any;
  try { turn = await ask(); } catch { return null; }
  const why = turn ? whyItWasNotSent(turn, given) : '';
  if (why !== null) {
    /* It is shown what it wrote: told only that it had asked before, it wrote the same question again. */
    const second = await ask([why, turn ? whatItMayAsk(turn, given.soFar?.put ?? []).told : '', turn ? `The message that was not sent: "${turn.reply}"` : ''].filter(Boolean).join('\n')).catch(() => null);
    /* Asking for anything else while something is open is a question that can be sent, so a second try that asks it stands. */
    if (second && (!turn || [null, THERE_IS_MORE].includes(whyItWasNotSent(second, given)))) turn = second;
  }
  if (!turn) return null;
  const stillWrong = whyItWasNotSent(turn, given);
  const notSent = [why, stillWrong].filter((w): w is string => w !== null).map((w) => IN_THE_LOG[w]);
  /* Where it closed the check-in, or asked again what it had asked, its words are left out. Where it only asked nothing (a refusal), they stand. Where it asked twice whether there is anything else, that is its question. */
  if (stillWrong && stillWrong !== THERE_IS_MORE) {
    turn = { ...turn, ends: 'no', next: { item: '', asks: ['anything_else'] }, reply: itStaysOpen(stillWrong === IT_ASKED_NOTHING ? turn.reply.replace(SESSION_CLOSE_MARKER, '') : '').reply };
  }
  const ends = turn.ends === 'they_said_they_are_done' || turn.ends === 'they_had_nothing_to_add';
  const put = ends ? [] : theQuestionIn(turn).filter((q) => q.asks !== 'nothing');
  return {
    raw: [
      houseStyle(turn.reply.replace(SESSION_CLOSE_MARKER, '').trim()),
      turn.corrected_you === true ? THEY_CORRECTED_ME_MARKER : '', turn.pass_it_on === true ? PASS_IT_ON_MARKER : '', ends ? SESSION_CLOSE_MARKER : '',
    ].filter(Boolean).join(' '),
    items: (Array.isArray(turn.items) ? turn.items : []).filter((i: any) => String(i?.id ?? '').trim() && String(i?.item ?? '').trim()).map((i: any) => ({
      id: String(i.id).trim(), item: String(i.item).trim(), notKnown: strings(i.not_known), stillOpen: theOpenPoints(i),
      known: (Array.isArray(i.known) ? i.known : []).filter((k: any) => String(k?.words ?? '').trim()),
    })),
    put,
    /* They asked something and this answers it: that stands without a question. */
    asksNothing: turn.ends === 'no' && turn.they_asked_you === true && !put.length,
    correctedYou: turn.corrected_you === true,
    ends,
    notSent,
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
  };
}

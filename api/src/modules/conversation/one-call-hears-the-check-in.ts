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
export interface AnItem { id: string; item: string; notKnown: string[]; stillOpen: string[] }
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
              description: 'Each thing they said about it.',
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
            still_open: { type: 'array', items: { type: 'string' }, description: 'What the lead would want to know about it that neither they nor the record have given, most useful first. Empty when there is nothing worth asking.' },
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
        description: 'they_said_they_are_done: they told you to finish or that they are finished. they_had_nothing_to_add: you asked whether there is anything else, and they said no. Anything else is no, including "I do not know", "not yet", "none", waiting for somebody, and asking when or how this ends.',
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
    put.length ? `ALREADY ASKED, answered or not, and never asked again: ${put.map((p) => `${p.item || 'no one thing'} ${p.asks}`).join('; ')}.` : '',
  ].filter(Boolean).join('\n');
}

const ASKED_ALREADY = 'YOUR MESSAGE WAS NOT SENT. You have already asked them that. Leave it, answered or not, and ask about something in still_open that you have not asked about. When there is nothing, ask whether there is anything else.';
const NOT_OVER_YET = 'YOUR MESSAGE WAS NOT SENT. They have not said they are done, and you have not yet asked whether there is anything else, so the check-in is not over. Ask the next thing that is still open. When there is nothing, ask whether there is anything else.';

/** What is wrong with this turn by what it says of itself and what was put to them before, or null. */
function whyItWasNotSent(turn: any, given: WhatTheOneTurnIsGiven): string | null {
  const put = given.soFar?.put ?? [];
  const last = put[put.length - 1];
  if (turn.ends === 'they_had_nothing_to_add' && !given.readBack && last?.asks !== 'anything_else') return NOT_OVER_YET;
  if (turn.ends !== 'no' || given.mayAskAgain) return null;
  /* A question of theirs leaves ours open, so it may be put back after the answer. */
  const before = turn.they_asked_you === true ? put.filter((p) => p.item !== last?.item) : put;
  const asks = theQuestionIn(turn).filter((q) => !NAMES_NO_ONE_THING.includes(q.asks));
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
 * it ended a check-in nobody had finished. Null when neither try gave a message, and at once where the call itself failed: it has had its wait.
 */
export async function theOneTurn(model: TheModel, given: WhatTheOneTurnIsGiven): Promise<TheOneTurn | null> {
  const system = [given.system, theListSoFar(given.soFar)].filter(Boolean).join('\n\n');
  const ask = async (added = '') => {
    const turn = await model.extract([system, added].filter(Boolean).join('\n\n'), given.history, THE_ONE_TURN_SCHEMA, { aPersonWaits: true, anAnswer: true, thinkingBudget: 1024 });
    return typeof turn?.reply === 'string' && turn.reply.replace(SESSION_CLOSE_MARKER, '').trim() ? turn : null;
  };
  let turn: any;
  try { turn = await ask(); } catch { return null; }
  const why = turn ? whyItWasNotSent(turn, given) : '';
  if (why !== null) {
    const second = await ask(why).catch(() => null);
    if (second && (!turn || !whyItWasNotSent(second, given))) turn = second;
  }
  if (!turn) return null;
  const ends = turn.ends === 'they_said_they_are_done' || (turn.ends === 'they_had_nothing_to_add' && whyItWasNotSent(turn, given) === null);
  const put = ends ? [] : theQuestionIn(turn).filter((q) => q.asks !== 'nothing');
  return {
    raw: [
      houseStyle(turn.reply.replace(SESSION_CLOSE_MARKER, '').trim()),
      turn.corrected_you === true ? THEY_CORRECTED_ME_MARKER : '', turn.pass_it_on === true ? PASS_IT_ON_MARKER : '', ends ? SESSION_CLOSE_MARKER : '',
    ].filter(Boolean).join(' '),
    items: (Array.isArray(turn.items) ? turn.items : []).filter((i: any) => String(i?.id ?? '').trim() && String(i?.item ?? '').trim()).map((i: any) => ({
      id: String(i.id).trim(), item: String(i.item).trim(), notKnown: strings(i.not_known), stillOpen: strings(i.still_open),
      known: (Array.isArray(i.known) ? i.known : []).filter((k: any) => String(k?.words ?? '').trim()),
    })),
    put,
    /* It says itself that it asks nothing (help given, thanks): that stands. A close nobody asked for does not. */
    asksNothing: turn.ends === 'no' && !put.length,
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
 * THE LIST AS IT IS KEPT on the check-in. It is written whole each time, from the whole chat, so nothing is added twice. What is known is kept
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

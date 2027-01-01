import { WHAT_ENDS_A_CHECK_IN } from './ask-understands-with-the-model';

/**
 * WHAT A MESSAGE MEANS, READ BY THE MODEL BEFORE ANY RULE (Hafsah, 10 December 2026: "It should be model first", on WhatsApp, in the chat
 * and by email).
 *
 * Every door decided with word rules first: "switch" alone, "ask", "back", START, "finish", a bare number, "Re:" in a subject. Anything
 * the rules did not expect went to the wrong place: "Switch kestrel" was read by Ask as turning a feature off, "Try 1" was not a pick, "Give
 * me my menu" read the to-do list, and "Hello. Give me my checkins" was lost behind a question. Now one reading comes first, on every
 * channel. It gets the message and where the person stands (the organisations they are in, the check-ins open for them, what Groundwork
 * last asked them, whether a list was just offered) and says what they mean. The door then does it.
 *
 * It only decides where the words go. Nothing is written by it, and what is done next still waits for a yes where it always did. The
 * fixed rules that stay are the ones that must be predictable (five fix rules, rule 4): STOP, which is WhatsApp's own opt-out, and the yes
 * or no that approves leave, money or a message being sent. Where there is no model, or it does not answer, the old rules decide, as before.
 */

export type ItMeans =
  /** It answers or carries on the check-in: their work, an update, a reply to the question waiting. */
  | 'the_check_in'
  /** They want to start, open or go back to a check-in ("start", "check in?", "back", "carry on"). */
  | 'start'
  /** Hello and nothing else. */
  | 'greeting'
  /** They ask the assistant for something else: a question, a request, their menu, their check-ins, what it can do. */
  | 'ask'
  /** They want another check-in, or the list of them. */
  | 'switch_check_in'
  /** They want their messages to go to another organisation, or the list of them. */
  | 'switch_organisation'
  /** They ask which organisations they are in, or what is open for them across them. */
  | 'which_are_mine'
  /** They are done with the check-in. */
  | 'finish'
  /** Not now, not today, later. */
  | 'not_now';

export interface WhatTheyMeanAtTheDoor {
  means: ItMeans;
  /** The id of the check-in they named or picked, from the list given; null when none. */
  checkInId: string | null;
  /** The id of the organisation they named or picked, from the list given; null when none. */
  organisationId: string | null;
  /** Besides choosing where their messages go, it says or asks something for that place, so it is answered there. */
  saysMore?: true;
  /** The message itself names the organisation or the check-in, so there is nothing to ask. */
  namesIt?: true;
  /** It could as well be for more than one of their organisations, and nothing says which, so they are asked before it is kept anywhere. */
  whichIsUnclear?: true;
}

export interface WhereTheyStand {
  channel: 'whatsapp' | 'email' | 'chat';
  /** The organisations their number or address is in, with what tells them apart. Only where there is more than one. */
  organisations?: { id: string; said: string; /** The check-ins open for them there, so naming one is known for what it is, wherever their messages go now. */ open?: { id: string; label: string }[] }[];
  /** The one their messages go to now. */
  currentOrganisationId?: string | null;
  /** The check-ins open for them, by name. */
  openCheckIns?: { id: string; label: string }[];
  /** The other check-ins they are in, with no session open this minute: one can still be named. */
  alsoIn?: { id: string; label: string }[];
  /** The last thing Groundwork asked them: the check-in's question, or a question of the assistant's. */
  lastAsked?: string | null;
  /** A numbered list was just sent to them, so a number or a name answers it. */
  listOffered?: 'organisations' | 'check_ins' | null;
  /** They are talking to the assistant rather than a check-in just now. */
  talkingToTheAssistant?: boolean;
}

export const THE_DOOR_PROMPT_KEY = 'channels.what-a-message-means';

export const THE_DOOR_PROMPT = `You read one message somebody sent to Groundwork, their work assistant, and say what they mean, so it goes to the right place. You are told where they stand: the organisations they are in, the check-ins open for them, what Groundwork last asked them, and whether it just sent them a numbered list.

Say what it means:
- the_check_in: it answers the question waiting, or talks about their work: an update, a number, a name, what happened, being busy, a problem. When a check-in's question is waiting and it could be either, it is this.
- start: they want to start, open, carry on or go back to a check-in ("start", "check in?", "let's do my check-in", "back", "carry on", "I am ready").
- greeting: hello, or similar, and nothing else.
- ask: they ask the assistant for something that is not an answer to the check-in: a question, a request, their menu, their options, their check-ins or which are open, what it can do, their leave, spending or hours, a report, the team, or how to do something. It is this too when they say how they feel rather than what happened in their work, such as wanting to give up: they are answered as a person, at once, in the conversation they are in, whatever question is waiting.
- switch_check_in: they want a different check-in from the one they are in, or to see the list of open check-ins to choose from, or they answer the list of check-ins with a number or a name.
- switch_organisation: they want their messages to go to a different organisation, or to choose again, or they answer the list of organisations with a number or a name ("switch to Kestrel", "can you switch to the kestrel org", "try 1", "the second one"). It is this too when they name a check-in, or an organisation, that is not where their messages go now: to do that check-in, or to say or ask something there. So is news or an answer that is plainly about the work of a check-in open in another organisation, and about nothing where their messages go now: give both ids, and saysMore true.
- which_are_mine: only where they are in more than one organisation. They ask which organisations or check-ins they are in, where their messages go, or what they are being asked to check in to, and name none to go to ("I am in a few companies, what am I checking in to?").
- finish: they are done with the check-in and want to end it ("finish", "done", "that's all", "end"). ${WHAT_ENDS_A_CHECK_IN} What only takes something back, or drops the chat, is ask.
- not_now: they do not want to do it now ("not now", "later", "not today").

A number, or a few words with a number ("try 2", "number 1"), answers the list that was just sent. With no list just sent, a number is part of what they are saying.

For checkInId, give the id of the check-in they named or picked, from the list given, or leave it empty. For organisationId, give the id of the organisation they named or picked, from the list given, or leave it empty. Naming a check-in listed under an organisation names both, so give both ids. When two organisations have the same name and they name it without saying which, leave organisationId empty.

Say saysMore as true when, besides choosing where their messages go, the message says or asks something for that place: news, an answer, a question. Choosing alone ("4", "switch to Kestrel", "no, I want to do the stock check-in") is false.

Say namesIt as true when the message itself names that organisation or check-in, or answers the question of which one. News that only fits the work there does not name it.

When Groundwork last asked whether a message is for one organisation, yes is switch_organisation to that one, and no, with no other named, is switch_organisation to the one their messages go to now.

The organisation of the conversation being had holds. In the Groundwork app that is the one open, and on WhatsApp and by email it is the one their messages go to now whenever you are told what Groundwork last asked them there. A question or a request then is for that one, whoever it is about and whether or not the names in it are in what is open, unless it names another organisation or is plainly about work open in another. Only news or an answer can be unclear in the middle of a conversation.

Say whichIsUnclear as true only when they are in more than one organisation and the message holds news, a question or a request that could as well be for another of them as for the one their messages go to now, with nothing in it, in what is open in each, or in what Groundwork last asked them that says which. A reply to what Groundwork last asked, how somebody feels, and a greeting or anything else with no news in it, is never unclear.`;

export const THE_DOOR_SCHEMA = {
  name: 'what_the_message_means',
  description: 'What the message means, so it goes to the right place.',
  input_schema: {
    type: 'object',
    properties: {
      means: { type: 'string', enum: ['the_check_in', 'start', 'greeting', 'ask', 'switch_check_in', 'switch_organisation', 'which_are_mine', 'finish', 'not_now'] },
      checkInId: { type: 'string', description: 'The id of the check-in they named or picked, from the list given, or empty.' },
      organisationId: { type: 'string', description: 'The id of the organisation they named or picked, from the list given, or empty.' },
      saysMore: { type: 'boolean', description: 'True when, besides choosing where their messages go, the message says or asks something for that place.' },
      namesIt: { type: 'boolean', description: 'True when the message itself names that organisation or check-in, or answers which one.' },
      whichIsUnclear: { type: 'boolean', description: 'True when it could as well be for another of their organisations, and nothing says which.' },
    },
    required: ['means'],
  },
};

/** News that fits another of their organisations: said which, and asked once, before any of it is kept or told anywhere. */
export const itLooksLikeItIsFor = (name: string): string => `This looks like it is for ${name}. Shall I take it there? I have not kept it or told anybody yet.`;

type Engine = { extract?: (p: string, h: { role: 'user' | 'assistant'; content: string }[], t: any, o?: any) => Promise<any> } | null | undefined;
type Prompts = { getActive: (key: string) => Promise<{ content: string } | null> } | null | undefined;

const MEANINGS: ReadonlySet<string> = new Set(['the_check_in', 'start', 'greeting', 'ask', 'switch_check_in', 'switch_organisation', 'which_are_mine', 'finish', 'not_now']);

/** Where they stand, written for the model. */
export function whereTheyStandSaid(s: WhereTheyStand): string {
  /* Only the list they were just sent carries numbers: the others were never numbered for them, so a number cannot pick from them. */
  const numbered = (list: 'organisations' | 'check_ins', i: number) => (s.listOffered === list ? `${i + 1}.` : '-');
  const lines: string[] = [`They wrote on ${s.channel === 'chat' ? 'the Groundwork app' : s.channel === 'email' ? 'email' : 'WhatsApp'}.`];
  if (s.organisations?.length) {
    lines.push('The organisations they are in:');
    s.organisations.forEach((o, i) => lines.push(`${numbered('organisations', i)} id ${o.id}: ${o.said}${o.id === s.currentOrganisationId ? ' (their messages go here now)' : ''}${(o.open ?? []).map((c) => `\n   - open there, id ${c.id}: ${c.label}`).join('')}`));
  }
  if (s.openCheckIns?.length) {
    lines.push('The check-ins open for them:');
    s.openCheckIns.forEach((c, i) => lines.push(`${numbered('check_ins', i)} id ${c.id}: ${c.label}`));
  } else if (s.openCheckIns) lines.push('No check-in is open for them.');
  if (s.alsoIn?.length) lines.push('The other check-ins they are in, which they can name too:', ...s.alsoIn.map((c) => `- id ${c.id}: ${c.label}`));
  if (s.listOffered === 'organisations') lines.push('Groundwork just sent them the numbered list of organisations.');
  if (s.listOffered === 'check_ins') lines.push('Groundwork just sent them the numbered list of check-ins.');
  if (s.talkingToTheAssistant) lines.push('They are talking to the assistant just now, not a check-in.');
  if (s.lastAsked) lines.push(`What Groundwork last asked them: "${String(s.lastAsked).slice(-400)}"`);
  return lines.join('\n');
}

/**
 * A NUMBER ANSWERS THE QUESTION ASKED LAST (31 December 2026). Asked "Who is writing? 1. Amina 2. Juma", a "1" was read as the first of the
 * organisations, and the person's messages moved to another company. With no list of organisations or check-ins just sent, a number alone
 * belongs to whatever was asked where their messages go now, so it is never read here. A fixed rule, because it decides who sees the words.
 */
const A_NUMBER_ALONE = /^\s*\d+\s*[.)]?\s*$/;

/**
 * The model's reading of one message. Null with no model, no words, or no answer: the caller's old rules decide then. An id the model
 * gives that is not in the list it was given is dropped, never trusted.
 */
export async function whatTheMessageMeans(engine: Engine, prompts: Prompts, message: string, where: WhereTheyStand): Promise<WhatTheyMeanAtTheDoor | null> {
  if (typeof engine?.extract !== 'function' || !String(message ?? '').trim()) return null;
  if (!where.listOffered && A_NUMBER_ALONE.test(message)) return null;
  const version = await prompts?.getActive(THE_DOOR_PROMPT_KEY).catch(() => null);
  const content = `${whereTheyStandSaid(where)}\n\nTheir message: ${message}`;
  const read: any = await engine.extract(version?.content ?? THE_DOOR_PROMPT, [{ role: 'user', content }], THE_DOOR_SCHEMA, { fast: true }).catch(() => null);
  if (!read || !MEANINGS.has(String(read.means))) return null;
  const holdsIt = (where.organisations ?? []).find((o) => (o.open ?? []).some((c) => c.id === read.checkInId));
  const checkInId = holdsIt || [...(where.openCheckIns ?? []), ...(where.alsoIn ?? [])].some((c) => c.id === read.checkInId) ? String(read.checkInId) : null;
  /* A check-in is in one organisation, so naming it names that one, whatever else was read. */
  const organisationId = holdsIt?.id ?? ((where.organisations ?? []).some((o) => o.id === read.organisationId) ? String(read.organisationId) : null);
  /* In one organisation there is only its own list to ask for, which Ask answers. */
  return { means: (read.means === 'which_are_mine' && !where.organisations?.length ? 'ask' : read.means) as ItMeans, checkInId, organisationId, ...(read.saysMore === true ? { saysMore: true as const } : {}), ...(read.namesIt === true ? { namesIt: true as const } : {}), ...(read.whichIsUnclear === true && !organisationId && (where.organisations?.length ?? 0) > 1 && !(read.means === 'ask' && where.currentOrganisationId && where.lastAsked) ? { whichIsUnclear: true as const } : {}) };
}

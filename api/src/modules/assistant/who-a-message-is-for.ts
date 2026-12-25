/**
 * WHAT A MESSAGE IS, READ ONCE, BY THE MODEL, FOR EVERY MESSAGE THAT COMES IN (Halden quarter test, round 2, change A; Hafsah, 30 November 2026).
 *
 * Rules used to decide where a message went: the last check-in she was written to about, the subject line of an email, a regular expression
 * for "email me that", a hold on every voice note, and the number of words in an update. Ebele's "Tell Musa to get Ngozi's MD involved" was
 * filed as an answer in her own check-in and nothing was sent; her questions and two sensitive payments landed on a board Ibrahim reads;
 * three voice notes were held and dropped; a request for an Excel report was answered as a correction.
 *
 * Now the model reads each message, a WhatsApp text, the words of a voice note or an email, beside what is open for the person, what is
 * waiting for their answer and what was just said, and says what it is:
 *
 *   answer       an answer in one of their check-ins, and which one
 *   question     something to answer from the record, on every channel by Ask's one road (a-question-is-answered-from-the-documents.ts)
 *   request      something Groundwork does for them: leave, hours, spending, a to-do, setup, a change, or their reply to something it said back
 *   carry        a message for a named person, to be passed to them: to the lead, a colleague or a member, from anybody, or a share of
 *                named things on record with a named person (Halden round 3, group 12)
 *   instruction  something for Groundwork to ask of a person or a team (an update, their numbers), or their reply to an instruction said back
 *   document     a request for a report or a document
 *   note         something for the record that is not an answer in a check-in
 *
 * A reading that fails is tried once more. It is never taken as "the check-in". When there is still no reading, the person is asked in one
 * plain line what they meant (WHAT_DID_YOU_MEAN). It only decides where the words go: nothing is written or sent by it, and whatever sends a
 * message still says it back and waits for a yes.
 *
 * ONE READING, NOT TWO (Halden round 3, group 5; M11, R87). Ask then read the same message again (understandTheMessage) to say what kind of
 * question or request it was. That reading is now part of this one: for a question or a request the model also says what they mean (`means`,
 * the kinds Ask has always used: a correction, thanks, leave, how to do something, which thing in the guide), so each message is read once on
 * every door, the web included. Each reading writes one log line: what the message was read as, and where that sends it.
 */

import { UNDERSTAND_SCHEMA, WHAT_THEY_MEAN_PART, whatTheModelSaid, type TheMessageUnderstood } from './ask-understands-with-the-model';

export type WhatItIs = 'answer' | 'question' | 'request' | 'carry' | 'instruction' | 'document' | 'note';

export type TheReading = { is: WhatItIs; checkInId: string | null; stops: boolean; means?: TheMessageUnderstood | null; missing?: string | null } | { is: 'unclear' };

/** What Groundwork can do for this reader, fitted to their role (theDescriptionFor), so `means` can name the thing in the guide they ask for. */
export type TheGuideForTheReading = { role: string; things: { key: string; does: string; example: string; theyMay: boolean }[] };

/**
 * A check-in the message could be an answer in: one open to them, or one they run and could check in to themselves. `about`: its brief, and
 * `items`: its three newest open items, so a message is placed by its work (R64: a finance message went to Federal). `runBy`: who runs it, so
 * news written to them by name is read as news about the work, not as a message to pass on (round 8, R8-1).
 */
export type ACheckInItCouldBeFor = { id: string; label: string; waiting?: string | null; about?: string | null; items?: string[]; runBy?: string | null };

/** Something waiting for this person's answer: what Ask said back, an instruction said back, a report being made, or a question somebody asked them. */
export type SomethingWaiting = { for: 'ask' | 'carry' | 'instruction' | 'document'; what: string };

/** Where a reading sends a message, said in the one log line each message gets (R87). */
export function whereItGoes(r: TheReading): string {
  switch (r.is) {
    case 'answer': return `into their check-in${r.checkInId ? ` ${r.checkInId}` : ''}`;
    case 'question': return "to Ask's one road, answered from the record";
    case 'request': return 'to Ask, to be done or said back for a yes';
    case 'carry': return 'to be said back with what the record holds, and passed to that person only on a yes';
    case 'instruction': return 'to be said back as an instruction, and sent only on a yes';
    case 'document': return 'to a report on request';
    case 'note': return 'into the record, in their session for this period';
    default: return 'nowhere yet: they are asked what they meant';
  }
}

export type WhatTheReadingIsGiven = {
  message: string;
  channel: 'whatsapp' | 'email' | 'web';
  /** The check-ins open to them now, with the question waiting in each. */
  open: ACheckInItCouldBeFor[];
  /** The check-ins they run. They answer in one of these only when they ask to check in themselves. */
  theyRun?: ACheckInItCouldBeFor[];
  /** What was said just before, oldest first. */
  recent?: { from: 'them' | 'groundwork'; said: string }[];
  waiting?: SomethingWaiting[];
  /** The words came from a voice note, and these are the phrases the transcriber was unsure of. */
  fromAVoiceNote?: { unsure: string[] } | null;
  /**
   * Who wrote, when it is not somebody on the record: "someone at Halden Cement". Their mail is then placed by its work, not answered: `open` is
   * the organisation's running check-ins, with what each is about, and the reading names the one it fits, whatever kind of message it is
   * (fix-plan-round-3, D1).
   */
  writtenBy?: string | null;
  /** What Groundwork can do for them, so a question or a request says which thing it is. */
  guide?: TheGuideForTheReading | null;
  /**
   * No file came with it (an email with nothing attached), so the reading says what the message says is attached, if anything (Halden
   * x-w01-off-05: "Attached is Group's 2026 objectives letter", with no file, was answered "Which check-in do you mean?").
   */
  noFileCame?: boolean;
};

/** What the person reads when the message could not be read, twice. One line, and they say which. */
export const WHAT_DID_YOU_MEAN = 'I could not tell what this message is for. Is it your answer in your check-in, a question for me, or something for me to pass on to someone? Please send it again and say which.';

export const WHAT_A_MESSAGE_IS_PROMPT_KEY = 'channels.what-a-message-is';

export const WHAT_A_MESSAGE_IS_PROMPT = `Somebody wrote to Groundwork, their work assistant. Read their message beside what is open for them, what is waiting for their answer and what was said just before, and say what the message is.

- answer: it answers or adds to one of their check-ins: their own work, an update, a number, a name, a file they mention, a question about what the check-in asked, being busy, or asking to stop, finish or carry on with it. Give the number of the check-in it is for, by the work it is about: each check-in's brief and newest items say what its work is. Somebody who runs a check-in answers in it only when they ask to check in themselves; what they say about their team or their office is a note or an instruction, never an answer.
- question: they want to know something that is answered from what Groundwork holds: what is costing money, what needs them or their decision, what is stuck or next, how a person, a team or a time went, what somebody said, where a matter stands, what a document says, who has not answered, their next check-in, or anything else to look up in the record or the documents.
- request: they want Groundwork itself to do something for them, or they reply to it: their leave, hours or spending, a request waiting for their decision, a to-do, what it just told them emailed to them ("email me that"), setting up check-ins or changing one they run (what it is for, how often, who is in it, who runs it), a list of people with their numbers or addresses to put in one, how to do something in Groundwork, what it can do, their menu or the list of their check-ins, a thank you, a hello, or that they are done. Their yes, no or reply to something Groundwork said back to them, to a question it asked while setting something up with them, or to a question somebody asked them about their own request, is request too.
- carry: a message for a named person, to be passed to them. It may come from anybody: the person who runs a check-in, somebody in it, or a reviewer. They ask Groundwork to tell, let know, remind or get a named person to do something ("Tell Musa to escalate", "Tell Musa to get Ngozi's MD involved"), or they ask a named person, through Groundwork, by name or by title, to do something ("Hajiya the Kribi Star is coming 5th Dec and the certificate is not out. Please can you call them.", "Patience, please check and correct, and tell me when done."), or they ask to share named things on record with a named person ("Share the GP residence payment with Amal"). A plea or a request written to the person who runs their check-in is carry, even while a check-in is open, and even when it also says how their work stands: give the number of the check-in its work is about too. News about their own work is not carry because it greets somebody: a message that starts with the name of the person who runs their check-in ("Musa, the generator at the site failed overnight. I am on my way.") and asks nobody to do anything is their answer in that check-in, however urgent, and Groundwork brings it to that person itself. Their yes, no or change to a message Groundwork said back for passing on is carry too.
- instruction: they want Groundwork to ask a person or their team for something and come back with it: their updates, their numbers, where their work stands ("Ask everyone for their numbers by Friday", "Get everyone's updates and email me Friday"). Their yes, no or change to an instruction Groundwork said back is instruction too.
- document: they ask for a report, a summary or a document to be written or sent to them, in any format ("send me the quarter's report as an Excel file", "write up where the levy stands for the board", "send it as a PDF"), or they carry on with a report that is being made.
- note: something for the record that is not an answer in a check-in open to them: news, a fact, a payment, a decision, a date, or a correction of something on record.

Read what they mean, not the words they use. Spelling mistakes do not matter. A short reply such as "yes", "no" or "go ahead" is for whatever is waiting for their answer. Words from a voice note may hold a misheard name or number: read them for what they most likely mean.

Say stops as true only when they ask to stop, cancel or leave what is waiting, without answering it.

When you are told no file came with the message, and the message says a file or document is attached, enclosed or sent with it, say in missing_file what that file is, in their words ("the Group's 2026 objectives letter"). Otherwise leave missing_file out.

Then, for every message, fill in means: what they mean, as follows.

${WHAT_THEY_MEAN_PART}`;

export const WHAT_A_MESSAGE_IS_SCHEMA = {
  name: 'what_the_message_is',
  description: 'What the message is, and which check-in it answers when it is an answer.',
  input_schema: {
    type: 'object',
    properties: {
      is: { type: 'string', enum: ['answer', 'question', 'request', 'carry', 'instruction', 'document', 'note'] },
      check_in: { type: 'integer', description: 'When it is an answer, or a message to pass on that is about the work of one check-in: the number of that check-in.' },
      stops: { type: 'boolean', description: 'True only when they ask to stop or leave what is waiting, without answering it.' },
      missing_file: { type: 'string', description: 'When no file came with it and the message says one is attached: what that file is, in their words.' },
      means: { ...UNDERSTAND_SCHEMA.input_schema, description: 'What they mean.' },
    },
    required: ['is'],
  },
};

type Engine = { extract?: (p: string, h: { role: 'user' | 'assistant'; content: string }[], t: any, o?: any) => Promise<any> } | null | undefined;
type Prompts = { getActive: (key: string) => Promise<{ content: string } | null> } | null | undefined;

const KINDS = WHAT_A_MESSAGE_IS_SCHEMA.input_schema.properties.is.enum as WhatItIs[];

/** What the model is shown: the message, then everything around it, in plain lines. */
export function whatTheModelReads(input: WhatTheReadingIsGiven, numbered: ACheckInItCouldBeFor[]): string {
  const lines: string[] = [`It came ${input.channel === 'email' ? 'by email' : input.channel === 'web' ? 'typed into Ask in the app' : 'by WhatsApp'}${input.writtenBy ? `, from ${input.writtenBy}` : ''}.`];
  const open = input.open.length;
  if (open) {
    lines.push('', input.writtenBy ? `Nobody added them to Groundwork. Say the number of the check-in whose work this is about, whatever kind of message it is. The organisation's check-ins:` : 'Check-ins open to them:');
    numbered.slice(0, open).forEach((c, i) => lines.push(`${i + 1}. ${c.label}${c.runBy ? `. Run by ${c.runBy}` : ''}${c.about ? `. What it is about: "${String(c.about).slice(0, 400)}"` : ''}${c.items?.length ? `. Its newest open items: ${c.items.map((x) => `"${String(x).slice(0, 120)}"`).join(', ')}` : ''}${c.waiting ? `. The question waiting: "${String(c.waiting).slice(-400)}"` : ''}`));
  } else lines.push('', 'No check-in is open to them.');
  if (numbered.length > open) {
    lines.push('', 'Check-ins they run, which they answer in only when they ask to check in themselves:');
    numbered.slice(open).forEach((c, i) => lines.push(`${open + i + 1}. ${c.label}`));
  }
  if (input.waiting?.length) {
    lines.push('', 'Waiting for their answer:');
    for (const w of input.waiting) lines.push(`- (${w.for}) ${String(w.what).slice(0, 400)}`);
  }
  if (input.recent?.length) {
    lines.push('', 'Said just before, oldest first:');
    for (const r of input.recent.slice(-6)) lines.push(`${r.from === 'them' ? 'They' : 'Groundwork'}: ${String(r.said).slice(0, 300)}`);
  }
  if (input.noFileCame) lines.push('', 'No file came with this message.');
  if (input.fromAVoiceNote) lines.push('', `These words are from a voice note.${input.fromAVoiceNote.unsure.length ? ` The transcriber was unsure of: ${input.fromAVoiceNote.unsure.map((u) => `"${u}"`).join(', ')}.` : ''}`);
  if (input.guide?.things.length) {
    lines.push('', `They are ${input.guide.role}. What Groundwork can do, as key, what it is, an example, and whether they may do it here:`);
    for (const g of input.guide.things) lines.push(`${g.key}: ${g.does}. For example, "${g.example}". ${g.theyMay ? 'They may.' : 'Somebody else does it.'}`);
  }
  lines.push('', `Their message: ${String(input.message).slice(0, 3000)}`);
  return lines.join('\n');
}

/** The one reading. Tried twice; never a default. */
export async function whatTheMessageIs(engine: Engine, prompts: Prompts, input: WhatTheReadingIsGiven): Promise<TheReading> {
  if (typeof engine?.extract !== 'function' || !String(input.message ?? '').trim()) return { is: 'unclear' };
  const version = await prompts?.getActive(WHAT_A_MESSAGE_IS_PROMPT_KEY).catch(() => null);
  const numbered = [...input.open, ...(input.theyRun ?? []).filter((c) => !input.open.some((o) => o.id === c.id))];
  const content = whatTheModelReads(input, numbered);
  for (let attempt = 0; attempt < 2; attempt++) {
    const read: any = await engine.extract(version?.content ?? WHAT_A_MESSAGE_IS_PROMPT, [{ role: 'user', content }], WHAT_A_MESSAGE_IS_SCHEMA, { fast: true }).catch(() => null);
    if (!read || !KINDS.includes(read.is)) continue;
    const n = Number(read.check_in);
    const checkIn = (read.is === 'answer' || read.is === 'carry' || !!input.writtenBy) && Number.isInteger(n) && n >= 1 && n <= numbered.length ? numbered[n - 1] : null;
    const means = whatTheModelSaid(read.means, input.guide?.things.length ? new Set(input.guide.things.map((g) => g.key)) : undefined);
    const missing = input.noFileCame && typeof read.missing_file === 'string' && read.missing_file.trim() ? read.missing_file.trim() : null;
    return { is: read.is, checkInId: checkIn?.id ?? null, stops: read.stops === true, ...(means ? { means } : {}), ...(missing ? { missing } : {}) };
  }
  return { is: 'unclear' };
}

/* ------------------------------------------------------------------------------------------------------------------------------------------
 * A STEP WAITING INSIDE ASK (release test of 21 November 2026, Ask #20 and #68). An objective draft asked "Why that number?" and took every
 * message after it: "how is Chidi doing", "cancel" and "show me the outline" were each read "That is a word, not a reason". This reads one
 * message beside the step Ask is waiting on: they answer it, they leave it, or they ask for something else. It is Ask's own, and never
 * decides where a message that comes in goes; that is whatTheMessageIs, above.
 * ---------------------------------------------------------------------------------------------------------------------------------------- */

export const A_STEP_WAITING_PROMPT_KEY = 'channels.who-a-message-is-for';

export const A_STEP_WAITING_PROMPT = `Somebody's work assistant, Groundwork, is waiting on an answer from them: a check-in's question, or a question it asked while setting something up. They send one message. Say who the message is for.

- the_check_in: it answers the question waiting, or talks about it: their work, an update, a number, a name, a question about what was asked, being busy, asking to stop, finish or carry on.
- ask: it asks the assistant for something else, even with spelling mistakes: what it can do, what is next or stuck, who is off, their leave, spending or hours, a request waiting for their approval, a report, the company's documents, or how to do something in Groundwork.

Anything about the same thing that is waiting, the same report, request, file or set-up, is the_check_in: carrying on with it, adding to it, changing it, or asking to see it ("show me the outline first and add a section", "send it to me"). Only a different thing is ask.

When it could be either, it is the_check_in.

Say stops as true only when they ask to stop, cancel or leave what is waiting, without answering it ("cancel", "stop the goal draft", "forget it, not now").`;

export const A_STEP_WAITING_SCHEMA = {
  name: 'who_it_is_for',
  description: 'Whether the message is for the step waiting or for the assistant.',
  input_schema: { type: 'object', properties: { for: { type: 'string', enum: ['the_check_in', 'ask'] }, stops: { type: 'boolean', description: 'True only when they ask to stop or leave what is waiting, without answering it.' } }, required: ['for'] },
};

/** What they do with a step Ask is waiting on. With no model, they answer it, as before, unless the caller knows the rules placed it elsewhere. */
export async function whatTheyDoWithTheStep(
  engine: Engine, prompts: Prompts, input: { message: string; waiting: string | null },
  unread: 'answers' | 'something_else' = 'answers',
): Promise<'answers' | 'stops' | 'something_else'> {
  if (typeof engine?.extract !== 'function' || !String(input.message ?? '').trim()) return unread;
  const version = await prompts?.getActive(A_STEP_WAITING_PROMPT_KEY).catch(() => null);
  /* The end of what was said, where the question is: a set-up's opening puts three paragraphs before it, and the first 400 characters cut the question off. */
  const content = `${input.waiting ? `The question waiting: "${String(input.waiting).slice(-400)}"\n` : ''}Their message: ${String(input.message).slice(0, 1500)}`;
  const read: any = await engine.extract(version?.content ?? A_STEP_WAITING_PROMPT, [{ role: 'user', content }], A_STEP_WAITING_SCHEMA, { fast: true }).catch(() => null);
  if (!read) return unread;
  if (read.stops === true) return 'stops';
  return read.for === 'ask' ? 'something_else' : 'answers';
}

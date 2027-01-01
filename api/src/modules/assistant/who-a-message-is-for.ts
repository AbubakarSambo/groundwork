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
 * A reading that fails is tried once more. It is never taken as "the check-in". Only when the model read it and could not say what it is
 * is the person asked in one plain line what they meant (WHAT_DID_YOU_MEAN). When the model was never reached, the reading is `unread`, and
 * the message goes on as it is: Groundwork's failure is never turned into asking somebody to send it again (channels month, run 7, R7-2). It only decides where the words go: nothing is written or sent by it, and whatever sends a
 * message still says it back and waits for a yes.
 *
 * ONE READING, NOT TWO (Halden round 3, group 5; M11, R87). Ask then read the same message again (understandTheMessage) to say what kind of
 * question or request it was. That reading is now part of this one: for a question or a request the model also says what they mean (`means`,
 * the kinds Ask has always used: a correction, thanks, leave, how to do something, which thing in the guide), so each message is read once on
 * every door, the web included. Each reading writes one log line: what the message was read as, and where that sends it.
 */

import { UNDERSTAND_SCHEMA, WHAT_THEY_MEAN_PART, whatTheModelSaid, type TheMessageUnderstood } from './ask-understands-with-the-model';

export type WhatItIs = 'answer' | 'question' | 'request' | 'carry' | 'instruction' | 'document' | 'note';

/** `language`: the language of their message, read with it, so what is said back is in it with no second call (run 6, R6-27). */
/**
 * `unclear`: the model read it and could not tell what it is for, so the person is asked. `unread`: the model was not reached (it timed out or
 * failed, twice), which is Groundwork's failure and never the person's: the message is kept and answered as it is (channels month, run 7, R7-2).
 */
/** `reminder`: whatever else it is, they ask to be reminded of something, or speak of a reminder they have (a-reminder-they-asked-for.ts). */
/** `passesOn`: an answer that also asks somebody to do something for them, which the check-in says back by the one carry and sends on their yes. */
export type TheReading = { is: WhatItIs; checkInId: string | null; stops: boolean; means?: TheMessageUnderstood | null; missing?: string | null; language?: string; passesOn?: true; reminder?: true } | { is: 'unclear' | 'unread'; language?: string; means?: undefined; missing?: undefined; passedOn?: undefined; passesOn?: undefined; reminder?: undefined };

/** What Groundwork can do for this reader, fitted to their role (theDescriptionFor), so `means` can name the thing in the guide they ask for. */
export type TheGuideForTheReading = { role: string; things: { key: string; does: string; example: string; theyMay: boolean }[] };

/**
 * A check-in the message could be an answer in: one open to them, or one they run and could check in to themselves. `about`: its brief, and
 * `items`: its three newest open items, so a message is placed by its work (R64: a finance message went to Federal). `runBy`: who runs it, so
 * news written to them by name is read as news about the work, not as a message to pass on (round 8, R8-1).
 */
export type ACheckInItCouldBeFor = { id: string; label: string; waiting?: string | null; about?: string | null; items?: string[]; runBy?: string | null; client?: string | null };

/** Something waiting for this person's answer: what Ask said back, an instruction said back, a report being made, or a question somebody asked them. */
export type SomethingWaiting = { for: 'ask' | 'carry' | 'instruction' | 'document'; what: string };

/**
 * NEWS FOR THE RECORD, FROM SOMEBODY WITH NO SESSION TO PUT IT IN: what the model read as a note, or as an update or a correction, and not as a
 * question, a request for help or anything they want done. Only this becomes a note on the check-in they run; anything else is Ask's, which reads
 * the record. One rule for WhatsApp and mail (channels week 1, run 4; channels month, run 11, R11-9: Nafula's emailed "Who is in it now? One of
 * my supervisors has left and I want him off" was offered as a note everybody in her check-in would read, because the mail door had no rule).
 */
export function itIsNewsForTheRecord(r: TheReading): boolean {
  const kind = String(r.means?.kind ?? '');
  return r.is !== 'unclear' && r.is !== 'unread' && !['question', 'help', 'other', 'how_to', 'wants'].includes(kind) && (r.is === 'note' || ['update', 'correction'].includes(kind));
}

/**
 * WHETHER A MESSAGE GOES INTO A CHECK-IN, DECIDED HERE ONLY, FOR EVERY DOOR (WhatsApp and mail ask this; the web's Ask never writes into one).
 *
 * An answer goes in, and a note for the record, and a message the model was never reached for (unread, R7-2). Two never do. A correction of
 * something on record (a note, by the reading) goes to the one check of a correction, against the whole record (the first principle; channels
 * month, run 13, R13-10: Joseph's "That's not right, I sent the meter report on Monday evening" was put in his check-in, which cannot look at
 * what he sent). One of what the check-in itself just said back ("It is Mbale, not Bale", "you misread me") is an answer in it, and goes to it
 * alone, so one message gets one answer: it used to go to Ask, whose check found nothing and handed it back, and two replies came (31 December 2026).
 *
 * A PRIVATE NOTE IS PRIVATE TO ITS WRITER, WHATEVER CHECK-INS THEY ARE IN (20-day run day 01, D-088). Tomas wrote "Something private for my own
 * notes: Aisha has been late with receipts twice this month", the model read it as a private note, and it was put in his Office move session,
 * which Brian and Wanjiru share, because a note went into the session for the period. Whether it is private is the model's reading (the guide's
 * private note, a member's or a lead's); where a private note goes is this rule, so no instruction to the model is what keeps it out.
 */
export function itIsAPrivateNote(r: TheReading): boolean {
  return r.means?.guide === 'a_private_note' || r.means?.guide === 'a_lead_note';
}

/**
 * WHETHER A MESSAGE MAY CHANGE THE WORK PEOPLE WERE ASKED TO DO (what-a-message-changes-in-the-work.ts). One that only asks a question, asks for a
 * document, greets, or asks for one thing Groundwork has a road of its own for does not; several things in one message always may. `notTheirs` is
 * true where that road is closed to them: a manager who may not open a check-in or set the company's direction still asks their own people things, by asking.
 */
export function itMayChangeTheWork(r: TheReading, notTheirs = false): boolean {
  if (r.is === 'unclear' || r.is === 'unread') return false;
  if (r.means?.asks || notTheirs) return true;
  if (r.is === 'question' || r.is === 'document') return false;
  if (['greeting', 'thanks', 'finished', 'agreement', 'help', 'how_to', 'follow_up', 'arrangement', 'delegate', 'report', 'question'].includes(String(r.means?.kind ?? ''))) return false;
  if (r.means?.kind === 'correction') return r.is === 'carry' || r.is === 'instruction';
  return !r.means?.guide || itIsAPrivateNote(r) || ['add_a_commitment', 'move_a_deadline'].includes(r.means.guide);
}

export function itIsForACheckIn(r: TheReading): boolean {
  if (r.is === 'unread') return true;
  if (itIsAPrivateNote(r)) return false;
  if (r.reminder && r.is !== 'answer') return false;
  /* Their agreement to the company's direction is kept with the direction, whatever check-in is open to them (Busara demo, B8.2). */
  if (r.means?.kind === 'wants' && r.means.guide === 'agree_to_the_direction') return false;
  /* A correction of the record goes to the correction check, or the record stays wrong behind an "Understood". A note the model read as something
     they want Groundwork to do (keeping the stock list: "5 boxes of printer paper in") is done by Ask. */
  return r.is === 'answer' || (r.is === 'note' && r.means?.kind !== 'correction' && !(r.means?.kind === 'wants' && r.means.guide));
}

/**
 * WHETHER A MESSAGE READ AS SOMETHING ELSE COULD STILL BE THE ANSWER TO THE QUESTION IT FOLLOWS, so it is read once more beside that question. Never
 * a private note, which is private whatever was asked (D-088), nor a correction, which has its own check (R13-10), nor a report asked for.
 */
export function itMayBeTheAnswer(r: TheReading): boolean {
  if (itIsForACheckIn(r) || itIsAPrivateNote(r) || r.means?.kind === 'correction') return false;
  return r.is === 'question' || r.is === 'request' || r.is === 'carry' || r.is === 'instruction';
}

/** Where a reading sends a message, said in the one log line each message gets (R87). */
export function whereItGoes(r: TheReading): string {
  if (itIsAPrivateNote(r)) return 'to their own notes in Ask, which nobody else reads';
  switch (r.is) {
    case 'answer': return `into their check-in${r.checkInId ? ` ${r.checkInId}` : ''}`;
    case 'question': return "to Ask's one road, answered from the record";
    case 'request': return 'to Ask, to be done or said back for a yes';
    case 'carry': return 'to be said back with what the record holds, and passed to that person only on a yes';
    case 'instruction': return 'to be said back as an instruction, and sent only on a yes';
    case 'document': return 'to a report on request';
    case 'note': return 'into the record, in their session for this period';
    case 'unread': return 'on as it is, because the model was not reached: into the check-in open to them, where an answer that fails is tried again later, or to Ask, which reads it again';
    default: return 'nowhere yet: they are asked what they meant';
  }
}

export type WhatTheReadingIsGiven = {
  message: string;
  channel: 'whatsapp' | 'email' | 'web';
  /** The check-ins open to them now, with the question waiting in each. */
  open: ACheckInItCouldBeFor[];
  /** The check-ins they are in with no session open this minute: a message about one of these goes into its session for this period (fix B2, D-03-08). */
  theyAreIn?: ACheckInItCouldBeFor[];
  /** The check-ins they run. They answer in one of these only when they ask to check in themselves. */
  theyRun?: ACheckInItCouldBeFor[];
  /** The last message sent to them here about a check-in open to them, or the one they replied to (who-asked-last.ts). */
  sentAbout?: { checkInId: string; at: number } | null;
  /** What was said just before, oldest first. */
  recent?: { from: 'them' | 'groundwork'; said: string }[];
  /** The whole message this one is a part of, where they asked several things in it, so the part is read for what it asks there. */
  partOf?: string | null;
  waiting?: SomethingWaiting[];
  /** The reminders they asked for, to come or sent this week. */
  reminders?: string[];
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

- answer: it answers or adds to one of their check-ins: their own work, an update, a number, a name, a file they mention, a question about what the check-in asked, being busy, or asking to stop, finish or carry on with it while they are answering its question. Their reply to the invitation or welcome of a check-in open to them, saying hello, that they are here or that they are ready to start, begins that check-in, so it is answer too. When they have been talking in a check-in, what they say to that conversation is answer too, with its number: who they are or what they do, when it asked them; that it missed or misread what they said; putting right what it just said back to them; asking what it meant, whether it is ending, or how they will know they are done; or saying they are finished with it. So is asking to do one of the check-ins open to them, by name. A short message that only puts right a word of the one before it ("*misread") is read as part of that one. Give the number of the check-in it is for, by the work it is about: each check-in's brief and newest items say what its work is. Somebody who runs a check-in answers in it only when they ask to check in themselves; what they say about their team or their office is a note or an instruction, never an answer, and what they ask to be done with a check-in they run is request, whatever other check-in is open to them.
- question: they want to know something that is answered now, from what Groundwork holds: what is costing money, what needs them or their decision, what is stuck or next, how a person, a team or a time went, what somebody said, where a matter stands, what a document says, what a meeting agreed or its minutes, given to them here, who has not answered, their next check-in, or anything else to look up in the record or the documents. So is anything they ask that has nothing to do with their work, such as a sum, and so is saying how they feel rather than what happened in their work, such as wanting to give up: they are answered as a person and nobody is told, unless they answer a question the check-in asked them about it.
- request: they want Groundwork itself to do something for them, or they reply to it: their leave, hours or spending, a request waiting for their decision, an approved request to spend that they, looking after finance, want marked paid ("Aisha's test phone was bought today, please mark it paid"), a to-do, what it just told them emailed to them ("email me that"), setting up check-ins, which includes saying what they want to hear from people regularly ("I want to know every day who my agents visited and what they sold"), confirming one that was set up for them to run, or changing one they run (what it is for, how often, who is in it, who runs it, a deadline or a target for somebody in it to be kept on that person's record), a list of people with their numbers or addresses to put in one, something to put on, change on or take from a list Groundwork keeps for the office, its stock or its equipment, whatever check-in is open to them, how to do something in Groundwork, what it can do, their menu or the list of their check-ins, a thank you, a hello, or a goodbye or "that's all from me" said when they are not answering a check-in's question; said while answering one, it ends that check-in and is answer, and a hello in reply to the invitation of a check-in open to them begins it and is answer. Their yes, no or reply to something Groundwork said back to them, to a question it asked while setting something up with them, or to a question somebody asked them about their own request, is request too.
- carry: a message for a named person, to be passed to them. It may come from anybody: the person who runs a check-in, somebody in it, or a reviewer. They ask Groundwork to tell, let know, remind or get a named person to do something ("Tell Musa to escalate", "Tell Musa to get Ngozi's MD involved"), or they ask a named person, through Groundwork, by name or by title, to do something ("Hajiya the Kribi Star is coming 5th Dec and the certificate is not out. Please can you call them.", "Patience, please check and correct, and tell me when done."), or they ask to share named things on record with a named person ("Share the GP residence payment with Amal"). A plea or a request written to the person who runs their check-in, in a message that does not answer the question waiting in it, is carry, even while that check-in is open, and even when it also says how their work stands: give the number of the check-in its work is about too. A message that answers the question waiting in one of their check-ins is answer first, whatever else it says: when it also asks the person who runs that check-in to do something ("If they come by Monday 1 February I can still make the 12th. Amani, could you raise it with the owner? That's everything from me this week."), it is still answer, because that person reads the whole answer in the check-in, and you say passes_on. News about their own work is not carry because it greets somebody: a message that starts with the name of the person who runs their check-in ("Musa, the generator at the site failed overnight. I am on my way.") and asks nobody to do anything is their answer in that check-in, however urgent, and Groundwork brings it to that person itself. Their yes, no or change to a message Groundwork said back for passing on is carry too, and so is their yes, or the detail it asked for, when Groundwork just offered to ask or tell somebody for them. A deadline or a target that the person who runs a check-in sets for somebody in it ("Musa has to have the February slots booked by 25 January", "Just put it on his record") is request, not carry: it is kept on that person's record, and it is carry only when they also ask for it to be told to that person.
- instruction: they want Groundwork to ask a person or their team for something and come back with it: their updates, their numbers, where their work stands ("Ask everyone for their numbers by Friday", "Get everyone's updates and email me Friday") So is wanting something looked into and acted on, not only what is already known about it ("Find out why the permit is late and what we can do, don't just tell me we are waiting"). Their yes, no or change to an instruction Groundwork said back is instruction too.
- document: they ask for a report, a summary or a document to be written or sent to them, in any format ("send me the quarter's report as an Excel file", "write up where the levy stands for the board", "send it as a PDF"), or they carry on with a report that is being made, or they change or stop a report Groundwork already sent them or sends them regularly ("add a page on what to fix", "stop the quarterly report", "make it every month", "send it to the treasurer too").
- note: something for the record that is not an answer in a check-in open to them: news, a fact, a payment, a decision, a date, or a correction of something that is on record from before, such as saying they did send a report they are being asked for. News is never a question, even when nothing on record is about it yet. A payment they ask Groundwork to record on a request is request, not this.

Read what they mean, not the words they use. Spelling mistakes do not matter. A short reply such as "yes", "no" or "go ahead" is for whatever is waiting for their answer. Words from a voice note may hold a misheard name or number: read them for what they most likely mean.

Say stops as true only when they ask to stop, cancel or leave what is waiting, without answering it.

Say passes_on as true only for an answer that also asks the person who runs that check-in, or another person by name, to do something for them or to get something for them ("Amani, please could you ask her for the 2027 room rates", "She just needs to know Tuesday is the day"). News about their work that asks nobody to do anything is not.

Say reminder as true only when they ask Groundwork to remind them, themselves, of something, or answer its question about a reminder, or say that one of the reminders they have is done, is no longer wanted or should come on another day or at another time. Asking for somebody else to be reminded is not. A message that only asks for this, or speaks of one, is request.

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
      passes_on: { type: 'boolean', description: 'True only for an answer that also asks the person who runs the check-in, or another person by name, to do something or get something for them.' },
      reminder: { type: 'boolean', description: 'True only when they ask to be reminded of something themselves, or speak of a reminder they have.' },
      missing_file: { type: 'string', description: 'When no file came with it and the message says one is attached: what that file is, in their words.' },
      means: { ...UNDERSTAND_SCHEMA.input_schema, description: 'What they mean.' },
      language: { type: 'string', description: 'The language their message is written in, as an ISO 639-1 code (en, sw, ha, yo, ig, fr, pt, ar, am, es). Names of shops, customers, people and places, and short forms (PO, 450k, tues), belong to no language. Where their own words do not show a language, such as a place and a word like done, ok or yes, leave it out.' },
    },
    required: ['is'],
  },
};

type Engine = { extract?: (p: string, h: { role: 'user' | 'assistant'; content: string }[], t: any, o?: any) => Promise<any> } | null | undefined;
type Prompts = { getActive: (key: string) => Promise<{ content: string } | null> } | null | undefined;

const KINDS = WHAT_A_MESSAGE_IS_SCHEMA.input_schema.properties.is.enum as WhatItIs[];

/** The check-ins they are in with nothing open this minute, not already listed as open. */
const theOnesTheyAreIn = (input: WhatTheReadingIsGiven): ACheckInItCouldBeFor[] => (input.theyAreIn ?? []).filter((c) => !input.open.some((o) => o.id === c.id));

/** Every check-in the reading may name, numbered in the order the model is shown them: open, then the others they are in, then the ones they run. */
export function theCheckInsInOrder(input: WhatTheReadingIsGiven): ACheckInItCouldBeFor[] {
  const first = [...input.open, ...theOnesTheyAreIn(input)];
  return [...first, ...(input.theyRun ?? []).filter((c) => !first.some((o) => o.id === c.id))];
}

/** What the model is shown: the message, then everything around it, in plain lines. */
/** Whose work a check-in is and what it is about, said the same way for every check-in listed, so "the Mavuno project" is known by its client. */
const whatItIsFor = (c: ACheckInItCouldBeFor): string => `${c.client ? `. For the client ${c.client}` : ''}${c.about ? `. What it is about: "${String(c.about).slice(0, 400)}"` : ''}`;

export function whatTheModelReads(input: WhatTheReadingIsGiven, numbered: ACheckInItCouldBeFor[]): string {
  const lines: string[] = [`It came ${input.channel === 'email' ? 'by email' : input.channel === 'web' ? 'typed into Ask in the app' : 'by WhatsApp'}${input.writtenBy ? `, from ${input.writtenBy}` : ''}.`];
  const open = input.open.length;
  if (open) {
    lines.push('', input.writtenBy ? `Nobody added them to Groundwork. Say the number of the check-in whose work this is about, whatever kind of message it is. The organisation's check-ins:` : 'Check-ins open to them:');
    numbered.slice(0, open).forEach((c, i) => lines.push(`${i + 1}. ${c.label}${c.runBy ? `. Run by ${c.runBy}` : ''}${whatItIsFor(c)}${c.items?.length ? `. Its newest open items: ${c.items.map((x) => `"${String(x).slice(0, 120)}"`).join(', ')}` : ''}${c.waiting ? `. The question waiting: "${String(c.waiting).slice(-400)}"` : ''}`));
  } else lines.push('', 'No check-in is open to them.');
  const alsoIn = theOnesTheyAreIn(input).length;
  if (alsoIn) {
    lines.push('', 'Other check-ins they are in, with nothing open this minute. A message about one of these, by its name or by its work, is an answer in it:');
    numbered.slice(open, open + alsoIn).forEach((c, i) => lines.push(`${open + i + 1}. ${c.label}${whatItIsFor(c)}`));
  }
  if (numbered.length > open + alsoIn) {
    lines.push('', 'Check-ins they run, which they answer in only when they ask to check in themselves:');
    numbered.slice(open + alsoIn).forEach((c, i) => lines.push(`${open + alsoIn + i + 1}. ${c.label}${whatItIsFor(c)}`));
  }
  if (input.waiting?.length) {
    lines.push('', 'Waiting for their answer:');
    for (const w of input.waiting) lines.push(`- (${w.for}) ${String(w.what).slice(0, 400)}`);
  }
  if (input.reminders?.length) lines.push('', 'The reminders they have:', ...input.reminders.map((r) => `- ${r}`));
  if (input.recent?.length) {
    lines.push('', 'Said just before, oldest first:');
    for (const r of input.recent.slice(-14)) lines.push(`${r.from === 'them' ? 'They' : 'Groundwork'}: ${String(r.said).slice(0, 600)}`);
  }
  if (input.partOf) lines.push('', `Their message is one part of a longer one they sent. Read only that part, for what it asks there. The whole of it: ${input.partOf}`);
  if (input.noFileCame) lines.push('', 'No file came with this message.');
  if (input.fromAVoiceNote) lines.push('', `These words are from a voice note.${input.fromAVoiceNote.unsure.length ? ` The transcriber was unsure of: ${input.fromAVoiceNote.unsure.map((u) => `"${u}"`).join(', ')}.` : ''}`);
  if (input.guide?.things.length) {
    lines.push('', `They are ${input.guide.role}. What Groundwork can do, as key, what it is, an example, and whether they may do it here:`);
    for (const g of input.guide.things) lines.push(`${g.key}: ${g.does}. For example, "${g.example}". ${g.theyMay ? 'They may.' : 'Somebody else does it.'}`);
  }
  lines.push('', `Their message: ${input.message}`);
  return lines.join('\n');
}

/** The one reading. Tried twice; never a default. Unclear only when the model answered; unread when it never did. */
export async function whatTheMessageIs(engine: Engine, prompts: Prompts, input: WhatTheReadingIsGiven): Promise<TheReading> {
  if (typeof engine?.extract !== 'function' || !String(input.message ?? '').trim()) return { is: 'unclear' };
  const version = await prompts?.getActive(WHAT_A_MESSAGE_IS_PROMPT_KEY).catch(() => null);
  const numbered = theCheckInsInOrder(input);
  const content = whatTheModelReads(input, numbered);
  let reached = false;
  for (let attempt = 0; attempt < 2; attempt++) {
    const read: any = await engine.extract(version?.content ?? WHAT_A_MESSAGE_IS_PROMPT, [{ role: 'user', content }], WHAT_A_MESSAGE_IS_SCHEMA, { fast: true }).then((x) => { reached = true; return x; }, () => null);
    if (!read || !KINDS.includes(read.is)) continue;
    const n = Number(read.check_in);
    /* The check-in the model named is kept for a note too, so a lead's note about a check-in she runs reaches it (D-04-01). */
    const checkIn = Number.isInteger(n) && n >= 1 && n <= numbered.length ? numbered[n - 1] : null;
    const means = whatTheModelSaid(read.means, input.guide?.things.length ? new Set(input.guide.things.map((g) => g.key)) : undefined);
    const missing = input.noFileCame && typeof read.missing_file === 'string' && read.missing_file.trim() ? read.missing_file.trim() : null;
    const language = typeof read.language === 'string' ? read.language.trim().toLowerCase().slice(0, 2) : '';
    return { is: read.is, checkInId: checkIn?.id ?? null, stops: read.stops === true, ...(means ? { means } : {}), ...(missing ? { missing } : {}), ...(language ? { language } : {}), ...(read.is === 'answer' && read.passes_on === true ? { passesOn: true as const } : {}), ...(read.reminder === true ? { reminder: true as const } : {}) };
  }
  return { is: reached ? 'unclear' : 'unread' };
}

/* ------------------------------------------------------------------------------------------------------------------------------------------
 * A STEP WAITING INSIDE ASK (release test of 21 November 2026, Ask #20 and #68). An objective draft asked "Why that number?" and took every
 * message after it: "how is Chidi doing", "cancel" and "show me the outline" were each read "That is a word, not a reason". This reads one
 * message beside the step Ask is waiting on: they answer it, they leave it, or they ask for something else. It is Ask's own, and never
 * decides where a message that comes in goes; that is whatTheMessageIs, above.
 * ---------------------------------------------------------------------------------------------------------------------------------------- */

export const A_STEP_WAITING_PROMPT_KEY = 'channels.who-a-message-is-for';

export const A_STEP_WAITING_PROMPT = `Somebody's work assistant, Groundwork, is waiting on an answer from them: a check-in's question, or a question it asked while setting something up. They send one message. Say who the message is for.

- the_check_in: it answers the question waiting, or talks about it: their work, an update, a number, a name, a question about what was asked, being busy, asking to stop, finish or carry on, or asking whether it is finished or how it ends.
- ask: it asks the assistant for something else, even with spelling mistakes: what it can do, what is next or stuck, who is off, their leave, spending or hours, a request waiting for their approval, a report, the company's documents, or how to do something in Groundwork.

Anything about the same thing that is waiting, the same report, request, file or set-up, is the_check_in: carrying on with it, adding to it, changing it, or asking to see it ("show me the outline first and add a section", "send it to me"). Only a different thing is ask.

When it could be either, it is the_check_in.

Say stops as true only when they ask to stop, cancel or leave what is waiting, without answering it ("cancel", "stop the goal draft", "forget it, not now").

When the message answers what is waiting and also says a different thing, give both parts in their own words: the part that answers it as answer, and the different thing as besides. "Yes please send it. By the way Tomas still hasn't paid my December commission." answers with "Yes please send it." and says besides "Tomas still hasn't paid my December commission.". Otherwise leave both empty.`;

export const A_STEP_WAITING_SCHEMA = {
  name: 'who_it_is_for',
  description: 'Whether the message is for the step waiting or for the assistant.',
  input_schema: {
    type: 'object',
    properties: {
      for: { type: 'string', enum: ['the_check_in', 'ask'] },
      stops: { type: 'boolean', description: 'True only when they ask to stop or leave what is waiting, without answering it.' },
      answer: { type: 'string', description: 'Only when the message also says a different thing: the part that answers what is waiting, in their words. Otherwise empty.' },
      besides: { type: 'string', description: 'Only when the message answers what is waiting and also says a different thing: that different thing, in their words. Otherwise empty.' },
    },
    required: ['for'],
  },
};

/** Their reply to a step waiting: what they do with it, and a different thing said in the same message, in their words (D-145). */
export type TheirReplyToTheStep = { does: 'answers' | 'stops' | 'something_else'; answer?: string; besides?: string };

/** What they do with a step Ask is waiting on. With no model, they answer it, as before, unless the caller knows the rules placed it elsewhere. */
export async function whatTheyDoWithTheStep(
  engine: Engine, prompts: Prompts, input: { message: string; waiting: string | null },
  unread: 'answers' | 'something_else' = 'answers',
): Promise<'answers' | 'stops' | 'something_else'> {
  return (await theirReplyToTheStep(engine, prompts, input, unread)).does;
}

/** The one read of a reply to a step waiting, with anything different said beside the answer (D-145: Mercy's yes and her commission, in one message). */
export async function theirReplyToTheStep(
  engine: Engine, prompts: Prompts, input: { message: string; waiting: string | null },
  unread: 'answers' | 'something_else' = 'answers',
): Promise<TheirReplyToTheStep> {
  if (typeof engine?.extract !== 'function' || !String(input.message ?? '').trim()) return { does: unread };
  const version = await prompts?.getActive(A_STEP_WAITING_PROMPT_KEY).catch(() => null);
  /* The end of what was said, where the question is: a set-up's opening puts three paragraphs before it, and the first 400 characters cut the question off. */
  const content = `${input.waiting ? `The question waiting: "${String(input.waiting).slice(-400)}"\n` : ''}Their message: ${input.message}`;
  const read: any = await engine.extract(version?.content ?? A_STEP_WAITING_PROMPT, [{ role: 'user', content }], A_STEP_WAITING_SCHEMA, { fast: true }).catch(() => null);
  if (!read) return { does: unread };
  if (read.stops === true) return { does: 'stops' };
  if (read.for === 'ask') return { does: 'something_else' };
  const besides = typeof read.besides === 'string' ? read.besides.trim() : '';
  const answer = typeof read.answer === 'string' ? read.answer.trim() : '';
  return besides && answer ? { does: 'answers', answer, besides } : { does: 'answers' };
}

/* ------------------------------------------------------------------------------------------------------------------------------------------
 * WHAT THEY DO WITH A SAY-BACK (20-day run day 01, D-137 and D-144). A set-up said back and waiting for a yes was read by three readers in
 * turn (is it for the step, is it a yes or a no, is it a change), and the change reader ran on anything left: "If a staff member's father
 * dies, how many days can they take off?" was taken as a change and moved an approval step, and "it should come to me, not to an admin" fell
 * to the answer path, which said it could not change the draft. One read now decides, beside the say-back: a yes, a no, a change, a question,
 * or something else. A question changes nothing; a change is read whole, however many parts it has.
 * ---------------------------------------------------------------------------------------------------------------------------------------- */

export const A_SAY_BACK_WAITING_PROMPT_KEY = 'suites.what-they-do-with-a-say-back';

export const A_SAY_BACK_WAITING_PROMPT = `Groundwork has said back to somebody what it will do for them, setting something up in their organisation or passing a message on, and asked whether to go ahead. Nothing is done until they say yes. They send one message. Say what the message does with what was said back.

- yes: they agree, and want it done as it was said back, with nothing to change in it.
- no: they do not want it done at all, or want to stop.
- changes: they want any part of what was said back different, added or taken out, in any words: an instruction, a correction of what was said back ("it should come to me, not to an admin"), or "that's wrong, it is 20 days". A yes with a change to what was said back is changes.
- asks: they ask a question about it, or about how something would work, and ask for nothing to be different.
- something_else: it is about something other than what was said back.

Read what they mean, not single words. A question is asks even when it names a number, a type of leave or a person. A word that only acknowledges before they turn to something else ("Okay. Then what is left for me to do on the pump?") agrees to nothing: it is something_else.

When they say yes and, in the same message, say or ask a different thing that is not a change to what was said back (a complaint, news, a deadline or a message for somebody else, a note for other people), it is yes: give the part that agrees as answer and the different thing as besides, both in their own words. "Yes send it. Also, Tomas still has not sorted my December commission." is yes, with answer "Yes send it." and besides "Tomas still has not sorted my December commission.". "Yes send it. But you skipped Sipho's deadline, bank recs by 27 January." is yes, with besides "Sipho's deadline, bank recs by 27 January.". Something they say was left out that is a different request, or is for a different person ("And Riaan's deadline, you left that out"), is besides, not a change. Otherwise leave answer and besides empty.

When several numbered messages were said back and what they say is about only some of them, give the numbers of those in which: "Yes to Mercy's, but leave Thabo's" is yes, with which the number of Mercy's. Otherwise leave which empty.

With changes, say andYes as true when they also say to go ahead once it is changed ("Yes, but say it is about my December commission", "Ask her now, not Thursday. Yes go ahead.").`;

export const A_SAY_BACK_WAITING_SCHEMA = {
  name: 'what_they_do',
  description: 'What the message does with what was said back.',
  input_schema: {
    type: 'object',
    properties: {
      does: { type: 'string', enum: ['yes', 'no', 'changes', 'asks', 'something_else'] },
      answer: { type: 'string', description: 'Only with yes and a different thing beside it: the part that agrees, in their words. Otherwise empty.' },
      besides: { type: 'string', description: 'Only with yes: the different thing said beside it, in their words. Otherwise empty.' },
      which: { type: 'array', items: { type: 'integer' }, description: 'Only when several numbered messages were said back and this is about only some of them: their numbers. Otherwise empty.' },
      andYes: { type: 'boolean', description: 'Only with changes: true when they also say to go ahead once it is changed.' },
    },
    required: ['does'],
  },
};

export type WhatTheyDoWithASayBack = 'yes' | 'no' | 'changes' | 'asks' | 'something_else';

/** What they do with a say-back, and a different thing said beside a yes, in their words (D-211, D-212): the yes is never stopped by it. */
export type TheirReplyToASayBack = { does: WhatTheyDoWithASayBack; answer?: string; besides?: string; andYes?: boolean; which?: number[] };

/** What they do with a say-back, read by the model beside it. Null when it could not be read, so the caller falls back to the fixed words. */
export async function whatTheyDoWithTheSayBack(engine: Engine, prompts: Prompts, input: { message: string; sayBack: string | null }): Promise<TheirReplyToASayBack | null> {
  if (typeof engine?.extract !== 'function' || !String(input.message ?? '').trim()) return null;
  const version = await prompts?.getActive(A_SAY_BACK_WAITING_PROMPT_KEY).catch(() => null);
  const content = `${input.sayBack ? `What Groundwork said back: "${input.sayBack}"\n\n` : ''}Their message: ${input.message}`;
  const read: any = await engine.extract(version?.content ?? A_SAY_BACK_WAITING_PROMPT, [{ role: 'user', content }], A_SAY_BACK_WAITING_SCHEMA, { fast: true }).catch(() => null);
  if (!['yes', 'no', 'changes', 'asks', 'something_else'].includes(read?.does)) return null;
  const besides = read.does === 'yes' && typeof read.besides === 'string' ? read.besides.trim() : '';
  const answer = typeof read.answer === 'string' && read.answer.trim() ? read.answer.trim() : 'Yes.';
  const which = Array.isArray(read.which) && read.which.length ? { which: read.which.map(Number) } : {};
  if (besides) return { does: 'yes', answer, besides, ...which };
  return read.does === 'changes' && read.andYes === true ? { does: 'changes', andYes: true, ...which } : { does: read.does, ...which };
}

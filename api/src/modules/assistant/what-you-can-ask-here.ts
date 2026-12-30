/**
 * "WHAT CAN YOU HELP ME WITH?" IS ANSWERED WITH WHAT THIS READER CAN ACTUALLY DO HERE, READ FROM THE ONE GUIDE.
 *
 * The answer is a short list in plain sentences, each with an example, cut for this reader from `THE_GUIDE` in
 * what-the-assistant-can-do.ts, their own role's things first. That guide is also the first-open list and the "How do I...?" answers,
 * so the three cannot disagree (Batch S, group S5). The same words go to the web, WhatsApp and email: nothing here knows the channel.
 * Nothing about anybody else is read, and nothing is written.
 */
import { quotedThenEnding } from './a-quote-takes-no-second-mark';
import { HOW_MANY_ARE_OFFERED, TheReader, whatFitsThisReader } from './what-the-assistant-can-do';
import { VOCABULARY_RULE } from '../conversation/prompt-library';
import { PLAIN_WORDS } from '../conversation/plain-words';
import { YOUR_WORDS_DO_NOTHING } from './what-was-done';

/** Whole-message patterns, the fast way in. Any other words reach the same answer through the model's reading (ask-understands-with-the-model.ts). */
export const WHAT_YOU_CAN_HELP_WITH_PATTERNS: RegExp[] = [
  /^\s*(?:please\s+)?help(?:\s+me|\s+please)?\s*[?!.]*\s*$/i,
  /^\s*(?:hi|hello|hey)?[\s,]*(?:what|how)\s+(?:can|could|do)\s+(?:you|u)\s+(?:help(?:\s+(?:me|us))?(?:\s+(?:with|do))?|do(?:\s+for\s+(?:me|us))?)\s*[?!.]*\s*$/i,
  /^\s*(?:what|how)\s+can\s+(?:i|we)\s+(?:ask|use|say\s+to|talk\s+to)\s+(?:you|this|it|groundwork)(?:\s+(?:for|about))?\s*[?!.]*\s*$/i,
  /^\s*(?:what|which)\s+(?:things|questions|stuff)\s+can\s+(?:i|we)\s+ask(?:\s+(?:you|here))?\s*[?!.]*\s*$/i,
  /^\s*(?:can|could)\s+you\s+help(?:\s+me)?\s*[?!.]*\s*$/i,
  /^\s*how\s+(?:do|does)\s+(?:i|we)\s+(?:use|work)\s+(?:this|you|it|ask\s+groundwork)\s*[?!.]*\s*$/i,
  /^\s*what\s+(?:are\s+you|is\s+this)(?:\s+for)?\s*[?!.]*\s*$/i,
  /^\s*what\s+(?:are\s+)?(?:your|the)\s+(?:options|abilities|capabilities)\s*[?!.]*\s*$/i,
];

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

export const HOW_DO_I_CAN_BE_ASKED = 'You can also ask me how to do anything in Groundwork, for example "How do I change my phone number?". I will tell you where it is on screen, and do it for you when I can.';

const andJoined = (xs: string[]) => (xs.length < 2 ? xs.join('') : `${xs.slice(0, -1).join(', ')} and ${xs[xs.length - 1]}`);

/**
 * THEIR OWN CHECK-INS COME FIRST (Hafsah, 10 December 2026). Ebele asked WhatsApp for her menu and was read her empty to-do list; she
 * could not see her check-ins anywhere. What is open for them, what else they take part in, and what they run, in that order.
 */
export function theirCheckInsSaid(r: TheReader): string | null {
  const all = r.theirCheckIns ?? [];
  if (!all.length) return null;
  const open = all.filter((c) => c.openNow).map((c) => c.label);
  const waiting = all.filter((c) => !c.openNow && !c.runs).map((c) => c.label);
  const runs = all.filter((c) => !c.openNow && c.runs).map((c) => c.label);
  const out: string[] = [];
  if (open.length === 1) out.push(`Your check-in for ${open[0]} is open now. Say "start my check-in" to answer it.`);
  if (open.length > 1) out.push(`Your check-ins for ${andJoined(open)} are open now. Say "start my check-in" and the name of the one you want to answer.`);
  if (waiting.length) out.push(`You ${open.length ? 'also ' : ''}take part in ${andJoined(waiting)}. ${waiting.length === 1 ? 'It is' : 'They are'} not open for you right now, and I will tell you when ${waiting.length === 1 ? 'it opens' : 'one opens'}.`);
  if (runs.length) out.push(`You run ${andJoined(runs)}. Ask me how your team is doing on ${runs.length === 1 ? 'it' : 'one of them'}, or say "start my check-in" to do your own.`);
  return out.join(' ');
}

export function whatYouCanAskSaid(r: TheReader): string {
  const mine = theirCheckInsSaid(r);
  const out: string[] = [...(mine ? [mine] : []), mine ? 'Here is what else I can help you with.' : 'Here is what I can help you with.'];
  const waiting = r.waitingForYou ?? 0;
  if (waiting > 0) out.push(`${plural(waiting, 'request waits', 'requests wait')} for you to approve. Ask me what is waiting for you to approve, or tell me to approve or decline one.`);
  for (const g of whatFitsThisReader(r).slice(0, HOW_MANY_ARE_OFFERED)) {
    out.push(`You can ${g.does}. For example, say ${quotedThenEnding(g.example)}`);
  }
  out.push(HOW_DO_I_CAN_BE_ASKED);
  return out.join('\n\n');
}

/**
 * WHAT GROUNDWORK CAN DO, SAID AS A COLLEAGUE WOULD (channels week 1, run 3, 11 December 2026). "Hi. I forgot what this was for honestly."
 * was answered with a menu of seven things, the brief's own example of a poor answer. The model now answers from what this person already
 * has and what fits them, in a few sentences with one next step. The list above is what it chooses from, and is said only when the model
 * cannot be reached.
 */
export const WHAT_YOU_CAN_DO_AS_A_COLLEAGUE = `${VOCABULARY_RULE}

You are Groundwork, a work assistant people use by WhatsApp, email and the web. Somebody has asked what you can do for them, or says they have forgotten what you are for. Answer as a capable colleague would, in two to four short sentences: when they already use you for something (listed below), remind them of it in their terms; then say the one or two things that would help them most now, as what you would do for them; end with one question that moves them to a first step. Never send a list, a menu or a tour, and never name every thing you can do.

When they say they have forgotten what you are for, start from them, not from how Groundwork works: say plainly in one sentence what has happened with them here, from what they already have below (for example "You set up Groundwork here, and nothing has run yet."), then what you would do for them, in everyday words about their own people and work (for example "I ask your people about their work each week and tell you what needs you."). Never describe the product in general, such as a shared picture, where people agree and differ, or how answers are brought together (R13-1).

What you offer comes from what they and their organisation actually use, given below. Offer what builds on that. When they and their organisation use nothing yet, offer only the first step, a check-in with the people they work with. Never offer a part of Groundwork their organisation does not use, unless they ask about it.

When they ask about their own work instead ("Remind me what I committed to doing"), answer it from what they have told you here before, given below with the day each was said: say what they said and when, plainly. Never say you have no record of something they told you below. Read what each thing they told you is. Something they said they would do is a commitment; a report of what was done or what is waiting is not, so never give it as one. When they ask what they committed to and nothing below is something they said they would do, say so plainly first, then what they last told you about their work and the day ("You haven't told me anything you'll do yet. On Tuesday you said three of the five Bamburi routes were done and two waited on the keys."). Answer only what they asked: never say where their messages went or how they were handled, such as that a message is not in a check-in or was passed to somebody, unless they ask that. When they ask whether something they sent reached you or anybody ("Did the meter report I sent on Monday reach you?"), answer from what they sent, given below: say yes or no first, then the day it came, the files that came with it, and who has it.

Somebody marked below as having no sign-in can be answered only about what they told you or sent you. When they ask the organisation or somebody in it for something else, such as documents, lists, figures, a decision or a favour, it is for the organisation, not for you: set passOn to true, and it is passed to the person who looks after their messages, who answers them. Otherwise leave passOn out.

${YOUR_WORDS_DO_NOTHING}

Never begin with a greeting or their name: where a greeting is needed, it is added to your reply.

${PLAIN_WORDS}`;

export const WHAT_YOU_CAN_DO_TOOL = {
  name: 'say_what_you_can_do',
  description: 'Your reply.',
  input_schema: { type: 'object' as const, properties: { reply: { type: 'string' }, passOn: { type: 'boolean', description: 'Only for somebody with no sign-in: true when what they ask for is for the organisation, not something they told or sent you.' } }, required: ['reply'] },
};

/**
 * WHAT THEIR ORGANISATION USES GROUNDWORK FOR, SAID PLAINLY (channels month, runs 6 and 11, R6-3). An admin who signed up twenty days before
 * and did nothing wrote "Hi. I forgot what this was for honestly." and was offered "how leave and spending work", which his organisation does
 * not use. The model is told what is in use, from the reader's own standing and the check-ins running there, and offers from that.
 */
export function whatTheirOrganisationUses(r: TheReader, checkInsRunning: number): string {
  const parts = [
    ...(checkInsRunning > 0 ? [`${plural(checkInsRunning, 'check-in is', 'check-ins are')} running there`] : []),
    ...(r.leaveIsOn ? ['leave requests are switched on'] : []),
    ...(r.spendingIsOn ? ['spending requests are switched on'] : []),
    ...(r.hoursAreOn ? ['time sheets are switched on'] : []),
  ];
  return parts.length
    ? `What their organisation uses Groundwork for: ${parts.join(', ')}. Nothing else is in use there yet.`
    : 'What their organisation uses Groundwork for: nothing yet. No check-in is running there, and leave requests, spending requests and time sheets are not switched on.';
}

/** What the model is given: what they already have, what their organisation uses, what fits them, and their words. */
export function whatYouCanDoForTheModel(r: TheReader, theirs: string[], message: string, toldBefore: string[] = [], sent: string | null = null, checkInsRunning = 0): string {
  return [
    ...(toldBefore.length ? ['What they have told you here before, oldest first:', ...toldBefore.map((t) => `- ${t}`)] : []),
    ...(sent ? ['What they sent while they were in no check-in that is running, newest first, and who has it:', sent] : []),
    `What they already have in Groundwork: ${theirs.length ? theirs.join('; ') : 'nothing yet'}.`,
    whatTheirOrganisationUses(r, Math.max(checkInsRunning, theirs.length)),
    ...(r.noSignIn ? ['They have no sign-in to Groundwork yet.'] : []),
    ...((r.waitingForYou ?? 0) > 0 ? [`Waiting for them to approve: ${r.waitingForYou}.`] : []),
    'What you can do for them, to choose from, not to list:',
    ...whatFitsThisReader(r).slice(0, HOW_MANY_ARE_OFFERED).map((g) => `- ${g.does}`),
    `Their message: ${message.trim() || '(they asked what you can do)'}`,
  ].join('\n');
}

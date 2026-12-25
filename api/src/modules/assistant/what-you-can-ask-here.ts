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

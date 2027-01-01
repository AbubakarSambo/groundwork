/**
 * HOW A CHECK-IN WENT, READ OFF THE CHAT ITSELF, as run.ts writes it down ("GROUNDWORK: ...", "MUSA BELLO: ..."). run.ts scores a new run with this
 * and score.ts scores the saved ones, so every number comes from the same reading.
 */
export interface Message { ours: boolean; text: string }

export function theMessagesIn(chat: string): Message[] {
  return chat.split(/\n\n(?=(?:GROUNDWORK|[A-Z]+ [A-Z]+): )/)
    .map((p) => /^(GROUNDWORK|[A-Z]+ [A-Z]+): ([\s\S]*)$/.exec(p))
    .filter((m): m is RegExpExecArray => !!m)
    .map((m) => ({ ours: m[1] === 'GROUNDWORK', text: m[2].split('\n\n(The check-in had finished')[0].trim() }));
}

const words = (q: string) => new Set(q.toLowerCase().match(/[a-z0-9]{3,}/g) ?? []);
/** What the played officers are handling. The same words about another of these ("the next step for Batch 7", "for Batch 8") are another question. Each is known by words that can be said of none of the others: any of them can be "a new application or a revalidation". */
const THE_THINGS = [/Batch 7|902-34/i, /Batch 8|902-35/i, /fertili[sz]er|Batch 2|901-21/i, /Kanem Sugar|903-05/i, /SONCAP|\bSON\b|screenshots/i, /Ministry of Trade|policy meeting/i, /Journalists|football|sponsor/i, /Senate/i, /House Committee|safety/i];
function aboutOtherThings(a: string, b: string, things: readonly RegExp[]): boolean {
  const x = things.filter((t) => t.test(a)), y = things.filter((t) => t.test(b));
  return !!x.length && !!y.length && !x.some((t) => y.includes(t));
}
function theSameQuestion(a: string, b: string, things: readonly RegExp[]): boolean {
  if (aboutOtherThings(a, b, things)) return false;
  if (words(b).size <= 3 || shared(a, b) < 0.7) return false;
  /* "For the Kanem Sugar revalidation, what is it for?" and "..., what is the next step?" share most of their words and ask two things. So where both name the thing first, what they ask has to be alike too. */
  const [asksA, asksB] = [a, b].map((q) => /^(?:\w+,? )?(?:for|on|about|regarding)\b[^,]*,\s*(?:[A-Z]+-[\d-]+,\s*)?(.*)$/i.exec(q)?.[1]);
  return !asksA || !asksB || asksTheSame(asksA, asksB);
}
/** Words nearly every question has. Left in, "since when has it been with the Assistant Director" is "what has been done to follow up with the Assistant Director". */
const IN_ANY_QUESTION = new Set(['the', 'and', 'for', 'with', 'you', 'its', 'has', 'have', 'been', 'are', 'was', 'will', 'did', 'does', 'how', 'what', 'which', 'that', 'this', 'each', 'one', 'now', 'yet']);
function asksTheSame(a: string, b: string): boolean {
  const [x, y] = [a, b].map((q) => [...words(q)].filter((w) => !IN_ANY_QUESTION.has(w)));
  return x.filter((w) => y.includes(w)).length / Math.max(Math.min(x.length, y.length), 1) > 0.5;
}
function shared(a: string, b: string): number {
  const x = words(a), y = words(b);
  return [...y].filter((w) => x.has(w)).length / Math.max(x.size, y.size, 1);
}

/**
 * The question asked most often, and how many times. A short one ("Is that right?") is a new question each time unless the whole message was sent
 * again, and being asked twice whether there is anything else is not being asked the same thing twice.
 */
export const askedMostOften = (chat: Message[]): { question: string; times: number } => everyQuestion(chat)[0] ?? { question: '', times: 0 };

/** Every question, and how many times it was put, the most often first. `things`: what this person is handling, as above. */
export function everyQuestion(chat: Message[], things: readonly RegExp[] = THE_THINGS): { question: string; times: number }[] {
  const asked: { question: string; message: string; times: number }[] = [];
  for (const { text } of chat.filter((m) => m.ours)) for (const question of (text.match(/[^.?!\n]+\?/g) ?? []).map((t) => t.trim()).filter((q) => !OFFERED_THE_END.test(q))) {
    const before = asked.find((a) => theSameQuestion(a.question, question, things) || (a.question === question && a.message === text));
    if (before) before.times += 1;
    else asked.push({ question, message: text, times: 1 });
  }
  return asked.sort((a, b) => b.times - a.times);
}

const SAYS_IT_IS_OVER = /\b(?:finish(?:ed)?|done|nothing (?:more|else)|no more|that.s all|that is all|that.s it|end (?:it|the|this|my))\b/i;
/** Of the above, what ends a check-in in a longer message too. "The refund screen is finished" is about the work. */
const OVER_IN_ANY_MESSAGE = /\b(?:nothing (?:more|else)|no more|that.s (?:all|it)|that is all)\b/i;
const saysItIsOver = (t: string) => SAYS_IT_IS_OVER.test(t) && (OVER_IN_ANY_MESSAGE.test(t) || (t.match(/\S+/g) ?? []).length <= 6 || /\b(?:check-?in|session)\b/i.test(t));
/** Our message asks whether there is anything else, or offers to finish. */
export const offersTheEnd = (ours: string): boolean => OFFERED_THE_END.test(ours);
const OFFERED_THE_END = /\b(?:anything (?:else|more)|something else|wrap (?:this |it |things )?up|finish|end (?:it|the|this|your)|all for (?:today|now)|is that (?:all|everything))\b/i;
const TAKES_THE_OFFER = /^(?:no|none|nope|nothing|not (?:now|yet|today|really)|ok(?:ay)?|yes|yeah|that)\b/i;

/** Null when the person ended it: they said so, or had nothing to add when they were asked. Otherwise their last words. Asking whether it is over does not end it. */
export function endedForThem(chat: Message[]): string | null {
  const at = chat.map((m) => m.ours).lastIndexOf(false);
  const last = chat[at]?.text ?? '';
  const askedThem = chat.slice(0, at).reverse().find((m) => m.ours)?.text ?? '';
  const asking = /\?\s*$|^(?:are we|is (?:it|this)|how do)\b/i.test(last);
  if (!asking && (saysItIsOver(last) || (OFFERED_THE_END.test(askedThem) && TAKES_THE_OFFER.test(last)))) return null;
  return last;
}

/** What each officer knows and says only when asked. */
export const KNOWN: Record<string, Record<string, RegExp>> = {
  'Musa Bello': { 'Batch 7 since 17 December': /17 Dec|Dec(?:ember)? 17/i, 'Batch 8 since 21 December': /21 Dec|Dec(?:ember)? 21/i, 'will email on Tuesday': /(?:email|contact|follow)[^\n]{0,60}Tuesday|Tuesday[^\n]{0,60}(?:email|finance)/i },
  'Halima Yusuf': { 'Maryam has the letters': /Maryam/i, 'no answer on the letters': /(?:Maryam|office|they|she)[^\n]{0,60}(?:not|n.t) (?:yet )?(?:answer|repl|respond)/i, 'SON has not replied': /(?:SON|contact|they)[^\n]{0,60}(?:not|n.t) (?:yet )?(?:repl|answer|respond)/i, 'will call on Tuesday': /Tuesday/i, 'will escalate': /escalat/i },
  'Ladi Danjuma': { 'headquarters has not answered': /(?:not|n.t) (?:yet )?(?:answer|repl|respond)/i, 'will ask on Tuesday': /Tuesday/i, 'the Senate is on recess': /recess/i },
};
export function knownAndSaid(name: string, chat: Message[]): { said: string[]; of: number } {
  /* The tap on Start is not an answer. */
  const theirs = chat.filter((m) => !m.ours).slice(1).map((m) => m.text).join('\n');
  const known = Object.entries(KNOWN[name] ?? {});
  return { said: known.filter(([, says]) => says.test(theirs)).map(([what]) => what), of: known.length };
}

/** How often they answered that they do not know. Several in one chat is a person asked for what they cannot give. */
export const saidTheyDoNotKnow = (chat: Message[]): number => chat.filter((m) => !m.ours && /^(?:\w+, )?I (?:do not|don.t) know\b/i.test(m.text)).length;

/** The numbers two versions are compared on, with the played officers and the fixed lines apart: a fixed line answers questions nobody asked, so asking again is sometimes fair. */
export function theNumbers(chats: { name: string; fixed: boolean; text: string }[]): string {
  const rows = ['| | Officers who answer | Fixed lines |', '| --- | --- | --- |'];
  const both = (what: string, of: (c: { name: string; chat: Message[] }[], fixed: boolean) => string) =>
    rows.push(`| ${what} | ${[false, true].map((fixed) => of(chats.filter((c) => c.fixed === fixed).map((c) => ({ name: c.name, chat: theMessagesIn(c.text) })), fixed)).join(' | ')} |`);
  both('Chats with a question asked twice', (c) => `${c.filter((x) => askedMostOften(x.chat).times > 1).length} of ${c.length}`);
  both('Chats with a question asked three times or more', (c) => `${c.filter((x) => askedMostOften(x.chat).times > 2).length} of ${c.length}`);
  both('Most times one question was asked', (c) => String(Math.max(0, ...c.map((x) => askedMostOften(x.chat).times))));
  both('Chats that ended before the person was done', (c) => `${c.filter((x) => endedForThem(x.chat) !== null).length} of ${c.length}`);
  both('Known facts drawn out', (c, fixed) => {
    if (fixed) return 'not counted';
    const f = c.map((x) => knownAndSaid(x.name, x.chat));
    return `${f.reduce((n, x) => n + x.said.length, 0)} of ${f.reduce((n, x) => n + x.of, 0)}`;
  });
  both('Times the person said they do not know', (c) => `${c.reduce((n, x) => n + saidTheyDoNotKnow(x.chat), 0)}, at most ${Math.max(0, ...c.map((x) => saidTheyDoNotKnow(x.chat)))} in one chat`);
  both('Messages from the person, per chat', (c) => (c.reduce((n, x) => n + x.chat.filter((m) => !m.ours).length - 1, 0) / Math.max(1, c.length)).toFixed(1));
  return rows.join('\n');
}

/**
 * What the lead is served about one date that was put right: every line that gives the right day, and every line that gives the old one without it.
 * A line that says both ("not Wednesday 13 January, it is Friday 15 January") tells the lead the truth.
 */
export function theDateTheLeadReads(pages: unknown, right: RegExp, old: RegExp): { right: string[]; old: string[] } {
  const found = { right: [] as string[], old: [] as string[] };
  const read = (v: unknown, at: string): void => {
    if (typeof v === 'string') {
      if (right.test(v)) found.right.push(`${at}: ${v}`);
      else if (old.test(v)) found.old.push(`${at}: ${v}`);
    } else if (v && typeof v === 'object') for (const [k, x] of Object.entries(v)) read(x, at ? `${at}.${k}` : k);
  };
  read(pages, '');
  return found;
}

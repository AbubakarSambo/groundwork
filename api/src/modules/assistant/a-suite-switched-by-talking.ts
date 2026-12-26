/**
 * THE OTHER SIX SUITES, SWITCHED ON OR OFF BY TALKING (chat is king, step 5).
 *
 * Onboarding, when someone leaves, the role map, to-dos, customers, equipment and the stock list have no rules a conversation could shape beyond who looks
 * after what, so asking for them is small: say which, answer the one or two questions it needs (who, by name), hear it said back, and say
 * yes. The write is the Suites page's own, `SuitesService.switch`, which checks again that the person may, and keeps the change in the
 * rules history as theirs. Nobody but whoever may set the suite up is asked anything.
 */
import { suiteOf, type Question, type Suite } from '../suites/the-ten-suites';

export const SUITE_SWITCH_ASK_KIND = 'suite_switch_ask';
export const SUITE_SWITCH_KIND = 'suite_switch';

export type SwitchableSuite = 'onboard' | 'leaving' | 'roles' | 'todos' | 'customers' | 'equipment' | 'stock';

/** How each is said in a sentence. */
const WORDS: Record<SwitchableSuite, { says: string }> = {
  onboard: { says: 'onboarding' },
  leaving: { says: 'the process for when someone leaves' },
  roles: { says: 'the role map' },
  todos: { says: 'to-dos' },
  customers: { says: 'customers and deals' },
  equipment: { says: 'equipment' },
  stock: { says: 'the stock list' },
};
const KEYS = Object.keys(WORDS) as SwitchableSuite[];

/**
 * WHICH SUITE AND WHICH WAY, FROM THE MODEL'S READING (D-16-02). The router matched the whole message against a list of suite names, so
 * "Turn on onboarding. HR sets up pay and papers, and I give out the laptop and phone." was "I did not catch which one you want switched".
 * The one reading of the message says it, as `about`: the suite's key and on or off ("onboard on"). Null when it said neither.
 */
export function readTheSwitch(about: string | null | undefined): { suite: SwitchableSuite; on: boolean } | null {
  const m = /^\s*([a-z]+)\s+(on|off)\s*$/i.exec(about ?? '');
  const suite = m && KEYS.find((k) => k === m[1].toLowerCase());
  return suite ? { suite, on: m![2].toLowerCase() === 'on' } : null;
}

export const thisSuiteSays = (k: SwitchableSuite) => WORDS[k].says;
const capital = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

export const ONLY_WHO_MAY_SWITCH = (k: SwitchableSuite) => `Only an admin switches ${WORDS[k].says} on or off. Ask an admin in your organisation, and they can ask me. Nothing has changed.`;

export interface APersonToName { id: string; name: string }

/** The question to ask next, or null when every one is answered. Only the suite's own questions, and only the ones that are about a person. */
export function theNextQuestion(suite: Suite, answers: Record<string, unknown>): Question | null {
  return suite.questions.find((q) => answers[q.id] === undefined) ?? null;
}

/** Whom the words name: one person, nobody, or several (then the candidates). A full name first, then a first name. */
export function thePersonNamed(typed: string, people: APersonToName[]): { id: string; name: string } | { several: string[] } | null {
  const t = typed.toLowerCase().replace(/[^\p{L}\p{N}\s'-]/gu, ' ');
  const exact = people.filter((p) => t.includes(p.name.toLowerCase()));
  if (exact.length === 1) return exact[0];
  const by = (re: (p: APersonToName) => string) => people.filter((p) => new RegExp(String.raw`\b${re(p).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\b`, 'i').test(t));
  const first = by((p) => p.name.split(/\s+/)[0]);
  if (first.length === 1) return first[0];
  const pool = exact.length > 1 ? exact : first;
  return pool.length > 1 ? { several: pool.map((p) => p.name) } : null;
}

/**
 * THE PEOPLE THEY NAMED WHILE ASKING (D-16-02). "Switch on when someone leaves. I remove access on the last day and George works out final
 * pay." answers both questions, and they were asked again. The model says, for each question, the person the words name, as written; the
 * names are then found among the organisation's people, "me" being whoever asked. A team ("HR") or nobody leaves the question to be asked.
 */
export const WHO_THEY_NAMED_PROMPT = `Somebody asked Groundwork to switch something on, and their message may say who does each job it needs. For each question below, write the person their message names for it, exactly as they wrote it ("me" when they say they do it themselves). Leave out a question their message does not answer with a person. A team or a department, such as HR or finance, is not a person.`;
const WHO_THEY_NAMED_SCHEMA = {
  name: 'who_they_named',
  description: 'The person named for each question.',
  input_schema: { type: 'object', properties: { named: { type: 'array', items: { type: 'object', properties: { question: { type: 'string' }, person: { type: 'string' } }, required: ['question', 'person'] } } }, required: ['named'] },
};
type Extracts = { extract?: (p: string, h: { role: 'user'; content: string }[], t: any, o?: any) => Promise<any> } | null | undefined;

export async function thePeopleTheyNamed(engine: Extracts, message: string, suite: Suite, people: APersonToName[], me: string | null): Promise<Record<string, string>> {
  const asks = suite.questions.filter((q) => q.kind === 'person');
  if (!asks.length || typeof engine?.extract !== 'function') return {};
  const content = [`Their message: ${message.slice(0, 2000)}`, '', 'The questions, by id:', ...asks.map((q) => `${q.id}: ${q.ask}`)].join('\n');
  const read = await engine.extract(WHO_THEY_NAMED_PROMPT, [{ role: 'user', content }], WHO_THEY_NAMED_SCHEMA, { fast: true }).catch(() => null);
  const out: Record<string, string> = {};
  for (const n of Array.isArray(read?.named) ? read.named : []) {
    const q = asks.find((a) => a.id === String(n?.question ?? '').trim());
    const said = String(n?.person ?? '').trim();
    if (!q || !said) continue;
    const found = /^(?:me|i|myself)$/i.test(said) ? (me ? { id: me } : null) : thePersonNamed(said, people);
    if (found && 'id' in found) out[q.id] = found.id;
  }
  return out;
}

export const askedQuestion = (q: Question, lead = '') => `${lead}${q.ask}`;

/**
 * WHO DOES WHAT, IN A PLAIN SENTENCE (the 21 December demo run, F5.I1). Patience read "Comfort Adaji will be the answer to “Who keeps the
 * stock list”". Every person question of a suite asks "Who" and what they do ("Who keeps the stock list?"), so the answer is the person doing
 * it: "Comfort Adaji keeps the stock list." The say-back and what is said once it is done both read this one sentence.
 */
export const whoDoesIt = (q: Question, name: string): string => `${name} ${q.ask.replace(/^\s*Who\s+/i, '').replace(/\?\s*$/, '')}.`;

/** How the suite stands now, as stored: whether it is on, and its answers. Null when it has never been set. */
export interface HowItStands { isOn: boolean; answers: Record<string, unknown> }

/**
 * THE SAY-BACK READS HOW IT STANDS NOW (the 21 December demo run, F5.I1). Patience wrote "Comfort Adaji keeps our stock list." and read "I will
 * switch on the stock list. Comfort Adaji keeps the stock list. Shall I go ahead?", though it was on and Comfort already kept it. It says what
 * changes against what is stored, and when nothing would, it says so and asks nothing (`changes` false: nothing is offered for a yes).
 */
export function theSayBack(k: SwitchableSuite, on: boolean, answers: Record<string, unknown>, nameOf: (id: string) => string, now: HowItStands | null = null): { says: string; changes: boolean } {
  const suite = suiteOf(k)!;
  const already = !!now && now.isOn === on;
  if (!on) return already
    ? { says: `${capital(WORDS[k].says)} is already switched off. Nothing needs changing.`, changes: false }
    : { says: `I will switch off ${WORDS[k].says}. What was set for it stays, so switching it on again brings it back. Shall I go ahead?`, changes: true };
  const people = suite.questions.filter((q) => q.kind === 'person' && typeof answers[q.id] === 'string');
  const was = (q: Question) => (already && typeof now!.answers?.[q.id] === 'string' ? String(now!.answers[q.id]) : null);
  const moved = people.filter((q) => was(q) !== answers[q.id]);
  if (already && !moved.length) {
    const kept = people.map((q) => whoDoesIt(q, nameOf(String(answers[q.id]))));
    return { says: `${capital(WORDS[k].says)} is already switched on.${kept.length ? ` ${kept.join(' ')}` : ''} Nothing needs changing.`, changes: false };
  }
  if (already) {
    const lines = moved.map((q) => { const before = was(q); const said = whoDoesIt(q, nameOf(String(answers[q.id]))).replace(/\.$/, ''); return `From now on, ${said}${before ? `, in place of ${nameOf(before)}` : ''}.`; });
    return { says: `${capital(WORDS[k].says)} is already switched on. ${lines.join(' ')} Shall I go ahead?`, changes: true };
  }
  const lines = people.map((q) => whoDoesIt(q, nameOf(String(answers[q.id]))));
  return { says: `I will switch on ${WORDS[k].says}.${lines.length ? ` ${lines.join(' ')}` : ''} Shall I go ahead?`, changes: true };
}

export const NOT_DONE = (k: SwitchableSuite) => `I have left ${WORDS[k].says} as it was. Nothing was changed.`;
export const STOPPED = (k: SwitchableSuite) => `I have stopped. ${capital(WORDS[k].says)} is as it was, and nothing was changed.`;
export const DONE = (k: SwitchableSuite, on: boolean, kept: string[]) => on
  ? `${capital(WORDS[k].says)} is switched on.${kept.length ? ` ${kept.join(' ')}` : ''} You can change it by asking me again, or on the Suites page.`
  : `${capital(WORDS[k].says)} is switched off. What was set for it is kept. Ask me to switch it on, and it comes back.`;
export const COULD_NOT = (k: SwitchableSuite) => `I could not finish switching ${WORDS[k].says} as I said it, because something in it is no longer true in your organisation. Nothing has changed. Ask me again to go through it.`;

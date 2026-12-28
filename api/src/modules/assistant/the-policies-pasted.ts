/**
 * THE POLICIES PASTED WITH THE REQUEST TO SET THEM UP (the Busara brief, B1.2). "Here are our policies. Please set up our rules from them."
 * began one suite and asked for the policy that was in the same message. Now the message is read once for which suites it gives rules for,
 * each suite reads its own answers from it (a-policy-read-into-the-set-up.ts), what it does not say takes the usual choice below, and all of
 * them are said back together for one yes. Only what a suite cannot work without is still asked.
 */
import {
  SUITE_IN_WORDS, SET_UP_SUITES, nextQuestion, takeAnswer, theSetUpSaid, type Plan, type SetUpSuite, type WhatIsKnown,
} from './a-suite-set-up-by-talking';
import type { Step } from '../suites/who-may-decide';
import type { SuiteKey } from '../suites/the-ten-suites';
import { saidAsAList } from './what-a-new-check-in-would-be';

/** Somebody the policy names to approve spending above an amount who is not in the organisation yet. Kept with the yes, and put in when they join. */
export interface AnApproverNotHere { name: string; title: string | null; above: number }

export interface ThePoliciesRead {
  suites: SetUpSuite[];
  notHere: AnApproverNotHere | null;
  evidence: Plan['evidence'] | null;
  paymentDays: number | null;
}

/** What the one yes sets: every suite's plan, what is asked after it, and what the policies say outside the suites. */
export interface ThePoliciesToSet extends Omit<ThePoliciesRead, 'suites' | 'evidence'> {
  plans: Plan[];
  then: SuiteKey[];
  words: string;
  /** False for changes to suites already switched on, asked for in one message, which are said back and set the same way. */
  pasted: boolean;
  /** Each rule in the policies that what is said back does not hold; null when that could not be checked. */
  cannotKeep: string[] | null;
}

/** Shorter than this, a message asks for a set-up and holds no written policy. */
const A_WRITTEN_POLICY = 200;

export const POLICIES_PASTED_PROMPT = `An admin of an organisation wrote to their assistant, and their words may hold the organisation's written policies. Read which of these their words give rules for:
- leave: how many days, who approves it, the types of leave, how many days before it people ask, the working week, public holidays, and days carried over.
- spend: the currency, who approves up to an amount and who approves above it, and whether a receipt or a quote is needed.
- time: which projects or clients hours are given for, who approves them (the person's manager, the head of their team, finance, HR, the chief executive or an admin), how many hours a week, and when they are due.
- reviews: how often each person is reviewed, and whether their manager or an admin writes the review with them.
Give a suite only when their words state a rule for it. Asking for it to be set up, or only naming it, states no rule.

Also give, only where their words say it:
- notHere: a person named to approve spending above an amount who is not in the list of people, with their full name, their title, and the amount.
- evidence: what a request to spend needs, quote or receipt, and above which amount, 0 for every request. Where either will do, give quote, because it can be sent before the money is spent.
- paymentDays: how many days clients have to pay an invoice.`;

const SCHEMA = {
  name: 'the_policies',
  description: 'Which suites the words give rules for, and what they say outside them.',
  input_schema: {
    type: 'object',
    properties: {
      suites: { type: 'array', items: { type: 'string', enum: SET_UP_SUITES } },
      notHere: { type: 'object', properties: { name: { type: 'string' }, title: { type: 'string' }, above: { type: 'number' } }, required: ['name', 'above'] },
      evidence: { type: 'object', properties: { what: { type: 'string', enum: ['quote', 'receipt'] }, above: { type: 'number' } }, required: ['what', 'above'] },
      paymentDays: { type: 'integer' },
    },
    required: ['suites'],
  },
};

type Extract = (p: string, h: { role: 'user' | 'assistant'; content: string }[], t: any, o?: any) => Promise<any>;

/** What the words hold, or null when they hold no policy. A name or a figure is taken only when it stands in the words. */
export async function thePoliciesPasted(extract: Extract | undefined, words: string, people: { name: string }[]): Promise<ThePoliciesRead | null> {
  const said = String(words ?? '').slice(0, 12000);
  if (typeof extract !== 'function' || said.trim().length < A_WRITTEN_POLICY) return null;
  const raw = await extract(POLICIES_PASTED_PROMPT, [{ role: 'user', content: `The people: ${people.slice(0, 200).map((p) => p.name).join(', ')}.\n\nTheir words:\n${said}` }], SCHEMA, { thinkingBudget: 256, anAnswer: true }).catch(() => null);
  const suites = SET_UP_SUITES.filter((s) => Array.isArray(raw?.suites) && raw.suites.includes(s));
  if (!suites.length) return null;
  const figures = new Set((said.match(/\d[\d,]*(?:\.\d+)?/g) ?? []).map((n) => Number(n.replace(/,/g, ''))));
  const line = (v: unknown, most: number) => (typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, most) : '');
  const name = line(raw.notHere?.name, 120);
  const isHere = people.some((p) => p.name.toLowerCase() === name.toLowerCase());
  const above = Number(raw.evidence?.above);
  return {
    suites,
    notHere: name && !isHere && said.toLowerCase().includes(name.toLowerCase()) && figures.has(raw.notHere.above) ? { name, title: line(raw.notHere.title, 120) || null, above: raw.notHere.above } : null,
    evidence: (raw.evidence?.what === 'quote' || raw.evidence?.what === 'receipt') && (above === 0 || figures.has(above)) ? { what: raw.evidence.what, above } : null,
    paymentDays: Number.isInteger(raw.paymentDays) && raw.paymentDays > 0 && figures.has(raw.paymentDays) ? raw.paymentDays : null,
  };
}

/**
 * NO LINE OF A POLICY IS DROPPED IN SILENCE. What the rules really came out as is read beside the policies, and every rule it does not hold is
 * named to them, whatever the reason: the suite has no such rule, or the reading missed it.
 */
export const NOT_HELD_PROMPT = `An admin gave their organisation's written policies, and their assistant wrote what it will set up from them. Go through the policies one sentence at a time. Give each rule that what the assistant wrote does not say, or says differently, as one short full sentence in plain English that states the rule as the policy has it.

A rule is held when what the assistant wrote says the same thing in other words, and is then never given. A number that differs, one person approving where the policy names another, or one of two choices left out is said differently. Leave out headings, and anything that is not a rule. What the assistant wrote that is not in the policies does not matter.`;

const NOT_HELD_SCHEMA = {
  name: 'the_rules_not_held',
  description: 'The rules in the policies that what will be set up does not hold.',
  input_schema: { type: 'object', properties: { notHeld: { type: 'array', items: { type: 'string' } } }, required: ['notHeld'] },
};

/** Each rule in the words that what is said back does not hold, or null when it could not be checked. */
export async function theRulesNotHeld(extract: Extract | undefined, words: string, saidBack: string): Promise<string[] | null> {
  if (typeof extract !== 'function') return null;
  const raw = await extract(NOT_HELD_PROMPT, [{ role: 'user', content: `The policies:\n${String(words).slice(0, 12000)}\n\nWhat the assistant wrote:\n${saidBack}` }], NOT_HELD_SCHEMA, { thinkingBudget: 256, anAnswer: true }).catch(() => null);
  if (!Array.isArray(raw?.notHeld)) return null;
  return raw.notHeld.filter((s: unknown): s is string => typeof s === 'string' && !!s.trim()).slice(0, 12).map((s: string) => s.replace(/\s+/g, ' ').trim().slice(0, 240)).map((s: string) => (/[.!?]$/.test(s) ? s : `${s}.`));
}

/** The usual choice for a question a written policy leaves open, in the words the set-up reads. A question that is not here is one the suite cannot work without. */
const THE_USUAL: Record<string, string> = {
  forSome: 'no', approver: 'their manager', after: 'no', above: 'an admin', tellHr: 'no', escalate: 'it waits', hoursAWeek: 'none', cutOff: 'no', clients: 'Internal work', writer: 'their manager',
};

/** The plan with the usual choice wherever the policy says nothing. What was heard and not yet reached is read first. */
export function withTheUsualForTheRest(plan: Plan, known: WhatIsKnown, read: Pick<ThePoliciesRead, 'notHere' | 'evidence'>): Plan {
  const heard = { ...(plan.heard ?? {}) };
  const waits = plan.suite === 'spend' && !!read.notHere;
  /* Whoever is not here yet cannot be set, so until they join the last word above their amount is an admin's, never nobody's. */
  let p: Plan = waits ? { ...plan, limit: read.notHere!.above, stepsAbove: undefined } : plan;
  for (let i = 0; i < 40; i++) {
    const q = nextQuestion(p, known);
    if (!q) break;
    const usual = q.key === 'above' && waits ? 'their manager, then an admin' : q.key.startsWith('duty:') ? 'nobody yet' : THE_USUAL[q.key];
    const theirs = q.key === 'above' && waits ? undefined : heard[q.key];
    const took = [theirs, usual].filter((a): a is string => !!a).map((a) => takeAnswer(p, q.key, a, known)).find((r): r is { plan: Plan } => 'plan' in r && !r.plan.pending);
    if (!took) break;
    p = took.plan;
  }
  return { ...p, heard: {}, filled: {}, asking: null, ...(p.suite === 'spend' && read.evidence ? { evidence: read.evidence } : {}) };
}

/** What always happens in a suite, whatever its rules, said where a policy may ask for it. */
const WHAT_ALWAYS_HAPPENS: Partial<Record<SetUpSuite, string>> = {
  spend: 'Once a request is approved, finance pays it and marks it paid.',
  reviews: 'Each review is drafted from the person’s work.',
};

/** Everything said back once, a paragraph for each policy, what is the same for several of them said once, and one question. */
export function thePoliciesSaid(set: ThePoliciesToSet, knownOf: (s: SetUpSuite) => WhatIsKnown): string {
  const said = set.plans.map((p) => ({ suite: p.suite, lines: theSetUpSaid(p, knownOf(p.suite)) }));
  const shared = [...new Set(said.flatMap((s) => s.lines))].filter((l) => said.filter((s) => s.lines.includes(l)).length > 1);
  const first = set.notHere?.name.split(/\s+/)[0];
  const amount = `${set.plans.find((p) => p.suite === 'spend')?.currency ?? ''} ${set.notHere?.above.toLocaleString('en-GB')}`.trim();
  return [
    set.pasted ? 'I have read your policies, and this is what I will set up from them.' : 'This is what I will change.',
    ...said.map((s) => `Here is how ${SUITE_IN_WORDS[s.suite]} will work. ${[...s.lines.filter((l) => !shared.includes(l)), ...(set.pasted && WHAT_ALWAYS_HAPPENS[s.suite] ? [WHAT_ALWAYS_HAPPENS[s.suite]] : [])].join(' ')}`),
    shared.length ? `This part is the same for more than one of them. ${shared.join(' ')}` : '',
    set.notHere ? `${set.notHere.name}${set.notHere.title ? `, ${set.notHere.title},` : ''} is not here yet. When you add ${first}, spending above ${amount} will go to ${first} after the manager. Until then it goes to an admin.` : '',
    set.paymentDays ? `Clients have ${set.paymentDays} days to pay each invoice, unless their contract says otherwise. An invoice is ready when its milestone is done, and finance sends it.` : '',
    set.cannotKeep?.length ? `I cannot hold people to everything in your policies yet, so these parts stay with you and your managers. ${set.cannotKeep.join(' ')}` : '',
    set.cannotKeep ? '' : 'I could not check every line of your policies against this, so please read it beside them.',
    `${set.pasted ? 'Where your policies do not say something, I have used the usual choice above. ' : ''}Is this right? If you say yes, I will set it all up and switch it on. Nothing changes until then.`,
  ].filter(Boolean).join('\n\n');
}

/** Said after the yes, from what was really set. */
export function thePoliciesSet(done: SetUpSuite[], set: Pick<ThePoliciesToSet, 'notHere' | 'paymentDays'>): string {
  return [
    done.length ? `I have set up ${saidAsAList(done.map((s) => SUITE_IN_WORDS[s]))}, and they are switched on.` : '',
    set.paymentDays ? `I have also kept that clients have ${set.paymentDays} days to pay.` : '',
    set.notHere && done.includes('spend') ? `I will put ${set.notHere.name} in to approve spending above ${set.notHere.above.toLocaleString('en-GB')} when they join.` : '',
    done.length ? 'You can change any of it by telling me, or on the Suites page.' : '',
  ].filter(Boolean).join(' ');
}

const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

/**
 * The spending steps with the person the policy named put in, now that they are here, or null when there is nothing to change: the steps above
 * that amount are no longer the ones the policy left waiting for them, so somebody has set them since.
 */
export function withThemPutIn(thresholds: { above: number; steps: Step[] }[], waiting: AnApproverNotHere, userId: string): { above: number; steps: Step[] }[] | null {
  const row = thresholds.find((t) => t.above === waiting.above);
  if (!row || !same(row.steps, [['manager', 'admin'], ['admin']])) return null;
  return thresholds.map((t) => (t === row ? { above: t.above, steps: [row.steps[0], [{ named: userId }, 'admin']] } : t));
}

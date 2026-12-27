/**
 * THE TEN SUITES (E, U.17), as the prototype's Suites page lists them (docs/prototype/screens/
 * E-suites/suites-admin.txt): their groups, names and lines are the prototype's words exactly.
 *
 * WHO EACH ONE IS FOR, from docs/modules.md, section E: three are for admins only (when someone
 * leaves, the role map, equipment); the other seven are for admins and leads. A lead is told only
 * which of those seven are on, as suites-lead.txt shows.
 *
 * THE FIRST QUESTIONS. docs/modules.md says an admin answers "two or three questions" before a suite
 * switches on. No prototype screen shows them, so each one below asks only for something that suite's
 * own board, as the prototype draws it, cannot work without, in the fewest plain words. Three suites
 * need nothing first (the role map, to-dos, customers and deals), so they switch on straight away.
 * These are listed for Hafsah in docs/morning-report-ui.md (item 28).
 *
 * WHO APPROVES is not asked here. Leave and time sheets go to the person's manager, then their manager's manager, then an admin,
 * unless an admin set other approval steps (the-approval-steps.ts); the setup check (the-setup-check.ts) names anybody with no
 * manager. The old "Who approves?" answer was kept and never read, so it is gone (Batch S, S1).
 */
import { askName } from '../assistant/ask-name';
import { HOW_OFTEN } from './a-review-falls-due';

/** Where a line names the assistant: aSuitesLine puts in its name. */
const THE_ASSISTANT = '{the assistant}';

export type SuiteKey =
  | 'onboard' | 'leave' | 'time' | 'reviews' | 'leaving' | 'roles'
  | 'spend' | 'todos' | 'customers' | 'equipment' | 'stock';

export type SuiteGroup = 'People' | 'Money' | 'Work';

export type Question =
  | { id: string; kind: 'person'; ask: string }
  | { id: string; kind: 'number'; ask: string; min: number; max: number }
  | { id: string; kind: 'choice'; ask: string; options: string[] }
  | { id: string; kind: 'lines'; ask: string };

export interface Suite {
  key: SuiteKey;
  group: SuiteGroup;
  name: string;
  line: string;
  /** False for the three suites that are for admins only. */
  forLeads: boolean;
  questions: Question[];
}

/** Who writes each review with the person: read by who-may-decide.ts (`theStepsFor('reviews')`). */
const WHO_WRITES = ['Their manager', 'An admin'];
/** The currencies spending may be in, by their short names, as the prototype writes "KES 18,000" (item 28). */
export const CURRENCIES = ['KES', 'UGX', 'TZS', 'RWF', 'ETB', 'NGN', 'GHS', 'ZAR', 'USD', 'EUR', 'GBP'];

export const SUITES: readonly Suite[] = [
  {
    key: 'onboard', group: 'People', name: 'Onboarding', forLeads: true,
    line: 'A new person’s to-dos, and what each helper must do to set them up.',
    questions: [
      { id: 'papers', kind: 'person', ask: 'Who sets up a new person’s pay and papers?' },
      { id: 'equipment', kind: 'person', ask: 'Who gives a new person their laptop and phone?' },
    ],
  },
  {
    key: 'leave', group: 'People', name: 'Leave requests', forLeads: true,
    line: `People ask for time off in a check-in or chat, and ${THE_ASSISTANT} checks their days left and who else is off.`,
    questions: [
      { id: 'days', kind: 'number', ask: 'How many days of leave does each person have in a year?', min: 0, max: 365 },
    ],
  },
  {
    key: 'time', group: 'People', name: 'Time sheets', forLeads: true,
    line: 'People say how many hours they spent, and on which client or project. Used for billing only.',
    questions: [
      { id: 'clients', kind: 'lines', ask: 'Which clients or projects do people give their hours for? Write one on each line.' },
    ],
  },
  {
    key: 'reviews', group: 'People', name: 'Performance reviews', forLeads: true,
    line: 'A review is built from what each person did and proved, with their own view beside it.',
    questions: [
      { id: 'every', kind: 'choice', ask: 'How often is each person reviewed?', options: [...HOW_OFTEN] },
      { id: 'writer', kind: 'choice', ask: 'Who writes each review with the person?', options: WHO_WRITES },
    ],
  },
  {
    key: 'leaving', group: 'People', name: 'When someone leaves', forLeads: false,
    line: 'Handover, returning equipment, removing access and final pay, each with an owner.',
    questions: [
      { id: 'access', kind: 'person', ask: 'Who removes a person’s access on their last day?' },
      { id: 'pay', kind: 'person', ask: 'Who works out their final pay?' },
    ],
  },
  {
    key: 'roles', group: 'People', name: 'Role map', forLeads: false,
    line: 'Every role, what it owns, and who holds it. Shows jobs nobody owns.',
    questions: [],
  },
  {
    key: 'spend', group: 'Money', name: 'Spending and budgets', forLeads: true,
    line: `People ask to spend in chat, and ${THE_ASSISTANT} checks the budget and sends it to the right person. Shows each team’s budget against what was spent.`,
    questions: [
      { id: 'currency', kind: 'choice', ask: 'Which currency do people spend in?', options: CURRENCIES },
      { id: 'limit', kind: 'number', ask: 'What is the most a manager may approve on their own?', min: 0, max: 1_000_000_000 },
      { id: 'above', kind: 'person', ask: 'Who approves anything above that?' },
    ],
  },
  {
    key: 'todos', group: 'Work', name: 'To-dos', forLeads: true,
    line: 'Everything people said they will do, in each check-in.',
    questions: [],
  },
  {
    key: 'customers', group: 'Work', name: 'Customers and deals', forLeads: true,
    line: 'One list of customers and deals for the whole organisation, from the customer records your organisation brings in.',
    questions: [],
  },
  {
    key: 'equipment', group: 'Work', name: 'Equipment', forLeads: false,
    line: 'See who has each laptop, phone and other piece of equipment, and what needs fixing.',
    questions: [
      { id: 'keeper', kind: 'person', ask: 'Who looks after equipment and repairs?' },
    ],
  },
  /*
   * THE STOCK LIST, A SUITE OF ITS OWN (the 19 December demo run, issue 12). The office's supplies were a corner of Equipment, so every one
   * had "Who has it" and "How it is" and the card spoke of laptops. Its keeper chooses what each item records (the-stock.service.ts). Not
   * in the prototype's ten; its words are plain and new.
   */
  {
    key: 'stock', group: 'Work', name: 'Stock list', forLeads: false,
    line: `Count the office’s supplies, such as paper, toner, soap and mops, and where each is kept. People tell ${THE_ASSISTANT} what comes in and goes out.`,
    questions: [
      { id: 'keeper', kind: 'person', ask: 'Who keeps the stock list?' },
    ],
  },
];

export const GROUPS: readonly SuiteGroup[] = ['People', 'Money', 'Work'];

/**
 * A SUITE'S LINE, WITH THE ASSISTANT NAMED FOR THE ORGANISATION (the 21 December demo run, F3.1). The prototype's lines said "Groundwork
 * checks", but the assistant people talk to is Ask and the organisation's name (askName), so a line holds the assistant's place and is
 * read through here, by the Suites page and by the offer the assistant writes, never as it is stored.
 */
export function aSuitesLine(s: Pick<Suite, 'line'>, organisationName?: string | null): string {
  return s.line.split(THE_ASSISTANT).join(askName(organisationName));
}

export function suiteOf(key: string): Suite | undefined {
  return SUITES.find((s) => s.key === key);
}

export type Answers = Record<string, string | number | string[]>;

/**
 * The admin's answers, checked against the suite's questions. Returns the answers to keep, or null
 * when one is missing or is not something the question allows. `people` is who may be chosen: the
 * organisation's own people, never a guest from another company.
 */
export function checkAnswers(suite: Suite, given: unknown, people: Set<string>): Answers | null {
  const input = (given && typeof given === 'object' ? given : {}) as Record<string, unknown>;
  const kept: Answers = {};
  for (const q of suite.questions) {
    const v = input[q.id];
    if (q.kind === 'person') {
      if (typeof v !== 'string' || !people.has(v)) return null;
      kept[q.id] = v;
    } else if (q.kind === 'number') {
      const n = typeof v === 'string' && v.trim() !== '' ? Number(v) : v;
      if (typeof n !== 'number' || !Number.isFinite(n) || n < q.min || n > q.max) return null;
      kept[q.id] = n;
    } else if (q.kind === 'choice') {
      if (typeof v !== 'string' || !q.options.includes(v)) return null;
      kept[q.id] = v;
    } else {
      const lines = (Array.isArray(v) ? v : typeof v === 'string' ? v.split('\n') : [])
        .map((x) => (typeof x === 'string' ? x.trim().slice(0, 120) : ''))
        .filter(Boolean)
        .slice(0, 100);
      if (lines.length === 0) return null;
      kept[q.id] = lines;
    }
  }
  return kept;
}

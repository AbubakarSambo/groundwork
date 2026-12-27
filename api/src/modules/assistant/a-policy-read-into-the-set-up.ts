/**
 * THE SET-UP UNDERSTANDS WHAT IT IS TOLD (Hafsah, 20 November 2026).
 *
 * Setting up leave, spending, time sheets or reviews asked a fixed list of questions and read each answer by rules, so "it comes to
 * me" was not understood, and an admin with a written policy still had to answer every question. Now the model reads whatever they
 * give it, one answer, several answers in one message, or a whole policy from the Desk, against the set-up's own questions, and writes
 * each answer it finds in the plain words the set-up already reads ("their manager", "an admin", a person's full name). Those answers
 * then go through the set-up's own reading (takeAnswer), so who approves is still decided by the same fixed rules, and nothing is kept
 * until the admin says yes. Anything the model did not find is asked, as before.
 */
import { nextQuestion, takeAnswer, theSetUpSaid, SUITE_IN_WORDS, type Plan, type WhatIsKnown } from './a-suite-set-up-by-talking';
import { aPlaceholderFor, isAPolicyKey, policyQuestions } from './a-leave-policy-set-up-by-talking';
import { reportingLinesIn, thePersonNamed, type ALine } from './the-role-map-said-in-chat';

export const READ_INTO_THE_SET_UP_PROMPT_KEY = 'suites.read-into-the-set-up';

export const READ_INTO_THE_SET_UP_PROMPT = `You help an admin set up how {suite} work in their organisation. You are given the set-up's questions, and some words from the admin: an answer to the question just asked, several answers at once, or their written policy.

For each question the words answer, write the answer as a short plain phrase. Leave out every question the words do not answer. Never guess.

Write who approves, or who something goes to, only with these words: "their manager", "their manager's manager", "the head of their team", "finance", "HR", "the chief executive", "an admin", or a person's full name from the list of people. When the admin says "me", "I" or "myself", write their own full name, {me}. Several people in turn are written with "then", for example "their manager, then HR". A rule for when there is nobody is written with "or", for example "their manager, or an admin".

Write a number as a number. Write "no" when the answer is no or nobody. For what happens when somebody does not respond, write who it goes to and after how many working days, for example "it goes to an admin after 2 working days", or "it waits".

Who approves after somebody is a second approval: a person who must approve as well, once the first has approved. Who a request goes to when somebody is away or does not answer stands in for them, and answers only what happens when somebody does not respond. "It comes straight to me after the manager, no head of team in between", said of who stands in for the manager, answers what happens when the manager does not respond with their own name, and answers who approves after the manager with "no".

Also write done as true when the admin's words say they have told you all they want to and want it set up from what they have given. When done is true, or when you are told they said so earlier, also write filled: for each question left that their words do not answer, the choice most organisations like theirs make, written the same way as an answer, with about, what the question is about in a few words that follow "You did not say", for example "whether sick leave needs a sick note". Leave out of filled any question only the admin can answer, such as who approves or how many days each person has, so it is asked.

Also write reportsTo: who reports to whom, whenever the admin's words say it, whatever question they answer: "Ada, Ben and Chidi report to Dele", or a named person who approves or signs off for other named people ("Dele signs off on leave for Ada and Ben" is Ada and Ben reporting to Dele). Use full names from the list of people, and the admin's own full name for "me" or "I". Leave it out when they name no people.

Also write not_read: what you would say to the admin if their words cannot be used for the question just asked. Reply to what they said, in two or three short plain sentences: what you took them to mean, what you still need from them and why, and that they can tell you to stop and leave {suite} as they are. Word it differently from what Groundwork said to them last.`;

export const READ_INTO_THE_SET_UP_SCHEMA = {
  name: 'the_answers',
  description: 'The answers the words give, one per question key.',
  input_schema: {
    type: 'object',
    properties: {
      answers: { type: 'array', items: { type: 'object', properties: { key: { type: 'string' }, answer: { type: 'string' } }, required: ['key', 'answer'] } },
      not_read: { type: 'string', description: 'What you would say to the admin if their words cannot be used for the question just asked.' },
      done: { type: 'boolean', description: 'True when the admin says they have told you all they want to and want it set up now.' },
      filled: { type: 'array', items: { type: 'object', properties: { key: { type: 'string' }, answer: { type: 'string' }, about: { type: 'string' } }, required: ['key', 'answer', 'about'] } },
      reportsTo: { type: 'array', items: { type: 'object', properties: { person: { type: 'string' }, manager: { type: 'string' } }, required: ['person', 'manager'] } },
    },
    required: ['answers'],
  },
};


/**
 * How the model writes the leave policy's answers, so the set-up's own readings take them (a-leave-policy-set-up-by-talking.ts).
 * Sent beside the questions, not in the prompt, so a stored version of the prompt still reads them.
 */
const HOW_TO_WRITE_THE_POLICY = `How to write the answers about the leave policy:
- The types of leave: a list joined by commas. Use annual, sick, compassionate, maternity, paternity, adoption and unpaid for those (bereavement is compassionate), and the policy's own name for any other.
- How long a type is: a number with "a year" or "each time", or weeks or months with "each time" ("12 weeks each time"), or "no set number".
- Notice: a number of days, or weeks, or "none". Paid, adoptive parents, weekends and public holidays: "yes" or "no", or "birth parents only", "adoptive parents too".
- Who a type is for: words that follow "It is for", for example "everyone", "mothers", "anyone after 6 months of service", "anyone, by agreement with their manager".
- A document: what it is and after how many days, for example "a sick note after 2 days", or "no".
- The working week: the days, for example "Monday to Friday". The country: its name only. Where the admin's words name no country and the organisation's time zone, given below, is one country's (Africa/Nairobi is Kenya, Africa/Lagos is Nigeria), answer the country with that one.
- Offices in other countries: each as "Name in Country", joined by semicolons, or "no". Who works from an office: the people's full names or their team.
- How annual leave is given: "at the start" or "each month". Months: the month's name. Carry-over: "no", "all", or a number of days.`;

/** Questions a written policy may leave unanswered without stopping the rest being read: the policy's own, the days a year, and who differs. */
const passable = (key: string) => isAPolicyKey(key) || key === 'days' || key === 'forSome';

/**
 * The questions still to ask, in order, as the set-up would ask them if every answer were "no" or left as it is. With `change`, every
 * question, answered or not: the set-up's own from the start, then the whole policy, so what she says now can be about any of it.
 */
function theQuestionsLeft(plan: Plan, known: WhatIsKnown, change = false): { key: string; ask: string }[] {
  const out: { key: string; ask: string }[] = [];
  const walk = (from: Plan) => {
    let p: Plan = from;
    for (let i = 0; i < 120; i++) {
      const q = nextQuestion(p, known);
      if (!q) break;
      if (!out.some((o) => o.key === q.key)) out.push(q);
      /* A placeholder answer only to reach the next question; nothing here is kept. */
      const r = takeAnswer(p, q.key, isAPolicyKey(q.key) ? aPlaceholderFor(q.key) : q.key === 'days' ? '21' : q.key === 'approver' || q.key === 'above' || q.key === 'longerWho' ? 'their manager, or an admin' : q.key === 'currency' ? 'KES' : q.key === 'limit' ? '1000' : q.key === 'clients' ? 'Internal' : q.key === 'every' ? 'every 12 months' : q.key === 'writer' ? 'their manager' : 'no', known);
      if ('again' in r) break;
      p = r.plan;
    }
  };
  if (change) {
    walk({ suite: plan.suite, duties: plan.duties, skipped: plan.skipped, policy: plan.policy });
    if (plan.suite === 'leave') for (const q of policyQuestions(plan.policy, known, true)) if (!out.some((o) => o.key === q.key)) out.push(q);
  }
  walk(plan);
  return out;
}

/**
 * The words read into the plan: each answer the model found goes through the set-up's own reading, in the order the set-up asks.
 * Returns the plan as far as the answers took it, and how many were used. Without a model, nothing is read.
 */
export async function readIntoTheSetUp(
  engine: { extract?: (p: string, h: { role: 'user' | 'assistant'; content: string }[], t: any, o?: any) => Promise<any> } | null | undefined,
  prompts: { getActive: (key: string) => Promise<{ content: string } | null> } | null | undefined,
  plan: Plan,
  words: string,
  known: WhatIsKnown,
  /** A change said after the say-back, or her opening words over what is stored: every question may be answered again. */
  change = false,
  /** What Groundwork said to them last, so a reply to words it cannot use is not the same words again. */
  lastSaid: string | null = null,
): Promise<{ plan: Plan; used: number; said?: string }> {
  if (typeof engine?.extract !== 'function' || !String(words ?? '').trim()) return { plan, used: 0 };
  const me = known.people.find((p) => p.id === known.me)?.name ?? 'the admin';
  const version = await prompts?.getActive(READ_INTO_THE_SET_UP_PROMPT_KEY).catch(() => null);
  const system = (version?.content ?? READ_INTO_THE_SET_UP_PROMPT).replace(/\{suite\}/g, SUITE_IN_WORDS[plan.suite]).replace('{me}', me);
  let p: Plan = { ...plan, asking: null };
  let used = 0;
  const seen = new Set<string>();
  /* What was heard before and not yet used (Plan.heard) is read with these words, and what is still not used stays heard for its question. */
  const found = new Map<string, string>(Object.entries(plan.heard ?? {}));
  const heardBefore = found.size;
  /*
   * HER WORDS AND THE USUAL CHOICES ARE KEPT APART, AND THE USUAL CHOICE ONLY ANSWERS AN OPEN QUESTION (20-day run day 01, D-137). Both
   * went into one list, and a change after the say-back reads every question again, so each message after "that's everything" refilled
   * the whole set-up with the model's usual choices over what she had said and what the say-back showed: "who approves leave now?" moved
   * five rules. Her words are read over anything; a usual choice is read only where no answer is held yet.
   */
  const usual = new Map<string, { answer: string; about: string }>();
  /*
   * What was filled with the usual choice, by question, laid over what was filled before: a question her words answer now leaves it, so
   * "You did not say whether anybody approves annual leave after the manager" is never said once she has said it (20-day run day 02, D-210).
   */
  const filled: Record<string, string> = Array.isArray(plan.filled) ? {} : { ...(plan.filled ?? {}) };
  let reply: string | undefined;
  /*
   * A written policy answers many questions at once, and some only appear once others are answered (the details of a type of leave
   * named in it, the people of an office). So it is read again, at most three times, while new questions appear.
   */
  /*
   * A PERSON IS WAITING ON THIS READ (D-13-01, D-16-01). It ran in the background lane, behind reports and document reads, with a background
   * read's five minutes and up to three rounds, so "set up leave" by chat went unanswered for 15 minutes and the answer was lost. It is now
   * read in the lane a person waits in, with an answer's time limit, and a further round starts only while the first minute lasts. A read
   * that runs out leaves the plan as far as it got, and the set-up asks its next question.
   */
  const started = Date.now();
  let linesRead: unknown[] = [];
  for (let round = 0; round < 3; round++) {
    if (round > 0 && Date.now() - started > A_PERSON_WAITS_ON_THE_SET_UP_MS) break;
    const questions = theQuestionsLeft(p, known, change && round === 0);
    const fresh = questions.filter((q) => !seen.has(q.key));
    if (!fresh.length) break;
    for (const q of questions) seen.add(q.key);
    const content = [
      `The questions:\n${questions.map((q) => `- ${q.key}: ${q.ask}`).join('\n')}`,
      plan.asking && round === 0 ? `The question just asked: ${questions[0].ask}` : '',
      plan.suite === 'leave' ? HOW_TO_WRITE_THE_POLICY : '',
      `The people: ${known.people.slice(0, 200).map((x) => x.name).join(', ') || 'none listed'}.`,
      plan.suite === 'leave' && known.zone ? `The organisation's time zone: ${known.zone}.` : '',
      lastSaid && round === 0 ? `What Groundwork said to them last: "${lastSaid.slice(-1500)}"` : '',
      p.done ? 'The admin said earlier that they have told you all they want to.' : '',
      `The admin's words:\n${String(words).slice(0, 12000)}`,
    ].filter(Boolean).join('\n\n');
    const raw = await engine.extract(system, [{ role: 'user', content }], READ_INTO_THE_SET_UP_SCHEMA, { thinkingBudget: 256, anAnswer: true }).catch(() => null);
    let fresh0 = 0;
    if (round === 0 && typeof raw?.not_read === 'string' && raw.not_read.trim()) reply = raw.not_read.trim().slice(0, 1200);
    if (round === 0 && Array.isArray(raw?.reportsTo)) linesRead = raw.reportsTo;
    for (const a of Array.isArray(raw?.answers) ? raw.answers : []) {
      if (typeof a?.key === 'string' && typeof a?.answer === 'string' && a.answer.trim()) { found.set(a.key.trim(), a.answer.trim().slice(0, 2000)); fresh0++; }
    }
    /* She is done (D-116): what she did not say is read like an answer, from the usual choice the model gives, and named for the say-back. */
    if (raw?.done === true) p = { ...p, done: true };
    for (const a of p.done && Array.isArray(raw?.filled) ? raw.filled : []) {
      const key = typeof a?.key === 'string' ? a.key.trim() : '';
      if (!key || found.has(key) || usual.has(key) || typeof a?.answer !== 'string' || !a.answer.trim() || typeof a?.about !== 'string' || !a.about.trim()) continue;
      usual.set(key, { answer: a.answer.trim().slice(0, 2000), about: a.about.trim().replace(/[.\s]+$/, '').slice(0, 200) });
      fresh0++;
    }
    if (!fresh0 && !found.size && !usual.size) break;
    /* What answers an open question: her words first, then the usual choice, which is named in the say-back once used. */
    const said = (key: string) => found.get(key) ?? usual.get(key)?.answer;
    const took = (key: string) => {
      if (found.delete(key)) { delete filled[key]; usual.delete(key); return; }
      const u = usual.get(key);
      if (u) { filled[key] = u.about; usual.delete(key); }
    };
    const letGo = (key: string) => { found.delete(key); usual.delete(key); };
    const before = used;
    /* A change: every answer the words give is read first, in the set-up's order, over whatever was stored or said before. */
    if (change && round === 0) {
      for (const q of questions) {
        const hers = found.get(q.key);
        if (hers === undefined) continue;
        const r = takeAnswer(p, q.key, hers, known);
        if ('plan' in r && !r.plan.pending) { p = r.plan; used++; found.delete(q.key); delete filled[q.key]; }
      }
    }
    /* The set-up's own order; a question the words do not answer is passed over when it is one the rest does not depend on. */
    const passed = new Set<string>();
    for (let i = 0; i < 120; i++) {
      const q = nextQuestion({ ...p, passed: [...passed] }, known);
      if (!q) break;
      const answer = said(q.key);
      if (answer === undefined) { if (passable(q.key)) { passed.add(q.key); continue; } break; }
      const r = takeAnswer(p, q.key, answer, known);
      if ('again' in r) { letGo(q.key); if (passable(q.key)) { passed.add(q.key); continue; } break; }
      took(q.key);
      p = r.plan;
      used++;
    }
    /* The policy's answers do not depend on the rest, so any the order above did not reach are read too. */
    for (let again = 0; again < 3 && (found.size || usual.size); again++) {
      let any = 0;
      for (const q of p.suite === 'leave' ? policyQuestions(p.policy, known) : []) {
        const answer = said(q.key);
        if (answer === undefined) continue;
        const r = takeAnswer(p, q.key, answer, known);
        if ('plan' in r) { took(q.key); p = r.plan; used++; any++; } else letGo(q.key);
      }
      if (!any) break;
    }
    if (used === before) break;
  }
  delete p.passed;
  /*
   * WHO REPORTS TO WHOM IS KEPT FROM ANY ANSWER (D-13-R2-03). Amani said "Jabari signs off on leave for Kito, Wambui and Baraka", and later
   * "like I said, Kito, Wambui and Baraka report to Jabari"; each answer was read only for its own question, so neither was said back or set,
   * and the team's leave went to her. The model's reading, and the role map's own reading of "reports to", are checked against the people
   * here and kept in the set-up, said back with it and set on the same yes. A later line for the same person replaces the earlier one.
   */
  const lines = theLinesHeard(linesRead, words, known);
  if (lines.length) {
    const kept = new Map((p.lines ?? []).map((l) => [l.userId, l] as const));
    const before = JSON.stringify([...kept.values()]);
    for (const l of lines) kept.set(l.userId, l);
    p = { ...p, lines: [...kept.values()] };
    if (JSON.stringify(p.lines) !== before) used++;
  }
  /* A usual choice that was used is named in the say-back; one no question reached is let go, never kept as heard. */
  p = { ...p, filled };
  /* Answers heard that no question has reached yet wait for theirs (whatWasHeard), so nothing said is asked again. */
  p = { ...p, heard: Object.fromEntries(found) };
  if (!used && found.size <= heardBefore) return { plan, used: 0, ...(reply ? { said: reply } : {}) };
  /*
   * A CLEAR REQUEST THAT IS ALREADY SO IS ANSWERED AS SO (20-day run day 01, D-151). Efua, the only admin, asked twice for it to come to her
   * when the head of a team does not answer, and read "I did not understand what to change", because nothing in the say-back changed. Read
   * and changing nothing, she is told what is already so, never that she was not understood. Only when the chain as it will be saved reads
   * the same: "You are the only admin, so it comes to you. Nothing needed to change." was said while the head of the team stayed in it (D-210).
   */
  const same = JSON.stringify(theSetUpSaid({ ...p, asking: null }, known)) === JSON.stringify(theSetUpSaid({ ...plan, asking: null }, known));
  return { plan: p, used, ...(change && same ? { said: 'That is already how it is set up, so nothing needed to change.' } : {}) };
}

/**
 * The answers already heard, applied in the order the set-up asks, as far as they go; the rest stay heard for their question.
 * Read again after every answer, so an answer given early (a pasted policy) is never asked for.
 */
export function whatWasHeard(plan: Plan, known: WhatIsKnown): { plan: Plan; used: number } {
  const heard = { ...(plan.heard ?? {}) };
  let p: Plan = plan;
  let used = 0;
  /* The leave policy alone asks dozens of questions, so the walk goes as far as the set-up does. */
  for (let i = 0; i < 120; i++) {
    const q = nextQuestion(p, known);
    const said = q ? heard[q.key] : undefined;
    if (!q || said === undefined) break;
    delete heard[q.key];
    const r = takeAnswer({ ...p, heard }, q.key, said, known);
    if ('again' in r) break;
    p = { ...r.plan, heard };
    used++;
  }
  return { plan: { ...p, heard }, used };
}

/** The reporting lines in her words: the model's, then the role map's own reading, each person and manager somebody here, nobody their own manager. */
function theLinesHeard(read: unknown[], words: string, known: WhatIsKnown): ALine[] {
  const here = known.here ?? [];
  if (!here.length) return [];
  const me = here.find((x) => x.userId === known.me);
  const who = (n: unknown) => {
    const t = String(n ?? '').trim();
    if (!t) return null;
    if (/^(?:me|i|myself)$/i.test(t) && me) return me.userId;
    return thePersonNamed(t, here);
  };
  const out: ALine[] = [];
  for (const r of read as any[]) {
    const userId = who(r?.person);
    const toUserId = who(r?.manager);
    if (userId && toUserId && userId !== toUserId) out.push({ userId, toUserId });
  }
  for (const l of reportingLinesIn(words, here) ?? []) if (l.userId !== l.toUserId && !out.some((o) => o.userId === l.userId)) out.push(l);
  return out;
}

/** How long the set-up by chat may keep reading more rounds of her words before it answers with what it has. */
export const A_PERSON_WAITS_ON_THE_SET_UP_MS = 60_000;

/** Which document on the Desk is this suite's written policy, by its title and summary, read by the model. Null when none is. */
export async function thePolicyOnTheDesk(
  engine: { extract?: (p: string, h: { role: 'user' | 'assistant'; content: string }[], t: any, o?: any) => Promise<any> } | null | undefined,
  suite: Plan['suite'],
  documents: { key: string; title: string; summary: string | null }[],
): Promise<{ key: string; title: string } | null> {
  if (typeof engine?.extract !== 'function' || !documents.length) return null;
  const list = documents.slice(0, 40).map((d) => `- ${d.key}: ${d.title}${d.summary ? `. ${d.summary.slice(0, 300)}` : ''}`).join('\n');
  const raw = await engine.extract(
    `Which of these documents says how ${SUITE_IN_WORDS[suite]} work in this organisation, for example a leave policy, an expenses policy or a staff handbook with a section on it? Give its key, or "none".`,
    [{ role: 'user', content: list }],
    { name: 'the_policy', description: 'The key of the document, or none.', input_schema: { type: 'object', properties: { key: { type: 'string' } }, required: ['key'] } },
    { fast: true },
  ).catch(() => null);
  const d = documents.find((x) => x.key === String(raw?.key ?? '').trim());
  return d ? { key: d.key, title: d.title } : null;
}

/** Said at the start when no written policy was found on the Desk. */
export const SEND_ME_THE_POLICY = (suite: Plan['suite']) =>
  `If you have a written policy for ${SUITE_IN_WORDS[suite]}, paste it here and I will set it up from it. Or add it to your Desk in Groundwork, then tell me "set up ${SUITE_IN_WORDS[suite]}" again. You can also tell me who reports to whom in one message, for example “Amina and Brian report to Joseph”, or paste your whole list of reporting lines. Otherwise I will ask you, one question at a time, and nothing is set until you say yes. `;
/** Said when the set-up was filled from a policy on the Desk. */
export const READ_FROM_THE_DESK = (title: string) => `I read “${title}” on the Desk and filled in what it says.`;

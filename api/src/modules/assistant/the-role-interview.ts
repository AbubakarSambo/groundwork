/**
 * THE ROLE INTERVIEW (request 25, the role map, U.17).
 *
 * An admin sends it to a person. The person then answers four questions about their job in Ask
 * Groundwork, one at a time: what they own, what they decide, who they depend on, and who depends on
 * them. Everything is said back in plain sentences and only a yes writes one row. Nobody is rated by
 * it, it is about the job, and it is never read into a check-in's report.
 *
 * ONE OWNER (20-day run, day 16, D-16-R6-01 and D-16-R6-02). The interview is the one parked request of
 * this kind, and its summary is always what it asks now: the invitation until they begin, then the
 * question waiting. Ask hands it the message before any lane, what waits for them and the reminder read
 * its summary, and its turns are kept in their Ask like any other. Peter was told nothing waited for him
 * right after it was sent, read "You have not answered this yet" under every answer, and had one answer
 * passed to his admin, because each of those read it apart.
 *
 * THE MODEL READS EACH MESSAGE IN THE INTERVIEW (20-day run, day 16, D-16-R7-01 and D-16-R7-02). Abdi asked "who gets to read these
 * answers?" and it was kept as what he decides; his "that was a question" was kept as who he depends on; and his typed correction at the
 * say-back dropped the interview and all four answers. Nothing took a message as anything but an answer. Now the model reads each message
 * beside where the interview is: an answer to the question waiting, a question (answered from the facts given, then the question is
 * asked again), a change to an earlier answer (made, and said back again at the end), a yes to the say-back, or stop. One message may do
 * several of these. Nothing is dropped while the interview is open: it is the one parked request from the invitation to the yes. The
 * questions, the say-back and what is said when something is changed are fixed sentences below.
 */

import type { Need } from '../grounds/what-needs-you';

export const ROLE_INTERVIEW_KIND = 'role_interview';

export type TheFourAnswers = { owns: string; decides: string; dependsOn: string; dependedOnBy: string };
export type TheFourKeys = keyof TheFourAnswers;

export const THE_FOUR: { key: TheFourKeys; asks: (role: string) => string }[] = [
  { key: 'owns', asks: (role) => `What do you own in your job as ${role}? Tell me in your own words, for example "the sales target and the sales team".` },
  { key: 'decides', asks: () => 'What do you decide yourself, without asking anybody first?' },
  { key: 'dependsOn', asks: () => 'Who do you depend on to do your job?' },
  { key: 'dependedOnBy', asks: () => 'And who depends on you to do theirs?' },
];

export const INTERVIEW_INVITATION = (role: string) =>
  `Your admin has asked you four short questions about your job as ${role}, so that the role map can show what the job owns. It is about the job and not about you, and nobody is marked on it. Say "start" when you are ready, or "not now" if you would rather not.`;

/**
 * ONE MESSAGE IN WHICH THEY CHANGED EARLIER ANSWERS, before their yes (20-day run, day 16, D-16-R8-02). Mercy said "Payroll isn't mine any
 * more, George's team took it back in December" and Lilian "The spare parts store is not mine yet, it only moves to me in February". Only the
 * changed answers were kept, so Janet was told Mercy "did not mention payroll". What they said is kept with the answers, as one record: which
 * answers it changed, what each said before, their words, and when.
 */
export interface InterviewCorrection { on: string; changed: TheFourKeys[]; before: Partial<TheFourAnswers>; said: string }

export interface InterviewPayload {
  roleName: string;
  /** How many of the four have been answered. */
  answered: number;
  /** They said they are ready. */
  started?: boolean;
  answers: Partial<TheFourAnswers>;
  /** Each message in which they changed an earlier answer, oldest first. Saved with the answers. */
  corrections?: InterviewCorrection[];
  sentByUserId?: string | null;
  /** The stored version of the instructions that read their answers (null when the file's words ran). */
  promptVersionId?: string | null;
}

/** All four are in, and the say-back waits for their yes. */
export const atTheSayBack = (p: InterviewPayload): boolean => !!p.started && p.answered >= THE_FOUR.length;

/** What the interview asks now: the invitation until they begin, then the question waiting, then the say-back. Kept as the request's summary. */
export const whatTheInterviewAsks = (p: InterviewPayload): string =>
  !p.started ? INTERVIEW_INVITATION(p.roleName) : atTheSayBack(p) ? sayItBack(p.answers as TheFourAnswers, p.corrections) : THE_FOUR[p.answered].asks(p.roleName);

/** The longest answer kept. A longer one is asked again, in full, rather than cut. */
export const LONGEST_ANSWER = 1000;

export const tidy = (m: string) => (m ?? '').trim().replace(/\s+/g, ' ');

export const THE_INTERVIEW_PROMPT_KEY = 'assistant.the-role-interview';

export const THE_INTERVIEW_PROMPT = `Groundwork, a work assistant, is asking somebody four short questions about their job for their organisation's role map: what they own (owns), what they decide themselves (decides), who they depend on (dependsOn), and who depends on them (dependedOnBy). When all four are answered, it says them back and asks whether to save them. You are given where the interview is, what it asked last, what they have answered so far, the facts about the interview, and their message. Read the message as a person would, in this conversation, and say what it does. One message can do more than one thing.

- stops: they want to stop, or not do it now. At the say-back, a plain no that changes nothing is stops too.
- begins: only when the interview has not begun. They are ready to be asked, in any words ("start", "go ahead", "Janet said you wanted to ask me about my work").
- agrees: only at the say-back. They want it saved as it was said back.
- answer: only while a question waits. What they say in answer to the question asked, however it is put, even in part, even with other words around it. A question they ask is not an answer, and neither is a correction of an earlier answer. Empty when the message does not answer it.
- changes: they say an earlier answer was wrong, or give it again differently. Give the new answer under the name of each one they change. Leave out the ones they do not change.
- reply: when they ask something (who reads the answers, why it is asked, what a question means), the answer, in one to three plain sentences spoken to them as "you", from the facts given and nothing else. If the facts do not say, say so plainly. When they say an earlier answer is wrong but not what it should say, ask them what it should say. Otherwise empty. Never ask the interview's questions yourself: Groundwork asks the one waiting after your reply.
- elsewhere: the message is about something else entirely (their leave, their to-do list), with no answer, no question about the interview and no change in it.

For answer and changes: what they mean, in their own words, as the words that finish the sentence the question starts. Take out any words that lead in to it or point back at the question ("For your question about who I depend on:", "What I decide is", "I own", "I decide", "I depend on", "depend on me"). Keep everything else as they wrote it: do not add, reword, sum up or correct. "For your question about who I depend on: Omondi in finance, who releases the funds" gives "Omondi in finance, who releases the funds". "New customers depend on me" gives "New customers".`;

export const THE_INTERVIEW_SCHEMA = {
  name: 'the_interview_turn',
  description: 'What their message does in the role interview.',
  input_schema: {
    type: 'object',
    properties: {
      stops: { type: 'boolean' },
      begins: { type: 'boolean' },
      agrees: { type: 'boolean' },
      answer: { type: 'string', description: 'Their answer to the question waiting, without the lead-in. Otherwise empty.' },
      changes: {
        type: 'object',
        description: 'Only the earlier answers they change, each with what it should say now, without the lead-in.',
        properties: { owns: { type: 'string' }, decides: { type: 'string' }, dependsOn: { type: 'string' }, dependedOnBy: { type: 'string' } },
      },
      reply: { type: 'string', description: 'The answer to what they asked, from the facts given. Otherwise empty.' },
      elsewhere: { type: 'boolean' },
    },
    required: [],
  },
};

type Engine = { extract?: (system: string, history: { role: string; content: string }[], tool: unknown, options?: unknown) => Promise<unknown> };
type Prompts = { getActive?: (key: string) => Promise<{ id?: string; content?: string } | null> };

export interface TheirTurn {
  stops: boolean; begins: boolean; agrees: boolean; elsewhere: boolean;
  answer: string; changes: Partial<TheFourAnswers>; reply: string;
  promptVersionId: string | null;
}

const NOTHING: Omit<TheirTurn, 'promptVersionId'> = { stops: false, begins: false, agrees: false, elsewhere: false, answer: '', changes: {}, reply: '' };

/** A pressed Yes or No answers the say-back it is on, and is never read by the model. */
export const pressed = (yes: boolean): TheirTurn => ({ ...NOTHING, agrees: yes, stops: !yes, promptVersionId: null });

/** Where the interview is, for the model, with what they have said so far. */
function whereItIs(p: InterviewPayload): string {
  if (!p.started) return `The interview has not begun. What was said: "${whatTheInterviewAsks(p)}"`;
  const so = THE_FOUR.filter((_, i) => i < p.answered).map((q, i) => `${i + 1}. ${q.key}: asked "${q.asks(p.roleName)}", they answered "${tidy(p.answers[q.key] ?? '')}"`);
  return [
    atTheSayBack(p) ? `All four are answered and said back. The say-back waiting for their yes: "${whatTheInterviewAsks(p)}"` : `The interview has begun. The question waiting (${THE_FOUR[p.answered].key}): "${whatTheInterviewAsks(p)}"`,
    so.length ? `What they have answered so far:\n${so.join('\n')}` : 'They have not answered any question yet.',
  ].join('\n');
}

/**
 * THEIR TURN, READ BY THE MODEL beside where the interview is and the facts about it. Unread, a message before they begin is something else,
 * answered as itself; once they have begun it is their answer as they typed it, so nothing they said is lost; and at the say-back it changes
 * nothing, so the say-back is asked again.
 */
export async function theirTurnInTheInterview(engine: Engine, prompts: Prompts, p: InterviewPayload, message: string, facts: string): Promise<TheirTurn> {
  const typed = tidy(message);
  const unread: TheirTurn = { ...NOTHING, elsewhere: !p.started, answer: p.started && !atTheSayBack(p) ? typed : '', promptVersionId: null };
  if (typeof engine?.extract !== 'function' || !typed) return unread;
  const version = await Promise.resolve(prompts?.getActive?.(THE_INTERVIEW_PROMPT_KEY)).catch(() => null);
  const content = `${whereItIs(p)}\nThe facts about the interview: ${facts}\nTheir message: ${String(message).slice(0, LONGEST_ANSWER + 200)}`;
  const read: any = await engine.extract(version?.content ?? THE_INTERVIEW_PROMPT, [{ role: 'user', content }], THE_INTERVIEW_SCHEMA, { fast: true }).catch(() => null);
  if (!read || typeof read !== 'object') return unread;
  const said = (x: unknown) => tidy(typeof x === 'string' ? x : '');
  const changes: Partial<TheFourAnswers> = {};
  /* Only an answer already given can be changed; the one waiting is answered, not changed. */
  for (const [i, q] of THE_FOUR.entries()) if (i < p.answered && said(read.changes?.[q.key])) changes[q.key] = said(read.changes[q.key]);
  return {
    stops: !!read.stops,
    begins: !p.started && !!read.begins,
    agrees: atTheSayBack(p) && !!read.agrees,
    elsewhere: !!read.elsewhere,
    answer: p.started && !atTheSayBack(p) ? said(read.answer) || said(read.changes?.[THE_FOUR[p.answered].key]) : '',
    changes: p.started ? changes : {},
    reply: said(read.reply),
    promptVersionId: version?.id ?? null,
  };
}

/** What each answer is about, said to them when they change it: "I have changed what you decide yourself." */
const WHAT_IT_IS_ABOUT: Record<TheFourKeys, string> = { owns: 'what you own', decides: 'what you decide yourself', dependsOn: 'who you depend on', dependedOnBy: 'who depends on you' };
const inAList = (xs: string[]) => (xs.length > 1 ? `${xs.slice(0, -1).join(', ')} and ${xs[xs.length - 1]}` : xs[0] ?? '');
export const CHANGED = (keys: TheFourKeys[]) => `I have changed ${inAList(keys.map((k) => WHAT_IT_IS_ABOUT[k]))}.`;

/** The change kept with the answers: which they changed, what each said before, their whole message, and when (D-16-R8-02). */
export const aCorrection = (p: InterviewPayload, changed: TheFourKeys[], message: string, on: Date): InterviewCorrection => ({
  on: on.toISOString(), changed, before: Object.fromEntries(changed.filter((k) => p.answers[k]).map((k) => [k, p.answers[k]])), said: tidy(message),
});

/** Every answer they changed, once each, in the order of the four. */
const changedIn = (cs: InterviewCorrection[] = []): TheFourKeys[] => THE_FOUR.map((q) => q.key).filter((k) => cs.some((c) => c.changed.includes(k)));

/**
 * WHAT THE MODEL IS TOLD ABOUT THE INTERVIEW, from the record: who reads the answers is who reads the role map (its board's own rule, admins
 * only, named), and who sent it. A question about it is answered from these and nothing else.
 */
export const theFactsAboutTheInterview = (readers: string[], sentBy: string | null): string => [
  sentBy ? `${sentBy} sent them the interview.` : '',
  'Nothing is saved until they say yes to what is said back to them.',
  readers.length
    ? `Once saved, the answers are read on the role map, which only the organisation's admins can open: ${inAList(readers)}. Nobody else reads them, and they can read their own answers.`
    : 'Once saved, the answers are read on the role map, which only the organisation\'s admins can open. Nobody else reads them, and they can read their own answers.',
  'The answers are about the job and not about them. Nobody is rated or marked on them, and they are not used in any check-in or its report.',
].filter(Boolean).join(' ');

const withoutEndStop = (s: string) => s.replace(/[.!?;,\s]+$/, '');

/* Words that start a sentence and are never a name. Only these lose their capital in the say-back. */
const PLAIN_FIRST_WORDS = new Set(['the', 'a', 'an', 'my', 'our', 'your', 'their', 'his', 'her', 'its', 'what', 'who', 'whom', 'which', 'when', 'where', 'how', 'all', 'any', 'every', 'each', 'some', 'no', 'nobody', 'everyone', 'everybody', 'anyone', 'people', 'customers', 'new', 'other', 'both', 'whatever', 'whoever', 'this', 'that', 'these', 'those', 'one', 'it', 'we', 'they', 'he', 'she']);

/** Only the first letter of the answer may change, and only when its word is a plain one and not a name. */
const inTheMiddleOfASentence = (t: string) => {
  const first = /^[A-Z][a-z']*\b/.exec(t)?.[0];
  return first && PLAIN_FIRST_WORDS.has(first.toLowerCase()) ? `${t[0].toLowerCase()}${t.slice(1)}` : t;
};

const quoted = (t: string) => `"${inTheMiddleOfASentence(t).replace(/["\u201c\u201d]/g, "'")}"`;

/**
 * All four said back in one plain paragraph, then the question. What they meant is quoted and not
 * reworded (the model took out only the words leading in to it), so their own "I" and "my" sit inside
 * quotation marks and not inside a sentence about "you".
 */
export function sayItBack(a: TheFourAnswers, corrections: InterviewCorrection[] = []): string {
  const s = (k: TheFourKeys) => quoted(withoutEndStop(tidy(a[k])));
  const changed = changedIn(corrections);
  /* What they said when they changed an answer is saved with it, so the yes covers it too (D-16-R8-02). */
  const kept = changed.length ? ` You changed ${inAList(changed.map((k) => WHAT_IT_IS_ABOUT[k]))}, and I keep what you said when you changed ${changed.length > 1 ? 'them' : 'it'}.` : '';
  return `You said you own ${s('owns')}, you decide ${s('decides')}, you depend on ${s('dependsOn')}, and ${s('dependedOnBy')} depend on you.${kept} Shall I save this for the role map?`;
}

export const SAVED = (role: string) => `I have saved this for the role map. It shows what the ${role} job owns. It is about the job and not about you.`;
export const LEFT = 'I have left it as it was. Nothing was saved. If you would like to go through the questions again, say "start".';
export const NOT_NOW_SAID = 'That is fine. I have not saved anything. Say "start" any time you want to go through the four questions.';
export const TOO_LONG = `That is a long answer. Could you say it again in fewer than ${LONGEST_ANSWER} characters? I keep your answer in your own words.`;
export const EMPTY = 'I did not catch an answer there. Could you say it again in a sentence or two?';

/**
 * THE SAY-BACK WAITING FOR THEIR YES, from the one request that holds it, for the Yes and No under it wherever their Ask is read again
 * (D-16-R8-03: Mercy went to Today and back, and the say-back was there without its buttons). Null unless all four wait for their yes.
 */
export async function theSayBackWaitingFor(prisma: any, organizationId: string, who: string): Promise<{ proposalId: string; summary: string } | null> {
  const r: any = await Promise.resolve(prisma.assistantProposal?.findFirst?.({ where: { organizationId, personExternalId: who, kind: ROLE_INTERVIEW_KIND, state: 'PARKED' }, orderBy: { createdAt: 'desc' }, select: { id: true, payload: true } })).catch(() => null);
  const p = r?.payload as InterviewPayload | undefined;
  return p?.roleName && atTheSayBack(p) ? { proposalId: String(r.id), summary: whatTheInterviewAsks(p) } : null;
}

const HOW_MANY = ['none', 'one', 'two', 'three', 'all four'];

/**
 * THE INTERVIEW ON THEIR TODAY, read from the one parked request that holds it (D-16-R7, seen beside D-16-R7-01). Daniel's Today said "Nothing
 * needs you right now" while the questions waited for him in Ask. One item, what it is and where it stands, and a way into Ask. It is about
 * the request that holds it, so the lead's summary line about the same request ("You have not answered this yet ...") is the same thing
 * again and Today says it once (D-16-R8-01: Lilian read the four questions twice).
 */
export async function theInterviewOnToday(prisma: any, organizationId: string, userId: string): Promise<Need[]> {
  const me: any = await Promise.resolve(prisma.person?.findFirst?.({ where: { organizationId, linkedUserId: userId }, select: { externalId: true } })).catch(() => null);
  const rows: any[] = (await Promise.resolve(prisma.assistantProposal?.findMany?.({
    where: { organizationId, personExternalId: { in: [me?.externalId, userId].filter(Boolean) }, kind: ROLE_INTERVIEW_KIND, state: 'PARKED' },
    select: { id: true, payload: true }, orderBy: { createdAt: 'desc' },
  })).catch(() => [])) ?? [];
  const out: Need[] = [];
  for (const r of rows) {
    const p = (r.payload ?? {}) as InterviewPayload;
    if (!p.roleName) continue;
    const by: any = p.sentByUserId ? await Promise.resolve(prisma.user?.findUnique?.({ where: { id: p.sentByUserId }, select: { firstName: true, lastName: true } })).catch(() => null) : null;
    const sender = [by?.firstName, by?.lastName].filter(Boolean).join(' ').trim() || 'Your admin';
    const detail = !p.started ? 'They wait for you in Ask, and you can answer them whenever you are ready.'
      : atTheSayBack(p) ? 'You have answered all four. They wait in Ask for you to say whether to save them for the role map.'
      : `You have answered ${HOW_MANY[p.answered] ?? p.answered} of the four, and the next one waits for you in Ask.`;
    out.push({ key: `role-interview-${r.id}`, kind: 'look', title: `${sender} asked you four short questions about your job as ${p.roleName}.`, detail, action: { label: 'Answer them in Ask', to: '/chat' }, groundId: '', organizationId, about: [r.id] });
  }
  return out;
}

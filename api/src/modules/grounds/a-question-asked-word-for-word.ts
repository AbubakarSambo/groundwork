/**
 * A QUESTION THE LEAD WANTS PUT TO SOMEBODY IS ASKED WORD FOR WORD, AND ONLY ONCE THEY HAVE READ IT.
 *
 * Decision 34, Hafsah, 28 September 2026: "A question the lead wants asked of a person may reach that
 * person's session. Before it goes, the lead sees the exact question as Groundwork will ask it, and
 * confirms it, as decision 12 says."
 *
 * Until now there was no exact question to see. The paste gave the lead's own shorthand ("Amina -
 * which accounts actually have a buying process?"), the lead said one yes to the whole list, and the
 * session was told to "ask them in your own words" - so what Amina was actually asked was written by
 * the model, live, and nobody had read it before she did.
 *
 * SO THE PRODUCT WRITES THE QUESTION ONCE, AND THE LEAD CONFIRMS THAT SENTENCE. A model drafts it -
 * a template cannot turn "ask her whether she has sent the Client B proposal" into "Have you sent the
 * Client B proposal?" - but the draft is only ever a proposal. It is checked here in code, it falls
 * back to the lead's own words where it fails, and it reaches nobody until the lead has confirmed it,
 * changed it, or left it out, one question at a time. Their change becomes the question.
 *
 * AND THE SESSION ASKS THAT SENTENCE, NOT ITS OWN VERSION OF IT. The model is given the sentence as a
 * fixed line and decides only when it fits. Where its reply puts the question in other words, the
 * product puts the confirmed sentence back - the same shape as the document citation, where four
 * attempts at instructing the model lost to moving the words into code.
 *
 * THE DRAFTER IS NEVER GIVEN ANYTHING PRIVATE. It reads the person's first name and the lead's
 * question, and nothing else: not the lead's description of the person (decision 30), not the lead's
 * notes about them (decision 32). The check below is the second wall, not the first.
 */

import { theAssistant } from '../assistant/ask-name';
import { theNameWeUseFor } from '../documents/what-a-document-holds';
import { andList } from '../reports/each-wait-under-whoever-holds-it';

/**
 * How the question reads to the lead before they confirm it. The one sentence they are saying yes to. Said by their assistant, which is who
 * asks it, and as one sentence with no colon: People and setup read "Groundwork will ask Tunde Adeyemi:" (the 21 December demo run, F1.8).
 */
export const whatTheAssistantWillAsk = (who: string, exactQuestion: string): string =>
  `${theAssistant()} will ask ${who} "${exactQuestion}"`;

/**
 * WHAT CONFIRMING SAYS, ONCE FOR ALL OF THEM (D-292M). Each confirmation said "I have confirmed it." again, so a question for Funke and
 * Tolu read the sentence twice. Said once, with everybody it is for named, and each question once.
 */
export function whatConfirmingSays(confirmed: { who: string; exactQuestion: string; everyRound?: boolean }[]): string {
  const byQuestion = new Map<string, { who: string[]; everyRound: boolean }>();
  for (const c of confirmed) {
    const key = `${c.everyRound ? 1 : 0} ${c.exactQuestion}`;
    const was = byQuestion.get(key) ?? { who: [], everyRound: !!c.everyRound };
    byQuestion.set(key, { ...was, who: [...was.who, c.who] });
  }
  const names = (n: string[]) => (n.length <= 1 ? n.join('') : `${n.slice(0, -1).join(', ')} and ${n[n.length - 1]}`);
  /* A question kept for every check-in is said so, never "in their next check-in" (D-292M). Said by Ask, as itself (the 21 December demo run, F2.9). */
  const lines = [...byQuestion].map(([key, { who, everyRound }]) => `I will ask ${names(who)} "${key.slice(2)}" ${everyRound ? 'in every check-in' : `in their next ${who.length === 1 ? 'check-in' : 'check-ins'}`}, word for word.`);
  return lines.length ? [`I have confirmed ${byQuestion.size === 1 ? 'it' : 'them'}.`, ...lines].join(' ') : '';
}

/** Said under the list the lead is shown, so one yes to a paste is never read as a yes to these. */
export const NONE_IS_ASKED_UNTIL_YOU_CONFIRM_IT =
  'None of these questions is asked until you confirm it. You confirm, change or leave out each one on its own.';

export const THIS_ONE_IS_NOT_ASKED_UNTIL_YOU_CONFIRM_IT =
  'This question is not asked until you confirm it. You can confirm it, change it or leave it out.';

/** For a question written before 28 September, which nobody has confirmed. */
export const WRITTEN_BEFORE_YOU_CONFIRMED_EACH_ONE =
  'You wrote this question before Groundwork asked you to confirm each one. It has not been asked. Confirm it, change it, or leave it out.';

export const THE_EXACT_QUESTION_PROMPT = (name: string): string => `Somebody running a team check-in wants one question put to ${name} in ${name}'s own check-in. Write that question exactly as it will be asked, to ${name}.

- One plain, full sentence that ends with a question mark. Short everyday words that somebody with basic English understands.
- Speak to ${name} as "you". Never use ${name}'s name, and never "he", "she" or "they" for ${name}.
- Keep what the question asks, and only that. Do not add a reason, a second question, or anything the question does not say.
- Never say who wants it asked, and never say that anybody asked for it, unless the question as written says so itself.
- No label on a person and no judgement of them. Ask about the work.
- No work jargon, no colons, no lists.`;

export const THE_EXACT_QUESTION_TOOL = {
  name: 'the_question_as_asked',
  description: 'The question exactly as it will be asked, word for word.',
  input_schema: {
    type: 'object',
    properties: { question: { type: 'string', description: 'One plain full sentence, to the person, ending in a question mark.' } },
    required: ['question'],
  },
};

const squash = (t: string | null | undefined): string => (t ?? '').replace(/\s+/g, ' ').trim();

/** A question set up for the whole team rather than one person. */
export const THE_WHOLE_TEAM = /^(everyone|everybody|all|the team)$/i;

/** Words in lower case, with the punctuation off, for matching one text against another. */
const wordsOf = (t: string | null | undefined): string[] =>
  squash(t).toLowerCase().replace(/[’']/g, "'").replace(/[^a-z0-9' ]+/g, ' ').split(' ').filter(Boolean);

const STOP = new Set(['the', 'a', 'an', 'and', 'or', 'of', 'to', 'in', 'on', 'for', 'is', 'are', 'was', 'were', 'be', 'you', 'your', 'do', 'did', 'does', 'have', 'has', 'had', 'what', 'which', 'who', 'how', 'why', 'when', 'where', 'whether', 'if', 'it', 'that', 'this', 'with', 'at', 'by', 'from', 'can', 'could', 'would', 'will', 'there', 'any', 'about', 'yet', 'so', 'i', 'me', 'my', 'we', 'our']);
const contentWords = (t: string | null | undefined): string[] => wordsOf(t).filter((w) => w.length > 2 && !STOP.has(w));

/**
 * THE LEAD'S OWN QUESTION, MADE A SENTENCE, WHERE THE DRAFT CANNOT BE USED.
 *
 * Nothing is reworded here: the lead's words stay the lead's. The only things taken off are the
 * handle that says who it is for ("Amina -", "Ask Amina:"), which the lead is already shown beside
 * it, and the only things added are a capital letter and a question mark.
 */
export function plainQuestionFrom(leadQuestion: string | null | undefined, name?: string | null): string {
  let q = squash(leadQuestion);
  const first = squash(name).split(' ')[0];
  if (first) {
    const n = first.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    q = q.replace(new RegExp(`^(?:please\\s+)?(?:ask\\s+)?${n}\\s*(?:[-:,–]\\s*)`, 'i'), '');
  }
  q = q.replace(/^(?:please\s+)?ask\s+(?:them|him|her)\s*[-:,]\s*/i, '').trim();
  if (!q) return '';
  q = q.charAt(0).toUpperCase() + q.slice(1);
  return /[?]$/.test(q) ? q : `${q.replace(/[.!;,]+$/, '')}?`;
}

/* Saying who wants it asked turns a question into a message from the lead, which it is not. */
const SAYS_WHO_WANTS_IT = /\b(your (?:lead|manager|boss|supervisor)|the lead|the person (?:running|who runs)|(?:wants|asked) (?:me )?to (?:know|ask)|asked me|i was asked|someone wants|somebody wants|they want to know)\b/i;
/* The labels this product never puts on a person. See "a verdict, told like a signal". */
const A_LABEL = /\b(pip|performance improvement plan|at risk|flight risk|underperform\w*|low performer|poor performer|not good enough|lazy|exit(?:ed|ing)?|fired|let go)\b/i;
const A_THIRD_PERSON = /\b(he|she|his|him|her|hers)\b/i;

/**
 * Why a draft may not stand, or null where it may. Every test is on the text itself.
 *
 * `privateWords` are the lead's own description of this person and their notes about them. The
 * drafter never reads them; this is here so that a draft which somehow carries three words in a row
 * from them is refused anyway, unless those words are in the lead's question too - in which case the
 * lead wrote them into the question themselves, and it is theirs to confirm or change.
 */
export function whyTheDraftDoesNotHold(
  draft: string | null | undefined,
  ctx: { leadQuestion: string; name?: string | null; privateWords?: (string | null | undefined)[] },
): string | null {
  const d = squash(draft);
  if (!d) return 'it is empty';
  if (d.length > 300) return 'it is too long to be one question';
  if (!d.endsWith('?')) return 'it is not a question';
  if ((d.match(/\?/g) ?? []).length > 1) return 'it is more than one question';
  if (/[:;•]|\s-\s|\n/.test(d)) return 'it is pieces, not a sentence';
  const lead = squash(ctx.leadQuestion);
  if (SAYS_WHO_WANTS_IT.test(d) && !SAYS_WHO_WANTS_IT.test(lead)) return 'it says who wants it asked';
  if (A_LABEL.test(d) && !A_LABEL.test(lead)) return 'it puts a label on a person';
  const first = squash(ctx.name).split(' ')[0];
  if (first && first.length >= 2 && wordsOf(d).includes(first.toLowerCase())) return 'it talks about them rather than to them';
  if (A_THIRD_PERSON.test(d) && A_THIRD_PERSON.test(lead)) return 'it talks about them rather than to them';
  /* Every word of the question has to have come from somewhere the lead wrote, or be an ordinary word. */
  const leadWords = new Set(wordsOf(lead));
  const draftWords = wordsOf(d);
  for (const text of ctx.privateWords ?? []) {
    const w = wordsOf(text);
    for (let i = 0; i + 3 <= w.length; i++) {
      const run = w.slice(i, i + 3);
      if (run.every((x) => STOP.has(x))) continue;
      if (run.every((x) => leadWords.has(x))) continue;
      const at = draftWords.findIndex((_, j) => run.every((x, k) => draftWords[j + k] === x));
      if (at >= 0) return 'it carries words from your private notes';
    }
  }
  /* And it still asks what the lead asked: most of their words that carry meaning are in it. */
  const theirs = contentWords(lead);
  if (theirs.length >= 2) {
    const kept = theirs.filter((w) => draftWords.some((x) => x === w || (x.length > 4 && w.length > 4 && x.slice(0, 5) === w.slice(0, 5)))).length;
    if (kept / theirs.length < 0.5) return 'it asks something other than what you asked';
  }
  return null;
}

const A_DIRECT_QUESTION = /^(?:what|which|who|whom|whose|how|why|when|where|have|has|had|do|does|did|is|are|was|were|can|could|will|would|should|shall|may|might)\b/i;
const STARTS_WITH_AN_INSTRUCTION = /^(?:please\s+)?(?:ask|tell|find out|check|see|get|let me know)\b/i;

/**
 * THE LEAD'S OWN WORDS, WHERE SHE WROTE THE QUESTION TO THE PERSON (request 92, point 9).
 *
 * "Have the Kilimani shops paid their deposits yet?" was kept as "Do you know if the Kilimani shops
 * have paid their deposits yet?": the drafter tidied a question that was already a question, and the
 * lead was shown words she had not written. When the paste holds the question as a plain, direct
 * question with no name, no "he" or "she" and no instruction in front of it, it is already asked of
 * the person, so her words are kept exactly as she typed them. Only the handle saying who it is for
 * and a capital letter are touched, as `plainQuestionFrom` does. Anything else is left to the drafter.
 *
 * The question is found in what she pasted by the words it shares with the question the paste was
 * read as, so it is her own sentence and never one put together from the reading.
 */
export function theLeadsOwnQuestionIfAddressedToThem(
  pasted: string | null | undefined,
  readAs: string | null | undefined,
  ctx: { name?: string | null; privateWords?: (string | null | undefined)[] },
): string | null {
  const wanted = contentWords(readAs);
  if (!wanted.length) return null;
  const segments = [...(pasted ?? '').matchAll(/[^.!?\n]*\?/g)].map((m) => m[0].replace(/^[\s\-\u2022*"\u201C\u2018']+/, '').replace(/["\u201D\u2019']+$/, '').trim());
  let best: { text: string; score: number } | null = null;
  for (const seg of segments) {
    const words = contentWords(seg);
    if (!words.length) continue;
    const shared = wanted.filter((w) => words.some((x) => x === w || (x.length > 4 && w.length > 4 && x.slice(0, 5) === w.slice(0, 5)))).length;
    const score = shared / wanted.length;
    if (score >= 0.6 && (!best || score > best.score)) best = { text: seg, score };
  }
  if (!best) return null;
  const candidate = plainQuestionFrom(best.text, ctx.name);
  if (!candidate || STARTS_WITH_AN_INSTRUCTION.test(candidate) || !A_DIRECT_QUESTION.test(candidate)) return null;
  return whyTheDraftDoesNotHold(candidate, { leadQuestion: candidate, name: ctx.name, privateWords: ctx.privateWords }) === null ? candidate : null;
}

/** The draft where it holds, and the lead's own question made a sentence where it does not. */
export function theExactQuestion(
  draft: string | null | undefined,
  ctx: { leadQuestion: string; name?: string | null; privateWords?: (string | null | undefined)[] },
): { exactQuestion: string; fromTheDraft: boolean } {
  const why = whyTheDraftDoesNotHold(draft, ctx);
  if (!why) return { exactQuestion: squash(draft), fromTheDraft: true };
  return { exactQuestion: plainQuestionFrom(ctx.leadQuestion, ctx.name), fromTheDraft: false };
}

/*
 * ------------------------------------------------------------------------------------------------
 * IN THE PERSON'S OWN SESSION.
 * ------------------------------------------------------------------------------------------------
 */

const forMatching = (t: string | null | undefined): string => wordsOf(t).join(' ');

/** Whether this text asks the confirmed question word for word. Case and punctuation aside. */
export function asksItWordForWord(text: string | null | undefined, exactQuestion: string): boolean {
  const q = forMatching(exactQuestion);
  return !!q && ` ${forMatching(text)} `.includes(` ${q} `);
}

/** Whether any earlier turn of this check-in already asked it, so it is never asked twice. */
export const alreadyAsked = (earlierTurns: (string | null | undefined)[], exactQuestion: string): boolean =>
  (earlierTurns ?? []).some((t) => asksItWordForWord(t, exactQuestion));

/*
 * THE MODEL SAYS WHICH CONFIRMED QUESTION IT IS ASKING, AND THE PRODUCT WRITES ITS WORDS (the 21 December demo run, F5.D4). The set-up page
 * promises the lead that a confirmed question is asked word for word. Which question a sentence asks was once decided by the words it shared
 * with a confirmed one, so Ngozi's request for her records, sharing "bill" and "watchlist" with her daily question, was swapped for it. Now each
 * confirmed question is handed to the model with its number, and the model writes that number's mark straight after the sentence that asks it,
 * or no mark. The product puts the confirmed words in place of that sentence, as it writes dates and figures and the model the wording around
 * them. A mark is the model's word that it asked it; a sentence without one is the model's own.
 */
export const aQuestionsMark = (n: number): string => `[[QUESTION ${n}]]`;
const A_QUESTIONS_MARK = /\[\[\s*QUESTION\s+(\d+)\s*\]\]/gi;

export function theLeadsQuestionsWhereMarked(reply: string, questions: string[]): string {
  if (!/\[\[\s*QUESTION\s+\d+\s*\]\]/i.test(String(reply ?? ''))) return reply;
  return String(reply ?? '').replace(A_QUESTIONS_MARK, '\u0000$1\u0000').split('\u0000').reduce((out, part, i) => {
    if (i % 2 === 0) return out + part;
    const q = (questions[Number(part) - 1] ?? '').trim();
    if (!q) return out;
    /* The question sentence just before the mark is the one it stands for; with none there, the confirmed words go where the mark is. */
    const asked = out.match(/[^.!?\n]*\?\s*$/);
    const before = asked ? out.slice(0, out.length - asked[0].length) : out.replace(/\s*$/, '');
    return `${before}${before && !/\s$/.test(before) ? ' ' : ''}${q}`;
  }, '').replace(/[ \t]{2,}/g, ' ').trim();
}

/**
 * A question whose words the lead changed somewhere other than its own card - the Context page, or
 * "reword that one" in the chat. It goes back to waiting, with their new words made a sentence as
 * the proposal, because a yes to the old sentence is not a yes to the new one.
 */
export const aQuestionReworded = (text: string): { exactQuestion: string | null; questionConfirmedAt: null } => ({
  exactQuestion: plainQuestionFrom(text) || null,
  questionConfirmedAt: null,
});

/** One question as the lead's card shows it. */
export interface AQuestionForAPerson {
  id: string;
  participantId: string | null;
  who: string;
  /** The sentence Groundwork will ask, word for word. */
  exactQuestion: string;
  /** "Your assistant will ask Ngozi "…"", the line the card leads with. */
  says: string;
  status: 'waiting' | 'confirmed';
  confirmedAt: string | null;
  /** True for a line kept before 28 September, which had no exact sentence until now. */
  writtenBeforeConfirming: boolean;
  /** The sentence to show under it where it was written before, or an admin confirmed it in the
   *  lead's place (decision 63), or both, one under the other; null when neither applies. */
  note: string | null;
  /** DECISION 63: set only when an admin confirmed or declined this in the lead's place, because the
   *  lead had left the organisation - the plain sentence naming them. Null when the lead did it. */
  confirmedByAdminNote: string | null;
}

/**
 * EACH QUESTION ONCE, WITH WHO IT GOES TO (the 19 December demo run, issue 14). A question set up for everyone is kept as one row on the
 * check-in (no person, `saidAs` "everyone") and handed to each person as their own row (handTheWaitingQuestionsTo), so every list read
 * it twice, once for "somebody" and once for each person by name. The row on the check-in is that question; each person's copy of it is
 * the same question, so it is listed once, as for everyone in it. A row still waiting for somebody named who is not on it yet reads
 * their name as given. Every list of the questions reads it here.
 */
export function eachQuestionOnce<L extends { aboutParticipantId?: string | null; saidAs?: string | null; exactQuestion?: string | null }>(
  lines: L[],
  nameOf: (participantId: string) => string | null,
  /** Who "everyone in it" is, by name, where the caller knows: the setup panel named Tunde and People and setup said "everyone in it" (recording 19, F1). */
  everyone = 'everyone in it',
): { line: L; who: string }[] {
  const key = (q?: string | null) => squash(q).toLowerCase();
  const forEveryone = (l: L) => !l.aboutParticipantId && THE_WHOLE_TEAM.test(squash(l.saidAs));
  const asked = new Set(lines.filter(forEveryone).map((l) => key(l.exactQuestion)));
  return lines
    .filter((l) => !(l.aboutParticipantId && asked.has(key(l.exactQuestion))))
    .map((l) => ({ line: l, who: l.aboutParticipantId ? nameOf(l.aboutParticipantId) ?? 'somebody' : forEveryone(l) ? everyone : squash(l.saidAs) || 'somebody' }));
}

/** The card for one stored line. An older line with no sentence is shown its words made a sentence. */
export function aQuestionAsTheLeadReadsIt(
  line: { id: string; text: string; aboutParticipantId?: string | null; exactQuestion?: string | null; questionConfirmedAt?: Date | string | null; confirmedByAdminNote?: string | null },
  who: string,
): AQuestionForAPerson {
  const stored = (line.exactQuestion ?? '').trim();
  const exactQuestion = stored || plainQuestionFrom(line.text, who);
  const confirmed = !!(stored && line.questionConfirmedAt);
  const confirmedByAdminNote = (line.confirmedByAdminNote ?? '').trim() || null;
  const writtenBeforeNote = stored ? null : WRITTEN_BEFORE_YOU_CONFIRMED_EACH_ONE;
  return {
    id: line.id,
    participantId: line.aboutParticipantId ?? null,
    who,
    exactQuestion,
    says: whatTheAssistantWillAsk(who, exactQuestion),
    status: confirmed ? 'confirmed' : 'waiting',
    confirmedAt: confirmed ? new Date(line.questionConfirmedAt as any).toISOString() : null,
    writtenBeforeConfirming: !stored,
    note: [writtenBeforeNote, confirmedByAdminNote].filter(Boolean).join(' ') || null,
    confirmedByAdminNote,
  };
}

/**
 * THE QUESTIONS A CHECK-IN ASKS WORD FOR WORD, ONE CARD EACH, AS ITS PEOPLE AND SETUP PAGE LISTS THEM. Decision 34.
 *
 * Waiting ones first: those are what the lead has to do something about. A line kept before 28 September has no sentence, so it is shown
 * its own words made one, marked as written before, and, like every waiting one, is read into nobody's session until the lead confirms it.
 * Retired and left-out ones are not listed. The one list: the page, the set-up by talking and what Ask reads all read it here (the 21
 * December demo run, F2.9: Ask told Patience it could not find the questions the page showed her). Only ever read for the lead or an admin
 * in their organisation; every caller checks that first.
 */
export async function theQuestionsItAsks(prisma: any, groundId: string): Promise<AQuestionForAPerson[]> {
  const [lines, people] = await Promise.all([
    Promise.resolve(prisma.groundContextItem?.findMany?.({
      where: { groundId, kind: 'QUESTION_FOR_PERSON', closedAt: null },
      select: { id: true, text: true, aboutParticipantId: true, saidAs: true, exactQuestion: true, questionConfirmedAt: true, confirmedByAdminNote: true },
      orderBy: { createdAt: 'asc' },
    }) ?? []).catch(() => [] as any[]),
    Promise.resolve(prisma.groundParticipant?.findMany?.({
      where: { groundId },
      select: { id: true, email: true, nameGiven: true, managingOnly: true, leftAt: true, user: { select: { firstName: true, lastName: true } } },
    }) ?? []).catch(() => [] as any[]),
  ]);
  /* Everyone it asks, by name: those who answer it, never whoever only runs it. */
  const answering = ((people ?? []) as any[]).filter((p) => !p.managingOnly && !p.leftAt).map((p) => theNameWeUseFor(p as any)).filter(Boolean) as string[];
  const nameOf = (pid: string) => {
    const p = ((people ?? []) as any[]).find((x) => x.id === pid);
    return p ? theNameWeUseFor(p as any) : null;
  };
  const cards = eachQuestionOnce(((lines ?? []) as any[]).filter((l) => (l.text ?? '').trim()), nameOf, answering.length ? andList(answering) : undefined).map(({ line, who }) => aQuestionAsTheLeadReadsIt(line, who));
  return [...cards.filter((c) => c.status === 'waiting'), ...cards.filter((c) => c.status === 'confirmed')];
}

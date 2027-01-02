/**
 * WHAT SOMEBODY SAID THEY WOULD DO, WRITTEN DOWN AS A ROW.
 *
 * `GroundCommitment` carries a `source` field whose own comment reads "PASTE, CHECK_IN, LEAD". Only
 * PASTE was ever written. So a lead who pasted a quarter in got a list of actions, and six live
 * check-ins produced none - the one place people actually promise things was the one place the
 * product did not write them down.
 *
 * Measured on the consultant run, 24 September 2026: twelve completed check-ins across three months,
 * a man who said he would arrange meetings with the ministry's technical team in fortnight one and
 * said it again in every fortnight after, and `GroundCommitment` held ZERO rows for that ground. The
 * conversation still caught him - it quoted his own sentence back at him from the transcript - but
 * nothing could be listed, counted, carried, or put in the report, because a promise was not a thing.
 *
 * THE READ SIDE ALREADY EXISTED. `conversation.service` fetches this person's UNKNOWN commitments
 * every session and builds a prompt block from them (`whatTheySaidTheyWouldDo`). It was reading a
 * table nothing wrote. This is the other half.
 *
 * WHAT IT WILL NOT DO. It does not decide anything was done or not done: status stays UNKNOWN, and
 * only a person moves it, which is the rule the paste writer already holds. It does not parse a date
 * - "next week" is stored as "next week", because a machine turning that into a Tuesday and then
 * holding somebody to the Tuesday is the failure this product exists to avoid. And it writes only
 * what THEY said they would do, never what the lead said they should, which is what `explicit` means.
 *
 * SAYING IT AGAIN IS NOT A SECOND COMMITMENT. A restatement lands on the row that is already there,
 * in `saidAgainIn`. That is what makes "the same commitment has been open since fortnight one and
 * was restated in four sessions" a fact on the record rather than a feeling the lead has.
 */

export interface ACommitmentTheyMade {
  /** Their action, in their own words, short. */
  action: string;
  /** The promise on record this is, said again in the same or other words, as the reading names it (retest 46, D-03-R46-01). */
  sameAs?: string | null;
  /** The same promise as a clear action: what, to whom, with "her", "that" and "then" said as what they meant (fix plan, pattern 5). */
  clear?: string | null;
  /** What it is for, only where they said so. */
  outcome?: string | null;
  /** The timing in their own words. Never parsed. */
  when?: string | null;
  /** The moment of the message they said it in (the-assessment.ts, whenItWasSaid): the row is dated by it. */
  saidAt?: string | null;
}

export const READ_WHAT_THEY_PROMISED = [
  'You are given one person\'s own words from one check-in. Pull out every promise THIS PERSON made: what they said they would do, or would have done, by a time they gave.',
  '',
  'Each of their answers comes after the question Groundwork asked, so you can tell who "her", "them", "that" and "then" are.',
  '',
  'TAKE:',
  '  - an action they said they will take ("I will call her on Friday", "I am going to write to the Permanent Secretary").',
  '  - an action they are in the middle of, only where they said when it will be finished ("I am drafting the costs claim and will send it on Thursday").',
  '  - a result in their own part of the work that they say will be true by a day, however the sentence is built and whatever its tone. A buyer who says "the rest of the cement will be on site by Tuesday", or a planner who says "the roster is out by the 3rd", is promising it: getting it there is their job, and they answered for the day. Read whose job it is from what they do and what they were asked, not from who the sentence names. A confident or casual tone ("no problem", "easy") does not make it less of a promise.',
  '',
  'LEAVE:',
  '  - anything already done. That is a report, not a commitment.',
  '  - work in progress with no finish ("I am drafting the costs claim"), a hedge ("I would have to check that", "I was planning to", "maybe"), and a promise they say they missed ("I forgot to call Upper Hill"): none of these is a new promise.',
  '  - a few words that are not an action ("Today. I promise.", "Ask Grace today." where they had already said what to ask her).',
  '  - anything somebody else is to do, including what they are waiting for and do not answer for. Read who will do it, however it is said: "Cement legal will come" is the lawyers\' to do, and "Draft for you to sign this week", said to the person who runs the check-in, is theirs to sign. Neither is this person\'s promise. Where the result is their own work that others help with, and they give the day, it is theirs.',
  '  - anything the interviewer suggested that they did not take up in their own words.',
  '  - wishes and hopes with no action in them ("it would be good if the ministry moved faster").',
  '  - what they already keep doing or do as part of the job, with nothing new to do ("I keep calling and texting them", "I am following up", "I will keep pushing", "conducting interviews", "general maintenance").',
  '  - a promise to come back later with the answer ("I would have to get back to you", "I will come back to you on that"), and an aim or an outcome with no action of their own in it ("have a clear path for all of them").',
  '',
  'RULES:',
  '  - `action` is their words, trimmed to the action itself, at most twenty words. Never your paraphrase of what they ought to do.',
  '  - Keep their punctuation and their quotation marks exactly as they typed them. Never add marks, never take theirs away, and never change double marks to single ones or single to double.',
  '  - `when` is the timing exactly as they said it: "next week", "by Friday", "before the end of the month". Leave it out if they gave none. NEVER convert it to a date.',
  '  - `outcome` only where they said what it is for. Leave it out otherwise.',
  '  - `clear` is the same promise as one short, plain action a colleague could read on its own. It begins with the verb, never with who will do it: the verb, the thing, the person or customer by name, and the time if they gave one ("Confirm the delivery time with Mrs Achola on Friday"). Put the names and things in place of "her", "them", "it", "that" and "then", from the question and their answers. Never add anything they did not say.',
  '  - Two sentences about the same action are ONE item.',
  '  - An empty list is the right answer for a session where somebody committed to nothing.',
].join('\n');

/* The schema this read had of its own is gone: the rules above are now part of the conversation's assessment (the-assessment.ts), which reads every promise once. */

/**
 * A DECISION ABOUT A PERSON IS NOT A COMMITMENT, AND MUST NOT BECOME A ROW.
 *
 * Caught on the second run of the consultant scenario, 24 September 2026, in the first hour this
 * writer existed. The chief executive said in her own private check-in: "I need to decide if I'm
 * going to replace him." True, hers, and exactly the kind of sentence a person says out loud to a
 * machine they trust. It came back as a commitment row on the check-in, with a status somebody was
 * expected to move, sitting in a list called what people said they would do.
 *
 * It is the rule `addContextLine` already holds - a line ABOUT somebody is refused rather than
 * accepted and hidden - and it applies here for the same reason. Whether somebody keeps their job
 * is not an action item, and a product that files it as one has started keeping a list of people
 * to be dealt with. The thought stays in her own words in her own session, where she said it.
 */
const ABOUT_WHETHER_SOMEBODY_STAYS =
  /\b(replace|replacing|let (him|her|them|someone|somebody) go|fire|firing|sack|sacking|terminate|terminating|remove (him|her|them)|off-?board|offboard|end (his|her|their) (contract|engagement)|renew (his|her|their) contract|put (him|her|them) on)\b/i;

/** Short enough to be one action, long enough to be one, and not about a person. */
export function worthWritingDown(c: ACommitmentTheyMade): boolean {
  const text = (c?.action ?? '').trim();
  if (text.length < 8) return false;
  if (text.split(/\s+/).length > 30) return false;
  if (ABOUT_WHETHER_SOMEBODY_STAYS.test(text)) return false;
  /* A decision to decide is not an action either. It is the same week, restated as a task. */
  if (/^i (need to|have to|must|should) (decide|think about|work out|consider)\b/i.test(text)) return false;
  /* A hedge, a miss reported, or work in progress with no finish is not a new promise (fix plan, pattern 5; quarter test). */
  if (/^(?:i\s+)?(?:would have to|was planning to|might|may|maybe|could|forgot|i forgot)\b/i.test(text) || /\bforgot (?:my|the|to)\b/i.test(text)) return false;
  if (/^i\s+am\s+\w+ing\b/i.test(text) && !c.when) return false;
  /* Whether it is an action at all is the read's to decide, by what they meant and in any language (READ_WHAT_THEY_PROMISED: "a few words that are not an action"). A list of English verbs here threw away "Nitampigia Mama Pima kesho" and "take the three approved forms to the head office" (eval:record, 18 December 2026). */
  return true;
}

export const HOW_MANY_FROM_ONE_SESSION = 6;

/** The rows to write, deduped inside the session and capped, in the order they said them. */
export function theOnesToKeep(commitments: ACommitmentTheyMade[], maker?: string | null): ACommitmentTheyMade[] {
  const kept: ACommitmentTheyMade[] = [];
  for (const c of commitments ?? []) {
    if (!worthWritingDown(c)) continue;
    const key = (c.action ?? '').toLowerCase().replace(/[^a-z0-9 ]/g, '').trim();
    if (kept.some((k) => (k.action ?? '').toLowerCase().replace(/[^a-z0-9 ]/g, '').trim() === key)) continue;
    /* The places are for new promises: one on record said again is that promise, not a new one, so it takes none (retest 48, D-03-R47-02:
       six old promises said again left the spare tap, the gutter check and the spare float unwritten). */
    if (!c.sameAs && kept.filter((k) => !k.sameAs).length >= HOW_MANY_FROM_ONE_SESSION) continue;
    kept.push({ action: c.action.trim(), clear: aClearAction(c.clear, maker), outcome: c.outcome?.trim() || null, when: c.when?.trim() || null, saidAt: c.saidAt ?? null, sameAs: c.sameAs ?? null });
  }
  return kept;
}

/**
 * HOW LONG A COMMITMENT HAS BEEN OPEN, IN SESSIONS THEY WERE IN.
 *
 * Not weeks. Somebody who has had two check-ins since they said it has had two chances to move it,
 * whatever the calendar says, and that is the number the lead can fairly ask about.
 */
export function openSince(
  c: { statedInSession: number; saidAgainIn: number[] },
  sessionNow: number,
): { sessionsOpen: number; restated: number; say: string } {
  const sessionsOpen = Math.max(0, sessionNow - c.statedInSession);
  const restated = (c.saidAgainIn ?? []).length;
  if (sessionsOpen === 0) return { sessionsOpen, restated, say: 'said this session' };
  const sessions = `${sessionsOpen} ${sessionsOpen === 1 ? 'session' : 'sessions'}`;
  if (restated === 0) return { sessionsOpen, restated, say: `open ${sessions}, not mentioned again` };
  return { sessionsOpen, restated, say: `open ${sessions}, said again in ${restated} of them` };
}

/**
 * A promise's action without the one who made it in front: "call the school" for "Musa Kiprono will call the school", so a sentence that has named
 * them does not name them again ("Musa Kiprono said they would musa Kiprono will call the school", 2 January 2027). Null where their name is
 * the subject in any other way ("Musa circulates the minutes"), which cannot follow "would".
 */
export function withoutItsMaker(action: string, maker: string | null | undefined): string | null {
  const t = action.trim();
  const name = String(maker ?? '').trim();
  const inFront = [name, name.split(/\s+/)[0]].find((n) => n && t.toLowerCase().startsWith(`${n.toLowerCase()} `));
  if (!inFront) return t;
  const rest = t.slice(inFront.length).trim();
  const verb = rest.replace(/^(?:will|would|is going to|has to|needs to|is to|must|to)\s+/i, '');
  return verb === rest ? null : verb;
}

/** The clear action the model gave, kept only when it reads as one: a verb first, at most twenty-five words, no "her", "them" or "that" left with nothing named. */
export function aClearAction(clear: string | null | undefined, maker?: string | null): string | null {
  const t = withoutItsMaker(String(clear ?? '').replace(/\s+/g, ' ').trim().replace(/[.!]+$/, ''), maker) ?? '';
  if (t.length < 6 || t.split(' ').length > 25) return null;
  if (/^(?:i|we)\b/i.test(t)) return null;
  if (/\b(?:with|to|for|on|call|ask|tell|email|confirm)\s+(?:her|him|them|it|that)\b/i.test(t) && !/\b[A-Z][a-z]+/.test(t.slice(1))) return null;
  return t.charAt(0).toUpperCase() + t.slice(1);
}

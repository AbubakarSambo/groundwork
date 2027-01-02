import { RoleFunction, UniversalMode, MIN_COACHING_CONFIDENCE } from './role-maps';

/**
 * THE ROLE COMES FROM THE PERSON (Halden round 3, group 13, R100).
 *
 * A person's function used to be scored from their account against ten keyword lists, with the title as a weaker prior read by another
 * list. Halden's liaison officers, who write to ministries and attend hearings, came out as FINANCE and ENGINEERING from the words their
 * accounts happened to share with those lists, and none was ever asked, because a confirmation was asked only below a confidence of 0.5.
 *
 * Now the role the library reads is the role as described (the lead's words, the person's own title, and what they said they are
 * responsible for), which was already right for everybody. The model maps that described role onto the library's functions
 * (a-job-is-read-from-what-they-do.ts), and it is confirmed once, in one line, in the person's own check-in. The keyword lists, the title
 * matcher and the 0.5 threshold for asking are gone. The universal modes below are a different thing: the shape of an account, read for
 * everybody whatever their job, and they never decide a role.
 */

/** Universal modes read from the shape of an account, independent of function. */
export function detectUniversalModes(texts: string[]): UniversalMode[] {
  const corpus = texts.join(' \n ').toLowerCase();
  const modes: UniversalMode[] = [];
  // Vagueness: quantities and generalities with no nameable specifics.
  const vagueHits = (corpus.match(/\b(several|a few|some|multiple|various|a lot of|lots of|going well|on track|good progress)\b/g) ?? []).length;
  const namedHits = (corpus.match(/\b[A-Z][a-z]{2,}\b/g) ?? []).length;
  if (vagueHits >= 3 && namedHits < vagueHits) modes.push(UniversalMode.VAGUENESS);
  if (/\b(still gathering|still exploring|not decided|too early to tell|waiting to see)\b/.test(corpus)) {
    modes.push(UniversalMode.NON_COMMITMENT);
  }
  if (/\b(working on|looking at|continuing with)\b/.test(corpus) && !/\b(shipped|delivered|live|done|signed)\b/.test(corpus)) {
    modes.push(UniversalMode.ILLEGIBILITY);
  }
  if (/\b(no issues|nothing to report|all quiet|no drama)\b/.test(corpus)) {
    modes.push(UniversalMode.INVISIBILITY);
  }
  if (/\b(went quiet|no response|heard nothing|never replied)\b/.test(corpus) && !/\b(followed up|chased|tried again|another route)\b/.test(corpus)) {
    modes.push(UniversalMode.UNDER_PERSISTENCE);
  }
  return modes;
}

/*
 * SOMEBODY WHO RUNS THEIR OWN BUSINESS HAS NO OFFICE FUNCTION. Run 10, 21 Sep 2026, read off the
 * individual reports: a poultry farmer was coached as a software engineer ("This is session 3 of
 * engineering work"), a motorbike courier as project management, a cold-store owner as a founder or
 * CEO, a rice miller as sales and expansion. The maps below describe functions inside an
 * organisation - what on track means for a salesperson, an engineer, a finance lead. A farmer, a
 * trader, a driver, a miller or a borrower is not any of those, whatever words their account
 * happens to share with the signal lists. Their role, as they gave it, says so; the read stops there.
 *
 * Since Halden round 3 (group 13) the role reader leaves them with no function too (a-job-is-read-from-what-they-do.ts). This stays for
 * the coaching note only, which says nothing about a role map for them rather than "not read yet" (reports/what-to-work-on-next.ts).
 */
const RUNS_THEIR_OWN_BUSINESS =
  /\b(farmer|farm|poultry|birds?|eggs?|layers?|tractor|plough|harvest|hectares?|acres?|maize|paddy|rice mill|miller|destoner|parboil|cold ?store|cold ?chain|motor ?bike|okada|rider|courier|deliver(?:y|ies) business|trader|market woman|market stall|shop ?keeper|kiosk|agro-?dealer|aggregator|borrower|(?:took|taking|got|on|with) a loan|smallholder|agribusiness owner|owner[- ]operator|sole trader|my (?:own )?(?:business|mill|shop|farm|store)|runs? (?:a|my|her|his) (?:own )?(?:business|shop|farm|mill))\b/i;

export function runsTheirOwnBusiness(roleAsDescribed: string | null | undefined): boolean {
  return RUNS_THEIR_OWN_BUSINESS.test(roleAsDescribed ?? '');
}

export interface DetectionResult {
  fn: RoleFunction | null;
  confidence: number;
  /** Why this landed where it did. Kept so a low confidence is explainable, not mysterious. */
  basis: string;
}

/** The plain, everyday name for a function. */
function plainFunctionName(fn: RoleFunction): string {
  return fn.toLowerCase().replace(/_/g, ' ');
}

/**
 * CONFIRMED ONCE, IN THEIR OWN CHECK-IN (decision 57, item 5; Halden round 3, group 13). Whenever there is a read and nobody has confirmed
 * or corrected it, however sure the read is: a read the person never saw was how four liaison officers were coached as finance and
 * engineering all quarter. A title the check-in's kind of work agrees with counts as confirmed (Hafsah, 16 October 2026), so it is not asked.
 */
export function needsRoleConfirmation(
  detection: Pick<DetectionResult, 'fn'>,
  confirmedAt: Date | null | undefined,
  kindOfWork?: string | null,
): boolean {
  if (!detection.fn || confirmedAt) return false;
  return !theKindOfWorkAgrees(detection.fn, kindOfWork);
}

/**
 * ONCE CONFIRMED, IT STANDS (decision 57, item 5). The other half of needsRoleConfirmation.
 *
 * A guess below the threshold is asked about before it is used. A guess the person or their lead has
 * confirmed (or corrected) is no longer a guess, so the coach may read their work against that
 * function's own behaviours. Without this the confirmation was asked, stamped and then ignored: a
 * sales executive who said "yes, my work is sales" stayed at 0.4 and was read against the floor for
 * every session after, so the sales coaching never fired for the person it was written for
 * (production check-in, 15 October 2026: a sale given up on before the approved discount was offered).
 */
export function aFunctionThatMayBeUsed(
  detection: Pick<DetectionResult, 'fn' | 'confidence'>,
  confirmedAt: Date | null | undefined,
): boolean {
  if (!detection.fn) return false;
  return (detection.confidence ?? 0) >= MIN_COACHING_CONFIDENCE || !!confirmedAt;
}

/**
 * THE STATED ROLE, THE SAME FOR EVERY READ (production check-in, 15 October 2026).
 *
 * The read after a check-in used the lead's description AND the person's own job title. The read
 * at the first open and on every turn used the lead's description only. Most people's role lives in
 * their own job title (a person's own statement of their role is written there, never to the lead's
 * description - see ParticipantsService.updateRole and extractRoleConfirmation), so
 * for them the turn-by-turn read had no role at all: no role-tuned question and no role confirmation
 * in their first check-in, however plainly their title said what they do. One way of putting the two
 * together, used by all three reads.
 */
/**
 * THE FUNCTION A CHECK-IN'S KIND OF WORK IS ABOUT, where it plainly is one (see board/the-kind-of-work.ts). Only
 * the kinds whose work is one function: a law firm matter, a government programme or a founder's own
 * check-in is not one office function, so it agrees with no title.
 */
export const THE_FUNCTION_OF_A_KIND_OF_WORK: Record<string, RoleFunction> = {
  'sales team': RoleFunction.SALES,
  'sales org': RoleFunction.SALES,
  'engineering release': RoleFunction.ENGINEERING,
  'support desk': RoleFunction.SUPPORT,
  'distribution operations': RoleFunction.OPS,
};

/**
 * A TITLE THAT AGREES WITH THE CHECK-IN'S KIND OF WORK COUNTS AS CONFIRMED (Hafsah, 16 October 2026).
 *
 * "Sales executive" in a sales check-in is two people saying the same thing: the person, in their own
 * title, and the lead, in what the check-in is about. Waiting for a third yes kept the sales coaching
 * from a sales executive who gave up on a sale before the approved discount was offered. The person can
 * still correct it, by the same route as before (PATCH /participants/:id).
 */
export function theKindOfWorkAgrees(fn: RoleFunction | string | null | undefined, kindOfWork: string | null | undefined): boolean {
  if (!fn || !kindOfWork) return false;
  return THE_FUNCTION_OF_A_KIND_OF_WORK[kindOfWork.trim().toLowerCase()] === fn;
}

export function theStatedRole(roleAsDescribed: string | null | undefined, jobTitle: string | null | undefined): string | null {
  return [roleAsDescribed, jobTitle].map((s) => (s ?? '').trim()).filter(Boolean).join('. ') || null;
}

/**
 * THE WORK, SAID THE WAY A PERSON WOULD SAY IT. "Most of your work is people" and "most of your work is general" are not English, and
 * "ops" or "CEO" is a label, not a description of anybody's day.
 */
const THE_WORK_IN_PLAIN_WORDS: Record<RoleFunction, string> = {
  [RoleFunction.SALES]: 'selling',
  [RoleFunction.PRODUCT]: 'deciding what the product should do',
  [RoleFunction.ENGINEERING]: 'building and fixing the technical side',
  [RoleFunction.OPS]: 'keeping the day-to-day work running',
  [RoleFunction.PROJECT_MANAGEMENT]: 'running projects',
  [RoleFunction.MANAGEMENT]: 'managing a team',
  [RoleFunction.CEO]: 'running the whole organisation',
  [RoleFunction.MARKETING]: 'marketing',
  [RoleFunction.FINANCE]: 'money and accounts',
  [RoleFunction.SUPPORT]: 'helping customers with their problems',
  [RoleFunction.GOVERNMENT_LIAISON]: 'working with government offices',
};

/**
 * The plain-words question a person is asked, once, in their own check-in, to confirm a read of their function (decision 57, item 5).
 * The lead may instead confirm it for them on the Context page.
 *
 * IT PASSES THE HOUSE'S OWN GUARDS (N-ROLE-ASKED, 3 December 2026). Decision 57's example, "It sounds like most of your work is sales.
 * Is that right, or would you describe it differently?", broke two of them for every role: "it sounds like" is a phrase we do not use,
 * and two questions joined by "or" are cut to the first. So the question as offered never reached anybody whole. It is now one
 * question, then a plain invitation to say it their own way, the same shape as the voice-note check ("Is that right? Reply here and
 * tell me, or tell me what you meant."). the-role-question-passes-our-own-guards.spec.ts holds every role to that.
 */
export function roleConfirmationQuestion(fn: RoleFunction): string {
  return `From what you have told me, most of your work is ${THE_WORK_IN_PLAIN_WORDS[fn] ?? plainFunctionName(fn)}. Is that right? If not, tell me in your own words what you do.`;
}

/**
 * The same question where the one call hears the check-in, asked plainly and with no guess in it. In the 54 chats of 2 January 2027 people were told
 * that most of their work is "keeping the day-to-day work running", and they put it right with their job title. The answer is read the same way.
 */
export const WHAT_IS_YOUR_JOB = 'What is your job here, in your own words?';

/*
 * ASKED ONCE, NOT EVERY CHECK-IN (decision 57, item 5, tightened 30 September 2026; N-ROLE-ASKED, 3 December 2026).
 *
 * Nothing recorded the person's answer, so a low-confidence, unconfirmed role was put to them again in every check-in until it was
 * confirmed. The turn that asks is now marked as it is saved, from the model's own mark (ConversationTurn.askedTheRole; see
 * ASKED_THE_ROLE_MARKER in conversation/prompt-library.ts), and a marked turn means it is never asked again (Msingi R5-12). It
 * used to be a stamp in `askedFor` ('role-confirm-asked'), found by the question's exact words and written only after the check-in
 * closed and only when the turn had no other stamp; the migration a_turn_says_it_asked_the_role moved those stamps to the column.
 */

/**
 * READING WHAT THEY SAID BACK (decision 57, item 5). Code checks the result: the model classifies
 * the reply as a plain confirmation, a correction (with their own words for the corrected role), or
 * neither - never a role name it invents on its own reading of unrelated text.
 */
export const ROLE_CONFIRMATION_READ_PROMPT = `You are reading how somebody answered a plain, single question about their own role at work. The question they were asked and their reply follow.

Decide only one of these:
- "confirmed": they agreed - "yes", "that's right", "pretty much", or anything else that agrees with no different description of their role.
- "corrected": they described their role differently from how it was put to them. Give their own words for what they said their role is, as close to verbatim as you can, never invented, expanded, or guessed beyond what they actually said.
- "unclear": anything else - they did not really answer, changed the subject, asked a question back, or you cannot tell which of the above it is.

Never invent a role they did not say. "unclear" is a correct and common answer - it is not a failure to give it.`;

export const ROLE_CONFIRMATION_READ_SCHEMA = {
  name: 'role_confirmation_read',
  description: 'Says whether the person confirmed or corrected a plain question about their own role. Judge it from their reply alone.',
  input_schema: {
    type: 'object',
    properties: {
      verdict: { type: 'string', enum: ['confirmed', 'corrected', 'unclear'] },
      correctedRole: { type: 'string', description: 'Their own words for their role. Only when verdict is "corrected".' },
    },
    required: ['verdict'],
  },
} as const;

export type ARoleConfirmationVerdict = { verdict: 'confirmed' } | { verdict: 'corrected'; correctedRole: string } | { verdict: 'unclear' };

/** Turns the model's raw answer into one of the three outcomes, never trusting a "corrected" with nothing said. */
export function theRoleConfirmationVerdict(said: { verdict?: string; correctedRole?: string } | null | undefined): ARoleConfirmationVerdict {
  if (said?.verdict === 'confirmed') return { verdict: 'confirmed' };
  if (said?.verdict === 'corrected' && said.correctedRole?.trim()) return { verdict: 'corrected', correctedRole: said.correctedRole.trim() };
  return { verdict: 'unclear' };
}

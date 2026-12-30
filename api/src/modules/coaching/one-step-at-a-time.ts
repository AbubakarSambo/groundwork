/**
 * ONE STEP AT A TIME, AND ONLY WHEN THE RECORD EARNED IT. (G42)
 *
 * The coaching tables have been in the database since the migration that added
 * them and nothing has ever written a row. Deliberate at the time - schema before
 * behaviour - but it means every wall test written for coaching proves the absence
 * of a leak in a feature that has never produced a single row.
 *
 * This is the state machine. It is pure: it takes what the last session showed
 * and returns the one step to offer next, so it can be tested against a run of
 * sessions rather than against a mock of a service.
 *
 * THE THREE RULES THAT MAKE THIS COACHING RATHER THAN NAGGING.
 *
 *   ONE STEP. Never a list. A list is a performance review with bullet points, and
 *   somebody handed five things does none of them.
 *
 *   THE STEP IS SOMETHING TO DO, in this person's own function, this week, and
 *   small enough to actually happen. "Get to the person with budget and authority"
 *   is a step. "Be more commercially assertive" is a verdict wearing a step's
 *   clothes.
 *
 *   TWO MISSES AND IT CHANGES, rather than repeating. A step not managed twice is
 *   information about the STEP - too big, wrong moment, or not actually theirs to
 *   do - and repeating it a third time is the product blaming somebody for its own
 *   bad guess.
 *
 * AND THE ONE IT MUST NEVER DO. Nothing here ever accumulates into a judgement.
 * The history exists so the coach can shrink a step, not so anybody can count
 * failures - which is why there is no score in this file, no streak, and no
 * function that returns how somebody is doing. See
 * coaching-can-never-justify-a-firing.spec.ts, which has been guarding a feature
 * that did not exist yet.
 */

export type StepOutcome =
  /** They did it. */
  | 'done'
  /** They did not, and said so or said nothing. */
  | 'not done'
  /** They went further than the step. */
  | 'did more'
  /** They did something else that addressed the same thing. */
  | 'sideways'
  /** They tried it and it did not help. */
  | 'did not work'
  /** Things changed, so it is not needed. */
  | 'no longer applies';

export interface StepRecord {
  step: string;
  givenAtSession: number;
  outcome: StepOutcome | null;
  /** What they said became of it, in their own words, when they said it. */
  said?: string | null;
  /** The pattern the step rests on: a library code, or the assessment's pattern key. Never its name or its instances. */
  pattern?: string | null;
  /** The check-in it was first put to them in. A step chosen after one check-in is raised in the next, and asked about after that. */
  raisedAtSession?: number | null;
  /** For a library pattern, how many periods it had been seen in when it was raised, so a later period shows whether it came back. */
  seenWhenRaised?: number | null;
}

export interface CoachingStateShape {
  currentStep: string | null;
  stepGivenAt: number | null;
  staircase: string | null;
  staircasePosition: number;
  history: StepRecord[];
}

export const EMPTY: CoachingStateShape = {
  currentStep: null,
  stepGivenAt: null,
  staircase: null,
  staircasePosition: 0,
  history: [],
};

/**
 * What the next move is.
 *
 * "wait" is a real answer and the most common one: a session with nothing new in
 * it does not get a coaching step, because a step offered on no evidence is a
 * guess the person has to carry.
 */
export type NextMove =
  | { move: 'offer'; step: string; because: string; named?: APatternNamed | null }
  | { move: 'ask about the last one'; step: string }
  | { move: 'shrink'; step: string; because: string }
  | { move: 'wait'; because: string };

/**
 * THE PATTERN A STEP RESTS ON, NAMED TO THE PERSON IT IS ABOUT (Hafsah's D4, 1 December 2026). Built only when their own check-in
 * starts, from what they alone may read (a-pattern-named-to-the-person.ts), and never stored: so it reaches no other reader.
 */
export interface APatternNamed {
  /** The plain name, what the record shows happening, never a label. */
  name: string;
  /** When it came up, as words ("on 3 September", "in the week of 1 September"). Two or more. */
  days: string[];
  /** The latest time, what happened, in the engine's own plain sentence, when there is one. */
  whatHappened: string | null;
  /** The library's question, asked first, before anything is named. */
  askFirst: string | null;
}

export interface SessionRead {
  /** The behaviour the signal read noticed, if any. */
  noticed: string | null;
  /** What it looks like going right - the destination, and the step's wording. */
  lookingLike: string | null;
  /** Why it was noticed. Without this there is no step, ever. */
  reason: string | null;
  /** The session that just completed. */
  sessionNumber: number;
  /** Whether this session had anything checkable in it at all. */
  hadSubstance: boolean;
}

/**
 * How many times a step may be offered before it changes.
 *
 * Two. The first miss is a week; the second is a pattern in the STEP.
 */
export const MISSES_BEFORE_IT_CHANGES = 2;

export function nextMove(state: CoachingStateShape, read: SessionRead): NextMove {
  // A step with no reason is an accusation, and a step on an empty session is a
  // guess. Both produce nothing, which is the correct output.
  if (!read.reason?.trim()) {
    return { move: 'wait', because: 'nothing in this check-in gave a reason to offer a step.' };
  }
  /* A step rests on something of the work: layer 3's step rests on its pattern's distinct items across the record. */
  if (!read.hadSubstance) {
    return { move: 'wait', because: 'this check-in had nothing checkable in it, so there is nothing to coach from.' };
  }

  // A step is outstanding. Ask what happened before offering anything new -
  // offering a second step while the first is unanswered is how a list forms.
  if (state.currentStep && !lastOutcome(state)) {
    return { move: 'ask about the last one', step: state.currentStep };
  }

  const missed = consecutiveMisses(state);
  if (missed >= MISSES_BEFORE_IT_CHANGES && state.currentStep) {
    return {
      move: 'shrink',
      step: state.currentStep,
      because: 'this has not happened twice, which is usually the step being too big or not actually theirs to do.',
    };
  }

  if (!read.lookingLike) {
    return { move: 'wait', because: 'there is no paired destination for what was noticed, so there is nothing to walk toward.' };
  }

  return { move: 'offer', step: read.lookingLike, because: read.reason.trim() };
}

/** The outcome of the step currently outstanding, or null if nobody has said. */
export function lastOutcome(state: CoachingStateShape): StepOutcome | null {
  const last = state.history[state.history.length - 1];
  if (!last || last.step !== state.currentStep) return null;
  return last.outcome;
}

/**
 * How many times in a row the most recent step was not managed.
 *
 * "Sideways" and "did more" both break the run, because both are somebody
 * engaging with it - and counting either as a miss would be the product marking
 * somebody down for solving the problem its own way.
 */
export function consecutiveMisses(state: CoachingStateShape): number {
  let n = 0;
  for (let i = state.history.length - 1; i >= 0; i--) {
    if (state.history[i].outcome === 'not done') n++;
    else break;
  }
  return n;
}

/**
 * The state after a step has been offered.
 *
 * The outcome starts null on purpose: nobody has answered yet, and a default of
 * anything else would put a fact in the record that nobody said.
 */
export function afterOffering(
  state: CoachingStateShape,
  step: string,
  sessionNumber: number,
  staircase?: string | null,
  pattern?: string | null,
): CoachingStateShape {
  return {
    currentStep: step,
    stepGivenAt: sessionNumber,
    staircase: staircase ?? state.staircase,
    staircasePosition: state.staircasePosition,
    history: [...state.history, { step, givenAtSession: sessionNumber, outcome: null, ...(pattern ? { pattern } : {}) }],
  };
}

/** The record of the step outstanding now, or null. */
export function theOutstandingStep(state: CoachingStateShape): StepRecord | null {
  const last = state.history[state.history.length - 1];
  return last && state.currentStep && last.step === state.currentStep && last.outcome === null ? last : null;
}

/**
 * WHETHER THE OUTSTANDING STEP IS PUT TO THEM IN THIS CHECK-IN. A step is chosen after a check-in, so it has never been said when the
 * next one starts: that check-in raises it, and only the ones after it ask what happened. Before, the next check-in asked about a step
 * nobody had said (Halden round 3: no coaching step reached anyone all quarter).
 */
export function isRaisedIn(state: CoachingStateShape, sessionNumber: number): boolean {
  const s = theOutstandingStep(state);
  return !!s && (s.raisedAtSession == null || s.raisedAtSession === sessionNumber);
}

/** Whether the outstanding step was put to them in an earlier check-in than this one, so there is something to follow up. */
export function wasRaisedBefore(state: CoachingStateShape, sessionNumber: number): boolean {
  const s = theOutstandingStep(state);
  return !!s && s.raisedAtSession != null && s.raisedAtSession < sessionNumber;
}

/** The state once the outstanding step is put to them in this check-in. */
export function afterRaising(state: CoachingStateShape, sessionNumber: number, seenWhenRaised?: number | null): CoachingStateShape {
  const s = theOutstandingStep(state);
  if (!s || s.raisedAtSession != null) return state;
  const history = [...state.history];
  history[history.length - 1] = { ...s, raisedAtSession: sessionNumber, ...(seenWhenRaised != null ? { seenWhenRaised } : {}) };
  return { ...state, history };
}

/**
 * The state after the person said what happened.
 *
 * Moving UP the staircase on 'done' and on 'did more' is the whole mechanic:
 * progress is the step getting harder, not the count getting higher. 'Sideways'
 * holds position - they addressed it, differently, and the next step should still
 * build on where they are.
 */
export function afterOutcome(state: CoachingStateShape, outcome: StepOutcome, said?: string | null): CoachingStateShape {
  const history = [...state.history];
  const last = history[history.length - 1];
  if (last && last.outcome === null) history[history.length - 1] = { ...last, outcome, ...(said ? { said } : {}) };

  const advance = outcome === 'done' || outcome === 'did more' ? 1 : 0;
  return {
    ...state,
    // A step that was managed is finished. Leaving it as current is how a person
    // gets asked about the same thing in week nine.
    currentStep: outcome === 'not done' ? state.currentStep : null,
    staircasePosition: state.staircasePosition + advance,
    history,
  };
}

/**
 * The block that reaches the model, or nothing.
 *
 * Written as instructions about HOW to raise it rather than as a script, because a
 * scripted coaching line lands as a form letter and this has to sound like the
 * rest of the conversation. And it says the thing that keeps it inside the
 * guardrail: offer it, do not require it.
 */
/**
 * A STEP NEEDS A SESSION TO BE TAKEN INTO.
 *
 * The whole difference between coaching and advice, stated at the top of this file, is the wait:
 * offer one small thing, wait, ask what happened, pick the next thing from the answer. On the last
 * check-in of a run there is no wait - nobody will ever ask how it went - and on a one-round read
 * there was never going to be a second session at all.
 *
 * So the offer is suppressed there. What is NOT suppressed is asking about a step already offered:
 * somebody who was given something to try is owed the question about it, and the final session is
 * the last chance to ask.
 */
export function isThereAnotherSession(input: { sessionNumber: number; totalSessions?: number | null }): boolean {
  const total = input.totalSessions && input.totalSessions > 0 ? input.totalSessions : 1;
  return input.sessionNumber < total;
}

export function coachingBlockFor(move: NextMove, run?: { sessionNumber: number; totalSessions?: number | null }): string | null {
  /**
   * 'offer' is the only move that assumes a next session. 'ask about the last one' and 'shrink' are
   * both about a step that already exists, and both belong in a final session more than anywhere else.
   */
  if (run && move.move === 'offer' && !isThereAnotherSession(run)) return null;
  switch (move.move) {
    case 'wait':
      return null;
    case 'ask about the last one':
      return `# Last session's step\n\nLast time they were offered one thing to try: "${move.step}". Early in this session, ask what happened with it, in one sentence, as a question and not a check. "Nothing happened" and "I did something else instead" are both complete answers - take either and move on. Do not offer a new step in this session until they have answered.`;
    case 'shrink':
      return `# The step is not landing\n\n"${move.step}" has not happened twice. That is information about the step rather than about them: it is probably too big, badly timed, or not actually theirs to do. Ask what would make it possible, and if there is a smaller version of it, offer that instead. Do not repeat the original.`;
    case 'offer':
      return move.named ? aPatternToNameBlock(move.named) : `# One thing to try\n\nIf a natural moment comes, offer exactly ONE thing to try before the next session: "${move.step}". First ask them what is behind it, and let them answer fully. Then say what you noticed that prompted it - ${move.because} - with the days, so it does not arrive as a judgement. Offer it, do not require it, and never offer a second one. If no natural moment comes, say nothing.`;
  }
}

/** "on 3 September, on 17 September and on 1 October". */
const andList = (xs: string[]) => (xs.length <= 1 ? xs.join('') : `${xs.slice(0, -1).join(', ')} and ${xs[xs.length - 1]}`);

/**
 * THE ONE PATTERN NAMED TO THEM, IN THEIR OWN CHECK-IN (Hafsah's D4, 1 December 2026). Said only here, in the person's own check-in,
 * privately; with its days; after they have answered first; never as a label; and once, with one dated step agreed, which later
 * check-ins follow up. Instructions about how to raise it, not a script, so it sounds like the rest of the conversation.
 */
function aPatternToNameBlock(p: APatternNamed): string {
  const ask = p.askFirst ? `"${p.askFirst}"` : 'what was behind it.';
  return [
    '# One thing that keeps coming up, to raise with them once',
    '',
    `Their own record shows one thing that has come up more than once: "${p.name}". It came up ${andList(p.days)}.${p.whatHappened ? ` The latest time, this is what happened. ${p.whatHappened}` : ''}`,
    '',
    'This is for them alone, in this check-in. Raise it once, when a natural moment comes after they have told you about their week.',
    `First ask them ${ask} Let them answer fully before you say anything about it.`,
    'Then tell them plainly what you have noticed, with the days above, as something that happened in the work. Never say what kind of person they are, and never use a label for them.',
    'Then agree ONE small step with them, with a day, that fits their own work and what they told you, and say it back in one sentence. The next check-in asks how it went.',
    'If they show the record is wrong, accept it, say it will be put right, and do not press. Never raise a second pattern.',
  ].join('\n');
}

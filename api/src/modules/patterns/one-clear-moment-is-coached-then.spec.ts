import { theMomentToCoach, whatTheySaidOfTheirStep } from './the-next-step-for-each-pattern';
import { coachingBlockFor, afterOffering, afterOutcome, nextMove, EMPTY } from '../coaching/one-step-at-a-time';
import { THE_ASSESSMENT_PROMPT, THE_ASSESSMENT_SCHEMA, A_MOMENT_TO_COACH, theMaterialAsText } from '../conversation/the-assessment';

/**
 * ONE CLEAR MOMENT IS COACHED THEN (group H, 6 December 2026; known issue N-COACH-ONCE). A coaching step waited for a pattern across
 * check-ins, so nobody in a two-week run was given one. Where the assessment marks one clear moment to coach on now, its step is the
 * person's, raised in their next check-in by the same coaching as any other step.
 */
const assessment = (observations: any[]) => ({ observations });
const MOMENT = {
  observed: A_MOMENT_TO_COACH, words: 'The machine stopped twice this week, but that is just how it is.',
  what: 'Write down each time the machine stops, and tell the person who fixes it the same day.', whoMaySee: 'the lead only',
};

describe('the step comes from the one moment the assessment marked', () => {
  it('its words are the step, and their own words are what prompted it', () => {
    expect(theMomentToCoach(assessment([{ observed: 'vague answer', what: 'x', words: 'y' }, MOMENT]))).toEqual({
      key: A_MOMENT_TO_COACH, step: A_MOMENT_TO_COACH,
      noticed: MOMENT.words,
      lookingLike: 'Write down each time the machine stops, and tell the person who fixes it the same day.',
      reason: 'they said "The machine stopped twice this week, but that is just how it is."',
    });
  });
  it('no moment, or one with no step, gives nothing', () => {
    expect(theMomentToCoach(assessment([{ observed: 'overload', what: 'Too much on.' }]))).toBeNull();
    expect(theMomentToCoach(assessment([{ ...MOMENT, what: '  ' }]))).toBeNull();
    expect(theMomentToCoach(null)).toBeNull();
  });
});

describe('what the person is offered in their next check-in', () => {
  it('one thing to try, with what prompted it, offered and never required', () => {
    const m = theMomentToCoach(assessment([MOMENT]))!;
    const block = coachingBlockFor({ move: 'offer', step: m.lookingLike, because: m.reason })!;
    expect(block).toContain('offer exactly ONE thing to try before the next session: "Write down each time the machine stops, and tell the person who fixes it the same day."');
    expect(block).toContain('they said "The machine stopped twice this week, but that is just how it is."');
    expect(block).toContain('Offer it, do not require it, and never offer a second one.');
  });
});

describe('the assessment asks for it once, in plain words, never as a label', () => {
  it('one moment at most, the step said to them as "you", as something to do', () => {
    expect(THE_ASSESSMENT_PROMPT).toContain('At most one "a moment to coach"');
    expect(THE_ASSESSMENT_PROMPT).toContain('said to them as "you", in plain words, as something to do and never as what kind of person they are');
    expect(JSON.stringify(THE_ASSESSMENT_SCHEMA)).toContain('"a moment to coach"');
  });
});

/*
 * A STEP ENDS WHEN THEY SAY WHAT BECAME OF IT (group H, 6 December 2026). The assessment is given the step they were given to try and
 * reads from their words whether they did it, it did not work, or it no longer applies. The step is kept as finished with what they said,
 * and a later clear moment can be coached again.
 */
describe('what they say became of their step finishes it', () => {
  const STEP = 'Write down each time the machine stops, and tell the person who fixes it the same day.';
  it.each([
    ['their step was done', 'done'],
    ['their step did not work', 'did not work'],
    ['their step no longer applies', 'no longer applies'],
  ])('"%s" is %p, with their words', (observed, outcome) => {
    const words = 'The fixer came on Tuesday and the machine has run since.';
    expect(whatTheySaidOfTheirStep({ observations: [{ observed, words, what: 'x' }] })).toEqual({ outcome, said: words });
  });
  it('nothing said about it leaves it as it is', () => {
    expect(whatTheySaidOfTheirStep({ observations: [MOMENT] })).toBeNull();
  });
  it('the step is stored as finished with what they said, and a new clear moment can be offered', () => {
    const given = afterOffering({ ...EMPTY }, STEP, 2, undefined, A_MOMENT_TO_COACH);
    const ended = afterOutcome(given, 'done', 'The fixer came on Tuesday and the machine has run since.');
    expect(ended.currentStep).toBeNull();
    expect(ended.history[0]).toMatchObject({ step: STEP, outcome: 'done', said: 'The fixer came on Tuesday and the machine has run since.' });
    expect(nextMove(ended, { noticed: 'x', lookingLike: 'Call the supplier before the stock runs out.', reason: 'they said "x"', sessionNumber: 4, hadSubstance: true }).move).toBe('offer');
  });
  it('the assessment is given the step, to read what became of it', () => {
    const text = theMaterialAsText({ who: 'A', isTheLead: false, checkIn: 'x', givenRole: null, priorities: [], turns: [], setup: null, documents: [], draft: { claims: [], lines: [] }, previous: null, openPromises: [], theirStep: STEP } as any);
    expect(text).toContain(`THE ONE STEP THEY WERE GIVEN TO TRY (say in observations what became of it, where they said): ${STEP}`);
    expect(THE_ASSESSMENT_PROMPT).toContain('"their step was done" when they did it, "their step did not work" when they tried it and it did not help, "their step no longer applies"');
  });
});

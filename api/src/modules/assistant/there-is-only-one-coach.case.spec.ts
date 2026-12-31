import { readFileSync } from 'fs';
import { join } from 'path';
import { route } from './the-router-is-deterministic';

/**
 * THE COACH ALREADY EXISTED. THIS LANE ASKS IT FROM SOMEWHERE ELSE.
 *
 * `CoachingState` has been written on every completed check-in for a long time, by a state machine
 * with rules earned the hard way: one step at a time and never a list; a step that goes unmanaged
 * twice changes rather than repeating; nothing ever accumulates into a judgement.
 *
 * Building a second coach for the panel would have given somebody two answers about themselves from
 * one product, and the second one would have been the worse of the two - written quickly, against
 * the same person, with none of that history behind it.
 */
const SRC = readFileSync(join(__dirname, 'assistant.service.ts'), 'utf8')
  .replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
/*
 * CHANGED 1 December 2026 (Halden round 3, group 5): the how_am_i_doing lane and its composer are gone. Their coaching step now reaches Ask's one
 * road as the standing block "YOUR COACHING STEP", read by theirCoachingStep, so that is what is checked: it still reads the coach and computes
 * nothing of its own. The four converting moves went with the lane; what they produce is still asserted in the-four-converting-moves.spec.ts.
 */
const LANE = SRC.slice(SRC.indexOf('private async theirCoachingStep('), SRC.indexOf('private async ', SRC.indexOf('private async theirCoachingStep(') + 20));
const STANDING = SRC.slice(SRC.indexOf('private async whereYouStand('), SRC.indexOf('private async whereYouAreNeededThisWeek('));

describe('there is only one coach', () => {
  /* CHANGED 1 December 2026 (Halden round 3, group 5): these now read theirCoachingStep, the one read of the coach Ask has left. */
  it('reads the existing state and computes no step of its own', () => {
    expect(LANE).toMatch(/coachingState\.findFirst/);
    /* No staircase logic, no outcome handling, no history walking. That machine is next door. */
    expect(LANE).not.toMatch(/afterOutcome|staircasePosition|nextStep\(/);
  });

  it('takes the most recent, because a person is in more than one check-in', () => {
    /* An older ground's step is not wrong, it is finished. */
    expect(LANE).toMatch(/orderBy: \{ updatedAt: 'desc' \}/);
  });

  it('is scoped to the organisation as well as the person', () => {
    expect(LANE).toMatch(/ground: \{ organizationId \}/);
  });
});

describe('a question about how somebody is doing gets a step, not an assessment', () => {
  /* CHANGED 1 December 2026 (Halden round 3, group 5): the step is a block the model reads, not a composed reply; the rules it kept are checked there. */
  it('says nothing when there is no step, rather than saying they are doing fine', () => {
    /* With no step, no block is given, so nothing invents an assessment out of an absence. */
    expect(LANE).toMatch(/state\?\.currentStep \? .* : null/);
  });

  it('offers ONE step and never a list', () => {
    expect(LANE).toMatch(/The one step from your last check-in is this/);
    expect(LANE).toMatch(/findFirst/);
    expect(LANE).not.toMatch(/\.map\(|join\('\\n'\)/);
  });

  it('carries no score, streak or rating anywhere', () => {
    for (const word of ['score', 'streak', 'rating', 'percent', 'rank', 'grade']) {
      expect(LANE.toLowerCase()).not.toContain(word);
    }
  });

  it('is shown only where the organisation shows coaching about people', () => {
    expect(LANE).toMatch(/thePersonJudgementsAreOn/);
  });

  it('and is one of the standing blocks Ask reads beside the record', () => {
    expect(STANDING).toMatch(/block\('YOUR COACHING STEP'/);
  });
});

describe('a question about how somebody is doing reaches the one road', () => {
  /* CHANGED 1 December 2026 (Halden round 3, group 5): no rule on the words places it any more; the one reading does. */
  it('is never placed by a rule on the words', () => {
    for (const m of ['how am I doing?', "I'm stuck", 'how do I get better', 'what did I say about the vendor', 'who is waiting on me', 'what am I waiting on']) {
      expect(['how_am_i_doing', 'what_did_i_say', 'what_is_stuck']).not.toContain(route(m).lane);
    }
  });
});

describe('the directory lane keeps every question that is actually about a person', () => {
  it('who is Ada', () => {
    expect(route('who is Ada').lane).toBe('who_is');
    expect(route('who is on the renewal push').lane).toBe('who_is');
  });
});

describe('the role is said as its own sentence, not only what is left', () => {
  /* CHANGED 1 December 2026 (Halden round 3, group 5): the where_am_i_up_to lane is gone; the role reaches Ask as the standing block "YOUR ROLE". */
  it('names the role as its own sentence', () => {
    expect(STANDING).toMatch(/block\('YOUR ROLE', `You are down as \$\{status\.roleName\}\./);
  });

  it('and says what is LEFT rather than how far through they are', () => {
    for (const word of ['percent', 'progress', '/ total', 'score']) {
      expect(STANDING.toLowerCase()).not.toContain(word);
    }
  });

  it('and no rule on the words places a question about the role', () => {
    for (const m of ['what is left', 'where am I up to', 'what is my role']) expect(route(m).lane).not.toBe('where_am_i_up_to');
  });
});

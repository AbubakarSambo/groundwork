import { SAYS_SKILL, SAYS_CONFIDENCE } from './they-said-why-themselves';
import { whyNot, WhatIsKnown } from '../reports/why-it-is-not-happening';

const LATE: WhatIsKnown = {
  text: 'call the twelve accounts that went quiet',
  dueDate: new Date('2026-08-01'),
  status: 'OPEN',
  seenBySubject: true,
  awareness: 'TOLD',
  openBlockers: [],
  progress: [],
};
const NOW = new Date('2026-08-30');

describe('not knowing how and not wanting to are different things', () => {
  /* The word match that set these from a person's message is deleted (fix round 25, cause D: it read "I do not know how long the sunset
     sail lasts" as not knowing how to work). Its own tests went with it; how each is said, and where it ranks, stay. */
  it('does not put their sentence in front of anybody unless the surface said it may', () => {
    /*
     * The design of these two was "quote them rather than describe them", and it is how "I have been
     * putting it off" would have reached a report the person's colleagues read. Off by default: a
     * surface that has not thought about who its readers are should not be quoting anybody.
     */
    expect(SAYS_SKILL('I was never trained on it')).not.toContain('I was never trained on it');
    expect(SAYS_CONFIDENCE('I am dreading that call')).not.toContain('I am dreading that call');
    expect(SAYS_SKILL('I was never trained on it')).toContain('said themselves that they do not know how');
  });

  it('quotes them where a surface has deliberately said it may', () => {
    expect(SAYS_SKILL('I was never trained on it', true)).toContain('"I was never trained on it"');
    expect(SAYS_CONFIDENCE('I am dreading that call', true)).toContain('"I am dreading that call"');
  });

  it('sends skill to being shown and confidence to a different conversation', () => {
    expect(SAYS_SKILL('x')).toContain('not something to ask them to try harder at');
    expect(SAYS_CONFIDENCE('x')).toContain('rather than about the task');
  });

});

describe('where the two new explanations sit among the others', () => {
  it('outranks execution, because somebody who told you why has given the answer', () => {
    const why = whyNot({ ...LATE, saidWhy: 'SKILL' }, NOW);
    expect(why.kind).toBe('SKILL');
  });

  it('but never outranks nobody having told them', () => {
    const why = whyNot({ ...LATE, seenBySubject: false, saidWhy: 'CONFIDENCE' }, NOW);
    expect(why.kind).toBe('UNDERSTANDING');
  });

  it('and never outranks something genuinely in the way', () => {
    /* How somebody feels about a task does not outrank a thing that is actually blocking it. */
    const why = whyNot({
      ...LATE,
      openBlockers: [{ what: 'the pricing sheet', onName: 'Finance', escalated: false }],
      saidWhy: 'CONFIDENCE',
    }, NOW);
    expect(why.kind).toBe('CONSTRAINT');
  });

  it('still says execution when they said nothing about why', () => {
    expect(whyNot({ ...LATE, saidWhy: null }, NOW).kind).not.toBe('SKILL');
  });
});

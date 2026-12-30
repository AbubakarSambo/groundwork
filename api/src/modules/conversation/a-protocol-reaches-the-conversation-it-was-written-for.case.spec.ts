import { GroundScenario, PartyType } from '@prisma/client';
import { PLAIN_WORDS, SPOKEN_TO_THE_READER } from './plain-words';
import {
  buildIntakeBlock, ENGINE_RULES, FAILING_RELATIONSHIP_PROTOCOL, RECALL_SESSION_PROTOCOL,
} from './prompt-library';

/*
 * Both protocols sat inside ENGINE_RULES, so every person in every check-in carried all 1,212
 * words of them on every turn - and both name their own condition in prose. "Run this when the
 * relationship is drifted" and "a recall session fires when GROUND_SESSION_MODE: recall appears"
 * are not judgements: they are `relationshipHistory` and `sessionMode`, two fields the product has
 * read for its whole life. The intake block was already pushing the LABEL for each.
 *
 * Nothing is cut. The words are the same. What changed is who gets them.
 */
const block = (over: Record<string, unknown> = {}) =>
  buildIntakeBlock({
    scenario: GroundScenario.OKR_ALIGNMENT,
    partyType: PartyType.INITIATOR,
    sessionNumber: 1,
    totalSessions: 4,
    ...over,
  } as never);

describe('a protocol reaches the conversation it was written for, and no others', () => {
  it('an ordinary check-in carries neither', () => {
    const ordinary = block();
    expect(ordinary).not.toContain(FAILING_RELATIONSHIP_PROTOCOL);
    expect(ordinary).not.toContain(RECALL_SESSION_PROTOCOL);
  });

  it('a drifted relationship gets the failing-relationship protocol, in full', () => {
    expect(block({ relationshipHistory: 'drifted' })).toContain(FAILING_RELATIONSHIP_PROTOCOL);
  });

  it('a recall session gets the recall protocol, in full', () => {
    expect(block({ sessionMode: 'recall' })).toContain(RECALL_SESSION_PROTOCOL);
  });

  it('and neither leaks into the other', () => {
    expect(block({ relationshipHistory: 'drifted' })).not.toContain(RECALL_SESSION_PROTOCOL);
    expect(block({ sessionMode: 'recall' })).not.toContain(FAILING_RELATIONSHIP_PROTOCOL);
  });

  it('their bodies are out of the block everybody carries', () => {
    expect(ENGINE_RULES).not.toContain(FAILING_RELATIONSHIP_PROTOCOL);
    expect(ENGINE_RULES).not.toContain(RECALL_SESSION_PROTOCOL);
    expect(ENGINE_RULES).not.toMatch(/I have no interest in a verdict/);
    expect(ENGINE_RULES).not.toMatch(/Never treat a confident recall as stronger/);
  });

  it('but the field documentation still points at them, which is not the same thing', () => {
    /*
     * "RELATIONSHIP_HISTORY = drifted -> run FAILING RELATIONSHIP PROTOCOL" stays. It is one line
     * telling the model what a field means, and the protocol itself now arrives with that field.
     * A first version of this spec banned the NAME and failed on the documentation, which would
     * have been the wrong thing to delete.
     */
    expect(ENGINE_RULES).toMatch(/RELATIONSHIP_HISTORY = drifted . run FAILING RELATIONSHIP PROTOCOL/);
    expect(ENGINE_RULES).toMatch(/SESSION_MODE = recall . run RECALL SESSION PROTOCOL/);
  });

  it('the words themselves are unchanged, which is the point', () => {
    expect(FAILING_RELATIONSHIP_PROTOCOL).toMatch(/I have no interest in a verdict/);
    expect(FAILING_RELATIONSHIP_PROTOCOL).toMatch(/Never like you are building a case against someone/);
    expect(RECALL_SESSION_PROTOCOL).toMatch(/Never treat a confident recall as stronger than a less confident one/);
    expect(RECALL_SESSION_PROTOCOL).toMatch(/their account is their account/);
  });

  it('and the label still goes with them, so nothing downstream that reads it breaks', () => {
    expect(block({ relationshipHistory: 'drifted' })).toContain('PROTOCOL: FAILING_RELATIONSHIP');
    expect(block({ sessionMode: 'recall' })).toContain('PROTOCOL: RECALL_SESSION');
  });

  /*
   * THE CEILING MOVED ONCE, ON 26 SEPTEMBER 2026, AND HERE IS WHY.
   *
   * What this test is for is that the two protocols were lifted OUT of the everybody-prompt and are
   * now fed only to the conversation each was written for. The ceiling is how that is held: pasting
   * either one back in would push the prompt over it.
   *
   * The one wording rulebook then went in - `PLAIN_WORDS` and `SPOKEN_TO_THE_READER`, imported from
   * plain-words.ts, about 2,500 characters - and the prompt went to 117,169. That is the rulebook
   * arriving, not a protocol coming back, so the ceiling moves by the rulebook and no further. The
   * two protocols are over 7,000 characters between them, so the headroom here is still less than
   * either of them.
   */
  /*
   * AND IT MOVED A SECOND TIME, 26 September 2026, for the same reason and by the same rule. The
   * rulebook gained two paragraphs: a quotation is exempt from every rule in it, and a rule about
   * a field is about how each entry reads and never about how many there are. Both are the
   * rulebook growing, so the ceiling moves by them and no further - 119,000 against 118,412
   * leaves under six hundred characters of headroom, a fraction of either protocol.
   *
   * AND A THIRD TIME, 5 October, for the rule that nobody reading a report is called a
   * participant (run 32: "the other two participants report..."). 119,500 against 119,185, which
   * is the same discipline again: it moves by what the rulebook gained and leaves three hundred
   * characters, nowhere near the seven thousand a protocol would need.
   *
   * THE SIZE IS A PROXY, SO THE THING ITSELF IS NOW ASSERTED TOO. A ceiling that has to be raised
   * whenever the rulebook grows is a ceiling that will eventually be raised past a protocol
   * without anybody noticing. The two lines below say outright that neither protocol is in the
   * everybody-prompt, which is what this test is actually for, and they do not move.
   */
  it('the everybody-prompt is smaller by the two of them', () => {
    expect(FAILING_RELATIONSHIP_PROTOCOL.length + RECALL_SESSION_PROTOCOL.length).toBeGreaterThan(7000);
    expect(ENGINE_RULES).not.toContain(FAILING_RELATIONSHIP_PROTOCOL);
    expect(ENGINE_RULES).not.toContain(RECALL_SESSION_PROTOCOL);
    /* 119,600 since staging's release of 6 December 2026 (b60842062): a blocker they name is followed up with who, what was tried and by
       when, one sentence longer, merged into this batch so its pull requests do not conflict with it. */
    /* 120,150 since 10 December 2026 (Msingi round 9, R9-17): news written to somebody by name is taken as news, and never answered with an
       offer to pass it on. It moves by what that rule is long, and no further. */
    /* 120,420 since 13 December 2026 (channels month, run 12, R12-13): where more than one thing is in front of it, the engine asks first about
       what matters most to the work, a problem raised before above a small difference in a figure. It moves by that rule's length. */
    /* 121,000 since 13 December 2026 (R12-19 and R12-20): what the model is given is for it alone (no headings, no date, no triple quotes), part of
       PLAIN_WORDS, and "I" said once through PLAIN_WORDS instead of twice. It moves by that rule's length. */
    /* 121,250 since 13 December 2026 (channels month, run 13, R13-4): a figure of a thousand or more is written with commas, in PLAIN_WORDS. It
       moves by that rule's length. */
    /* 122,500 since 14 December 2026 (channels month, run 14, R14-8 and R14-10): a question is asked the way a person asks it, and a figure
       that does not fit the person is asked about once. It moves by those two rules' length. */
    /* 122,600 since 20 December 2026 (20-day run, N2: D-08-R11-03): a goodbye ("speak Thursday") is never said back as one of their plans at
       the close. It moves by that rule's length. */
    /* 122,709 since 20 December 2026 (20-day run, retest 11, N6: D-08-R11-02, e84e2078f): asked to pass something on, the check-in never
       offers to send it itself and writes the pass-it-on mark, so the one carry says it back and waits for their yes. That rule replaced
       "Groundwork offers to send it today, in their words." and is 109 characters longer; it moves by exactly that. */
    /* 122,870 since 22 December 2026 (the 21 December demo run, F4.E1 and F4.E3, brought to wip/r11 from the recording branch): what follows
       from an unshown claim is never stated as settled, one shorter clause in VERIFY CLAIMS. The ceiling is the length measured with both
       branches' sentences in. */
    /* 123,372 since 23 December 2026 (the recording branch merged into wip/one-source): the recording's rule that a short "Done." is said back
       as the one thing it settles, or asked about, never read as finishing (the 19 December demo recording, issue 2), joins the rules above.
       The ceiling is the length measured with both branches' sentences in. */
    expect(ENGINE_RULES.length).toBeLessThanOrEqual(123372);
  });

  /* And the rulebook is in it, imported rather than retyped, which is the reason it grew. */
  it('carries the one wording rulebook, both halves of it', () => {
    expect(ENGINE_RULES).toContain(PLAIN_WORDS);
    expect(ENGINE_RULES).toContain(SPOKEN_TO_THE_READER);
    expect(ENGINE_RULES).toContain('Never write "vs." or "vs"');
  });
});

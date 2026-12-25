import { RoleFunction } from './role-maps';
import { roleConfirmationQuestion } from './function-detection';
import { wordsWeDoNotUse } from '../conversation/words-we-do-not-use';
import { withOneQuestionPerSentence } from '../conversation/a-question-asks-one-thing-in-one-sentence';
import { oneThingAsked } from '../conversation/a-turn-asks-one-thing';
import { withoutCommentsOnTheAnswer } from '../conversation/a-comment-is-not-a-question';
import { aSentenceStartsWithACapital } from '../conversation/a-sentence-starts-with-a-capital';

/**
 * THE ROLE QUESTION REACHES THE PERSON WHOLE (N-ROLE-ASKED, 3 December 2026).
 *
 * Decision 57's example, "It sounds like most of your work is sales. Is that right, or would you describe it differently?", was the
 * question the model was told to ask, and the save path cut it for every role: "it sounds like" is a phrase we do not use, and the
 * "or" half was left out as a second question. These are the guards every saved turn passes through; the question offered must pass
 * each of them unchanged, for every role there is.
 */
describe('the role question passes our own guards, for every role', () => {
  for (const fn of Object.values(RoleFunction)) {
    it(`${fn}: nothing in it is cut or changed`, () => {
      const q = roleConfirmationQuestion(fn);
      expect(wordsWeDoNotUse(q)).toEqual([]);
      expect(withoutCommentsOnTheAnswer(q).cut).toEqual([]);
      expect(oneThingAsked(q).changed).toBe(false);
      expect(withOneQuestionPerSentence(q).cut).toEqual([]);
      expect(aSentenceStartsWithACapital(q).changed).toBe(false);
      expect(q.match(/\?/g)).toHaveLength(1);
    });
  }

  it('says the work the way a person would, not as a label', () => {
    expect(roleConfirmationQuestion(RoleFunction.SALES)).toBe('From what you have told me, most of your work is selling. Is that right? If not, tell me in your own words what you do.');
    expect(roleConfirmationQuestion(RoleFunction.OPS)).not.toMatch(/\bops\b/i);
    expect(roleConfirmationQuestion(RoleFunction.CEO)).not.toMatch(/\bCEO\b/);
  });
});

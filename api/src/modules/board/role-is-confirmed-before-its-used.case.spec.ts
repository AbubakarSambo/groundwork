import { needsRoleConfirmation, roleConfirmationQuestion } from './function-detection';
import { RoleFunction } from './role-maps';

/**
 * A ROLE IS CONFIRMED ONCE, IN THE PERSON'S OWN CHECK-IN (decision 57, item 5; Halden round 3, group 13).
 *
 * It was asked only below a confidence of 0.5, so a read the model called clear was never put to anybody, and four liaison officers were
 * read as finance and engineering all quarter with no confirmation ever sent (R100). Now any read nobody has confirmed or corrected is
 * asked about once. A title the check-in's kind of work agrees with counts as confirmed (Hafsah, 16 October 2026).
 */
describe('needsRoleConfirmation', () => {
  it('asks whenever there is a read and nobody has confirmed it, however sure the read is', () => {
    expect(needsRoleConfirmation({ fn: RoleFunction.SALES }, null)).toBe(true);
    expect(needsRoleConfirmation({ fn: RoleFunction.GOVERNMENT_LIAISON }, null)).toBe(true);
  });

  it('does not ask when there is no read at all', () => {
    expect(needsRoleConfirmation({ fn: null }, null)).toBe(false);
  });

  it('does not ask once it has been confirmed or corrected', () => {
    expect(needsRoleConfirmation({ fn: RoleFunction.SALES }, new Date())).toBe(false);
  });

  it('does not ask when the check-in\'s kind of work already agrees with it', () => {
    expect(needsRoleConfirmation({ fn: RoleFunction.SALES }, null, 'sales org')).toBe(false);
    expect(needsRoleConfirmation({ fn: RoleFunction.SALES }, null, 'a law firm matter')).toBe(true);
  });
});

describe('roleConfirmationQuestion, plain words, in the person\'s own check-in or the lead\'s Context page', () => {
  /* N-ROLE-ASKED (3 December 2026): decision 57's own wording broke two of our guards ("it sounds like" is a phrase we do not use,
     and the "or" half was cut as a second question), so it never reached anybody whole. One question, then their own words. */
  it('asks one plain question for sales, then invites their own words', () => {
    expect(roleConfirmationQuestion(RoleFunction.SALES)).toBe(
      'From what you have told me, most of your work is selling. Is that right? If not, tell me in your own words what you do.',
    );
  });

  it('reads as one plain sentence for a multi-word function too', () => {
    expect(roleConfirmationQuestion(RoleFunction.PROJECT_MANAGEMENT)).toBe(
      'From what you have told me, most of your work is running projects. Is that right? If not, tell me in your own words what you do.',
    );
  });

  it('says the new liaison work in plain words', () => {
    expect(roleConfirmationQuestion(RoleFunction.GOVERNMENT_LIAISON)).toBe(
      'From what you have told me, most of your work is working with government offices. Is that right? If not, tell me in your own words what you do.',
    );
  });
});

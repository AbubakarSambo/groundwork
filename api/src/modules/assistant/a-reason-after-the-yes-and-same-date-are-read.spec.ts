import { GOAL_CHANGE_PROMPT, GOAL_CHANGE_PROMPT_KEY, theGoalChangeSheSaid } from './a-goal-changed-in-ask';
import { thePromptsReadThroughGetActive } from '../prompts/the-prompts-read-through-get-active';

/*
 * 20-day run, day 02, retest 7, Kwabena on WhatsApp.
 * D-340M: "Yes. Nana Ama has more because she did all the PAYE filings last year." stored the targets and dropped the reason. Her yes and
 * the reason are read again with what she first said ("Then she said"), and the reader is now told how to read that.
 * D-353M: "split the 24 PAYE returns: Nana Ama 14 and Kojo 10, same date." was stored with no due date, though the team's 24 is due 31 March.
 * The goals on record now carry their due day to the reader, and "same date" is read as that day.
 */
describe('a reason after the yes, and "same date", reach the goal reader', () => {
  it('is told to read a reason said after as the because of its target', () => {
    expect(GOAL_CHANGE_PROMPT).toContain('marked "Then she said". Read them as one message.');
  });
  it('is told "same date" is the day just given, or the team target’s day', () => {
    expect(GOAL_CHANGE_PROMPT).toContain('Read "same date", "by then" or "same deadline" as the day she gave just before. For shares of a team target on record, it is the day of that target.');
  });
  it('is given the team target’s due day, so "same date" can be read as 31 March', async () => {
    const extract = jest.fn(async () => null);
    await theGoalChangeSheSaid({ extract } as any, null, 'On D2X2 Payroll filings split the 24 PAYE returns: Nana Ama 14 and Kojo 10, same date.', [{
      id: 'g', label: 'D2X2 Payroll filings', leadParticipantId: 'p-k',
      goals: [{ id: 'o-team', name: 'Monthly PAYE returns submitted to GRA', target: 24, ownerParticipantId: null, dueOn: new Date('2027-03-31T00:00:00Z') }],
      people: [{ id: 'p-n', firstName: 'Nana Ama', name: 'Nana Ama Asantewaa' }, { id: 'p-ko', firstName: 'Kojo', name: 'Kojo Antwi' }],
    } as any], new Date('2027-01-13T09:00:00Z'));
    expect((extract.mock.calls[0] as any)[1][0].content).toContain('number 24, due 2027-03-31');
  });
  it('is the version a start stores and runs', () => {
    expect(thePromptsReadThroughGetActive().find((p) => p.key === GOAL_CHANGE_PROMPT_KEY)?.content).toBe(GOAL_CHANGE_PROMPT);
  });
});

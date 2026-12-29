import { thePictureInstruction } from './the-picture-in-plain-sentences';

/**
 * THE OPENING KNOWS WHO ANSWERED (recording 21, F2.6). The Federal requests report opened "One person has answered." and went on "Participant
 * B has not yet answered the morning check-in questions". The writer is given who answered, by the same count, and told never to say they
 * have not.
 */
describe('the report opening is told who answered, by the one count', () => {
  it('one person answered: the writer is told it is Participant B, and never to say B has not answered', () => {
    const said = thePictureInstruction({ peopleAnswered: 1, peopleExpected: 1, differenceTopics: [], aboutOnePerson: false, whoAnswered: ['Participant B'] });
    expect(said).toContain('Open with this sentence, exactly as it is: "One person has answered."');
    expect(said).toContain('The person who has answered is Participant B. Never write that they have not answered or not checked in, or that nobody has answered the check-in\'s questions: where one question has no answer yet, say that of that question.');
  });

  it('nobody answered: nothing is said about who', () => {
    expect(thePictureInstruction({ peopleAnswered: 0, peopleExpected: 2, differenceTopics: [], aboutOnePerson: false, whoAnswered: [] })).not.toContain('has answered is');
  });
});

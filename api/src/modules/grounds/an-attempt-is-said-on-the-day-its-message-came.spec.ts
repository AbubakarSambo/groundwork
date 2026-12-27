import { theMessageThatSaidIt, whatTheyTriedInFull } from './a-wait-is-the-speakers-account';

/**
 * WHAT SOMEBODY TRIED ABOUT A WAIT IS SAID ON THE DAY THEIR MESSAGE CAME (fix round 29, CB: D-02-R28-06).
 *
 * Kevin raised a wait on Monday 18 January and said in his check-in of Friday 22 January at 05:10, "I asked her again on Wednesday." The
 * wait was written before the waits writer kept the moment beside the words, so Still open read "Kevin said on Monday 18 January, “I asked
 * her again on Wednesday.”" The one-time read (scripts/the-day-each-attempt-on-a-wait-was-said.ts) keeps the moment of the latest of his
 * own messages that holds the words, and every reader then says that day.
 */
const KEVINS = [
  { content: 'The supplier has not sent the invoice. I asked her on Monday.', createdAt: new Date('2027-01-18T09:30:00Z') },
  { content: 'Still nothing from Mama Njeri. I asked her again on Wednesday.', createdAt: new Date('2027-01-22T05:10:40Z') },
];

describe("Kevin's \"I asked her again on Wednesday\"", () => {
  it('is found in the latest of his own messages that holds the words', () => {
    expect(theMessageThatSaidIt('I asked her again on Wednesday', KEVINS)?.createdAt).toEqual(new Date('2027-01-22T05:10:40Z'));
    expect(theMessageThatSaidIt('  I asked  her again on Wednesday. ', KEVINS)?.createdAt).toEqual(new Date('2027-01-22T05:10:40Z'));
  });

  it('finds nothing where no message of his holds the words, or there are none', () => {
    expect(theMessageThatSaidIt('I phoned the depot', KEVINS)).toBeNull();
    expect(theMessageThatSaidIt('', KEVINS)).toBeNull();
  });

  it('is then said on Friday 22 January, never the day the wait was raised', () => {
    const said = whatTheyTriedInFull({ triedSaid: 'I asked her again on Wednesday', triedSaidAt: theMessageThatSaidIt('I asked her again on Wednesday', KEVINS)!.createdAt, createdAt: new Date('2027-01-18T09:34:24Z') }, 'Kevin');
    expect(said).toBe('Kevin said on Friday 22 January, “I asked her again on Wednesday.”');
  });
});

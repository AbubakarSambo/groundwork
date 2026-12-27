import { theTwoSides } from './the-two-sides-of-an-agreement';

/*
 * D-320A and D-01-R1-02 (20-day run, retest 1, day 01). Kevin read "R01 Pest control" right after Rehema of Juma Pest Services answered all
 * four questions, and both sides said "This side has not said how it reads the terms yet." While her answers are being read, her side says
 * she has answered; the sentence is the one every page uses (conversation/the-read-is-owed.ts).
 */
describe('D-320A: a side whose people have answered says so while their answers are read', () => {
  const people = [
    { participantId: 'p-kevin', name: 'You', theirs: false },
    { participantId: 'p-rehema', name: 'Rehema Juma', theirs: true },
  ];

  it('Rehema has answered and is being read: her side says so, Kevin’s side has nothing to say yet', () => {
    const t = theTwoSides({ ourName: 'Mlolongo Foods', theirName: 'Juma Pest Services', people, readerParticipantId: 'p-kevin', beingRead: new Set(['p-rehema']) })!;
    expect(t.sides[1].beingRead).toBe('Rehema Juma has answered, and Groundwork is reading the answers now. They will show here when it has.');
    expect(t.sides[0].beingRead).toBeNull();
  });

  it('once her answers are read, her side reads them and says nothing about being read', () => {
    const t = theTwoSides({ ourName: 'Mlolongo Foods', theirName: 'Juma Pest Services', people, readerParticipantId: 'p-kevin', terms: [{ participantId: 'p-rehema', words: 'We can do the first spray on Saturday 30 January.', summary: '' }] })!;
    expect(t.sides[1].reading).toEqual(['Rehema Juma said, "We can do the first spray on Saturday 30 January."']);
    expect(t.sides[1].beingRead).toBeNull();
  });
});

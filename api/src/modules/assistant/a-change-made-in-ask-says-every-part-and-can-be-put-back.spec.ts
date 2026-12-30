import { theModelsTurn, theTurnForTheModel, theChangesSoFar, saidBack, NOTHING_YET, type ALiveCheckIn } from './a-check-in-set-up-by-talking';
import { whatWasDone } from './what-was-done';
import { WHO_SHOULD_I_INVITE, nobodyIsNamedIn } from './the-people-page-by-asking';

/**
 * A CHANGE MADE IN ASK SAYS EVERY PART, AND CAN BE PUT BACK (the 20 December demo run, F1.5, F2.9 and F5.D1).
 *
 * An admin moved a check-in's question to 10am, then wrote "Put it back to how it was" and read that Ask did not have the earlier time. Later
 * she asked in one message to remove a question and change the days, and read only "Done" about the days: the question had nowhere to go in
 * the set-up, so it was written into what the check-in is for and was still asked. Each test reads what the admin reads.
 */
describe('a change made in Ask says every part, and can be put back', () => {
  const federal: ALiveCheckIn = {
    id: 'g1', label: 'Federal requests', brief: 'Federal requests and their replies.', cadence: 'DAILY', opensAt: '10:00', people: [],
    questions: [{ itemIds: ['q1'], text: 'Did any request move today?' }, { itemIds: ['q2', 'q3'], text: 'What is it worth in naira?' }],
    changedBefore: theChangesSoFar({ timeline: [{ changedAt: '2027-01-04T09:22:57.782Z', changedBy: 'u', changes: { opensAt: { from: null, to: '10:00' } } }] }, 'Africa/Lagos'),
  };

  it("a check-in's changes so far are read from its own history, each with what it was before", () => {
    expect(federal.changedBefore).toEqual(['On 4 January, its question was moved from 8am to 10am.']);
    expect(theChangesSoFar({ timeline: [{ changedAt: '2027-01-07T07:29:53.012Z', changes: { workingDays: { from: [1, 2, 3, 4, 5], to: [1, 3, 5] } } }] }, 'Africa/Lagos'))
      .toEqual(['On 7 January, the days it runs on were changed from Monday, Tuesday, Wednesday, Thursday and Friday to Monday, Wednesday and Friday.']);
    expect(theChangesSoFar(null, 'Africa/Lagos')).toEqual([]);
  });

  it('the model is given the questions it asks and its changes so far, so "put it back" is read from the record', () => {
    const turn = theTurnForTheModel(NOTHING_YET, [], 'me', 'Put it back to how it was.', { live: [federal], herNumberIsMissing: false });
    expect(turn).toContain('Questions it asks word for word: 1. "Did any request move today?"; 2. "What is it worth in naira?"');
    expect(turn).toContain('Its changes so far, newest last: On 4 January, its question was moved from 8am to 10am.');
    /* Read back as the model would: the time it was before, given as the change. */
    const read = theModelsTurn({ reply: 'ok', plainlyAsked: true, changes: [{ checkIn: 1, opensAt: '08:00' }] }, NOTHING_YET, [], 'me', 'Put it back to how it was.', [federal]);
    expect(read?.so.changes[0].opensAt).toEqual({ to: '08:00', from: '10:00' });
  });

  it('a question taken out and a new schedule are both said back, and both said done', () => {
    const read = theModelsTurn(
      { reply: 'ok', plainlyAsked: true, changes: [{ checkIn: 1, leaveOut: [2], workingDays: ['Monday', 'Wednesday', 'Friday'] }] },
      NOTHING_YET, [], 'me', 'Remove the question "What is it worth in naira?" and change its schedule to Monday, Wednesday and Friday.', [federal],
    );
    const c = read!.so.changes[0];
    expect(c.leaveOut).toEqual([{ itemId: 'q2', question: 'What is it worth in naira?' }, { itemId: 'q3', question: 'What is it worth in naira?' }]);
    expect(c.brief).toBeUndefined();
    expect(saidBack(read!.so)).toBe('In "Federal requests", people will check in every Monday, Wednesday and Friday. In "Federal requests", I will stop asking "What is it worth in naira?". Shall I make this change?');
    expect(whatWasDone([
      { kind: 'changed', groundId: 'g1', label: 'Federal requests', brief: false, cadence: null, workingDays: c.workingDays },
      { kind: 'written', wrote: 'q2', says: 'In "Federal requests", I no longer ask "What is it worth in naira?".' },
    ])).toBe('Done. The people in "Federal requests" now check in every Monday, Wednesday and Friday. In "Federal requests", I no longer ask "What is it worth in naira?".');
  });

  it('a new purpose written beside a new schedule is said too, never left out of the "Done"', () => {
    expect(whatWasDone({ kind: 'changed', groundId: 'g1', label: 'Federal requests', brief: true, cadence: null, workingDays: { days: [1, 3, 5], rhythm: 'DAILY' } }))
      .toBe('Done. The people in "Federal requests" now check in every Monday, Wednesday and Friday. I have changed what "Federal requests" is for.');
  });

  it('a part of the request the set-up cannot do is said with the say-back, and is read again on every turn', () => {
    const read = theModelsTurn(
      { reply: 'ok', changes: [{ checkIn: 1, workingDays: ['Monday', 'Wednesday', 'Friday'] }], cannotDo: 'I cannot change the board from here. You can change it on the board itself.' },
      NOTHING_YET, [], 'me', 'Change its schedule and the board.', [federal],
    );
    expect(saidBack(read!.so)).toBe('In "Federal requests", people will check in every Monday, Wednesday and Friday. I cannot change the board from here. You can change it on the board itself. Shall I make this change?');
    expect(theModelsTurn({ reply: 'ok' }, read!.so, [], 'me', 'Yes.', [federal])?.so.cannotDo).toBeUndefined();
  });

  it('somebody who wants people invited and names nobody is asked who, in the one question every door asks', () => {
    expect(nobodyIsNamedIn('Good morning. I am the Executive Assistant here. I would like to set up our team.')).toBe(true);
    expect(nobodyIsNamedIn('Please invite our team.')).toBe(true);
    expect(nobodyIsNamedIn('Comfort Adaji, comfort@x.test, inventory')).toBe(false);
    expect(nobodyIsNamedIn('Comfort Adaji, +234 803 000 0000, inventory')).toBe(false);
    expect(WHO_SHOULD_I_INVITE).toBe('Who should I invite? Tell me each person\'s name, their email address or WhatsApp number, and the area they work in, for example "Amina Yusuf, amina@example.com, finance".');
  });
});

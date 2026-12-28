import { theReviewAsPictured } from './the-review-as-pictured';
import type { ARecordLine } from './the-record-read-for-a-review';

/* Hand-written, as the Check-in Reports file's "A review built from check-ins": Daniel Okafor, July to September, decided by Wairimu. */
const SALES = { groundId: 'g-sales', label: 'Sales team, Q3' };
const LINES: ARecordLine[] = [
  { key: 'goal:renewals', kind: 'goal', name: 'Corporate renewals', count: 5, target: 8, at: '2026-09-30', dueOn: '2026-09-30', ...SALES },
  { key: 'c1', kind: 'commitment', words: 'Renew Lakeside’s contract', wordForWord: false, madeOn: '2026-07-14', status: 'DONE', saidAgain: 0, settledOn: '2026-08-20', ...SALES },
  { key: 'c2', kind: 'commitment', words: 'Set up a monthly call with each corporate account', wordForWord: false, madeOn: '2026-07-21', status: 'NOT_DONE', saidAgain: 2, settledOn: '2026-09-25', ...SALES },
  { key: 'c3', kind: 'commitment', words: 'Visit 10 new corporate prospects', wordForWord: false, madeOn: '2026-08-04', status: 'DROPPED', saidAgain: 0, settledOn: null, ...SALES },
  { key: 'b1', kind: 'blocker', what: 'a contact at four of the accounts', onUserId: null, onFirst: null, onLabel: 'the accounts', saidOn: '2026-08-10', clearedOn: null, ...SALES },
];
const BASE = {
  lines: LINES, personFirst: 'Daniel', deciderFirst: 'Wairimu', theirView: 'I didn’t know the target had changed to 8 until August. When the direction changed, I moved quickly',
  goalVersions: [{ name: 'Corporate renewals', target: 5, outcome: 'modified', newName: 'Corporate renewals', newTarget: 8, decidedAt: '2026-09-18T10:00:00.000Z', decidedBy: 'person' },
    { name: 'Visit 10 new corporate prospects', target: 10, outcome: 'stopped', newName: null, newTarget: null, decidedAt: '2026-09-19T10:00:00.000Z', decidedBy: 'person' }],
  directionChanges: [{ setAt: '2026-09-15T08:00:00.000Z', stops: [{ what: 'Visits to new corporate prospects', whoParticipantId: 'p-daniel' }] }],
  personParticipantIds: ['p-daniel'],
  liveGoals: [{ name: 'Corporate renewals', count: 5, target: 8 }, { name: 'New corporate prospects visited each week', count: 3, target: 5 }],
};

describe('Release 7: a review built from check-ins, as Wairimu reads Daniel\'s', () => {
  const r = theReviewAsPictured({ ...BASE, who: 'Daniel', isThePerson: false });

  it('reads outcome, adaptation and alignment side by side, from the record and the direction in force', () => {
    expect(r.readings).toEqual([
      { label: 'Outcome', question: 'Did the work produce what was intended?', says: '5 on “Corporate renewals”, against a first target of 5 and a later one of 8.',
        /* Each reading with its evidence, from the record (Hafsah, 25 October). */
        evidence: ['“Renew Lakeside’s contract”, done on 20 August.', '“Set up a monthly call with each corporate account”, not done.'] },
      { label: 'Adaptation', question: 'Did Daniel notice new information and adjust well?', says: 'When the direction changed on 15 September, Daniel changed or stopped 2 of their goals within 3 days.',
        evidence: ['“Corporate renewals” was stopped on 18 September, by Daniel.', '“Visit 10 new corporate prospects” was stopped on 19 September, by Daniel.'] },
      { label: 'Alignment', question: 'Does Daniel’s work now serve the current direction?', says: 'Partly. “New corporate prospects visited each week” is still on the board, though the team\'s brief stops it.',
        evidence: ['The team’s brief stops “Visits to new corporate prospects”.'] },
    ]);
  });

  it('says what he committed to and what became of each', () => {
    expect(r.committedHeading).toBe('What Daniel committed to, and what Daniel did');
    expect(r.committed.map((c) => `${c.title}. ${c.says}`)).toEqual([
      'Renew Lakeside’s contract. Done on 20 August.',
      'Set up a monthly call with each corporate account. Not done, marked on 25 September.',
      'Visit 10 new corporate prospects. Dropped later.',
    ]);
  });

  it('asks "blocked, or dropped it?" from the record: a wait on somebody else, the direction, or not known, never his character', () => {
    expect(r.blockedOrDropped.map((b) => `${b.title}. ${b.says}`)).toEqual([
      'Set up a monthly call with each corporate account. The situation, mostly. Daniel was waiting on the accounts for a contact at four of the accounts.',
      'Visit 10 new corporate prospects. The situation. The direction changed, and the goal it served was changed or stopped with it.',
    ]);
    expect(JSON.stringify(r)).not.toMatch(/\b(PIP|exit|at risk|underperform|lazy|character)\b/i);
  });

  it('gives his own view in his words, and says who decides and that he can appeal', () => {
    expect(r.ownView).toBe('“I didn’t know the target had changed to 8 until August. When the direction changed, I moved quickly.”');
    expect(r.decides).toBe('Nobody has decided this review yet. Wairimu decides and gives the reasons. Daniel’s own view is in. Daniel then reads the decision and the reasons, and can appeal.');
  });
});

/* D-16-04 (20-day run, retest 4): his own view not added is said from the review's state, and never as "their view". */
describe('D-16-04: his own view, said from where the review stands', () => {
  const decided = { byFirst: 'Lilian', on: '2027-01-14', appealed: false };
  it('Lilian, before deciding, reads that Collins’s own view is not in yet', () => {
    expect(theReviewAsPictured({ ...BASE, theirView: null, readerDecides: true, who: 'Collins', personFirst: 'Collins', isThePerson: false } as any).ownView).toBe('Collins’s own view is not in yet.');
  });
  it('once decided, nobody reads that his view is still to come', () => {
    expect(theReviewAsPictured({ ...BASE, theirView: null, decided, who: 'Collins', personFirst: 'Collins', isThePerson: false } as any).ownView).toBe('Collins’s own view was not added before the decision.');
    expect(theReviewAsPictured({ ...BASE, theirView: null, decided, who: 'you', isThePerson: true } as any).ownView).toBe('You did not add your own view before the decision.');
  });
});

/* D-16-04 (20-day run): one stage, read from the review's own row, for each reader. Lilian read "You decided it" above "The review is a draft". */
describe('Release 7: where the review stands is read from the review, for each reader', () => {
  const decided = { byFirst: 'Wairimu', on: '2026-10-02', appealed: false };
  it('the writer, before deciding, reads "you" and is told his own view is not in yet', () => {
    const r = theReviewAsPictured({ ...BASE, theirView: null, readerDecides: true, who: 'Daniel', isThePerson: false });
    expect(r.decidesHeading).toBe('You decide');
    expect(r.decides).toBe('Nobody has decided this review yet. You decide and give the reasons. Daniel’s own view is not in yet, so ask for it before you decide. Daniel then reads the decision and the reasons, and can appeal.');
  });
  it('the writer, once decided, reads that she decided it and on which day, and never that it is a draft', () => {
    const r = theReviewAsPictured({ ...BASE, readerDecides: true, decided: { ...decided, byFirst: 'you' }, who: 'Daniel', isThePerson: false });
    expect(r.decidesHeading).toBe('You decided');
    expect(r.decides).toBe('You decided this review on 2 October. Daniel reads the decision and the reasons, and can appeal.');
    expect(JSON.stringify(r)).not.toMatch(/draft|Nobody has decided/);
  });
  it('the person, once decided and appealed, reads who decided and that he appealed', () => {
    const r = theReviewAsPictured({ ...BASE, decided: { ...decided, appealed: true }, who: 'you', isThePerson: true });
    expect(r.decidesHeading).toBe('Wairimu decided');
    expect(r.decides).toBe('Wairimu decided this review on 2 October. You have appealed it.');
  });
  it('the person, before the decision and with no view, is asked for it', () => {
    const r = theReviewAsPictured({ ...BASE, theirView: null, who: 'you', isThePerson: true });
    expect(r.decides).toBe('Nobody has decided this review yet. Wairimu decides and gives the reasons. Add your own view before Wairimu decides. You then read the decision and the reasons, and you can appeal.');
  });
});

describe('Release 7: the same review, as Daniel reads his own', () => {
  it('is said to him as "you"', () => {
    const r = theReviewAsPictured({ ...BASE, who: 'you', isThePerson: true });
    expect(r.readings[1].says).toBe('When the direction changed on 15 September, you changed or stopped 2 of your goals within 3 days.');
    expect(r.committedHeading).toBe('What you committed to, and what you did');
    expect(r.decides).toBe('Nobody has decided this review yet. Wairimu decides and gives the reasons. You have added your own view. You then read the decision and the reasons, and you can appeal.');
  });
});

describe('Release 7: with no direction change and no goals', () => {
  it('says there was nothing to adjust to, and reads the outcome from commitments', () => {
    const r = theReviewAsPictured({ ...BASE, lines: LINES.filter((l) => l.kind === 'commitment'), goalVersions: [], directionChanges: [], liveGoals: [], who: 'Daniel', isThePerson: false });
    expect(r.readings.map((x) => x.says)).toEqual([
      'Daniel did 1 of the 3 things they said they would do.',
      'The direction did not change in this period, so there was nothing new to adjust to.',
      'There is no company direction on record to check the work against.',
    ]);
  });
  it('counts every commitment from the totals, not the few listed one by one, and one still open is not a promise broken', () => {
    const outcome = (made: number, done: number, open: number, few: any[] = []) => theReviewAsPictured({ ...BASE, lines: [{ key: 'commitments:g', kind: 'commitments', groundId: 'g', label: 'Field work', first: '2027-11-02', last: '2027-11-02', made, done, notDone: made - done - open, dropped: 0, open, delayed: 0 }, ...few], goalVersions: [], directionChanges: [], liveGoals: [], who: 'Daniel', isThePerson: false }).readings[0].says;
    expect(outcome(44, 41, 0, LINES.filter((l) => l.kind === 'commitment'))).toBe('Daniel did 41 of the 44 things they said they would do.');
    expect(outcome(1, 0, 1)).toBe('Nothing they said they would do is settled yet, so the outcome cannot be read from it.');
    expect(outcome(5, 3, 1)).toBe('Daniel did 3 of the 5 things they said they would do. 1 is still open.');
  });
});

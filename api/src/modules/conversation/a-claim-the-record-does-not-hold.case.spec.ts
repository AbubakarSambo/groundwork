import { aClaimTheRecordDoesNotHold, withoutAClaimTheRecordDoesNotHold, everyClaimTheRecordHolds, theKindsOfClaimIn } from './a-claim-the-record-does-not-hold';
import { WHAT_IS_ASKED_WHEN_NOTHING_IS_LEFT } from './a-record-claim-nobody-holds';

/**
 * The exact sentences read in the final evaluation (docs/final-evaluation/test1-0*.md), each against what the record held at the time.
 * Decision 138, part 1; decision 139, must-fix 3.
 */
const NOTHING_SENT = { remindersSent: false };
const NOBODY_TOOK_IT_HIGHER = { somebodySaidTheyTookItHigher: false };

describe('a claim the record does not hold', () => {
  it('Wairimu is not told reminders went to Brian when none did', () => {
    const r = withoutAClaimTheRecordDoesNotHold('Brian did not check in. I have already sent reminders to Brian this week. Ask him what got in the way.', NOTHING_SENT);
    expect(r.text).toBe('Brian did not check in. Ask him what got in the way.');
    expect(r.cut).toEqual([{ sentence: 'I have already sent reminders to Brian this week.', claim: 'a reminder sent' }]);
  });

  it('where a reminder really went, the sentence stays', () => {
    const t = 'I have already sent reminders to Brian this week.';
    expect(withoutAClaimTheRecordDoesNotHold(t, { remindersSent: true }).text).toBe(t);
  });

  it('Felix is not asked about four items he escalated, when he escalated nothing, and is still asked something', () => {
    const r = withoutAClaimTheRecordDoesNotHold('What happened to the four items you escalated 15 days ago?', NOBODY_TOOK_IT_HIGHER);
    expect(r.text).toBe(WHAT_IS_ASKED_WHEN_NOTHING_IS_LEFT);
    expect(r.cut[0].claim).toBe('an escalation');
  });

  it.each([
    'Kevin Odhiambo has been waiting for the list of shops since 11 October, and has raised it higher.',
    'All 3 were taken above the person they were with.',
    "The 'ask for Westlands shops' was escalated.",
    'You have already taken an explanation of the difference between refunds and credits to somebody above them.',
    'Felix Ndungu is waiting on various teams for replies on the four items escalated 15 days ago.',
  ])('cuts, when nobody said they took it higher: %s', (s) => {
    expect(aClaimTheRecordDoesNotHold(s, NOBODY_TOOK_IT_HIGHER)).toBe('an escalation');
    /* Where somebody did say so, it is their word and it stays. */
    expect(aClaimTheRecordDoesNotHold(s, { somebodySaidTheyTookItHigher: true })).toBeNull();
  });

  it.each([
    'Have you escalated it?',
    'Did you take it above finance?',
    'Take it above finance.',
    'If it is still open, ask Fatuma what she needs in order to finish it.',
    'It was still open after 14 days, so Groundwork raised it on 25 October.',
  ])('keeps a question, advice, or what Groundwork itself did: %s', (s) => {
    expect(aClaimTheRecordDoesNotHold(s, { ...NOBODY_TOOK_IT_HIGHER, ...NOTHING_SENT })).toBeNull();
  });

  /*
   * A TARGET, A PROMISE COUNTED AS DONE, AND A STATUS OR A COUNT ARE NO LONGER JUDGED FROM WORDS (one-source plan, step 5, 24 December
   * 2026). These tests asserted the cuts, which was the defect: on the 20-day rebuild the target, confirmation and status lists cut mostly
   * true lines. The lines below are true lines those lists cut on that run, and the F5.E4 reply (21 December demo run) that lost the
   * item it named; each now stays whole. A target, a promise and a status are things on the record that each sentence lists by id.
   */
  it.each([
    'The target for 5 March stands at 0 of 50 billed hours for the team.',
    'Amina Otieno holds the outdoor signs target at 0 for the Kilifi beach resort job.',
    'Nothing here is backed by a document.',
    'No file confirms the 5 finished guesthouse pages due on Wednesday 20 January.',
    'On Saturday 16 January, Amina Otieno reported finishing 5 of the 16 brochure pages, while 0 of the 16 pages are signed off by the client.',
    'The packaging machinery reply is waiting on the record until the letter is in; a copy of it counts as proven. Could you share that here?',
  ])('keeps a true line it used to cut: %s', (line) => {
    expect(aClaimTheRecordDoesNotHold(line, { ...NOTHING_SENT, ...NOBODY_TOOK_IT_HIGHER })).toBeNull();
    expect(withoutAClaimTheRecordDoesNotHold(line, { ...NOTHING_SENT, ...NOBODY_TOOK_IT_HIGHER })).toEqual({ text: line, cut: [] });
  });

  it('evidence a caller did not give is not checked, so nothing is cut on a guess', () => {
    const t = 'I have already sent reminders to Brian this week. What happened to the four items you escalated 15 days ago?';
    expect(withoutAClaimTheRecordDoesNotHold(t, {}).cut).toEqual([]);
    expect([...theKindsOfClaimIn(t)].sort()).toEqual(['a reminder sent', 'an escalation']);
  });

  it('over a stored report: an item left empty leaves its list, a field on its own is kept empty, ids are never read', () => {
    const report = {
      sharedPicture: 'I have already sent reminders to Brian this week.',
      findings: [{ id: 'f-sent-reminders-to-brian', text: 'Groundwork has reminded them twice.' }, { id: 'f2', text: 'Kevin has loaded 64 products.' }],
    };
    const r = everyClaimTheRecordHolds(report, NOTHING_SENT);
    expect(r.value).toEqual({ sharedPicture: '', findings: [{ id: 'f2', text: 'Kevin has loaded 64 products.' }] });
    expect(r.cut).toHaveLength(2);
  });
});

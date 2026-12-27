import { aCommitmentSaid } from './what-the-record-shows-over-time';

/**
 * D-17-R2-01 (20-day run, retest 2). The clear action already said when: "pay the supplier within a week of finance receiving the
 * invoice". The time given, "Within a week of receiving it", was put on the end again, so the lead read "...invoice Within a week of
 * receiving it." The time is said once, from the words that tell the time.
 */
const promise = {
  who: 'Collins Otieno', what: 'I will pay them within a week of receiving it.', action: 'pay the supplier within a week of finance receiving the invoice',
  when: 'Within a week of receiving it', statedInSession: 1, restatedIn: [], status: 'UNKNOWN', theySaidIt: true, saidWordForWord: false,
};

describe('a promise says its time once', () => {
  it('the action that already holds the time is not given it again', () => {
    const line = aCommitmentSaid(promise, 1);
    expect(line).toContain('committed to pay the supplier within a week of finance receiving the invoice.');
    expect(line).not.toMatch(/invoice within a week of receiving it/i);
    expect(line).not.toContain('said it would be done');
  });

  it('a time the action does not hold is still said', () => {
    const line = aCommitmentSaid({ ...promise, action: 'pay the supplier', when: 'by Friday' }, 1);
    expect(line).toMatch(/by Friday/);
  });
});

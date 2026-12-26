import { aCommitmentSaid, commitmentsOverTime } from './what-the-record-shows-over-time';

/**
 * D-216 (20-day run, retest 3 and 10): Baraka, an admin who does not read Musa's words, read "In check-in 4, Musa Kiprono made a
 * commitment, which is in the record. The time Musa Kiprono gave for it was on Wednesday." The day it was made gives the time its meaning.
 */
describe('a promise whose words this reader does not read', () => {
  const base = { who: 'Musa Kiprono', what: '', when: 'on Wednesday', statedInSession: 4, restatedIn: [] as number[], status: 'UNKNOWN', theySaidIt: true };

  it('says the day it was made and the time in one sentence', () => {
    expect(aCommitmentSaid({ ...base, statedOn: '6 January' }, 4))
      .toBe('On 6 January, Musa Kiprono made a commitment and said it would be done on Wednesday. Nobody has said yet whether it happened.');
  });

  it('takes the day from when the record wrote the promise', () => {
    const [row] = commitmentsOverTime([{
      id: 'c1', participantId: 'musa', text: '', whenSaid: 'on Wednesday', theySaidIt: true, status: 'UNKNOWN', source: 'CHECK_IN',
      statedInSession: 4, saidAgainIn: [], createdAt: '2027-01-06T08:30:00Z',
    }], () => 'Musa Kiprono', 4);
    /* With its date since D-216: a Wednesday said on Wednesday 6 January is that day. */
    expect(row.say).toMatch(/^On 6 January, Musa Kiprono made a commitment and said it would be done on Wednesday 6 January( 2027)?\. Nobody has said yet whether it happened\.$/);
  });

  it('a row kept before the day was stored reads as it did', () => {
    expect(aCommitmentSaid(base, 4)).toBe('In check-in 4, Musa Kiprono made a commitment, which is in the record. Musa Kiprono said it would be done on Wednesday. Nobody has said yet whether it happened.');
  });
});

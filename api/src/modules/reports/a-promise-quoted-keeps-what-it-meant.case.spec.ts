import { aCommitmentSaid, theCommitmentsAsThePromisesStand } from './what-the-record-shows-over-time';

/**
 * D-216, REOPENED (20-day run). Musa Kiprono said "I will check their papers on Wednesday." and the record holds what it meant, to check
 * the papers for the two vessels. Where his words may be read, the line quoted them alone and lost the vessels. It now says what he would
 * do and when, with the day's date, and then his words as he said them.
 */
const musa = {
  who: 'Musa Kiprono', what: 'I will check their papers on Wednesday.', action: 'check the papers for the two vessels', when: 'on Wednesday',
  statedInSession: 1, statedAt: new Date('2027-01-11T08:00:00Z'), restatedIn: [], status: 'UNKNOWN', theySaidIt: true, saidWordForWord: true,
};

describe('a promise quoted keeps what it meant and when', () => {
  it('says the vessels, the day with its date, and his words', () => {
    const line = aCommitmentSaid(musa, 1);
    expect(line).toContain('Musa Kiprono said they would check the papers for the two vessels on Wednesday 13 January 2027.');
    expect(line).toContain('Their words were, "I will check their papers on Wednesday."');
  });

  it('to Musa himself it says "you" and "your words"', () => {
    const line = aCommitmentSaid({ ...musa, who: 'You' }, 1);
    expect(line).toContain('you said you would check the papers for the two vessels on Wednesday 13 January 2027. Your words were, "I will check their papers on Wednesday."');
  });

  /* A record from before 2 January 2027 may hold his name in front of the action, and it read "said they would musa Kiprono will check ...". */
  it('says his name once, where an older record holds it in the action too', () => {
    const old = { ...musa, action: 'Musa Kiprono will check the papers for the two vessels' };
    const right = 'would check the papers for the two vessels on Wednesday 13 January 2027.';
    expect(aCommitmentSaid(old, 1)).toContain(`Musa Kiprono said they ${right}`);
    expect(aCommitmentSaid({ ...old, action: 'Musa will check the papers for the two vessels' }, 1)).toContain(`Musa Kiprono said they ${right}`);
    expect(aCommitmentSaid({ ...old, who: 'You', maker: 'Musa Kiprono' }, 1)).toContain(`you said you ${right}`);
    /* To a reader who may not read his words, it is said from the action alone. */
    expect(aCommitmentSaid({ ...old, saidWordForWord: false }, 1)).toContain('Musa Kiprono committed to check the papers for the two vessels.');
    /* His name as the subject in any other way cannot follow "would": his own words stand. */
    expect(aCommitmentSaid({ ...old, action: 'Musa Kiprono checks the papers' }, 1)).toContain('Musa Kiprono said, "I will check their papers on Wednesday."');
  });

  it('the served page reads it right for the lead and for Musa', () => {
    const row = { ...musa, id: 'c1', participantId: 'p-musa', action: 'Musa Kiprono will check the papers for the two vessels', say: '' } as any;
    const as = (reader: string) => theCommitmentsAsThePromisesStand([row], [], 1, { readerParticipantId: reader })[0].say;
    expect(as('p-lead')).toContain('Musa Kiprono said they would check the papers');
    expect(as('p-musa')).toContain('you said you would check the papers');
  });

  it('a promise whose words already say it all is quoted as before', () => {
    expect(aCommitmentSaid({ ...musa, action: 'I will check their papers on Wednesday' }, 1)).toContain('In check-in 1, Musa Kiprono said, "I will check their papers on Wednesday."');
  });
});

import { theLineWithoutItsDanglingJoin as tidy } from './half-a-sentence-is-not-a-line-in-a-report';

describe('half a sentence is not a line in a report', () => {
  it('takes the join off the half that got it', () => {
    expect(tidy('and confirm the new numbers with Amir.')).toBe('Confirm the new numbers with Amir.');
  });

  it('handles the other joins the same way', () => {
    expect(tidy('but Rita is ahead')).toBe('Rita is ahead');
    expect(tidy('so, I will move his number')).toBe('I will move his number');
    expect(tidy('then we review it in March')).toBe('We review it in March');
  });

  it('leaves a sentence that never had one exactly as it was', () => {
    const hers = 'I will speak to Rita on Thursday.';
    expect(tidy(hers)).toBe(hers);
  });

  it('does not touch a word that only starts with a join', () => {
    expect(tidy('Android rollout is late')).toBe('Android rollout is late');
    expect(tidy('Sotira has not replied')).toBe('Sotira has not replied');
  });

  it('leaves a clause opener alone, because it means something', () => {
    expect(tidy('if procurement clears, we close in March')).toBe('if procurement clears, we close in March');
    expect(tidy('because he was pulled onto onboarding')).toBe('because he was pulled onto onboarding');
  });

  it('changes nothing else about her words, including the middle of the line', () => {
    expect(tidy('and he has not really started, and nobody asked him to')).toBe(
      'He has not really started, and nobody asked him to',
    );
  });

  it('keeps a fragment that is nothing but the join rather than storing an empty line', () => {
    expect(tidy('And.')).toBe('And.');
  });
});

/*
 * D-03-R5-02 (20-day run, retest 5). Brian wrote "Hi Patrick, so far 5 of the 14 fridges are in, ..." and his record line read "Far 5 of the
 * 14 fridges are in". Read with what he typed, a join comes off only where his sentence was split into two kept lines.
 */
describe('a join comes off only where their sentence was split (D-03-R5-02)', () => {
  const brian = ['Hi Patrick, so far 5 of the 14 fridges are in, at Kagadi HC IV, Muhorro, Kyenzige, Mabaale and Kasambya. The panels for Rugashari did not arrive, the supplier says next Wednesday.'];
  it('keeps "so far" whole when nothing kept was split off before it', () => {
    expect(tidy('so far 5 of the 14 fridges are in, at Kagadi HC IV, Muhorro, Kyenzige, Mabaale and Kasambya.', { typed: brian, otherLines: ['The panels for Rugashari did not arrive, the supplier says next Wednesday.'] }))
      .toBe('So far 5 of the 14 fridges are in, at Kagadi HC IV, Muhorro, Kyenzige, Mabaale and Kasambya.');
  });
  it('still takes the join off the second half of a sentence split into two lines', () => {
    const hers = ['I will speak to Rita on Thursday and confirm the new numbers with Amir.'];
    expect(tidy('and confirm the new numbers with Amir.', { typed: hers, otherLines: ['I will speak to Rita on Thursday'] })).toBe('Confirm the new numbers with Amir.');
  });
});

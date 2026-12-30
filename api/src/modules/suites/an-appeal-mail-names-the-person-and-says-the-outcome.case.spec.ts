import { anAppealWaitsForYou, pleaseAddASecondAdmin, theAppealWasDecided } from './a-review-appeal';

/** The appeal mails (after-piece check, 8 October): a person who is named is called by name, not "their", and a decided appeal says what was decided. */
describe('the appeal mails, as each person reads them', () => {
  /* Changed 30 December 2026 (every email looks right): the outcome is the headline, the first thing read when it is opened. */
  const read = (m: { subject: string; headline: string; lines: string[]; steps?: string[] }) => [m.subject, m.headline, ...m.lines, ...(m.steps ?? [])].join(' ');

  it('never says "their" of the person who is named', () => {
    for (const m of [anAppealWaitsForYou('Grace', 'Imani', 'Baraka'), pleaseAddASecondAdmin('Baraka', 'Imani', true), pleaseAddASecondAdmin('Baraka', 'Imani', false)]) {
      expect(read(m)).not.toMatch(/\btheir (review|side|reasons)\b/);
      expect(read(m)).toMatch(/^Imani appealed/);
    }
  });

  it('the person is told the decision stands, or was changed', () => {
    const stays = theAppealWasDecided('Imani', 'Grace', true, 'Imani', 'stands');
    expect([stays.subject, stays.headline]).toEqual(['Your appeal has been decided', 'The decision stays the same']);
    const changed = theAppealWasDecided('Imani', 'Grace', true, 'Imani', 'changed');
    expect([changed.subject, changed.headline]).toEqual(['Your appeal has been decided', 'The decision has changed']);
  });

  it('the reviewer is told the same, in their own words, and neither is given the reasons', () => {
    const m = theAppealWasDecided('Baraka', 'Grace', false, 'Imani', 'changed');
    expect([m.subject, m.headline]).toEqual(['Imani’s appeal has been decided', 'Your decision has changed']);
    expect(m.lines).toEqual(['Grace, an admin, read Imani’s appeal of a review and decided.']);
    expect(theAppealWasDecided('Baraka', 'Grace', false, 'Imani', 'stands').headline).toBe('Your decision stays the same');
    expect(read(m)).not.toMatch(/reasons? (are|is|were)|because/i);
  });
});

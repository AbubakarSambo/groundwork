import { inOurWords, readsTheirExactWords } from './who-reads-their-exact-words';

/**
 * WHAT AN ADMIN OUTSIDE A CHECK-IN READS, SENTENCE BY SENTENCE (Hafsah's decision, 22 November 2026). A quotation goes with what it was
 * part of, and what is left is a finished sentence of Groundwork's own, never a stand-in.
 */
const said = (t: string, lines: string[] = []) => (inOurWords({ a: t } as any, lines) as any).a;

describe('a sentence, read by an admin outside the check-in', () => {
  it('a commitment set between commas goes with its commas', () => {
    expect(said(`Has Femi Okonkwo's commitment, "I will call them again", happened, or is it still wanted?`)).toBe("Has Femi Okonkwo's commitment happened, or is it still wanted?");
    expect(said(`Is Kwame Mensah's commitment, "I'll be following up with each client directly over the next week", done, or still to do?`)).toBe("Is Kwame Mensah's commitment done, or still to do?");
  });
  it('a sentence that says what somebody said goes, and the rest stays', () => {
    expect(said('Rukia Mwangi set this aim. Rukia Mwangi said, "I still do about 30 of those a week myself".')).toBe('Rukia Mwangi set this aim.');
    expect(said('Rukia said “The price list went out. All four shops have it.” The shops have not ordered yet.')).toBe('The shops have not ordered yet.');
  });
  it('a line said word for word with no marks round it goes with its sentence', () => {
    expect(said('Rukia said The price list went out to all four shops on Monday. The shops have not ordered yet.', ['The price list went out to all four shops on Monday.'])).toBe('The shops have not ordered yet.');
  });
  it('a short title in marks is nobody\'s line, and stays', () => {
    expect(said('The file is called "Q3 plan" and is due on Friday.')).toBe('The file is called "Q3 plan" and is due on Friday.');
  });
});

describe('who reads the exact words', () => {
  const ground = { initiatorId: 'u-amina', createdByUserId: 'u-setup', participants: [{ userId: 'u-rukia', leftAt: null }, { userId: 'u-gone', leftAt: new Date() }] };
  it('the lead, the admin who set it up and the people in it do; an admin outside it and somebody who left do not', () => {
    expect(['u-amina', 'u-setup', 'u-rukia', 'u-juma', 'u-gone'].map((u) => readsTheirExactWords(ground, u))).toEqual([true, true, true, false, false]);
  });
});

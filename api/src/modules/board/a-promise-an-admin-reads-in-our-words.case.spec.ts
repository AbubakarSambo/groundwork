import { AMINA, JUMA, boardAs, commitment } from './the-switchboards-sections-harness';

/**
 * A PROMISE, AS AN ADMIN OUTSIDE THE CHECK-IN READS IT (20-day run, retest 9, D-216).
 *
 * Baraka, an admin who is not in Achieng's check-in, read "Musa Kiprono" above "Nobody has said yet whether it happened." with the promise
 * gone: the row quoted Musa's words and the served board then took out every sentence holding them. A reader who does not read people's
 * exact words reads that a promise was made, when, and where it stands, without the words; the lead still reads it in Rukia's.
 * Retest 10: "made a commitment, which is in the record" did not say what was promised. Hafsah's decision of 22 November gives the admin
 * Groundwork's own short summary of it, never the person's words in quotation marks.
 */
const SETUP = { commitments: [commitment('k-1', 'p-rukia', 'I will check their papers on Wednesday.', { saidWordForWord: true, statedInSession: 1 })] };

describe('a promise on the Work plan', () => {
  it('the admin outside the check-in reads what was promised in Groundwork\'s own summary and where it stands, never in quotation marks', async () => {
    expect((await boardAs(SETUP, ...JUMA)).workPlan?.[0]?.says).toBe('In check-in 1, Rukia Mwangi committed to check their papers on Wednesday 2 September. Nobody has said yet whether it happened.');
  });
  it('the lead still reads Rukia\'s own words in quotation marks', async () => {
    expect((await boardAs(SETUP, ...AMINA)).workPlan?.[0]?.says).toBe('In check-in 1, Rukia Mwangi said, "I will check their papers on Wednesday." Nobody has said yet whether it happened.');
  });
});

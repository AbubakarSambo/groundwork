import { saidBack, NOTHING_YET } from './a-check-in-set-up-by-talking';

/*
 * D-01-R7-02 (20-day run, retest 7). Kevin set up "Water dispenser contract", one check-in, by Ask, and gave no end. The say-back named none,
 * and Neema's invitation said it closes on Wednesday 17 March, the usual length for a contract review, a day nobody said to him. The usual
 * end is worked out before his yes now (itsEndSaidBack), and the say-back says it the way the invitation does.
 */
describe('a one-time check-in says the day it closes before the yes', () => {
  it('Kevin reads that it closes on Wednesday 17 March, and that he can change it', () => {
    const said = saidBack({ ...NOTHING_YET, newOnes: [{
      name: 'Water dispenser contract', updatesOn: 'the contract terms', cadence: 'ONE_TIME', scenario: 'CONTRACT_REVIEW', endsOn: '2027-03-17', endsOnByDefault: true,
      people: [{ name: 'Neema Wambui', email: 'neema.wambui@majibora.test', organisation: 'Maji Bora Water Ltd', invited: { byEmail: true, onWhatsApp: false } }],
    } as any] });
    console.log(`WHAT KEVIN READS\n${said}`);
    expect(said).toContain('They will check in one time only, and it closes on Wednesday 17 March. Tell me if you want it to end on another day.');
  });
});

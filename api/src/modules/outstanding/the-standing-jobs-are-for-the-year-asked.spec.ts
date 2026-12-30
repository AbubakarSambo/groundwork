import { ensureThePrincipalsJobs } from './the-persistent-jobs';
import { anOrganisationForAnExecutive, ORG } from './an-organisation-for-an-executive';
import { theArrangementChecked, theArrangementSaidBack } from '../assistant/an-arrangement-said-in-ask';

/**
 * THE STANDING JOBS ARE FOR THE YEAR ASKED, NOT THE YEAR ON THE CLOCK (retest 26, D-17-R26-02).
 *
 * On 21 January 2027 Janet added Peninah Cherono for "the department's 2026 year-end report". The say-back kept 2026, and on her yes the jobs
 * were made as "2027 annual report and presentation" and "2027 outstanding matters and 2028 carry-forward register", from the clock.
 */
const NOW = new Date('2027-01-21T16:52:00Z');
const MESSAGE = 'Please add Peninah Cherono, peninah@county.test, our principal, and start the department\'s 2026 year-end report.';

describe('Janet asks for Peninah\'s 2026 year-end report in January 2027', () => {
  it('the reading keeps 2026, and it is said back', () => {
    const read = theArrangementChecked({ seniorPerson: { firstName: 'Peninah', lastName: 'Cherono', email: 'peninah@county.test', role: 'principal', yearEndWork: true, yearEndFor: 2026 } }, MESSAGE, []);
    expect(read?.seniorPerson).toMatchObject({ yearEndWork: true, yearEndFor: 2026 });
    expect(theArrangementSaidBack(read!, [])).toContain('I will also start Peninah’s 2026 year-end report and the register of outstanding matters.');
  });

  it('the two jobs are made for 2026', async () => {
    const o = anOrganisationForAnExecutive(NOW);
    await ensureThePrincipalsJobs(o.prisma, { organizationId: ORG, principalUserId: 'u-ebele', now: NOW, year: 2026 });
    const rows = o.tables.persistentJob.rows;
    expect(rows.map((r: any) => r.title)).toEqual(['2026 annual report and presentation', '2026 outstanding matters and 2027 carry-forward register']);
    /* Changed 27 December 2026 (retest 35, D-17-R33-01): no deadline nobody gave. */
    for (const r of rows) expect(r.deadline ?? null).toBeNull();
  });
});

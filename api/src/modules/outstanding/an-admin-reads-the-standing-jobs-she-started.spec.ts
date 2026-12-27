import { ensureThePrincipalsJobs } from './the-persistent-jobs';
import { anOrganisationForAnExecutive, ORG } from './an-organisation-for-an-executive';
import { theRecordTheyMayRead } from '../assistant/a-question-is-answered-from-the-documents';

/**
 * AN ADMIN READS THE STANDING JOBS SHE STARTED (retest 32, D-17-R32-01).
 *
 * Janet, the admin, started Rose's two standing jobs. Two days later she asked "What standing work have we set up for Rose Chepkemoi, and has any
 * of it started?" and was told "Nothing about Rose Chepkemoi or any standing work set up for Rose Chepkemoi has come to you here." Ask read the
 * year-end draft, which is made only once the record holds something, and never the jobs. What Ask reads is checked here for each reader.
 */
const NOW = new Date('2027-01-23T13:00:00Z');
const jobsRead = async (o: ReturnType<typeof anOrganisationForAnExecutive>, userId: string) =>
  (await theRecordTheyMayRead(o.prisma, { organizationId: ORG, userId, question: 'What standing work have we set up for Ebele, and has any of it started?' }, NOW))
    .find((d) => d.fileName === 'the standing jobs Groundwork runs for senior people')?.content ?? null;

describe('the standing jobs, as Ask reads them for each reader', () => {
  const started = async () => {
    const o = anOrganisationForAnExecutive(NOW);
    await ensureThePrincipalsJobs(o.prisma, { organizationId: ORG, principalUserId: 'u-ebele', now: NOW, year: 2026 });
    for (const r of o.tables.persistentJob.rows) r.createdAt = new Date('2027-01-21T22:02:00Z');
    return o;
  };

  it('the admin who starts them reads both, by name, with where each stands', async () => {
    const said = await jobsRead(await started(), 'u-grace');
    expect(said).toBe([
      '"2026 annual report and presentation" is a standing job Groundwork runs for Ebele Bello, started on 21 January 2027. It is collecting what the team says and shows, and has no draft yet. Nothing has reached it yet. It is due by 31 December 2026.',
      '"2026 outstanding matters and 2027 carry-forward register" is a standing job Groundwork runs for Ebele Bello, started on 21 January 2027. It is collecting what the team says and shows, and has no draft yet. Nothing has reached it yet. It is due by 31 December 2026.',
    ].join('\n'));
  });

  it('she reads her own as hers, and somebody she lets act for her reads them too', async () => {
    const o = await started();
    expect(await jobsRead(o, 'u-ebele')).toContain('a standing job Groundwork runs for you,');
    o.tables.delegate.rows.push({ id: 'dg-1', organizationId: ORG, principalUserId: 'u-ebele', delegateUserId: 'u-amina', delegateEmail: 'amina@example.com', revokedAt: null });
    expect(await jobsRead(o, 'u-amina')).toContain('runs for Ebele Bello');
  });

  it('a colleague who is neither an admin nor acting for her reads nothing of them, and never the next step, which names the team', async () => {
    const o = await started();
    expect(await jobsRead(o, 'u-ibrahim')).toBeNull();
    expect(await jobsRead(o, 'u-tunde')).toBeNull();
    expect(await jobsRead(o, 'u-grace')).not.toContain('Gather what the team');
  });
});

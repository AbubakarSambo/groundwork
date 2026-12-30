/* Changed 22 November 2026 (release test): "handoffs" in what a lead reads is work jargon, so the mails say "people are still waiting on two things" and the like; the expectations below follow the new words. */
import { anEmailAsRead } from './an-email-as-it-is-read-for-specs';
import { sendTheReportFollowUps, theFollowUpWords } from './the-report-follow-up';
import { theFirstOpenDifference } from './the-first-insight';
import { ENGAGEMENT_MOMENT_KEY as RELEASE_MOMENT_KEY } from './the-engagement-release-moment';

/**
 * JOURNEY 6 AGAIN, WITH THE FINDING (engagement spec sections 11 and 36), AS WAIRIMU READS IT.
 *
 * A week after the shared picture for "Sales team, Q4" went out, with no next check-in held, she is sent one message. It used to say only how many things
 * had moved. It now says what the picture found the people differ on, and that no check-in has been held since, so it has not been looked at again. It does
 * not say the difference is "unresolved", because only a later check-in could say so. Where the report cannot be read for her, the message is what it was.
 */
const WENT_OUT = new Date('2026-10-12T09:00:00Z');
const NOW = new Date('2026-10-20T10:00:00Z');

function world(theDifference?: (r: any) => Promise<string | null>) {
  const told = new Set<string>();
  const sent: any[] = [];
  const asked: any[] = [];
  const prisma: any = {
    platformSetting: {
      findUnique: jest.fn(async ({ where }: any) => (where.key === RELEASE_MOMENT_KEY ? { value: { at: '2026-10-01T00:00:00Z' } } : told.has(where.key) ? { key: where.key } : null)),
      create: jest.fn(async ({ data }: any) => { told.add(data.key); return data; }),
    },
    report: { findMany: jest.fn(async () => [{ groundId: 'g1', releasedAt: WENT_OUT, releasedSessions: [1, 2], ground: { label: 'Sales team, Q4', scenario: 'ALIGNMENT', organizationId: 'org1', initiatorId: 'u-w', initiator: { email: 'wairimu@x.test', firstName: 'Wairimu', deletedAt: null, isActive: true } } }]) },
    checkIn: { findFirst: jest.fn(async () => null) },
    groundCommitment: { count: jest.fn(async ({ where }: any) => (where.status === 'DONE' ? 2 : 4)) },
    /* Changed 23 December 2026 (one-source plan, step 1): a wait has ended when it was cleared or its item was said to be done, read by the one
       owner (theWaitsEndedBetween), which reads the rows and their days rather than counting rows marked cleared. */
    groundDependency: { count: jest.fn(async () => 3), findMany: jest.fn(async () => Array.from({ length: 1 }, () => ({ status: 'CLEARED', clearedAt: new Date(WENT_OUT.getTime() + 60_000) }))) },
  };
  const email = { sendTheReportFollowUp: jest.fn(async (to: string, mail: { subject: string; html: string }) => { sent.push({ to, ...anEmailAsRead(mail) }); return 'sent'; }) };
  const wrapped = theDifference ? async (r: any) => { asked.push(r); return theDifference(r); } : undefined;
  return { run: () => sendTheReportFollowUps({ prisma, email, frontendUrl: 'https://app.test/', theDifference: wrapped }, NOW), sent, asked };
}

describe('the follow-up names what the people differ on', () => {
  it('in the body, as the lead is served the latest picture', async () => {
    const w = world(async () => 'the people differ on "Who owns the next step with the distributor"');
    expect(await w.run()).toEqual({ tried: 1 });
    expect(w.asked).toEqual([{ groundId: 'g1', organizationId: 'org1', leadUserId: 'u-w', lastReleasedSession: 2 }]);
    /* Changed 30 December 2026 (every email looks right): the finding is the first thing in the body, under its heading, and not in the subject. */
    const read = [w.sent[0].subject, ...w.sent[0].lines].join(' ');
    const at = w.sent[0].lines.indexOf('The report found');
    expect(w.sent[0].lines.slice(at)).toEqual([
      'The report found', 'The people differ on "Who owns the next step with the distributor".', 'Nobody has checked in since, so I can’t say if that has changed.',
      'Since then',
      'Done: two things people said they would do', 'Cleared: people stopped waiting for one thing',
      'Still waiting: three things people need from somebody', 'Still open: four things people said they would do',
      'What to do next', expect.stringMatching(/^I suggest /),
      'See where it stands',
    ]);
    expect(read).not.toMatch(/unresolved|;| - |→/);
    /* Which check-in it is about: a lead may run several. */
    expect(read).toContain('Sales team, Q4');
  });

  it('is what it was where the report cannot be read for her, or names nothing open', async () => {
    for (const w of [world(async () => null), world(async () => { throw new Error('not let in'); }), world()]) {
      await w.run();
      expect(w.sent[0].lines.slice(0, 4)).toEqual(['A week after your report', 'This is about Sales team, Q4.', 'Since then', 'Done: two things people said they would do']);
      expect(w.sent[0].words).not.toMatch(/differ on|The report found/);
    }
  });
});

describe('the difference is read from the served report', () => {
  it('a phrase is "The people differ on ...", as a whole sentence', () => {
    expect(theFirstOpenDifference({ whereThingsStand: { open: ['', 'The unit of measurement for success.', 'Pricing'] } })).toBe('The people differ on "The unit of measurement for success".');
  });
  it('a whole sentence is the sentence itself, so it does not read "differ on" a sentence', () => {
    expect(theFirstOpenDifference({ whereThingsStand: { open: ['Who owns the next step with the distributor is not agreed upon by the team.'] } })).toBe('Who owns the next step with the distributor is not agreed upon by the team.');
  });
  it('a long one is said whole in the body and not in the subject', () => {
    const long = 'the team\'s progress toward the 120,000,000 objective cannot be calculated because team members are measuring their contributions in different units';
    const w = anEmailAsRead(theFollowUpWords('Q4 priorities', { done: 0, cleared: 0, waiting: 0, open: 0, difference: long }, 'https://app.test/b'));
    expect(w.subject).toBe('What has changed since your report');
    expect(w.lines.slice(1, 4)).toEqual(['This is about Q4 priorities.', 'The report found', `T${long.slice(1)}.`]);
  });
  it('nothing for a report with nothing open, or one withheld until the person answers', () => {
    expect(theFirstOpenDifference({ whereThingsStand: { open: [] } })).toBeNull();
    expect(theFirstOpenDifference({ withheldUntilYouAnswer: true, whereThingsStand: { open: ['x'] } })).toBeNull();
    expect(theFirstOpenDifference(null)).toBeNull();
  });
  it('and the words alone carry it only when it is given', () => {
    const w = anEmailAsRead(theFollowUpWords('X', { done: 0, cleared: 0, waiting: 0, open: 0, difference: 'who signs off is not agreed' }, 'https://app.test/b'));
    expect(w.lines.slice(1, 5)).toEqual(['This is about X.', 'The report found', 'Who signs off is not agreed.', 'Nobody has checked in since, so I can’t say if that has changed.']);
    expect(anEmailAsRead(theFollowUpWords('X', { done: 0, cleared: 0, waiting: 0, open: 0 }, 'https://app.test/b')).words).not.toContain('The report found');
  });
});

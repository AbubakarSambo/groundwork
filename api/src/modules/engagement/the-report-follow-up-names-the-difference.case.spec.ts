/* Changed 22 November 2026 (release test): "handoffs" in what a lead reads is work jargon, so the mails say "people are still waiting on two things" and the like; the expectations below follow the new words. */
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
  const email = { sendTheReportFollowUp: jest.fn(async (to: string, subject: string, lines: string[]) => { sent.push({ to, subject, lines }); return 'sent'; }) };
  const wrapped = theDifference ? async (r: any) => { asked.push(r); return theDifference(r); } : undefined;
  return { run: () => sendTheReportFollowUps({ prisma, email, frontendUrl: 'https://app.test/', theDifference: wrapped }, NOW), sent, asked };
}

describe('the follow-up names what the people differ on', () => {
  it('in the subject and the body, as the lead is served the latest picture', async () => {
    const w = world(async () => 'the people differ on "Who owns the next step with the distributor"');
    expect(await w.run()).toEqual({ tried: 1 });
    expect(w.asked).toEqual([{ groundId: 'g1', organizationId: 'org1', leadUserId: 'u-w', lastReleasedSession: 2 }]);
/* Changed 22 November 2026 (release test, bug 38): the report's sentence is never put after a comma any more ("In \"X\", One participant's..."); it leads, as written, and the check-in follows it. */
    expect(w.sent[0].subject).toBe('The people differ on "Who owns the next step with the distributor", in "Sales team, Q4", and it has not been looked at again');
    expect(w.sent[0].lines).toEqual([
      expect.stringMatching(/^Hello Wairimu\. The report for "Sales team, Q4" went out on /),
      'The report found this. The people differ on "Who owns the next step with the distributor". No check-in has been held since, so that has not been looked at again.',
      'Since then, two things people said they would do were done and people stopped waiting on one thing.',
      'People are still waiting on three things and four things people said they would do are still open.',
      expect.stringMatching(/^Groundwork suggests /),
    ]);
    const read = [w.sent[0].subject, ...w.sent[0].lines].join(' ');
    expect(read).not.toMatch(/unresolved|;| - |→/);
  });

  it('is what it was where the report cannot be read for her, or names nothing open', async () => {
    for (const w of [world(async () => null), world(async () => { throw new Error('not let in'); }), world()]) {
      await w.run();
      expect(w.sent[0].subject).toBe('Three things on "Sales team, Q4" moved after the report, and people wait on three things');
      expect(w.sent[0].lines.join(' ')).not.toContain('differ on');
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
    const w = theFollowUpWords('W', 'Q4 priorities', WENT_OUT, { done: 0, cleared: 0, waiting: 0, open: 0, difference: long });
    expect(w.subject).toBe('In "Q4 priorities", a difference the report found has not been looked at again');
    expect(w.lines[1]).toBe(`The report found this. T${long.slice(1)}. No check-in has been held since, so that has not been looked at again.`);
  });
  it('nothing for a report with nothing open, or one withheld until the person answers', () => {
    expect(theFirstOpenDifference({ whereThingsStand: { open: [] } })).toBeNull();
    expect(theFirstOpenDifference({ withheldUntilYouAnswer: true, whereThingsStand: { open: ['x'] } })).toBeNull();
    expect(theFirstOpenDifference(null)).toBeNull();
  });
  it('and the words alone carry it only when it is given', () => {
    const w = theFollowUpWords('W', 'X', WENT_OUT, { done: 0, cleared: 0, waiting: 0, open: 0, difference: 'who signs off is not agreed' });
    expect(w.lines[1]).toBe('The report found this. Who signs off is not agreed. No check-in has been held since, so that has not been looked at again.');
    expect(w.subject).toBe('Who signs off is not agreed, in "X", and it has not been looked at again');
    expect(theFollowUpWords('W', 'X', WENT_OUT, { done: 0, cleared: 0, waiting: 0, open: 0 }).lines.join(' ')).not.toContain('found this');
  });
});

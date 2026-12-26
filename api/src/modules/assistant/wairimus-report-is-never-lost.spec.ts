/**
 * HER REPORT IS NEVER LOST, AND SHE IS GREETED ONCE (channels month, run 11, R11-16).
 *
 * Wairimu gave her annual report everything it needed, and a week later "How is the report coming along?" was answered by email
 * "Hello Wairimu,\n\nHello Wairimu. I do not have any details about that report yet." The one reader of waiting work (aSayBackWaitingFor), which
 * Ask's next reply and the lead's morning both read, did not know of a report at all; and the email's greeting was written twice, once by the
 * email and once by the model.
 */
import { aSayBackWaitingFor } from './a-check-in-set-up-by-talking';
import { NO_SCREEN_PROMPT } from './a-reply-for-someone-with-no-screen';
import { READ_THEIR_WORDS_PROMPT } from '../reports-on-request/the-report-on-request';

const ORG = 'org-kijani';

function aWorld(report: { status: string } | null) {
  const tables: any = {
    assistantProposal: { findMany: async () => [] },
    person: { findFirst: async ({ where }: any) => (where.externalId === 'x-wairimu' ? { linkedUserId: 'u-wairimu' } : null) },
    persistentJob: { findMany: async () => [] },
    reportOnRequest: {
      findFirst: async ({ where }: any) => (report && where.userId === 'u-wairimu' && where.status.in.includes(report.status) ? { id: 'req-1', createdAt: new Date('2027-01-14T12:30:00Z'), ...report } : null),
    },
  };
  return new Proxy(tables, { get: (t, m: string) => t[m] ?? new Proxy({}, { get: () => async () => null }) });
}

describe('a report she asked for is part of what waits on her (R11-16)', () => {
  it('waiting for her go-ahead, Ask and her morning say so, in words she can answer', async () => {
    const waiting = await aSayBackWaitingFor(aWorld({ status: 'gathering' }), ORG, 'x-wairimu');
    console.log(`WAIRIMU'S NEXT REPLY ENDS\n${waiting?.line}`);
    expect(waiting?.line).toBe('The report you asked for on 14 January 2027 still waits for your yes to go ahead. Reply yes and I will send you its outline, or send me anything else you want in it first.');
  });

  it('its outline sent and not yet answered, they say the outline waits for her yes', async () => {
    const waiting = await aSayBackWaitingFor(aWorld({ status: 'outline' }), ORG, 'x-wairimu');
    expect(waiting?.line).toBe('The outline of the report you asked for on 14 January 2027 still waits for your yes. Reply yes and I will write the report, or tell me what to change.');
  });

  it('a report being written, or none, is not said to wait on her', async () => {
    expect(await aSayBackWaitingFor(aWorld({ status: 'writing' }), ORG, 'x-wairimu')).toBeNull();
    expect(await aSayBackWaitingFor(aWorld(null), ORG, 'x-wairimu')).toBeNull();
  });

  it('the reading of her words takes "Please go ahead" as her go-ahead, and "How is the report coming along?" as asking where it stands', () => {
    expect(READ_THEIR_WORDS_PROMPT).toContain('or tell Groundwork to go ahead');
    expect(READ_THEIR_WORDS_PROMPT).toContain('- where: at gathering, outline or writing, they ask how the report is coming along');
  });

  it('the reply written for an email never greets her itself, because the email greets her once', () => {
    expect(NO_SCREEN_PROMPT).toContain('Never begin with a greeting or their name: where a greeting is needed, it is added to your reply.');
  });
});

/*
 * A REPORT THAT COMES EVERY QUARTER IS NOT INVISIBLE (channels month, run 11, R11-28). Set up in February for the board, it is said in Ask's next
 * reply and in her morning in the week before it is written, with where it goes and how to change or stop it; before that week, nothing.
 */
describe('a report that comes every quarter is said when it is due soon (R11-28)', () => {
  const quarterly = { id: 'req-q', status: 'scheduled', outline: { every: 'quarter', about: 'a short report for the board' }, periodSaid: null, periodFrom: new Date('2027-01-01'), periodTo: new Date('2027-03-31'), channel: 'email', replyTo: { email: 'wairimu@kijani.test' } };
  const withTheClock = async (at: string) => {
    const before = { c: process.env.LOCAL_TEST_CLOCK, a: process.env.LOCAL_TEST_CLOCK_ALLOWED };
    process.env.LOCAL_TEST_CLOCK = at; process.env.LOCAL_TEST_CLOCK_ALLOWED = 'true';
    const world = aWorld(null);
    world.reportOnRequest.findMany = async ({ where }: any) => (where.userId === 'u-wairimu' && where.status === 'scheduled' ? [quarterly] : []);
    try { return await aSayBackWaitingFor(world, ORG, 'x-wairimu'); } finally { process.env.LOCAL_TEST_CLOCK = before.c; process.env.LOCAL_TEST_CLOCK_ALLOWED = before.a; }
  };

  it('in the week before 1 April, Ask and her morning say it comes, where, and that she can change or stop it', async () => {
    const waiting = await withTheClock('2027-03-28T09:00:00+03:00');
    console.log(`WAIRIMU'S NEXT REPLY ENDS\n${waiting?.line}`);
    expect(waiting).toEqual({ id: 'req-q', line: 'Your short report for the board for 1 January to 31 March 2027 comes on Thursday 1 April 2027. I will write it then and send it to you by email. If you want it changed or stopped, tell me.' });
  });

  it('in February, weeks before, nothing is said', async () => {
    expect(await withTheClock('2027-02-20T09:00:00+03:00')).toBeNull();
  });
});

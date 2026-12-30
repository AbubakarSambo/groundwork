import { EmailService } from '../email/email.service';
import { AForwardFromATeamMemberService } from './a-forward-from-a-team-member.service';
import { youHaveLeft } from '../assistant/what-the-assistant-can-do';
import { aRichTable } from '../year-end/a-world-for-the-year-end';

const sendMail = jest.fn(async (_m: any) => ({}));
jest.mock('nodemailer', () => ({ createTransport: () => ({ sendMail: (m: any) => (sendMail as any)(m) }) }));

/**
 * GRACE ASKS TO LEAVE BY EMAIL, AND IS TOLD IT IS DONE (channels month, run 9, R9-2), AS SHE READS IT.
 *
 * Grace confirmed "Yes" to closing her use of Groundwork. Ask did it, which turned her sign-in off, and the reply saying it was done was then held
 * back at the mail door ("they have left, or their sign-in was deactivated"), so she heard nothing. Whether she was still here is now read once,
 * when her mail came in, so the answer to what she wrote reaches her. A mail she writes after she has left is still not answered.
 *
 * The mail door, the Ask answer and the one mail door (EmailService) are real; Ask is a stand-in that leaves, as resolveParkedLeaving does.
 */
const GOODBYE = youHaveLeft('Dormant Traders');

function graceWrites(stillHere: boolean, anotherAdmin: { firstName: string; lastName: string } | null = null) {
  sendMail.mockClear();
  const grace = { id: 'u-grace', email: 'grace@dormant.test', organizationId: 'org-d', isActive: stillHere, deletedAt: null, emailNotifications: true, firstName: 'Grace' };
  const tables: any = {
    outboxClaim: aRichTable([['key']], 'ob'), scheduledEmail: aRichTable([], 'se'), yearEndLog: aRichTable([], 'yl'),
    notification: { create: async ({ data }: any) => data, findMany: async () => [] },
    emailPreference: { findUnique: async () => null },
    emailAddressPreference: { findUnique: async () => null },
    emailDelivery: { findFirst: async () => null, create: async ({ data }: any) => data },
    organization: { findUnique: async ({ where }: any) => (where.slug === 'dormant' || where.id === 'org-d' ? { id: 'org-d', name: 'Dormant Traders', slug: 'dormant', paused: false } : null) },
    person: { findMany: async ({ where }: any) => (where?.email || where?.linkedUserId ? [{ id: 'p-grace', externalId: 'grace', organizationId: 'org-d', email: 'grace@dormant.test', givenName: 'Grace', active: true, linkedUserId: 'u-grace' }] : []), findFirst: async () => ({ id: 'p-grace', externalId: 'grace', organizationId: 'org-d', email: 'grace@dormant.test', givenName: 'Grace', active: true, linkedUserId: 'u-grace' }) },
    /* Asked for another admin: nobody, unless the test names one. */
    user: { findUnique: async () => ({ ...grace }), findFirst: async ({ where }: any = {}) => (where?.id?.not === grace.id ? anotherAdmin : { ...grace }), findMany: async () => [{ ...grace }] },
    /* Her yes to leaving, on 12 January. */
    assistantProposal: { findFirst: async ({ where }: any) => (where?.kind === 'leave_groundwork' && where?.personExternalId === 'grace' ? { resolvedAt: new Date('2027-01-12T10:10:00Z') } : null) },
    groundParticipant: { findMany: async () => [], findFirst: async () => null, findUnique: async () => null },
    inboundForward: { findUnique: async () => null, findFirst: async () => null, create: async ({ data }: any) => data },
  };
  const prisma: any = new Proxy(tables, { get: (t: any, k: string) => t[k] ?? new Proxy({}, { get: () => async () => null }) });
  const email = new EmailService({ get: () => undefined } as any, { recordSend: async () => undefined } as any, prisma);
  const whatsapp: any = {
    openCheckInsFor: async () => [], acceptTheInvitationsWaiting: async () => null, theirSessionsNow: async () => [], theCheckInsTheyRun: async () => [],
    whatAMessageIs: async () => ({ is: 'request', stops: false }),
  };
  const door = new AForwardFromATeamMemberService(prisma, email, {} as any, {} as any, whatsapp, { attachment: async () => null, body: async () => null } as any, {} as any);
  /* Ask, as it answers her yes: the Leave button's own action turns her sign-in off, then the goodbye is the answer. */
  (door as any).ask = { ask: jest.fn(async () => { grace.isActive = false; return { lane: 'stop_using_groundwork', composedBy: 'rules', blocks: [{ type: 'text', body: GOODBYE }] }; }) };
  const yes = { type: 'email.received', data: { email_id: `em-${stillHere}`, from: 'Grace Wanjiru <grace@dormant.test>', to: ['assistant+dormant@myground.work'], subject: 'Re: Groundwork', text: 'Yes, please close it.', created_at: '2027-01-12T10:10:00Z' } };
  return { door, send: () => door.handle(yes), read: () => sendMail.mock.calls.map((c) => String(c[0].text ?? '')) };
}

describe('Grace leaves by email', () => {
  it('reads the reply saying she has left, even though leaving turned her sign-in off before it went', async () => {
    const g = graceWrites(true);
    expect(await g.send()).toBe('ask');
    const read = g.read();
    console.log(`WHAT GRACE READS\n${read.join('\n---\n')}`);
    expect(read).toHaveLength(1);
    expect(read[0]).toContain(GOODBYE);
  });

  /* CHANGED 12 December 2026 (channels month, run 9, R9-8): a mail she writes after she has left was not answered, so her "I asked last week for
     my account to be closed and nothing happened" got nothing. She is now told what was done, when, and how to come back, and Ask is not asked. */
  it('a mail she writes after she has left is answered with what was done and how to come back', async () => {
    const g = graceWrites(false);
    const ask = (g as any).door.ask.ask as jest.Mock;
    expect(await g.send()).toBe('they have left');
    const read = g.read();
    console.log(`WHAT GRACE READS A WEEK LATER\n${read.join('\n---\n')}`);
    expect(read).toEqual([[
      'Hello Grace,',
      '',
      'You left Dormant Traders on 12 January, and your sign-in was turned off then. You cannot sign in to Dormant Traders any more, and nothing more is sent to you from it. What you said in your check-ins stays on the record. You were the only admin of Dormant Traders. If you want to come back, write to hello@myground.work, and the Groundwork team will turn your sign-in back on.',
      '',
      'Sent by Groundwork.',
    ].join('\n')]);
    expect(ask).not.toHaveBeenCalled();
  });

  it('with another admin there, she is told who can let her back in', async () => {
    const g = graceWrites(false, { firstName: 'Wanjiku', lastName: 'Mwangi' });
    await g.send();
    expect(g.read()[0]).toContain('If you want to come back, ask Wanjiku Mwangi, an admin of Dormant Traders, to turn your sign-in back on from the People page.');
    expect(g.read()[0]).not.toContain('hello@myground.work');
  });
});

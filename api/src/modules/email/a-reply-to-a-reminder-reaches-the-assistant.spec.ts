import { EmailService } from './email.service';

const sendMail = jest.fn(async () => ({}));
jest.mock('nodemailer', () => ({ createTransport: () => ({ sendMail: (...a: any[]) => (sendMail as any)(...a) }) }));

/**
 * REPLYING TO A REMINDER OR AN INVITATION REACHES THE ASSISTANT. What the recipient's mail program is told to reply to, for each kind of mail,
 * read where every mail passes (the one door), so a held mail and a mail sent now carry the same address.
 */
function aMailService() {
  const prisma: any = new Proxy({
    groundParticipant: { findUnique: jest.fn(async ({ where }: any) => (where.id === 'part-1' ? { groundId: 'g-1' } : null)) },
    ground: { findUnique: jest.fn(async ({ where }: any) => (where.id === 'g-1' ? { organizationId: 'org-acme' } : null)) },
    organization: { findFirst: jest.fn(async ({ where }: any) => (where.id === 'org-acme' ? { id: 'org-acme', name: 'Acme', slug: 'acme', logoKey: null } : null)) },
    notification: { create: async () => ({}) },
  }, { get: (t: any, k: string) => t[k] ?? new Proxy({}, { get: () => async () => null }) });
  return new EmailService({ get: () => undefined } as any, { recordSend: async () => undefined } as any, prisma);
}
const replyToOf = () => (sendMail.mock.calls[sendMail.mock.calls.length - 1] as any[])[0].replyTo;
const go = (e: EmailService, context: any, sender: string) => (e as any).deliverNow({ to: 'amina@example.com', subject: 'Your check-in', html: '<p>Hello</p>' }, context, sender);

beforeEach(() => sendMail.mockClear());

describe('who a reply goes to', () => {
  it('a check-in reminder goes to the assistant of the organisation the check-in belongs to', async () => {
    const e = aMailService();
    await go(e, { kind: 'REMINDER', participantId: 'part-1' }, 'sendNudge');
    expect(replyToOf()).toBe('assistant+acme@myground.work');
  });
  it('an invitation to a check-in does too, found from the check-in when there is no participant yet', async () => {
    const e = aMailService();
    await go(e, { kind: 'PARTICIPANT_INVITE', participantId: 'part-1' }, 'sendParticipantInvite');
    expect(replyToOf()).toBe('assistant+acme@myground.work');
    await go(e, { kind: 'REMINDER', groundId: 'g-1' }, 'sendNudge');
    expect(replyToOf()).toBe('assistant+acme@myground.work');
  });
  /* Changed 30 December 2026 (every email looks right): "just reply to this email" is true of every email from the organisation's assistant, so a lead's
     invitation ("Reply to this email to confirm") has the address too. Groundwork's own emails, and one whose organisation is not known, have none. */
  it('so does the invitation to lead a check-in', async () => {
    const e = aMailService();
    await go(e, { kind: 'LEAD_INVITE', participantId: 'part-1' }, 'sendLeadInvite');
    expect(replyToOf()).toBe('assistant+acme@myground.work');
  });
  it('a sign-in link, Groundwork\'s own emails and a mail with no organisation behind it have no Reply-To of ours', async () => {
    const e = aMailService();
    await go(e, { kind: 'MAGIC_LINK' }, 'sendMagicLinkEmail');
    expect(replyToOf()).toBeUndefined();
    await go(e, { kind: 'MAGIC_LINK', participantId: 'part-1' }, 'sendMagicLinkEmail');
    expect(replyToOf()).toBeUndefined();
    await go(e, { kind: 'REMINDER', participantId: 'unknown' }, 'sendNudge');
    expect(replyToOf()).toBeUndefined();
    await go(e, undefined, 'sendTheDailyUsageSummary');
    expect(replyToOf()).toBeUndefined();
  });
  it('is never the company inbox', async () => {
    const e = aMailService();
    await go(e, { kind: 'REMINDER', participantId: 'part-1' }, 'sendNudge');
    expect(String(replyToOf())).not.toMatch(/^hello@/);
  });
  it('except for the two emails of Groundwork\'s own that say "reply": an access code, and API access that has stopped', async () => {
    const e = aMailService();
    await e.sendContributorCode('amina@example.com', 'GW-1', 3);
    expect(replyToOf()).toBe('hello@myground.work');
    await e.sendApiAccessWithdrawn('amina@example.com', 'Amina', '', 'https://app.test/connect');
    expect(replyToOf()).toBe('hello@myground.work');
  });
});

import { EmailService } from '../email/email.service';
import { theirWeekInWords } from './the-participants-week';

/**
 * THE "WHO CAN SEE WHAT YOU SAY" FOOTER IS ONLY WHERE IT IS TRUE (existing-users check, section 15), AS EACH PERSON READS THE MAIL.
 *
 * Vera's week says "Only you get this email." and used to end with "The people in this check-in, including your manager, can see what you say in it."
 * Both cannot be the last word. That paragraph belongs on mail about a check-in's answers, and not on the participant's week, nor on a lead's message about
 * how many have answered, what is new, or what to do next.
 */
function door() {
  const sent: any[] = [];
  const prisma: any = {
    notification: { create: jest.fn(async () => ({})), findMany: jest.fn(async () => []) }, whatsAppSend: { findMany: jest.fn(async () => []) },
    person: { findMany: jest.fn(async () => []), findFirst: jest.fn(async () => null) }, user: { findUnique: jest.fn(async () => null), findMany: jest.fn(async () => []) },
    emailPreference: { findMany: jest.fn(async () => []) }, emailAddressPreference: { findUnique: jest.fn(async () => null), upsert: jest.fn(async () => ({ unsubscribeToken: 't' })) },
    emailDelivery: { findFirst: jest.fn(async () => null) }, groundParticipant: { findUnique: jest.fn(async () => null) }, scheduledEmail: { create: jest.fn() },
  };
  const email: any = new EmailService({ get: (k: string) => (k === 'resend.frontendUrl' ? 'https://app.test' : undefined) } as any, {} as any, prisma);
  email.isDev = () => false;
  email.theResendClient = () => ({ emails: { send: jest.fn(async (m: any) => { sent.push(m); return { data: { id: 'x' }, error: null }; }) } });
  email.delivery = { recordSend: jest.fn(async () => undefined) };
  email.holdForTheMorning = jest.fn(async () => false);
  email.writeItDown = jest.fn(async () => undefined);
  return { email, sent };
}
const THE_PARAGRAPH = /can see what you say|Groundwork is where the people involved/;
const text = (html: string) => html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');

describe('the participant\'s week', () => {
  it('says only she can read it, and does not then say her manager can read what she says', async () => {
    const d = door();
    await d.email.sendYourWeek('vera@x.test', theirWeekInWords('Vera', { kept: { kept: 3, of: 4 }, open: [], waitingOn: [], waitingOnYou: [] }, 'https://app.test/you')!);
    expect(text(d.sent[0].html)).toContain('Only you get this email.');
    expect(d.sent[0].html).not.toMatch(THE_PARAGRAPH);
  });
});

describe('a lead\'s messages about the work', () => {
  it.each([
    ['sendHeresWhatIsNew'], ['sendTheReportFollowUp'], ['sendWhoHasGoneQuiet'],
  ])('%s does not carry it', async (sender) => {
    const d = door();
    const send: any = (d.email as any)[sender].bind(d.email);
    await send('w@x.test', { subject: 's', html: '<p>Hello.</p>' });
    expect(d.sent[0].html).toContain('Hello.');
    expect(d.sent[0].html).not.toMatch(THE_PARAGRAPH);
  });
  /* Changed 27 December 2026 (the burden test: "none when nothing needs them"): these two ask nothing of the lead, so they are not sent. */
  it.each([['sendTestCheckInMovesOn'], ['sendLeadFirstCheckIn']])('%s asks nothing, so it is not sent', async (sender) => {
    const d = door();
    await (d.email as any)[sender]('w@x.test', { subject: 's', html: '<p>Hello.</p>' }, sender === 'sendLeadFirstCheckIn' ? 'p1' : { kind: 'OTHER' });
    expect(d.sent).toEqual([]);
  });
});

/* Changed 4 November 2026 (release batch 1, Hafsah: no explainer lines and no privacy notes in messages): no mail carries it now. */
describe('mail that is about what somebody said no longer carries it', () => {
  it('the reminder does not', async () => {
    const d = door();
    await d.email.sendNudge('omar@x.test', 'Kenya launch', 'https://app.test/c', undefined, undefined, null, 'p1');
    expect(d.sent[0].html).not.toMatch(/Groundwork is where the people involved/);
  });
});

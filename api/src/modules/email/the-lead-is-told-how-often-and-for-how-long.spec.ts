import { EmailService } from './email.service';
import { whenItAsks } from '../participants/when-it-asks';

const sendMail = jest.fn(async (_m: any) => ({}));
jest.mock('nodemailer', () => ({ createTransport: () => ({ sendMail: (...a: any[]) => (sendMail as any)(...a) }) }));

/**
 * D-104, day 1 retest 4. Kevin's mail opened "Hi," and neither it nor the invitations said how often the check-in runs or for how long
 * (weekly, three weeks). Read as each reader reads it: the lead named to run it, and a person invited to it.
 */
const KODI = {
  organizationId: 'org-kodi', cadence: 'WEEKLY', cadenceAnchorDay: null, cadenceDays: [], workingDays: [1, 2, 3, 4, 5], label: 'R4 Kodi release check',
  createdAt: new Date('2027-01-12T09:30:00Z'), startsAt: null, endsAt: null, timelineDays: 21, runsUntilEnded: false, initiator: { firstName: 'Kevin' },
};
function aMailService() {
  const prisma: any = new Proxy({
    ground: { findUnique: jest.fn(async () => KODI) },
    organization: { findUnique: jest.fn(async () => ({ timeZone: 'Africa/Nairobi' })) },
    groundParticipant: { findUnique: jest.fn(async () => ({ nameGiven: 'Aisha Wanjiku', user: null, ground: { organization: { slug: 'kodi' } } })) },
    notification: { create: async () => ({}) },
  }, { get: (t: any, k: string) => t[k] ?? new Proxy({}, { get: () => async () => null }) });
  return new EmailService({ get: () => undefined } as any, { recordSend: async () => undefined } as any, prisma);
}
const text = (html: string) => html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
const lastMail = () => text((sendMail.mock.calls[sendMail.mock.calls.length - 1] as any[])[0].html);

beforeEach(() => sendMail.mockClear());

describe('how often a check-in runs and for how long', () => {
  it('is said in one sentence, with its last day', () => {
    expect(whenItAsks({ ...KODI, leadFirstName: 'Kevin', until: new Date('2027-02-02T09:30:00Z'), timeZone: 'Africa/Nairobi' }))
      .toBe('It asks about R4 Kodi release check every week, from 8am, until 2 February 2027, and takes about ten minutes.');
    expect(whenItAsks({ ...KODI, leadFirstName: 'Kevin', until: 'ended' }))
      .toBe('It asks about R4 Kodi release check every week, from 8am, until Kevin ends it, and takes about ten minutes.');
  });

  it('the lead is told who asked, which check-in, and it', async () => {
    await aMailService().sendLeadInvite('kevin@kodi.test', 'Kevin', 'Wanjiru', 'R4 Kodi release check', 'https://x.test', { kind: 'LEAD_INVITE', groundId: 'g1' });
    const said = lastMail();
    expect(said).toMatch(/Wanjiru asked you to lead a check-in .*It’s called R4 Kodi release check/);
    expect(said).toContain('It asks about R4 Kodi release check every week, from 8am, until 2 February 2027, and takes about ten minutes.');
  });

  it('and so is a person invited to it, once, with no second "about ten minutes"', async () => {
    await aMailService().sendParticipantInvite('aisha@kodi.test', 'Kevin', 'R4 Kodi release check', 'tok', undefined, { kind: 'PARTICIPANT_INVITE', participantId: 'p1', groundId: 'g1' });
    const said = lastMail();
    /* Changed for D-312A: the invitation mail says the invitation page's own sentence ("X invited you to the Y check-in"), never "what you are seeing ... from where you sit". */
    expect(said).toMatch(/Kevin wants to hear from you .*R4 Kodi release check/);
    expect(said).toContain('It asks about R4 Kodi release check every week, from 8am, until 2 February 2027, and takes about ten minutes.');
    expect(said.match(/ten minutes/g)).toHaveLength(1);
  });

  it('and a person asked for a team update', async () => {
    await aMailService().sendTeamUpdateAsk('aisha@kodi.test', 'Kevin', 'Each week, say what shipped, what is blocked and what you need from Kevin.', 'https://x.test', null, false, { kind: 'PARTICIPANT_INVITE', participantId: 'p1', groundId: 'g1' });
    expect(lastMail()).toContain('It asks about R4 Kodi release check every week, from 8am, until 2 February 2027, and takes about ten minutes.');
    /* The report is said once, in plain words (D-134). */
    expect(lastMail()).toContain('Kevin reads the answers. They go into one report, and everybody who answers gets it.');
    expect(lastMail().match(/report/g)).toHaveLength(1);
    expect(lastMail()).not.toContain('consolidated');
  });
});

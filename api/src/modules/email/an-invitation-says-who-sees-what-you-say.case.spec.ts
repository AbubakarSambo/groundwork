import { EmailService } from './email.service';
import { whoCanReadWhatYouSay } from '../grounds/who-may-read-this-check-in';

/**
 * Changed 13 December 2026 (channels month, run 12, R12-11; Hafsah's standards of 2 November 2026: "no privacy notes in messages or screens"): an invitation says nothing about who sees what you say, and still never says anything untrue about it. Who may read what is
 * unchanged, and its access tests are untouched.
 *
 * AN INVITATION SAYS TRULY WHO SEES WHAT YOU SAY (5 October, release blocker). It said "Nobody on your
 * team sees what you write", which is not true: the people in a check-in can read what is said in it.
 * The rendered email, for a check-in where people see each other and for a cohort where they do not.
 */
function anEmail(ground: any) {
  const prisma: any = {
    ground: { findUnique: jest.fn(async () => ground) },
    groundParticipant: { findUnique: jest.fn(async () => null) },
    platformSetting: { findUnique: jest.fn(async () => null) },
  };
  const svc = new EmailService({ get: () => undefined } as any, {} as any, prisma);
  const sent: any[] = [];
  (svc as any).sendEmail = jest.fn(async (o: any) => { sent.push(o); return undefined; });
  return { svc, sent };
}
const text = (html: string) => html.replace(/<!--[\s\S]*?-->/g, '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');

describe('the invitation', () => {
  it('for a team check-in: no note about who sees what, and nothing untrue', async () => {
    const { svc, sent } = anEmail({ scenario: 'OKR_ALIGNMENT', peersVisibleToEachOther: null, organization: { name: 'Baridi Appliances' }, organizationId: 'org-1', overWhatsApp: null });
    await svc.sendParticipantInvite('amani@baridi.test', 'Wairimu', 'Sales team, Q4', 'tok', undefined, { kind: 'PARTICIPANT_INVITE', groundId: 'g-1' });
    const read = text(sent[0].html);
    expect(read).not.toMatch(/Nobody else reads your conversation|shares a team report|can see what you say/);
    expect(read).not.toMatch(/Nobody on your team sees|never quotes you|private check-in/i);
  });

  it('for a cohort: no note about who sees what either', async () => {
    const { svc, sent } = anEmail({ scenario: 'COHORT_CHECK', peersVisibleToEachOther: null, organization: { name: 'Baridi Appliances' }, organizationId: 'org-1', overWhatsApp: null });
    await svc.sendParticipantInvite('amani@baridi.test', 'Wairimu', 'Founders cohort', 'tok', undefined, { kind: 'PARTICIPANT_INVITE', groundId: 'g-2' });
    expect(text(sent[0].html)).not.toMatch(/Nobody else reads your conversation|reads it too/);
  });

  /* Kept, on the one owner of the sentence: Ask still says it to a guest who asks who reads what they say. */
  it('a check-in whose lead chose that people see each other says so, whatever its kind', () => {
    expect(whoCanReadWhatYouSay({ scenario: 'COHORT_CHECK', peersVisibleToEachOther: true }, null)).toMatch(/The others in this check-in read it once the team report is shared\./);
  });
});

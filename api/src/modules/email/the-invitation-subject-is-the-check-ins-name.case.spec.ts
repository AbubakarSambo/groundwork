import { EmailService } from './email.service';
import { theLinesOf } from './a-mail-as-it-is-read-for-specs';

/**
 * THE INVITATION EMAIL'S SUBJECT IS THE CHECK-IN'S NAME, AND THE NAME IS THE TOPIC (U.6 review).
 *
 * a-label-is-a-subject-line.spec.ts holds the naming rule by reading the source; nothing rendered
 * the real subject. This sends the invitation for a check-in named "Help someone get back on track"
 * and reads what arrives: the subject carries that name exactly, and the name is not led by the
 * person being invited. Changed for recording 16, F1.6: the subject is the invitation's own sentence, as the mail's first line says it,
 * "Hafsah invited you to the Help someone get back on track check-in", in place of "Hafsah would like your take on ...".
 */
function sent(organisation?: string) {
  const out: { subject: string; html: string }[] = [];
  const prisma: any = { groundParticipant: { findUnique: jest.fn(async () => null) }, ...(organisation ? { ground: { findUnique: jest.fn(async (q: any) => (q.select?.organization ? { organization: { name: organisation } } : null)) } } : {}) };
  const email = new EmailService({ get: () => undefined } as any, {} as any, prisma);
  jest.spyOn(email as any, 'sendEmail').mockImplementation(async (m: any) => { out.push({ subject: m.subject, html: m.html }); return undefined; });
  return { email, out };
}

describe('the invitation email subject', () => {
  it('is the check-in\'s name, the topic, with no person leading the name', async () => {
    const { email, out } = sent();
    await email.sendTheInviteThisGroundSends(
      { scenario: 'PIP', brief: null, label: 'Help someone get back on track' },
      'daniel@x.test', 'Hafsah', 'tok', undefined, { kind: 'PARTICIPANT_INVITE', participantId: 'p1', groundId: 'g1' },
    );
    expect(out).toHaveLength(1);
    /* Changed 30 December 2026 (every email looks right): the design's subject says who is asking and then the name. */
    expect(out[0].subject).toBe('Hafsah wants to hear from you: Help someone get back on track');
    expect(theLinesOf(out[0]).slice(0, 2)).toEqual(['Hafsah wants to hear from you', 'Help someone get back on track']);
    const theName = /^Hafsah wants to hear from you: (.*)$/.exec(out[0].subject)![1];
    expect(theName).toBe('Help someone get back on track');
    expect(theName).not.toMatch(/^Daniel\b/);
    expect(out[0].subject).not.toContain('Daniel');
  });

  /* Recording 21, F1.6A: the office was named only in the sender. The subject and the first line name it, as WhatsApp does. */
  /* Changed 30 December 2026 (every email looks right): the design's subject is who and which check-in; the office is named beside the check-in at the top of the message. */
  it('names the organisation beside the check-in, and never a made-up workspace name', async () => {
    const office = sent('Kodi Labs');
    await office.email.sendTheInviteThisGroundSends({ scenario: 'PIP', brief: null, label: 'Federal requests' }, 'tunde@x.test', 'Abubakar', 'tok', undefined, { kind: 'PARTICIPANT_INVITE', participantId: 'p1', groundId: 'g1' });
    expect(office.out[0].subject).toBe('Abubakar wants to hear from you: Federal requests');
    expect(theLinesOf(office.out[0])[1]).toBe('Federal requests, at Kodi Labs');
    const workspace = sent('Wanjiru’s workspace');
    await workspace.email.sendTheInviteThisGroundSends({ scenario: 'PIP', brief: null, label: 'Federal requests' }, 'tunde@x.test', 'Abubakar', 'tok', undefined, { kind: 'PARTICIPANT_INVITE', participantId: 'p1', groundId: 'g1' });
    expect(theLinesOf(workspace.out[0])[1]).toBe('Federal requests');
    expect(workspace.out[0].html).not.toContain('workspace');
  });
});

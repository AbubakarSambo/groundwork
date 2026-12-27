import { AuthService } from './auth.service';
import { EmailService } from '../email/email.service';
import { anOrganisationInMemory } from '../participants/a-place-in-an-organisation-for-specs';

/**
 * Hafsah, 12 October 2026: "Someone already in another organisation gets an email when added to a new one."
 * Amina already uses Groundwork at her own company. Kito Foods adds her. She used to get a bare sign-in link
 * that said nothing about who had added her. Now she reads who, and that nothing of hers elsewhere changes.
 * A plain email, caught here; no WhatsApp message.
 */
function auth(existing: any, membership: any = null) {
  /* Updated 15 December 2026 (group C third review): she is placed by the one owner of a place, so this is Kito Foods in memory. */
  const prisma: any = anOrganisationInMemory({
    users: [{ email: 'amina@elsewhere.test', ...existing }],
    memberships: membership ? [{ ...membership, userId: existing.id, organizationId: 'org-kito', role: 'MEMBER', heldForASeat: false }] : [],
    organizations: [{ id: 'org-kito', name: 'Kito Foods' }],
  });
  prisma.emailVerificationToken = { updateMany: jest.fn(async () => ({})), create: jest.fn(async () => ({})) };
  const emailService: any = { sendMagicLinkEmail: jest.fn(async () => undefined), sendAddedToAnotherOrganisation: jest.fn(async () => undefined) };
  const service = new AuthService(prisma, {} as any, {} as any, emailService, {} as any, { theSeatsThePlanIncludes: async () => null } as any, { emit: () => undefined } as any);
  return { service, emailService };
}

describe('somebody from another organisation, added to a new one', () => {
  it('is sent the email that says who added them, not a bare sign-in link', async () => {
    const { service, emailService } = auth({ id: 'u-amina', firstName: 'Amina', organizationId: 'her-own-org' });
    await service.teamInvite('Kito Foods', 'amina@elsewhere.test', 'org-kito');
    expect(emailService.sendAddedToAnotherOrganisation).toHaveBeenCalledWith('amina@elsewhere.test', 'Amina', expect.any(String), 'Kito Foods', expect.objectContaining({ from: null }));
    expect(emailService.sendMagicLinkEmail).not.toHaveBeenCalled();
  });

  it('somebody already a member there is only sent a sign-in link, as before', async () => {
    const { service, emailService } = auth({ id: 'u-amina', firstName: 'Amina', organizationId: 'her-own-org' }, { id: 'm1' });
    await service.teamInvite('Kito Foods', 'amina@elsewhere.test', 'org-kito');
    expect(emailService.sendAddedToAnotherOrganisation).not.toHaveBeenCalled();
    expect(emailService.sendMagicLinkEmail).toHaveBeenCalled();
  });

  it('what she reads', async () => {
    const mail: any = Object.create(EmailService.prototype);
    mail.frontendUrl = 'https://myground.work';
    mail.layout = (h: string) => h;
    mail.sendEmail = jest.fn(async () => undefined);
    await mail.sendAddedToAnotherOrganisation('amina@elsewhere.test', 'Amina', 'tok', 'Kito Foods');
    const sent = mail.sendEmail.mock.calls[0][0];
    const text = String(sent.html).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
    console.log(`AMINA READS: ${sent.subject} / ${text}`);
    /* Changed 19 December 2026 (the 19 December demo run, F1.6): the welcome, signed by whoever invited her. */
    expect(sent.subject).toBe('You have been invited to Kito Foods');
    expect(text).toContain('You have been invited to Kito Foods. I will ask you about your work here when there is something for you to answer, and you can write to me about it at any time. Everything you already have stays as it is.');
  });
});

import { BadRequestException } from '@nestjs/common';
import { AuthService } from './auth.service';
import { anOrganisationInMemory } from '../participants/a-place-in-an-organisation-for-specs';

/**
 * #5b: canInviteMember (per-plan member cap) had zero callers anywhere in the codebase - a dead
 * gate. teamInvite() is where a member seat is consumed, and this locks that it is blocked when
 * canInviteMember says no.
 *
 * THE EXISTING-USER CASE CHANGED, AND THE OLD EXPECTATION HERE WAS A DESCRIPTION OF A BUG. It read
 * "the existing-user branch just sends a sign-in link and never moves that user into the inviter's
 * org, so it correctly stays uncapped" - true, and the reason it consumed no seat was that the
 * invite had no effect at all. An admin invited a colleague who happened to have signed up
 * elsewhere, was told "Invite sent", and the person never appeared in People.
 *
 * They are added now, which is what an invite is, so the seat is real and the cap applies. Somebody
 * already in the inviting org still costs nothing, because they are already counted.
 */

/*
 * Updated 15 December 2026 (20-day run, group C third review): an invitation from People places the person through the one owner of a
 * place (theirPlaceHereOnceAdded), which counts the seats under the organisation's lock. So this runs over an organisation in memory: Kito
 * Foods has one paid person, Asha, and a plan that either has no limit or includes one seat, which Asha holds. The cap is the plan's,
 * counted, never a mocked yes or no.
 */
function makeService(canInviteResult: { allowed: boolean; reason?: string }, existingUser: any = null) {
  const prisma: any = anOrganisationInMemory({
    users: [{ id: 'asha', email: 'asha@kito.test', organizationId: 'org-1', role: 'ADMIN' }, ...(existingUser ? [{ email: 'existing@test.com', ...existingUser }] : [])],
    memberships: [
      { userId: 'asha', organizationId: 'org-1', role: 'ADMIN', heldForASeat: false },
      ...(existingUser?.membership ? [{ id: existingUser.membership.id, userId: existingUser.id, organizationId: 'org-1', role: 'MEMBER', heldForASeat: false }] : []),
    ],
    organizations: [{ id: 'org-1', name: 'Kito Foods' }],
  });
  prisma.emailVerificationToken = { updateMany: jest.fn(async () => ({})), create: jest.fn(async () => ({})) };
  /* sendAddedToAnotherOrganisation: somebody from elsewhere, added here, is now told so by name (Hafsah, 12 October). */
  const emailService: any = { sendUserInvite: jest.fn(async () => undefined), sendMagicLinkEmail: jest.fn(async () => undefined), sendAddedToAnotherOrganisation: jest.fn(async () => undefined) };
  const billing: any = { theSeatsThePlanIncludes: jest.fn(async () => (canInviteResult.allowed ? null : 1)) };
  const service = new AuthService(prisma, {} as any, {} as any, emailService, {} as any, billing, { emit: () => undefined } as any);
  const placesIn = (org: string) => prisma.memberships.filter((m: any) => m.organizationId === org && m.userId !== 'asha');
  return { service, billing, prisma, emailService, placesIn };
}

describe('#5b teamInvite respects the per-plan member cap', () => {
  it('rejects a new-member invite when the org is at its plan cap', async () => {
    const { service, prisma } = makeService({ allowed: false, reason: 'Your growth plan supports up to 100 members. Upgrade your organization to add more.' });
    await expect(
      service.teamInvite('Acme', 'newperson@test.com', 'org-1'),
    ).rejects.toBeInstanceOf(BadRequestException);
    /* Nothing is made: the step is undone whole. */
    expect(prisma.users.map((u: any) => u.email)).toEqual(['asha@kito.test']);
  });

  it('allows a new-member invite when the org is under its plan cap', async () => {
    const { service } = makeService({ allowed: true });
    await expect(service.teamInvite('Acme', 'newperson@test.com', 'org-1')).resolves.toBeDefined();
  });

  it('costs nothing for somebody already in the inviting org', async () => {
    /* They are already counted, and re-inviting them is a sign-in link and nothing else. */
    const { service, billing } = makeService({ allowed: true }, { id: 'u', firstName: 'Existing', organizationId: 'org-1' });
    await service.teamInvite('Acme', 'existing@test.com', 'org-1');
    expect(billing.theSeatsThePlanIncludes).not.toHaveBeenCalled();
  });

  it('adds an existing account from another org, and that costs a seat', async () => {
    const { service, billing, placesIn, prisma } = makeService({ allowed: true }, { id: 'u', firstName: 'Existing', organizationId: 'their-own-org' });
    await service.teamInvite('Acme', 'existing@test.com', 'org-1');
    expect(billing.theSeatsThePlanIncludes).toHaveBeenCalledWith('org-1');
    expect(placesIn('org-1')).toEqual([expect.objectContaining({ userId: 'u', role: 'MEMBER', heldForASeat: false })]);
    expect(prisma.locks).toEqual(['a place in org-1']);
  });

  it('and never as whatever they are at home', async () => {
    /* Being an admin of their own company says nothing about somebody else's. */
    const { service, placesIn } = makeService({ allowed: true }, { id: 'u', firstName: 'E', organizationId: 'their-own-org', role: 'ADMIN' });
    await service.teamInvite('Acme', 'existing@test.com', 'org-1');
    expect(placesIn('org-1')[0].role).toBe('MEMBER');
  });

  it('refuses to add them when the inviting org is at its cap', async () => {
    const { service, placesIn } = makeService({ allowed: false, reason: 'full' }, { id: 'u', firstName: 'E', organizationId: 'their-own-org' });
    await expect(service.teamInvite('Acme', 'existing@test.com', 'org-1')).rejects.toThrow('Kito Foods has no room for another person on its plan right now, so nobody was invited. Make room first, then invite them again.');
    expect(placesIn('org-1')).toEqual([]);
  });

  it('does not add them twice', async () => {
    const { service, billing, placesIn } = makeService(
      { allowed: true },
      { id: 'u', firstName: 'E', organizationId: 'their-own-org', membership: { id: 'm1' } },
    );
    await service.teamInvite('Acme', 'existing@test.com', 'org-1');
    expect(placesIn('org-1')).toHaveLength(1);
    expect(billing.theSeatsThePlanIncludes).not.toHaveBeenCalled();
  });
});

describe('the invitation names the organisation that sent it', () => {
  it('reads the name from the record, so a caller that only knows "Groundwork" still sends "Kito Foods"', async () => {
    /* Found walking the user journeys: the controller passed a name the signed-in user does not carry, so every
       invitation read "You've been added to Groundwork on Groundwork" and said nothing about who asked. */
    const { service, emailService } = makeService({ allowed: true });
    await service.teamInvite('Groundwork', 'newperson@test.com', 'org-1');
    /* Changed 19 December 2026: with who invited them (the 19 December demo run, F1.6). */
    expect(emailService.sendUserInvite).toHaveBeenCalledWith('newperson@test.com', expect.any(String), expect.any(String), 'Kito Foods', expect.objectContaining({ from: null }));
  });
});

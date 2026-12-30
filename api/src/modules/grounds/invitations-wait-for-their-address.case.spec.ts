import { whatTheOwnerOfAPlaceNeeds } from '../participants/a-place-in-an-organisation-for-specs';
import { GroundsService } from './grounds.service';
import { theirAddressWaits } from './invitations-wait-for-their-address';

/**
 * INVITATIONS WAIT FOR THE ADMIN'S ADDRESS (Hafsah, 11 December 2026). Daudi signed up on WhatsApp and gave daudi@tumaini.test, which he
 * has not confirmed yet. Read as each person:
 *   - Daudi can open a check-in and name Amina, and is told, in plain words, that nobody is invited until he confirms his address, where
 *     the link went, and that Amina's invitation goes the moment he does;
 *   - Amina receives nothing, not by email and not on WhatsApp, until Daudi opens the link; then one invitation, once;
 *   - a lead who is not an admin, or an admin who has confirmed, invites as before.
 */
function world(daudi: { role: string; isEmailVerified: boolean }) {
  const ground: any = { id: 'g1', organizationId: 'org1', initiatorId: 'daudi', label: 'Field work', isFreeGround: false, freeParticipantCap: 4, cadence: 'WEEKLY', status: 'OPEN', scenario: 'PULSE_CHECK' };
  const participants: any[] = [];
  const tokens: any[] = [];
  const tx: any = {
    groundParticipant: { create: jest.fn(async (args: any) => { const row = { id: `p-${participants.length + 1}`, createdAt: new Date(), userId: null, notifiedAt: null, leftAt: null, inviteHeldAt: null, ...args.data }; participants.push(row); return row; }) },
    checkIn: { create: jest.fn(async () => ({})) },
    ground: { update: jest.fn(async () => ({})) },
  };
  const prisma: any = {
    ground: {
      findFirst: jest.fn(async (args: any) => (args?.where?.status === 'AWAITING_APPROVAL' ? null : ground)),
      findMany: jest.fn(async () => [ground]),
      update: jest.fn(async () => ground),
    },
    groundDocument: { count: jest.fn(async () => 1) },
    leadContextNote: { count: jest.fn(async () => 0) },
    personObjective: { count: jest.fn(async () => 0) },
    groundContextItem: { count: jest.fn(async () => 0) },
    user: { findUnique: jest.fn(async ({ where }: any) => (where.id === 'daudi' ? { id: 'daudi', firstName: 'Daudi', email: 'daudi@tumaini.test', ...daudi } : null)), create: jest.fn(async ({ data }: any) => ({ id: `u-${data.email}`, ...data })), count: jest.fn(async () => 0) },
    organization: { findUnique: jest.fn(async () => ({ subscriptionPlan: null, subscriptionStatus: null })) },
    emailVerificationToken: {
      findFirst: jest.fn(async () => tokens.find((t) => !t.usedAt && t.expiresAt > new Date()) ?? null),
      create: jest.fn(async ({ data }: any) => { tokens.push(data); return data; }),
    },
    groundParticipant: {
      findFirst: jest.fn(async () => null),
      count: jest.fn(async () => participants.length),
      findMany: jest.fn(async ({ where }: any) => participants.filter((p) => p.invitedAt === null && p.notifiedAt === null && p.awaitingSeat === false && p.partyType === 'PARTICIPANT' && (where.groundId ? p.groundId === where.groundId : true))),
      update: jest.fn(async ({ where, data }: any) => Object.assign(participants.find((p) => p.id === where.id) ?? {}, data)),
      updateMany: jest.fn(async ({ where, data }: any) => { const p = participants.find((x) => x.id === where.id && x.invitedAt === null && x.notifiedAt === null); if (!p) return { count: 0 }; Object.assign(p, data); return { count: 1 }; }),
    },
    person: { findFirst: jest.fn(async () => null), findMany: jest.fn(async () => []) },
    checkIn: { findFirst: jest.fn(async () => null), count: jest.fn(async () => 1) },
    $transaction: jest.fn(async (fn: any) => fn(tx)),
    organizationMembership: { findFirst: jest.fn(async () => null), findUnique: jest.fn(async () => null), upsert: jest.fn(async () => ({})) },
    membershipRequest: { upsert: jest.fn(async () => ({})) },
  };
  const email: any = { sendTheInviteThisGroundSends: jest.fn(async () => ({})), sendVerificationEmail: jest.fn(async () => undefined) };
  /* The organisation's lock and the reads of the one owner of a place (group C third review). */
  whatTheOwnerOfAPlaceNeeds(prisma);
  whatTheOwnerOfAPlaceNeeds(tx);
  const service: any = new GroundsService(prisma, email, { seatsIncludedFor: async () => null, theSeatsThePlanIncludes: async () => null } as any, { emit: () => undefined } as any, { emit: async () => undefined } as any, { get: () => 'http://localhost:5173' } as any, { respond: async () => '' } as any);
  return { service, prisma, email, participants, tokens };
}

describe('Daudi, an admin who has not confirmed his address, names Amina', () => {
  it('Amina is on the check-in, nothing goes to her, and Daudi reads why and what to do', async () => {
    const { service, email, participants } = world({ role: 'ADMIN', isEmailVerified: false });
    const out = await service.addParticipant('g1', 'org1', 'daudi', { email: 'amina@tumaini.test', displayName: 'Amina Hassan' } as any);
    expect(participants).toHaveLength(1);
    expect(out.invitedAt).toBeNull();
    expect(out.notInvitedBecause).toBe('address_not_confirmed');
    expect(out.saying).toBe("Nobody is invited until you confirm your email address. I sent a link to daudi@tumaini.test to confirm it. Open it, and Amina's invitation goes at once.");
    expect(email.sendTheInviteThisGroundSends).not.toHaveBeenCalled();
  });

  it('the link goes again only when none is waiting, so "I sent a link" is always true and a live link is never killed', async () => {
    const { service, email } = world({ role: 'ADMIN', isEmailVerified: false });
    await service.addParticipant('g1', 'org1', 'daudi', { email: 'amina@tumaini.test', displayName: 'Amina Hassan' } as any);
    await service.addParticipant('g1', 'org1', 'daudi', { email: 'baraka@tumaini.test', displayName: 'Baraka Otieno' } as any);
    expect(email.sendVerificationEmail).toHaveBeenCalledTimes(1);
    expect(email.sendVerificationEmail.mock.calls[0][0]).toBe('daudi@tumaini.test');
  });

  it('when he opens the link, Amina is invited, once', async () => {
    const { service, email } = world({ role: 'ADMIN', isEmailVerified: false });
    await service.addParticipant('g1', 'org1', 'daudi', { email: 'amina@tumaini.test', displayName: 'Amina Hassan' } as any);
    await service.sendWhatWaitedForTheirAddress({ userId: 'daudi' });
    await service.sendWhatWaitedForTheirAddress({ userId: 'daudi' });
    expect(email.sendTheInviteThisGroundSends).toHaveBeenCalledTimes(1);
    expect(email.sendTheInviteThisGroundSends.mock.calls[0][1]).toBe('amina@tumaini.test');
  });

  it('an admin who has confirmed invites at once, as before', async () => {
    const { service, email } = world({ role: 'ADMIN', isEmailVerified: true });
    const out = await service.addParticipant('g1', 'org1', 'daudi', { email: 'amina@tumaini.test', displayName: 'Amina Hassan' } as any);
    expect(email.sendTheInviteThisGroundSends).toHaveBeenCalledTimes(1);
    expect(out.notInvitedBecause).toBeNull();
  });
});

describe('who waits', () => {
  it('only an admin whose own address is not confirmed', () => {
    expect(theirAddressWaits({ role: 'ADMIN', isEmailVerified: false })).toBe(true);
    expect(theirAddressWaits({ role: 'ADMIN', isEmailVerified: true })).toBe(false);
    /* A lead somebody added, talking on WhatsApp before opening their invitation, invites as before. */
    expect(theirAddressWaits({ role: 'MEMBER', isEmailVerified: false })).toBe(false);
    expect(theirAddressWaits(null)).toBe(false);
  });
});

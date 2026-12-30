import { readFileSync } from 'fs';
import { join } from 'path';
import { ParticipantsService, HELD_FOR_A_SEAT } from './participants.service';
import { theirPlaceHereOnceAdded } from './a-guest-is-a-guest-from-the-moment-they-are-added';
import { anOrganisationInMemory } from './a-place-in-an-organisation-for-specs';

/**
 * A GUEST WITH AN ACCOUNT TAKES A SEAT (U.4 re-review, the prototype's rule: "They take a seat; you
 * have 73 free."). So a guest added when the plan has no seat is HELD: on the People page as "No seat
 * on your plan", on the no-seat card, holding no seat, and offered no check-in until a seat is freed
 * and their invitation goes. One with a free seat takes it and is offered the check-in as before.
 */
const baraka = { id: 'baraka', email: 'baraka@ouma.co', organizationId: 'ouma', isActive: true, deletedAt: null };
const anAdminAdds = (seatsIncluded: number | null) => ({ byAnAdmin: true, addedBy: 'wairimu', groundId: 'g1', seatsIncluded });

describe('the guest membership, with and without a seat', () => {
  it('with a free seat: a guest, holding it', async () => {
    const db = anOrganisationInMemory({ users: [baraka] });
    await theirPlaceHereOnceAdded(db, 'baridi', 'baraka@ouma.co', anAdminAdds(null));
    expect(db.memberships).toEqual([expect.objectContaining({ userId: 'baraka', organizationId: 'baridi', role: 'GUEST', heldForASeat: false })]);
  });

  it('with no seat: a guest, held, holding none', async () => {
    /* Two of the organisation's own people on a plan of two: ten free guests, so the eleventh guest needs a seat there is not. */
    const own = [1, 2].map((i) => ({ id: `own${i}`, email: `own${i}@baridi.co`, organizationId: 'baridi', isActive: true, deletedAt: null }));
    const guests = Array.from({ length: 10 }, (_, i) => ({ id: `g${i}`, email: `g${i}@else.co`, organizationId: 'else', isActive: true, deletedAt: null }));
    const db = anOrganisationInMemory({ users: [...own, ...guests, baraka], memberships: guests.map((g) => ({ userId: g.id, organizationId: 'baridi', role: 'GUEST', heldForASeat: false })) });
    expect(await theirPlaceHereOnceAdded(db, 'baridi', 'baraka@ouma.co', anAdminAdds(2))).toBe('held for a seat');
    expect(db.memberships.find((m: any) => m.userId === 'baraka')).toMatchObject({ role: 'GUEST', heldForASeat: true });
  });

  it('held on one check-in and added to another once there is room: they take their seat', async () => {
    const db = anOrganisationInMemory({ users: [baraka], memberships: [{ id: 'm1', userId: 'baraka', organizationId: 'baridi', role: 'GUEST', heldForASeat: true }] });
    expect(await theirPlaceHereOnceAdded(db, 'baridi', 'baraka@ouma.co', anAdminAdds(null))).toBe('a seat');
    expect(db.memberships[0].heldForASeat).toBe(false);
  });
});

describe('a held guest is offered no check-in', () => {
  function accepting(awaitingSeat: boolean) {
    const prisma: any = {
      groundParticipant: { findUnique: async () => ({ id: 'p1', groundId: 'sales', email: 'baraka@ouma.co', userId: null, awaitingSeat, inviteToken: 't', inviteTokenExpiresAt: new Date(Date.now() + 86_400_000) }) },
      ground: { findUnique: async () => ({ id: 'sales', organizationId: 'baridi', initiatorId: 'wairimu', status: 'OPEN' }) },
    };
    return new ParticipantsService(prisma, {} as any, {} as any, {} as any);
  }

  it('opening the invitation link, even one the lead copied, is refused in a sentence, and nothing is made', async () => {
    await expect(accepting(true).accept('t')).rejects.toThrow(HELD_FOR_A_SEAT);
    expect(HELD_FOR_A_SEAT).toBe('This check-in cannot start for you yet, because there is no seat for you on the plan. You will get your invitation as soon as there is one.');
  });

  it('one with a seat is not stopped by this', async () => {
    await expect(accepting(false).accept('t')).rejects.not.toThrow(HELD_FOR_A_SEAT);
  });

  const strip = (s: string) => s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
  it('no held row is ever linked to an account by address, so no list (Today, the check-ins) shows it', () => {
    const auth = strip(readFileSync(join(__dirname, '..', 'auth', 'auth.service.ts'), 'utf8'));
    /* Every link from an address to a sign-in reads one filter, the invitation that stands, and never a held row (third review, item 1). */
    const heals = auth.match(/groundParticipant\.updateMany\(\{\s*where: \{ \.\.\.anInvitationThatStands\([^)]*\), awaitingSeat: false \}/g) ?? [];
    /* Four in the sign-in code now: a sign-up by email and by Google share one placement (placeSomebodyInvited). */
    expect(heals.length).toBeGreaterThanOrEqual(4);
    /* And none on a check-in still waiting for an admin to accept it (known issue B5), or on a row that has left: the one filter says so. */
    const owner = strip(readFileSync(join(__dirname, 'a-guest-is-a-guest-from-the-moment-they-are-added.ts'), 'utf8'));
    expect(owner).toContain("return { email: email.trim().toLowerCase(), userId: null, leftAt: null, ground: { status: { not: 'AWAITING_APPROVAL' as const } } };");
    const grounds = strip(readFileSync(join(__dirname, '..', 'grounds', 'grounds.service.ts'), 'utf8'));
    expect(grounds).toContain('where: { ...anInvitationThatStands(userEmail), awaitingSeat: false },');
  });

  it('and adding writes the guest held exactly when there is no seat, and releasing clears it', () => {
    const grounds = strip(readFileSync(join(__dirname, '..', 'grounds', 'grounds.service.ts'), 'utf8'));
    /* One place writes where somebody stands once added, a guest included, and answers whether they are held (third review, item 4). */
    expect(grounds).toContain('const placed = await theirPlaceHereOnceAdded(this.prisma as any, ground.organizationId, dto.email, { name: colleagueName ?? dto.displayName ?? null, byAnAdmin: addedByAnAdmin,');
    expect(grounds).toContain("if (placed === 'held for a seat') waitingForASeat = { room: false,");
    expect(grounds).toMatch(/where: \{ organizationId, heldForASeat: true, user: \{ email: w\.email\.toLowerCase\(\) \} \},\s*data: \{ heldForASeat: false \},/);
  });
});

describe('the invitation page of a held guest (U.4 third review)', () => {
  it('the lookup says they are held, and carries nothing else: no inviter, no part, no check-in', async () => {
    const prisma: any = {
      groundParticipant: { findUnique: async () => ({ id: 'p1', groundId: 'sales', email: 'baraka@ouma.co', userId: null, awaitingSeat: true, roleAsDescribed: 'Agent, Mombasa', inviteToken: 't', inviteTokenExpiresAt: new Date(Date.now() + 86_400_000) }) },
      ground: { findUnique: async () => { throw new Error('the check-in must not be read for a held guest'); } },
    };
    const answer = await new ParticipantsService(prisma, {} as any, {} as any, {} as any).preview('t');
    expect(answer).toEqual({ heldForASeat: true, saying: HELD_FOR_A_SEAT });
  });
});

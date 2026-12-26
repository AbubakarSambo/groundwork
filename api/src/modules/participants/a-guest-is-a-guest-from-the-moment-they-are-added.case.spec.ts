import { readFileSync } from 'fs';
import { join } from 'path';
import { theirPlaceHereOnceAdded } from './a-guest-is-a-guest-from-the-moment-they-are-added';
import { anOrganisationInMemory } from './a-place-in-an-organisation-for-specs';

/** A GUEST FROM THE MOMENT THEY ARE ADDED (U.4 review), and never a member: written by the one owner of a person's place. */
const peter = { id: 'peter', email: 'peter@ouma-agencies.co.ke', organizationId: 'ouma', isActive: true, deletedAt: null };
const miriam = { id: 'miriam', email: 'miriam@baridi.co.ke', organizationId: 'baridi', isActive: true, deletedAt: null };
const byAnAdmin = { byAnAdmin: true, addedBy: 'wairimu', groundId: 'g1', seatsIncluded: null };

describe('somebody from another organisation, added to a check-in', () => {
  it('gets a GUEST membership here straight away, never MEMBER and never their role at home', async () => {
    const db = anOrganisationInMemory({ users: [peter], memberships: [{ userId: 'peter', organizationId: 'ouma', role: 'ADMIN' }] });
    expect(await theirPlaceHereOnceAdded(db, 'baridi', ' Peter@Ouma-Agencies.co.ke ', byAnAdmin)).toBe('a seat');
    expect(db.memberships.filter((m: any) => m.organizationId === 'baridi')).toEqual([expect.objectContaining({ userId: 'peter', role: 'GUEST', heldForASeat: false })]);
  });

  it('and only once: a second check-in, or a role given here later, is left alone', async () => {
    const db = anOrganisationInMemory({ users: [peter], memberships: [{ id: 'm0', userId: 'peter', organizationId: 'baridi', role: 'MEMBER', heldForASeat: false }] });
    expect(await theirPlaceHereOnceAdded(db, 'baridi', peter.email, byAnAdmin)).toBe('already here');
    expect(db.memberships).toEqual([expect.objectContaining({ role: 'MEMBER' })]);
  });
});

describe('nobody else is touched', () => {
  it('somebody of this organisation stays one of its people', async () => {
    const db = anOrganisationInMemory({ users: [miriam] });
    await theirPlaceHereOnceAdded(db, 'baridi', miriam.email, byAnAdmin);
    expect(db.memberships).toEqual([expect.objectContaining({ userId: 'miriam', organizationId: 'baridi', role: 'MEMBER' })]);
  });

  it('not an account that has been removed', async () => {
    const db = anOrganisationInMemory({ users: [{ ...peter, deletedAt: new Date() }] });
    expect(await theirPlaceHereOnceAdded(db, 'baridi', peter.email, byAnAdmin)).toBe('already here');
    expect(db.memberships).toEqual([]);
  });
});

describe('every door that adds a person writes it, after its refusals', () => {
  const strip = (s: string) => s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
  const grounds = strip(readFileSync(join(__dirname, '..', 'grounds', 'grounds.service.ts'), 'utf8'));
  it('adding one person (and so the setup commit, which calls it), and an admin setting a check-in up for a lead', () => {
    const add = grounds.slice(grounds.indexOf('async addParticipant('), grounds.indexOf('const participant = await this.prisma.$transaction(async (tx) => {', grounds.indexOf('async addParticipant(')));
    /* Where they stand is written in one place, a guest and a re-add included (third review: one owner of every way in). */
    expect(add).not.toContain('aGuestHereIfTheyAreFromElsewhere');
    expect(add).toContain('await theirPlaceHereOnceAdded(this.prisma as any, ground.organizationId, dto.email,');
    /* The last refusal before the row is written comes before the place is written. */
    expect(add.lastIndexOf('throw new')).toBeLessThan(add.lastIndexOf('theirPlaceHereOnceAdded'));
    /* A check-in set up for a lead adds its people through addParticipant, so through the same write (group C review, item 3). */
    const forLead = grounds.slice(grounds.indexOf('async createForLead('), grounds.indexOf('private async tellTheLeadTheyLeadIt('));
    expect(forLead).toContain('await this.addParticipant(ground.id, organizationId, adminUserId,');
    expect(forLead).not.toContain('groundParticipant.create');
  });
});

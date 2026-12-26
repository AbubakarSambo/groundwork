import { isASecondOrganisation, GUEST_ROLE } from './joining-a-second-organisation';
import { readFileSync } from 'fs';
import { join } from 'path';

/**
 * SOMEBODY IN TWO COMPANIES HAD ONE MEMBERSHIP.
 *
 * The middleware that writes a membership fires on `User.create`, so it records the organisation an
 * account was made in and never any other. Being added to a ground somewhere else reused the
 * account, linked the participant row, and wrote nothing - which is why the org switcher could not
 * list the second place, and why an admin of their own company read as an admin everywhere they
 * were a guest.
 *
 * The server refused them throughout - every org-scoped read checks the organisation - so nothing
 * was disclosed. They were shown doors that would not open, which is the same defect as the
 * check-in button, one level up.
 */
const SRC = readFileSync(join(__dirname, 'participants.service.ts'), 'utf8')
  .replace(/\/\*[\s\S]*?\*\//g, ' ')
  .replace(/^\s*\/\/.*$/gm, '');

const OWNER = readFileSync(join(__dirname, 'a-guest-is-a-guest-from-the-moment-they-are-added.ts'), 'utf8')
  .replace(/\/\*[\s\S]*?\*\//g, '')
  .replace(/^\s*\/\/.*$/gm, '');

describe('joining a second organisation is written down', () => {
  it('knows when a ground belongs somewhere else', () => {
    expect(isASecondOrganisation('org-a', 'org-b')).toBe(true);
  });

  it('and does nothing for the ordinary case', () => {
    /* Most invites are into the company somebody already belongs to, where the membership exists. */
    expect(isASecondOrganisation('org-a', 'org-a')).toBe(false);
    expect(isASecondOrganisation('org-a', '')).toBe(false);
  });

  /* Updated 15 December 2026 (20-day run, group C second review): accepting no longer writes its own membership. Every way in places the
     person through the one owner, theirPlaceHereOnceAdded, so the free limit and the role are decided once (OWNER below). */
  it('writes the membership when accepting into another organisation, through the one owner of a place', () => {
    expect(SRC).toContain('theirPlaceHereOnceAdded(tx as any, ground.organizationId, email,');
    expect(SRC).not.toContain('organizationMembership.upsert');
    /* The role a place here holds: one already given here, the one an admin chose, else the kind of person they are (third review). */
    expect(OWNER).toContain("user.organizationId === organizationId || !user.organizationId ? 'MEMBER' : GUEST_ROLE");
    expect(OWNER).toContain('organizationMembership.upsert');
  });

  it('as a guest, never as whatever they are at home', () => {
    /*
     * Being an admin of your own company says nothing about somebody else's.
     *
     * BOUNDED TO THE MEMBERSHIP WRITE. My first version forbade `role: user.role` anywhere in the
     * file and failed on the JWT two hundred lines below, which correctly carries their HOME role -
     * that is what keeps their own grounds reachable. A guard that cannot tell those two apart
     * would be satisfied by breaking the sign-in.
     */
    /* `GUEST`, not `MEMBER`, since 20260901140000. It was MEMBER - the same role as this
       organisation's own staff - and `mayOpen` asks only about the role, so in an organisation
       whose setting is "anyone may open a check-in" a guest could open one here and invite THIS
       organisation's people against ITS billing. See a-guest-is-not-one-of-your-people.spec.ts. */
    expect(GUEST_ROLE).toBe('GUEST');
    /* Updated 15 December 2026 (group C third review): somebody new has their place made in the same create as their sign-in, and somebody
       with a sign-in has it upserted. Both writes take the role decided here, never their role at home. */
    const nested = OWNER.slice(OWNER.indexOf('user = await db.user.create'));
    expect(nested.slice(0, 400)).toContain('memberships: { create: { organizationId, role, heldForASeat: noSeatYet,');
    const write = OWNER.slice(OWNER.indexOf('organizationMembership.upsert'));
    expect(write.slice(0, 400)).toContain('create: { userId: user.id, organizationId, role, heldForASeat: noSeatYet,');
    expect(write.slice(0, 400)).not.toMatch(/role:\s*user\.role/);
    expect(nested.slice(0, 400)).not.toMatch(/role:\s*user\.role/);
  });

  it('and a second acceptance does not overwrite a role they were given there', () => {
    /* Somebody already in, holding a seat, is left alone; a held place only has its hold changed, never its role. */
    expect(OWNER).toContain("if (here && !here.heldForASeat) return 'already here';");
    /* And the role a held place already has is the role it keeps (third review: one owner, the role read first from the place). */
    expect(OWNER).toContain('const role: string = here?.role');
    const block = OWNER.slice(OWNER.indexOf('organizationMembership.upsert'));
    expect(block.slice(0, 400)).toContain('update: { heldForASeat: noSeatYet },');
  });
});

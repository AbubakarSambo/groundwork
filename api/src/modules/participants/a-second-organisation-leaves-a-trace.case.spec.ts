import * as fs from 'fs';
import * as path from 'path';
import { isASecondOrganisation, GUEST_ROLE } from './joining-a-second-organisation';

/**
 * THREE PATHS MADE SOMEBODY PART OF A SECOND COMPANY AND WROTE NOTHING DOWN.
 *
 * Accepting a participant invite has written a membership for a while. Being made the LEAD of a
 * check-in in somebody else's organisation did not, and neither did joining one from a broadcast
 * link — so the organisation never appeared in their switcher, and every organisation-scoped read
 * returned nothing, because their token still carries their home organisation.
 *
 * The person was told they were leading something they could not open. Nothing leaked; what broke
 * was their ability to reach the thing they had been given.
 */
const read = (p: string) =>
  fs.readFileSync(path.join(__dirname, p), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');

const GROUNDS = read('../grounds/grounds.service.ts');
const ENTRY = read('../entry/entry.service.ts');
const PARTICIPANTS = read('participants.service.ts');

describe('the rule', () => {
  it('a ground in your own organisation is not a second one', () => {
    expect(isASecondOrganisation('org-a', 'org-a')).toBe(false);
  });

  it('and one somewhere else is', () => {
    expect(isASecondOrganisation('org-a', 'org-b')).toBe(true);
  });

  it('the role written is GUEST, never the one they hold at home', () => {
    /* Being an admin of your own company says nothing about what you should be able to do in
       somebody else's. */
    expect(GUEST_ROLE).toBe('GUEST');
  });
});

const OWNER = read('a-guest-is-a-guest-from-the-moment-they-are-added.ts');

describe('every path that reuses an existing account writes one', () => {
  /* Updated 15 December 2026 (20-day run, group C third review): every way in places the person through the one owner
     (theirPlaceHereOnceAdded), which writes the membership, GUEST for somebody whose account lives elsewhere. The lead path no longer
     keeps its own GUEST write, so the exception this file used to pin ("the lead path only writes one when...") is gone with it. */
  it.each([
    ['accepting a participant invite', PARTICIPANTS],
    ['joining from a broadcast link', ENTRY],
  ])('%s, through the one owner of a place', (_name, src) => {
    expect(src).toContain('theirPlaceHereOnceAdded(tx as any, ground.organizationId, email,');
    expect(src).not.toContain('organizationMembership.upsert');
  });

  it('being made the lead of somebody else’s check-in, through the one owner of a place', () => {
    const lead = GROUNDS.slice(GROUNDS.indexOf('private async findOrCreateUserForEmail('), GROUNDS.indexOf('private async buildPasswordSetupUrl('));
    expect(lead).toContain('await theirPlaceHereOnceAdded(tx as any, organizationId, email,');
    expect(lead).not.toContain('organizationMembership.upsert');
    expect(lead).not.toContain('user.create(');
  });

  it('the owner writes GUEST for an account that lives elsewhere', () => {
    expect(OWNER).toContain("user.organizationId === organizationId || !user.organizationId ? 'MEMBER' : GUEST_ROLE");
  });

  it('and none of them overwrites a role somebody already has there', () => {
    /* A second acceptance must not demote somebody who was later made an admin of that organisation for real. */
    expect(OWNER).toContain("if (here && !here.heldForASeat) return 'already here';");
    const own = OWNER.indexOf('organizationMembership.upsert');
    expect(OWNER.slice(own, own + 400)).toContain('update: { heldForASeat: noSeatYet },');
  });
});

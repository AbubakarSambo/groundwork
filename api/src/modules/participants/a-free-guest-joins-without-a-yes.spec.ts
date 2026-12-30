import { theirPlaceHereOnceAdded } from './a-guest-is-a-guest-from-the-moment-they-are-added';

/**
 * A FREE GUEST JOINS WITHOUT A YES (Hafsah, 15 December 2026, 20-day run D-074). Kevin, a lead at Kodi Labs, added Peter Otieno of
 * Nimbus Hosting to his check-in. Peter is a guest inside the free five for each paid person, so he costs nothing, yet he waited to be
 * let in and Wanjiru was asked about him. A yes is about the money: a free guest joins now, with no request, and the admins are told on
 * Today. A guest past the free allowance would take a paid seat, so they still wait for an admin's yes. One of the organisation's own
 * people is unchanged.
 */
function db(paid: number, guests: number, peter: { organizationId: string } = { organizationId: 'org-nimbus' }) {
  const count = jest.fn().mockResolvedValueOnce(paid + guests).mockResolvedValueOnce(guests);
  return {
    /* The organisation's lock a placement takes (theirPlaceHereOnceAdded): nothing to wait for here. */
    $executeRaw: jest.fn(async () => 1),
    user: { findUnique: jest.fn(async () => ({ id: 'u-peter', ...peter, isActive: true, deletedAt: null })), create: jest.fn(), count },
    organizationMembership: { findUnique: jest.fn(async () => null), create: jest.fn(), upsert: jest.fn(async () => ({})) },
    membershipRequest: { upsert: jest.fn(async () => ({})), updateMany: jest.fn() },
  };
}
const BY_KEVIN = { name: 'Peter Otieno', byAnAdmin: false, addedBy: 'u-kevin', groundId: 'g-nimbus' };

describe('a guest a lead adds', () => {
  it('joins at once with no request when the guest is free', async () => {
    const d = db(10, 2);
    expect(await theirPlaceHereOnceAdded(d as any, 'org-kodi', 'peter@nimbushosting.test', BY_KEVIN)).toBe('a free guest');
    expect(d.organizationMembership.upsert).toHaveBeenCalledWith(expect.objectContaining({ create: expect.objectContaining({ role: 'GUEST', heldForASeat: false }) }));
    expect(d.membershipRequest.upsert).not.toHaveBeenCalled();
  });

  it('waits for an admin\'s yes when the guest would take a paid seat, past five for each paid person', async () => {
    const d = db(1, 5);
    expect(await theirPlaceHereOnceAdded(d as any, 'org-kodi', 'peter@nimbushosting.test', BY_KEVIN)).toBe('waiting for a yes');
    expect(d.organizationMembership.upsert).toHaveBeenCalledWith(expect.objectContaining({ create: expect.objectContaining({ heldForASeat: true }) }));
    expect(d.membershipRequest.upsert).toHaveBeenCalledTimes(1);
  });

  it('leaves one of the organisation\'s own people waiting for a yes, as before', async () => {
    const d = db(10, 2, { organizationId: 'org-kodi' });
    expect(await theirPlaceHereOnceAdded(d as any, 'org-kodi', 'amos.kariuki@kodilabs.test', BY_KEVIN)).toBe('waiting for a yes');
    expect(d.membershipRequest.upsert).toHaveBeenCalledTimes(1);
  });
});

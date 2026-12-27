import { WhoIsWaitingAtTheDoorService } from './who-is-waiting-at-the-door.service';
import { anOrganisationInMemory } from './a-place-in-an-organisation-for-specs';

/**
 * THE OTHER SHAPE OF REQUEST AT THE SAME QUEUE (item 11, 29 September).
 *
 * A check-in invitation's `MembershipRequest` always carries a `groundId`, and the account it is
 * about already belongs to this organisation - approving it only has to clear
 * the hold on their place (see letting-someone-in-tells-both.spec.ts). The organisation's own invite
 * link (the-organisation-invite-link.service.ts) raises a request with no `groundId` for somebody
 * whose account is a SECOND organisation's, whose email domain did not match this one's own - so
 * approving it has to make them a member here, seat-checked, which is what this file proves.
 */
function aDoor(request: any, o: { room?: boolean } = {}) {
  /* Baridi has one paid person, Grace, and a plan of one when there is no room. Stella's sign-in lives at another organisation. */
  const prisma = anOrganisationInMemory({
    users: [{ id: 'grace', email: 'grace@baridi.test', organizationId: 'baridi', firstName: 'Grace' }, { id: 'stella', email: 'stella@example.com', organizationId: 'elsewhere', firstName: 'Stella', lastName: 'Otieno' }],
    memberships: [{ userId: 'grace', organizationId: 'baridi', role: 'ADMIN', heldForASeat: false }],
    requests: [{ ...request }],
    organizations: [{ id: 'baridi', guestsMayJoin: false, inviteLinkRole: null }],
  });
  const email: any = {
    sendYouAreInNow: jest.fn(async () => {}),
    sendTheyAreInNow: jest.fn(async () => {}),
  };
  const billing: any = { theSeatsThePlanIncludes: jest.fn(async () => ((o.room ?? true) ? null : 1)), seatsMayHaveChanged: jest.fn() };
  /* Read with the organisation's name, as the door's own lookup reads it. */
  prisma.membershipRequest.findUnique = async ({ where }: any) => ({ ...prisma.requests.find((r: any) => r.id === where.id), organization: { name: 'Baridi Appliances' } });
  const door = new (WhoIsWaitingAtTheDoorService as any)(prisma, email, billing);
  return { door, prisma, created: prisma.memberships.filter((m: any) => m.userId === 'stella') };
}

const linkRequest = {
  id: 'r2', organizationId: 'baridi', userId: 'stella', email: 'stella@example.com', status: 'PENDING',
  requestedByUserId: null, groundId: null,
};

describe('approving a request with no ground - somebody from outside the domain, on the invite link', () => {
  it('makes them a member of this organisation, recorded as having come by the link, through the one owner of a place', async () => {
    const { door, prisma } = aDoor(linkRequest);
    const r = await door.approve('baridi', 'r2', 'grace');
    expect(prisma.memberships.filter((m: any) => m.userId === 'stella')).toEqual([expect.objectContaining({ organizationId: 'baridi', role: 'MEMBER', joinedHow: 'link', heldForASeat: false })]);
    expect(prisma.requests[0]).toMatchObject({ status: 'APPROVED', decidedByUserId: 'grace' });
    /* Placed under the organisation's lock (third review, item 4). */
    expect(prisma.locks).toEqual(['a place in baridi']);
    expect(r).toEqual({ approved: true, email: 'stella@example.com' });
  });

  it('is refused when there is no room on the plan, and nothing is joined', async () => {
    const { door, prisma } = aDoor(linkRequest, { room: false });
    await expect(door.approve('baridi', 'r2', 'grace')).rejects.toThrow('Baridi Appliances has no room for another person on its plan right now.');
    expect(prisma.requests[0].status).toBe('PENDING');
    expect(prisma.memberships.filter((m: any) => m.userId === 'stella')).toEqual([]);
  });
});

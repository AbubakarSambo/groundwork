import { WhoIsWaitingAtTheDoorService } from './who-is-waiting-at-the-door.service';
import { anOrganisationInMemory } from './a-place-in-an-organisation-for-specs';

/**
 * "LETTING SOMEONE IN TELLS THEM STRAIGHT AWAY, AND TELLS WHOEVER INVITED THEM." (A4 people.txt)
 *
 * The People page says it, so it has to be true. Only the person was told; now whoever invited them
 * is told too, by name and with the check-in, unless the admin letting them in is the one who asked.
 */
function aDoor(request: any) {
  const sent: { to: string; what: string; args: any[] }[] = [];
  /* Peter waits, held here with his request, as a lead's add leaves him (theirPlaceHereOnceAdded). */
  const prisma = anOrganisationInMemory({
    users: [
      { id: 'grace', email: 'grace@baridi.co.ke', organizationId: 'baridi', firstName: 'Grace' },
      { id: 'wairimu', email: 'wairimu@baridi.co.ke', organizationId: 'baridi', firstName: 'Wairimu' },
      { id: 'peter', email: 'peter@ouma-agencies.co.ke', organizationId: 'ouma', firstName: 'Peter', lastName: 'Ouma' },
    ],
    memberships: [{ userId: 'peter', organizationId: 'baridi', role: 'GUEST', heldForASeat: true }],
    requests: [{ ...request }],
    grounds: [{ id: 'sales', organizationId: 'baridi', label: 'Sales team, Q3' }],
  });
  prisma.membershipRequest.findUnique = async ({ where }: any) => ({ ...prisma.requests.find((r: any) => r.id === where.id), organization: { name: 'Baridi Appliances' } });
  const email: any = {
    sendYouAreInNow: jest.fn(async (to: string, ...args: any[]) => { sent.push({ to, what: 'you are in', args }); }),
    sendTheyAreInNow: jest.fn(async (to: string, ...args: any[]) => { sent.push({ to, what: 'they are in', args }); }),
  };
  /* Letting somebody in asks the plan what it includes; the seats are counted where they are placed (third review, item 4). */
  const billing: any = { theSeatsThePlanIncludes: jest.fn(async () => null), seatsMayHaveChanged: jest.fn() };
  const door = new (WhoIsWaitingAtTheDoorService as any)(prisma, email, billing);
  return { door, sent };
}
const flush = () => new Promise((r) => setImmediate(r));

const peter = {
  id: 'r1', organizationId: 'baridi', userId: 'peter', email: 'peter@ouma-agencies.co.ke', status: 'PENDING',
  requestedByUserId: 'wairimu', groundId: 'sales',
};

describe('letting someone in', () => {
  it('tells them, and tells Wairimu, who invited them, by name and with the check-in', async () => {
    const { door, sent } = aDoor(peter);
    await door.approve('baridi', 'r1', 'grace');
    await flush();
    expect(sent.map((s) => [s.to, s.what])).toEqual([
      ['peter@ouma-agencies.co.ke', 'you are in'],
      ['wairimu@baridi.co.ke', 'they are in'],
    ]);
    /* The address now goes along too, for the sentence of its own the mail says it in when there is no name (review of 1678157c).
       Changed 30 December 2026 (every email looks right): and the organisation, whose assistant the mail is from. */
    expect(sent[1].args).toEqual(['Wairimu', 'Peter Ouma', 'Sales team, Q3', 'peter@ouma-agencies.co.ke', 'baridi']);
  });

  it('and does not write to the admin about her own invitation', async () => {
    const { door, sent } = aDoor({ ...peter, requestedByUserId: 'grace' });
    await door.approve('baridi', 'r1', 'grace');
    await flush();
    expect(sent.map((s) => s.what)).toEqual(['you are in']);
  });
});

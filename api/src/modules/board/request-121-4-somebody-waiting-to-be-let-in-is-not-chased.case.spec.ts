import { boardAs } from './the-switchboards-sections-harness';
import { review5, REVIEW_5_PEOPLE, RUKIA_RUNS_IT, AMANI } from './__fixtures__/sales-board-review-5';

/**
 * REQUEST 121, PART 4: FARAJI, WHO IS WAITING TO BE LET IN, IS NOT CHASED IN "THE TEAM TODAY", read as each person who reads the board.
 */
describe('request 121 (4): somebody waiting to be let in is not chased', () => {
  /* Updated 15 December 2026 (group C fourth review): Faraji waits by the one fact of waiting, his place here held with a request for an
     admin's yes; the old flag on his sign-in is no longer read by anybody. */
  const held = (q: any) => (q?.where?.heldForASeat === true ? [{ userId: 'u-faraji' }] : []);
  const waitingHere = {
    organizationMembership: { findUnique: jest.fn(async () => ({ role: 'MEMBER' })), findMany: jest.fn(async (q: any) => held(q)), findFirst: jest.fn(async () => null), count: jest.fn(async () => 0) },
    membershipRequest: { findMany: jest.fn(async () => [{ userId: 'u-faraji', status: 'PENDING', decidedByUserId: null, decidedAt: null }]), findFirst: jest.fn(async () => null), findUnique: jest.fn(async () => null), count: jest.fn(async () => 0) },
  };
  const waiting = REVIEW_5_PEOPLE;

  it('Rukia reads that Faraji Odhiambo is waiting to be let in, and is not asked to chase him', async () => {
    const b = await boardAs(review5({ people: waiting, prismaExtras: waitingHere } as any), ...RUKIA_RUNS_IT);
    const row = (b.eachPerson as any[]).find((r) => r.participantId === 'p-faraji');
    expect(row.notLetIn).toBe(true);
    expect(row.says).toBe('Faraji Odhiambo is waiting to be let in, so there is nobody to ask yet.');
    expect(row.ask).toBeNull();
    const today = JSON.stringify(b.eachPersonToday ?? []);
    expect(today).not.toMatch(/Ask Faraji Odhiambo to check in|Faraji Odhiambo has not checked in/);
  });

  it('Faraji is still chased when he has been let in', async () => {
    const b = await boardAs(review5(), ...RUKIA_RUNS_IT);
    const row = (b.eachPerson as any[]).find((r) => r.participantId === 'p-faraji');
    expect(row.notLetIn).toBe(false);
    expect(row.says).toBe('Faraji Odhiambo has not checked in to check-in 2 yet.');
  });

  it('nobody else is told anything about him that they were not told before', async () => {
    const before = await boardAs(review5(), ...AMANI);
    const after = await boardAs(review5({ people: waiting, prismaExtras: waitingHere } as any), ...AMANI);
    expect(JSON.stringify(after.eachPerson ?? null)).toBe(JSON.stringify(before.eachPerson ?? null));
  });
});

import { whoHoldsTheSeats, seatsIn } from './seats';
import { theStatusAsTheyMayReadIt } from '../modules/billing/billing.controller';

/**
 * THE PLACES ON INVITE PEOPLE (the 19 December demo run, F1.6): the names in the seats come from the same rule as the seat count, and
 * only an admin, who reads Plan and billing whole, is served them.
 */
describe('who holds the seats', () => {
  /* CHANGED (recording 18, F4.D1): each with their phone number, which is always shown under People. */
  it('reads the people in the seats by the seat rule, guests left out, first in first, each by their whole name and phone number', async () => {
    const findMany = jest.fn(async () => [
      { firstName: 'Patience', lastName: 'Okafor', email: 'patience@office.test', phoneNumber: '+2347000000312' },
      { firstName: null, lastName: null, email: 'comfort@office.test', phoneNumber: null },
    ]);
    expect(await whoHoldsTheSeats({ user: { findMany } } as any, 'org')).toEqual([{ name: 'Patience Okafor', phone: '+2347000000312' }, { name: 'comfort@office.test', phone: null }]);
    expect(findMany).toHaveBeenCalledWith(expect.objectContaining({
      where: { ...seatsIn('org'), NOT: { memberships: { some: { organizationId: 'org', role: 'GUEST' } } } },
      orderBy: { createdAt: 'asc' },
    }));
  });

  it('is served to an admin, and never to somebody who takes part', () => {
    const status: any = { subscription: { plan: 'SMALL_TEAM', status: 'ACTIVE' }, people: { count: 5, cap: 10, guestsSay: '', listed: 5, inTheSeats: [{ name: 'Patience Okafor', phone: null }] }, onTheHouse: null };
    expect((theStatusAsTheyMayReadIt(status, 'ADMIN') as any).people.inTheSeats).toEqual([{ name: 'Patience Okafor', phone: null }]);
    expect((theStatusAsTheyMayReadIt(status, 'MEMBER') as any).people.inTheSeats).toBeUndefined();
  });
});

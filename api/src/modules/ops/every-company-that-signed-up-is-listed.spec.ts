import { theCompaniesThatSignedUp, howFarItHasGot, whatItAsked } from './the-companies-that-signed-up';

/*
 * 20-day run day 01, D-018: nine organisations had signed up and the switchboard said "Nobody is being deployed." Every company that is not
 * ours is listed from the product's own record, with how far it has got and what it has asked us for, in sentences, and nothing from inside
 * its check-ins.
 */
describe('every company that has signed up is on the switchboard', () => {
  it('says how far each has got, furthest first', () => {
    const none = { people: 1, checkInsSetUp: 0, timesPeopleCheckedIn: 0, paying: false, requests: [] };
    expect(howFarItHasGot(none)).toBe('It has signed up, and nothing else has happened yet.');
    expect(howFarItHasGot({ ...none, people: 4 })).toBe('It has 4 people, and has not set up a check-in yet.');
    expect(howFarItHasGot({ ...none, checkInsSetUp: 1 })).toBe('It has set up a check-in, and nobody has checked in yet.');
    expect(howFarItHasGot({ ...none, checkInsSetUp: 2, timesPeopleCheckedIn: 36 })).toBe('Its people have checked in 36 times, and it is not paying yet.');
    expect(howFarItHasGot({ ...none, paying: true, timesPeopleCheckedIn: 36 })).toBe('It is paying for a plan.');
  });

  it('says what it has asked for that is still open, coaching included', () => {
    expect(whatItAsked([])).toBeNull();
    expect(whatItAsked([{ kind: 'COACHING', status: 'new' }])).toBe('It has asked for coaching, and nobody has closed that yet.');
    expect(whatItAsked([{ kind: 'COACHING', status: 'closed' }, { kind: 'CALL', status: 'contacted' }])).toBe('It has asked for a call, and nobody has closed that yet.');
  });

  it('reads every organisation that is not ours, with counts only', async () => {
    const findMany = jest.fn(async () => [
      { id: 'tausi', name: 'Tausi Pottery', createdAt: new Date('2027-01-11'), careFeeStatus: 'NONE', _count: { people: 9, grounds: 2 } },
      { id: 'kodi', name: 'Kodi Labs', createdAt: new Date('2027-01-10'), careFeeStatus: 'NONE', _count: { people: 1, grounds: 0 } },
    ]);
    const prisma: any = {
      organization: { findMany },
      checkIn: { groupBy: jest.fn(async () => [{ groundId: 'g1', _count: { id: 5 } }]) },
      ground: { findMany: jest.fn(async () => [{ id: 'g1', organizationId: 'tausi' }]) },
      callRequest: { findMany: jest.fn(async () => [{ organizationId: 'tausi', kind: 'COACHING', status: 'new' }]) },
    };
    const r = await theCompaniesThatSignedUp(prisma);
    expect((findMany.mock.calls[0] as any)[0].where).toEqual({ isInternal: false });
    expect(r.map((c) => [c.name, c.howFar, c.asked])).toEqual([
      ['Tausi Pottery', 'Its people have checked in 5 times, and it is not paying yet.', 'It has asked for coaching, and nobody has closed that yet.'],
      ['Kodi Labs', 'It has signed up, and nothing else has happened yet.', null],
    ]);
    expect(Object.keys(r[0]).sort()).toEqual(['asked', 'howFar', 'id', 'name', 'signedUpAt']);
  });
});

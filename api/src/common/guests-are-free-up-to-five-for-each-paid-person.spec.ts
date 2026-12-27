/**
 * GUESTS FROM OTHER COMPANIES ARE FREE, UP TO FIVE FOR EACH PAID PERSON (Hafsah, 14 December 2026).
 *
 * A guest is who participants/somebody-from-another-company.ts makes one (their membership here is GUEST). The seats an organisation takes
 * are its own people, plus only the guests past five for each of them. One rule, in common/seats.ts, read by billing, the invite gate,
 * People, WhatsApp per person and the platform console.
 */
import { seatsFor, theSeatsTaken, seatsByOrganisation, guestsIn, GUESTS_ARE_FREE_SAYS } from './seats';
import { withoutTheFreeGuests } from './over-the-plan';

describe('the seats an organisation takes', () => {
  it('counts its own people, and only the guests past five for each of them', () => {
    expect(seatsFor(1, 0)).toBe(1);
    expect(seatsFor(1, 5)).toBe(1);
    expect(seatsFor(1, 6)).toBe(2);
    expect(seatsFor(3, 15)).toBe(3);
    expect(seatsFor(3, 17)).toBe(5);
    /* With nobody paid for, every guest is a seat: nobody's allowance covers them. */
    expect(seatsFor(0, 2)).toBe(2);
  });

  it('reads every person and the guests among them by the same rule as before, guests by their membership here', async () => {
    const asked: any[] = [];
    const prisma = { user: { count: jest.fn(async ({ where }: any) => { asked.push(where); return where.memberships?.some?.role === 'GUEST' ? 7 : 9; }) } };
    expect(await theSeatsTaken(prisma, 'org-tausi')).toEqual({ paid: 2, guests: 7, seats: 2 });
    expect(asked[1]).toEqual(guestsIn('org-tausi'));
    expect(asked[1].memberships.some).toEqual({ organizationId: 'org-tausi', heldForASeat: false, role: 'GUEST' });
  });

  it('the platform console counts every organisation by the same rule', async () => {
    const member = (org: string, role = 'MEMBER') => ({ organizationId: org, memberships: [{ organizationId: org, heldForASeat: false, role }] });
    const prisma = { user: { findMany: jest.fn(async () => [member('a'), ...Array.from({ length: 6 }, () => member('a', 'GUEST')), member('b'), member('b', 'GUEST')]) } };
    const seats = await seatsByOrganisation(prisma);
    expect(seats.get('a')).toBe(2);
    expect(seats.get('b')).toBe(1);
  });

  it('a free guest is never held for a seat, and the guests who came first are the free ones', () => {
    const at = (d: number) => new Date(`2026-12-${String(d).padStart(2, '0')}T09:00:00Z`);
    const people = [
      { userId: 'lerato', role: 'ADMIN', joinedAt: at(1), runsACheckIn: true },
      ...Array.from({ length: 6 }, (_, i) => ({ userId: `guest-${i + 1}`, role: 'GUEST', joinedAt: at(i + 2), runsACheckIn: false })),
    ];
    expect(withoutTheFreeGuests(people).map((p) => p.userId)).toEqual(['lerato', 'guest-6']);
  });

  it('says it in one plain sentence', () => {
    expect(GUESTS_ARE_FREE_SAYS).toBe('Guests from other companies are free, up to 5 for each paid person.');
  });
});

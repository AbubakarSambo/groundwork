import { theirOwnRosterEntry } from './their-own-roster-entry';

/** Channels month, run 3: Joseph was on the list by number with his role; invited by email, a second Joseph was made without it. */
describe('their own roster entry', () => {
  it('is the one already on the list with their number, which takes their email', async () => {
    const people = [{ id: 'p-joseph', externalId: 'joseph', email: null, phone: '+254711200021', linkedUserId: null as string | null, active: true }];
    const prisma: any = {
      person: {
        findFirst: jest.fn(async ({ where }: any) => {
          if (where.active === false) return null;
          if (where.linkedUserId === 'u-joseph') return people.find((p) => p.linkedUserId === 'u-joseph') ?? null;
          return people.find((p) => !p.linkedUserId && (where.OR ?? []).some((c: any) => (c.phone && c.phone === p.phone) || (c.email && c.email.equals === p.email))) ?? null;
        }),
        updateMany: jest.fn(async ({ where, data }: any) => { const p = people.find((x) => x.id === where.id)!; Object.assign(p, data); return { count: 1 }; }),
        create: jest.fn(),
      },
      user: { findUnique: jest.fn(async () => ({ firstName: 'Joseph', lastName: 'Kirui', email: 'joseph@tumaini.test', phoneNumber: '+254711200021' })) },
    };
    const got = await theirOwnRosterEntry(prisma, 'org-1', 'u-joseph');
    expect(got?.id).toBe('p-joseph');
    expect(prisma.person.create).not.toHaveBeenCalled();
    expect(people[0]).toMatchObject({ linkedUserId: 'u-joseph', email: 'joseph@tumaini.test' });
  });
});

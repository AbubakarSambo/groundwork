import { aSignInsNumberChanged, aRosterNumberChanged, aSignInWithNoNumberTakesTheRosters } from './one-number-for-a-person';

/**
 * ONE NUMBER FOR ONE PERSON (decision 106 item 3), read on a small database: Amani's sign-in and her
 * roster entry, and Chidi's sign-in.
 */
function aDatabase() {
  const users = [
    { id: 'u-amani', email: 'amani@kito.test', organizationId: 'org-1', phoneNumber: null as string | null, deletedAt: null },
    { id: 'u-chidi', email: 'chidi@kito.test', organizationId: 'org-1', phoneNumber: '+254700000002', deletedAt: null },
  ];
  const people = [{ id: 'p-amani', organizationId: 'org-1', linkedUserId: 'u-amani', email: 'amani@kito.test', phone: '+254700000001' as string | null }];
  const matches = (u: any, w: any) => (!w.phoneNumber || w.phoneNumber.in.includes(u.phoneNumber)) && (!w.NOT || u.id !== w.NOT.id) && (!w.email || u.email === w.email) && (!w.organizationId || u.organizationId === w.organizationId);
  const prisma: any = {
    user: {
      findUnique: async ({ where }: any) => users.find((u) => u.id === where.id) ?? null,
      findFirst: async ({ where }: any) => users.find((u) => matches(u, where)) ?? null,
      update: async ({ where, data }: any) => Object.assign(users.find((u) => u.id === where.id)!, data),
    },
    person: {
      findUnique: async ({ where }: any) => people.find((p) => p.id === where.id) ?? null,
      findMany: async ({ where }: any) => people.filter((p) => p.organizationId === where.organizationId && where.OR.some((o: any) => (o.linkedUserId && p.linkedUserId === o.linkedUserId) || (o.email && p.email === o.email))),
      update: async ({ where, data }: any) => Object.assign(people.find((p) => p.id === where.id)!, data),
    },
  };
  return { prisma, users, people };
}

describe('one number for one person', () => {
  it('the sign-in with no number takes the roster\'s', async () => {
    const { prisma, users } = aDatabase();
    await aSignInWithNoNumberTakesTheRosters(prisma, 'u-amani', '+254700000001');
    expect(users[0].phoneNumber).toBe('+254700000001');
  });

  it('Amani changes her number in Settings, and her roster entry follows', async () => {
    const { prisma, people } = aDatabase();
    await aSignInsNumberChanged(prisma, 'u-amani', '+254711111111');
    expect(people[0].phone).toBe('+254711111111');
  });

  it('an admin changes her roster entry, and her sign-in follows', async () => {
    const { prisma, users } = aDatabase();
    await aRosterNumberChanged(prisma, 'p-amani', '+254722222222');
    expect(users[0].phoneNumber).toBe('+254722222222');
  });

  /*
   * SEVERAL PEOPLE CAN SHARE ONE PHONE (Kestrel, 3 December 2026). The two cases here said the opposite: a number on Chidi's sign-in was
   * refused for Amani, and never carried across to her sign-in. A shared phone is now saved for each person who uses it, and a message
   * from it is asked who is writing, so both are now saved.
   */
  it('a number Chidi also has is carried across to Amani\'s sign-in too: they share the phone', async () => {
    const { prisma, users } = aDatabase();
    await aRosterNumberChanged(prisma, 'p-amani', '+254700000002');
    expect(users[0].phoneNumber).toBe('+254700000002');
    expect(users[1].phoneNumber).toBe('+254700000002');
  });

  it('a sign-in with no number takes the roster\'s even when Chidi has the same one', async () => {
    const { prisma, users } = aDatabase();
    await aSignInWithNoNumberTakesTheRosters(prisma, 'u-amani', '+254700000002');
    expect(users[0].phoneNumber).toBe('+254700000002');
  });
});

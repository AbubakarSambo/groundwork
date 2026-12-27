import { UsersService } from './users.service';

/**
 * "ALREADY HERE" MEANS IN THIS ORGANISATION (U.4 fourth review). Pasting admin-u4@example.test, an
 * account at another organisation and not at this one, read "1 person is already here." and was never
 * invited. The check now asks for an active membership here that is not held for a seat.
 */
const accounts: any = {
  'miriam@baridi.co.ke': { memberships: [{ organizationId: 'baridi', heldForASeat: false }], isActive: true },
  'admin-u4@example.test': { memberships: [{ organizationId: 'elsewhere', heldForASeat: false }], isActive: true },
  'pendo@baridi.co.ke': { memberships: [{ organizationId: 'baridi', heldForASeat: false }], isActive: false },
};
function aService() {
  const prisma: any = {
    organizationMembership: {
      findMany: jest.fn(async ({ where }: any) => Object.entries(accounts)
        .filter(([email, a]: any) => where.user.email.in.includes(email) 
          && a.memberships.some((m: any) => m.organizationId === where.organizationId && m.heldForASeat === where.heldForASeat))
        .map(([email]) => ({ user: { email } }))),
    },
  };
  const billing: any = { seatsLeft: jest.fn(async () => 10) };
  return new UsersService(prisma, {} as any, billing, {} as any, { emit: () => undefined } as any);
}

describe('checking a pasted list at Baridi', () => {
  it('somebody with an account elsewhere will be invited, and nothing is said about that account', async () => {
    const a = await aService().inviteMany('baridi', 'Baridi Appliances', 'admin-u4@example.test', true);
    expect(a.rows).toEqual([{ email: 'admin-u4@example.test', result: 'invited' }]);
    expect(a.summary).toBe('1 person will be invited.');
  });

  it('somebody in this organisation is already here, as before', async () => {
    const a = await aService().inviteMany('baridi', 'Baridi Appliances', 'miriam@baridi.co.ke', true);
    expect(a.rows).toEqual([{ email: 'miriam@baridi.co.ke', result: 'already here' }]);
    expect(a.summary).toBe('1 person is already here.');
  });

  describe('a number typed for somebody already here', () => {
    const typed = 'Miriam Wanjiku, miriam@baridi.co.ke, +254 711 200 099';
    const at = (has: { sign?: string; roster?: string } = {}, update = jest.fn(async () => ({}))) => {
      const s: any = aService();
      s.prisma.organizationMembership.findMany = jest.fn(async () => [{ user: { id: 'u-miriam', email: 'miriam@baridi.co.ke', phoneNumber: has.sign ?? null } }]);
      s.prisma.person = { findFirst: jest.fn(async () => (has.roster ? { id: 'p-miriam' } : null)) };
      s.theTeams = async () => [];
      s.update = update;
      return s;
    };
    const paste = (s: any, preview = false, admin = true) => s.inviteMany('baridi', 'Baridi Appliances', typed, preview, 'MEMBER', null, admin);

    it('is kept where they have none, through the writer People uses, and said', async () => {
      const s = at();
      expect((await paste(s)).summary).toBe('1 person is already here. I have kept the WhatsApp number you gave for Miriam Wanjiku, who had none.');
      expect(s.update).toHaveBeenCalledWith('u-miriam', 'baridi', { phoneNumber: '+254 711 200 099' }, '');
    });

    it('never replaces one they have, and is kept only by an admin, and never by looking at the list first', async () => {
      for (const s of [at({ sign: '+254700000001' }), at({ roster: '+254700000001' })]) {
        expect((await paste(s)).summary).toBe('1 person is already here.');
        expect(s.update).not.toHaveBeenCalled();
      }
      const s = at();
      await paste(s, true);
      await paste(s, false, false);
      expect(s.update).not.toHaveBeenCalled();
    });

    it('one that cannot be kept is said, with why', async () => {
      const s = at({}, jest.fn(async () => { throw new Error('Please give the whole number.'); }));
      expect((await paste(s)).summary).toBe('1 person is already here. The WhatsApp number you gave for Miriam Wanjiku was not kept. Please give the whole number.');
    });
  });
});

import { UsersService } from './users.service';

/**
 * EVERYBODY THE ORGANISATION HAS IS ON PEOPLE, WITH THEIR NUMBER (20-day run day 01, D-009).
 *
 * Daniel Kariuki is on Kodi Labs' roster with +254711300006 and never signs in; Margaret Wairimu was put on Tausi Pottery's roster by Ask
 * itself. People read sign-ins only, so neither was listed, although the Desk's directory and every door that sends read the roster. Now the
 * People list carries the roster-only people too, through the one reader the directory uses, each with their number, which can be changed.
 */
const AMANI = {
  role: 'MEMBER', heldForASeat: false,
  user: { id: 'amani', email: 'amani@kodilabs.test', firstName: 'Amani', lastName: 'Wekesa', isActive: true, isEmailVerified: true, createdAt: new Date('2026-09-01'), phoneNumber: null },
};
const DANIEL = { id: 'p-daniel', email: null, displayName: 'Daniel Kariuki', givenName: 'Daniel', familyName: 'Kariuki', title: 'Driver', phone: '+254711300006' };
/* Amani's own roster entry, unlinked but with his address: he is already a row, so he is not listed twice. */
const AMANIS_ENTRY = { id: 'p-amani', email: 'AMANI@kodilabs.test', displayName: 'Amani Wekesa', givenName: 'Amani', familyName: 'Wekesa', title: null, phone: null };

function aService() {
  const people = [DANIEL, AMANIS_ENTRY];
  const prisma: any = {
    organizationMembership: {
      findMany: jest.fn(async ({ where }: any) => (where.user ? [AMANI] : [{ user: { email: AMANI.user.email } }])),
      count: jest.fn(async () => 1),
    },
    groundParticipant: { findMany: jest.fn(async () => []) },
    membershipRequest: { findMany: jest.fn(async () => []) },
    user: { findMany: jest.fn(async () => []), findFirst: jest.fn(async () => null), findUnique: jest.fn(async () => null) },
    ground: { findMany: jest.fn(async () => []) },
    organization: { findUnique: jest.fn(async () => ({ name: 'Kodi Labs', whatsappAddOnOn: false, whatsappFreeUntil: null })) },
    person: {
      findMany: jest.fn(async ({ where }: any) => (where.linkedUserId === null && where.active ? people : [])),
      findFirst: jest.fn(async ({ where }: any) => (where.id === 'p-daniel' ? { id: 'p-daniel', displayName: 'Daniel Kariuki', phone: DANIEL.phone } : null)),
      findUnique: jest.fn(async () => ({ organizationId: 'kodi', linkedUserId: null, email: null })),
      update: jest.fn(async () => ({})),
    },
  };
  const service = new UsersService(prisma, {} as any, {} as any, {} as any, { emit: () => undefined } as any);
  return { service, prisma };
}

describe('People lists everybody on the roster, including people who never sign in', () => {
  it('Daniel is a row, with his name and his number said in a sentence, and the total counts him', async () => {
    const { service } = aService();
    const r: any = await service.findAll('kodi', { page: 1, limit: 20 } as any, 'wanjiru');
    expect(r.data.map((m: any) => m.displayName)).toEqual(['Amani Wekesa', 'Daniel Kariuki']);
    const daniel = r.data.find((m: any) => m.displayName === 'Daniel Kariuki');
    expect(daniel.id).toBe('person:p-daniel');
    expect(daniel.onTheRosterOnly).toBe(true);
    expect(daniel.phoneNumber).toBe('+254711300006');
    expect(daniel.phoneLine).toContain('+254 711 300 006');
    expect(daniel.level).toBe('Driver');
    expect(r.meta.total).toBe(2);
  });

  it('his number is changed from People on his roster entry, the one place it lives', async () => {
    const { service, prisma } = aService();
    const done: any = await service.update('person:p-daniel', 'kodi', { phoneNumber: '' } as any, 'wanjiru');
    expect(prisma.person.update).toHaveBeenCalledWith({ where: { id: 'p-daniel' }, data: { phone: null } });
    expect(done).toEqual({ id: 'person:p-daniel', phoneNumber: null });
  });

  it('nobody else on the roster can be changed through it, and only the number changes', async () => {
    const { service } = aService();
    await expect(service.update('person:somebody-else', 'kodi', { phoneNumber: '' } as any, 'wanjiru')).rejects.toThrow('That person is not in this organisation.');
    await expect(service.update('person:p-daniel', 'kodi', { firstName: 'Dan' } as any, 'wanjiru')).rejects.toThrow('Only the phone number can be changed for somebody who does not sign in.');
  });
});

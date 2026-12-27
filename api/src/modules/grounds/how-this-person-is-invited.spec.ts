import { howThisPersonIsInvited } from './the-lead-adds-a-whatsapp-number';

/* D-289M: what says how somebody is invited and the sender read the same number, the one on record. */
describe('how this person is invited', () => {
  const prisma = (phone: string | null): any => ({
    user: { findFirst: jest.fn(async () => null), findUnique: jest.fn(async () => null) },
    person: { findMany: jest.fn(async () => (phone ? [{ phone }] : [])) },
    organization: { findMany: jest.fn(async () => [{ id: 'org', whatsappConnection: { enabled: true } }]), findUnique: jest.fn(async () => null) },
    whatsAppConnection: { findMany: jest.fn(async () => [{ organizationId: 'org', enabled: true }]) },
  });
  const whatsapp = { isEnabled: async () => true, reaches: async () => true };

  it('reads the number on record, and with none it is by email only', async () => {
    const none = await howThisPersonIsInvited(prisma(null), whatsapp, { organizationId: 'org', email: 'funke@x.test' });
    expect(none).toMatchObject({ byEmail: true, onWhatsApp: false, phone: null });
  });

  it('a number on record is the number it goes to', async () => {
    const kept = await howThisPersonIsInvited(prisma('+2348030000001'), whatsapp, { organizationId: 'org', email: 'funke@x.test' });
    expect(kept.phone).toBe('+2348030000001');
  });
});

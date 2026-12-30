import { StillHereController } from './still-here.controller';
import { GroundsService } from './grounds.service';

const LEAD = { id: 'lead', organizationId: 'o1', role: 'MEMBER' } as any;
function made(person: any = { id: 'p1', leftAt: null, nameGiven: 'Rita Njeri', email: 'rita@kijani.test', partyType: 'PARTICIPANT', user: null }) {
  const prisma: any = {
    ground: { findFirst: async ({ where }: any) => (where.id === 'g1' && where.organizationId === 'o1' ? { initiatorId: 'lead', createdByUserId: null, label: 'Sales' } : null) },
    groundParticipant: { findFirst: async ({ where }: any) => (where.id === 'p1' && !('leftAt' in where && person.leftAt) ? person : null), update: jest.fn(async ({ data }: any) => Object.assign(person, data)) },
  };
  const grounds: any = Object.create(GroundsService.prototype);
  grounds.prisma = prisma;
  return { c: new StillHereController(prisma, grounds), prisma, person };
}

describe('should I keep asking Rita?', () => {
  it('reads who it is and changes nothing', async () => {
    const { c, prisma } = made();
    expect(await c.whoItIs('g1', 'p1', LEAD)).toEqual({ firstName: 'Rita', checkIn: 'Sales', off: false });
    expect(prisma.groundParticipant.update).not.toHaveBeenCalled();
  });
  it('stops through the one writer, and then says they are off', async () => {
    const { c, person } = made();
    await c.takeOff('g1', 'p1', LEAD);
    expect(person.leftAt).toBeInstanceOf(Date);
    expect(await c.whoItIs('g1', 'p1', LEAD)).toMatchObject({ off: true });
  });
  it('is for whoever runs it or an admin, in that organisation', async () => {
    const { c } = made();
    for (const does of ['whoItIs', 'takeOff'] as const) {
      await expect(c[does]('g1', 'p1', { ...LEAD, id: 'other' })).rejects.toThrow('Only the person who runs this check-in');
      await expect(c[does]('g1', 'p1', { ...LEAD, organizationId: 'o2' })).rejects.toThrow('could not be found');
    }
    await expect(c.whoItIs('g1', 'p1', { ...LEAD, id: 'boss', role: 'ADMIN' })).resolves.toBeTruthy();
  });
});

import { BoardService } from './board.service';
import { GroundMode, GroundScenario } from '@prisma/client';

/* D-374M (retest 10): D2S truck arrivals had no kind when Zainab's targets were added on WhatsApp, and got one only when a board was read.
   Every target goes through createObjective, the one writer, which now has the check-in read for its kind by the read the save uses. */
describe('a target added to a check-in with no kind', () => {
  it('has the check-in read for its kind once the target is kept', async () => {
    const order: string[] = [];
    const prisma: any = {
      ground: { findUnique: jest.fn(async () => ({ id: 'g1', scenario: GroundScenario.NEW_PROJECT, mode: GroundMode.SHARED, initiatorId: 'lead' })) },
      groundObjective: { count: jest.fn(async () => 0), create: jest.fn(async (a: any) => { order.push('target'); return { id: 'o1', ...a.data }; }) },
      checkIn: { findMany: jest.fn(async () => []) },
    };
    const grounds: any = { getSessionProgress: async () => null, aKindByFitWhereItHasNone: jest.fn(async () => { order.push('kind'); return false; }) };
    const service = new BoardService(prisma, { respond: async () => null } as any, grounds, { theReportAsItWasShared: (g: any) => g?.report ?? null } as any);
    const made: any = await service.createObjective('g1', 'lead', { name: 'Maize trucks received at Kano depot', target: 40 });
    expect(made.name).toBe('Maize trucks received at Kano depot');
    expect(grounds.aKindByFitWhereItHasNone).toHaveBeenCalledWith('g1');
    expect(order).toEqual(['target', 'kind']);
  });
});

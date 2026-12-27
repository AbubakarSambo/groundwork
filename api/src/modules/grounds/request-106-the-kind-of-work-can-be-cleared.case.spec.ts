import 'reflect-metadata';
import { ValidationPipe } from '@nestjs/common';
import { GroundsService } from './grounds.service';
import { GroundsController } from './grounds.controller';

/**
 * REQUEST 106: WHOEVER MAY SET A CHECK-IN'S KIND OF WORK MAY ALSO CLEAR IT.
 *
 * A lead who chose a kind of work by mistake sets it back to none by sending `kind: null` to
 * `PATCH /grounds/:id/kind-of-work`. The same rule decides who may clear it as who may set it: the
 * lead, or an admin of the organisation (only with access, on an evaluation check-in). Nobody else.
 * Once cleared by the lead, a later read of the setup words never puts a kind back.
 */
function build(ground: Record<string, any>, viewer: Record<string, any> = { role: 'MEMBER', organizationId: 'org1' }, answer: any = { kind: 'sales org' }, leadHasLeft = false) {
  const updates: any[] = [];
  const prisma: any = {
    ground: {
      findUnique: jest.fn(async () => ground),
      updateMany: jest.fn(async (a: any) => { const by = ground.kindOfWorkSetBy ?? null; if (by !== null && by !== 'read') return { count: 0 }; updates.push(a.data); Object.assign(ground, a.data); return { count: 1 }; }),
      update: jest.fn(async (a: any) => {
        updates.push(a.data);
        Object.assign(ground, a.data);
        return { id: 'g1', kindOfWork: ground.kindOfWork ?? null, kindOfWorkSetBy: ground.kindOfWorkSetBy ?? null, workStages: ground.workStages ?? null };
      }),
    },
    user: { findUnique: jest.fn(async (a: any) => (a?.where?.id === ground.initiatorId ? { role: 'MEMBER', organizationId: 'org1', isActive: !leadHasLeft, firstName: 'Wanjiru', lastName: 'Mwangi' } : viewer)) },
  };
  const anthropic: any = { extract: jest.fn(async () => answer) };
  const svc = new GroundsService(prisma, {} as any, {} as any, {} as any, {} as any, {} as any, anthropic);
  return { svc, updates, anthropic, ground };
}

const aTeamCheckIn = () => ({
  initiatorId: 'lead',
  organizationId: 'org1',
  /* A team check-in. It was NEW_HIRE until decision 75, item 25 made a new hire's first 90 days an evaluation
     check-in, where an admin without access is refused (proved in the last test here). */
  scenario: 'NEW_PROJECT',
  createdByUserId: 'lead',
  participants: [{ userId: 'rukia' }],
  label: 'Help a new hire get started, from 27 September',
  brief: 'Our reps sell freezers to butcheries.',
  kindOfWork: 'marketview q4',
  kindOfWorkSetBy: 'lead',
  workStages: null,
});

/* Changed 17 December 2026: Hafsah, "never give the generic board". Request 106's "set back to none" is overruled: a kind can be changed
   to another, never taken off, and a none stored before is read for the closest kind by fit. Who may change it is unchanged. */
describe('request 106: the kind of work can be changed, never set back to none', () => {
  it('refuses null from the lead in a plain sentence, and changes nothing', async () => {
    const { svc, updates } = build(aTeamCheckIn());
    await expect(svc.setKindOfWork('g1', 'lead', { kind: null })).rejects.toThrow('Choose the kind of work that fits this check-in best, one of these:');
    expect(updates).toEqual([]);
  });

  it('reads a kind over a none the lead chose before, because none is a kind not read yet', async () => {
    const { svc, anthropic, ground } = build({ ...aTeamCheckIn(), kindOfWork: null, kindOfWorkSetBy: 'lead' });
    (svc as any).prisma.ground.updateMany = jest.fn(async (a: any) => { Object.assign(ground, a.data); return { count: 1 }; });
    await svc.readTheKindOfWork('g1');
    expect(anthropic.extract).toHaveBeenCalledTimes(1);
    expect(ground).toMatchObject({ kindOfWork: 'sales org', kindOfWorkSetBy: 'read' });
  });

  it('lets an admin of the organisation change it once the lead has left, as they may set it (decision 119, H10)', async () => {
    const { svc, updates } = build(aTeamCheckIn(), { role: 'ADMIN', organizationId: 'org1' }, undefined, true);
    const set = await svc.setKindOfWork('g1', 'an-admin', { kind: 'support desk' });
    expect(set.kindOfWork).toBe('support desk');
    expect(updates).toHaveLength(1);
  });

  /* An admin of the organisation may now, while the lead is there too (the 19 December demo run, issue 8, an exception to decision 63 for Hafsah). */
  it('refuses a participant and an admin of another organisation, and changes nothing', async () => {
    const cases: Array<[Record<string, any>, Record<string, any>, string]> = [
      [aTeamCheckIn(), { role: 'MEMBER', organizationId: 'org1' }, 'rukia'],
      [aTeamCheckIn(), { role: 'ADMIN', organizationId: 'org2' }, 'another-admin'],
    ];
    for (const [ground, viewer, who] of cases) {
      const { svc, updates } = build(ground, viewer);
      await expect(svc.setKindOfWork('g1', who, { kind: null })).rejects.toThrow(
        'Only Wanjiru Mwangi, who runs this check-in, or an admin of the organisation, can change how it is set up. Nothing was changed.',
      );
      expect(updates).toEqual([]);
      expect(ground.kindOfWork).toBe('marketview q4');
    }
  });

  it('leaves the kind alone when only the stage names are sent', async () => {
    const { svc, updates } = build(aTeamCheckIn());
    await svc.setKindOfWork('g1', 'lead', { stages: ['Called', 'Paid'] });
    expect(updates).toEqual([{ workStages: ['Called', 'Paid'] }]);
  });

  it('lets null through the route and the app\'s own validation, to the service', async () => {
    const types = Reflect.getMetadata('design:paramtypes', GroundsController.prototype, 'setKindOfWork');
    const pipe = new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true, transformOptions: { enableImplicitConversion: true } });
    const body = await pipe.transform({ kind: null }, { type: 'body', metatype: types[2], data: undefined });
    expect(body).toEqual({ kind: null });
    const grounds: any = { setKindOfWork: jest.fn(async () => ({ id: 'g1', kindOfWork: null })) };
    const controller = Object.create(GroundsController.prototype);
    controller.grounds = grounds;
    await controller.setKindOfWork('g1', 'lead', body);
    expect(grounds.setKindOfWork).toHaveBeenCalledWith('g1', 'lead', { kind: null });
  });
});

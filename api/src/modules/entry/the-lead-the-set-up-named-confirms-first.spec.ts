import { EntryService } from './entry.service';

/**
 * THE LEAD THE SET-UP NAMED CONFIRMS FIRST (20-day run day 02, D-190, a release blocker).
 *
 * Baraka said on the web "Thabo runs it, not me. He should look it over and confirm before anyone is asked." The save made Baraka the
 * lead and emailed Thabo as a participant, on "Every Wednesday" nobody said. The set-up's own reading names the lead and the page marks that person; the save takes him
 * out of the people and hands it to createForLead with the lead confirming first, which holds every invitation, as the chat's set-up does.
 */
function makeService() {
  const prisma: any = {
    user: { findUnique: jest.fn(async () => ({ role: 'ADMIN', email: 'baraka@d2r.test' })) },
    organization: { findUnique: jest.fn(async () => ({ whoMayOpenCheckIns: 'ANYONE', checkInsNeedApproval: false })), update: jest.fn(async () => ({})) },
    platformSetting: { findUnique: jest.fn(async () => null) },
    entryDraft: { findUnique: jest.fn(async () => null), updateMany: jest.fn(async () => ({ count: 0 })) },
    leadContextNote: { create: jest.fn(async () => ({})) },
    organizationMembership: { findFirst: jest.fn(async () => ({ user: { email: 'wairimu@d2r.test', firstName: 'Wairimu', lastName: 'Kamau' } })) },
    ground: { update: jest.fn(async () => ({})), findUnique: jest.fn(async () => ({ joinToken: 'jt' })) },
  };
  const grounds: any = { create: jest.fn(), createForLead: jest.fn(async () => ({ id: 'g1', joinToken: 'jt' })), addParticipant: jest.fn() };
  const service = new EntryService({} as any, prisma, grounds, {} as any, {} as any, {} as any, { emit: jest.fn() } as any);
  return { service, grounds };
}

describe('Baraka sets up a check-in that Thabo runs', () => {
  it('makes Thabo the lead, who confirms before anybody is invited, and sets no day nobody said', async () => {
    const { service, grounds } = makeService();
    await service.commit('org1', 'baraka', {
      groundLabel: 'D2R South Africa weekly', scenario: 'PULSE_CHECK', history: [{ role: 'user', content: 'Thabo runs it, not me.' }] as any, report: null,
      cadence: 'WEEKLY', cadenceChosen: false, cadenceAnchorDay: 3,
      contributors: [{ email: 'thabo@d2r.test', displayName: 'Thabo Ndlovu', runsIt: true }, { email: 'lindiwe@d2r.test', displayName: 'Lindiwe Dube' }],
    } as any);
    expect(grounds.create).not.toHaveBeenCalled();
    const [, , dto, how] = grounds.createForLead.mock.calls[0];
    expect(dto.leadEmail).toBe('thabo@d2r.test');
    expect(dto.participants.map((p: any) => p.email)).toEqual(['lindiwe@d2r.test']);
    expect(how).toEqual({ theLeadConfirmsFirst: true });
    expect(dto.cadenceAnchorDay).toBeUndefined();
  });
  /* Retest 2 on the bed: Wairimu was picked from the colleague list, so she came with an id and no name, was not found as the lead,
     and was invited as a participant with Baraka as the lead. A colleague now comes with her name from her account. */
  it('finds the lead among colleagues picked from the list, who come with no name typed', async () => {
    const { service, grounds } = makeService();
    await service.commit('org1', 'baraka', {
      groundLabel: 'D2R South Africa weekly', scenario: 'PULSE_CHECK', history: [{ role: 'user', content: 'Wairimu runs it.' }] as any, report: null,
      contributors: [{ colleagueId: 'u-wairimu', runsIt: true }, { email: 'lindiwe@d2r.test', displayName: 'Lindiwe Dube' }],
    } as any);
    expect(grounds.create).not.toHaveBeenCalled();
    const [, , dto, how] = grounds.createForLead.mock.calls[0];
    expect(dto.leadEmail).toBe('wairimu@d2r.test');
    expect(dto.participants.map((p: any) => p.email)).toEqual(['lindiwe@d2r.test']);
    expect(how).toEqual({ theLeadConfirmsFirst: true });
  });

  /* D-339W, retest 8 web, a release blocker: Baraka gave two targets for Thabo's check-in; both were said back and summed up, and neither
     was stored. A set-up for a named lead now keeps its key facts and its targets through the same writers as any other save. */
  it('keeps Baraka\'s two targets for Thabo, the dwell as a limit and Sophie\'s SOP with its day, on Thabo\'s check-in, and her key fact', async () => {
    const BARAKA = 'Thabo wants the reefer dwell kept under 4 days, and Sophie to send the signed cold chain SOP by 15 February.';
    const created: any[] = [];
    const prisma: any = {
      user: { findUnique: jest.fn(async () => ({ role: 'ADMIN', email: 'baraka@d2r.test' })) },
      organization: { findUnique: jest.fn(async () => ({ whoMayOpenCheckIns: 'ANYONE', checkInsNeedApproval: false })), update: jest.fn(async () => ({})) },
      platformSetting: { findUnique: jest.fn(async () => null) },
      entryDraft: { findUnique: jest.fn(async () => null), updateMany: jest.fn(async () => ({ count: 0 })) },
      leadContextNote: { create: jest.fn(async () => ({})) },
      ground: { update: jest.fn(async () => ({})), findUnique: jest.fn(async () => ({ joinToken: 'jt' })) },
      groundParticipant: { findMany: jest.fn(async () => [{ id: 'p-sophie', email: 'sophie@baraka.test', user: { firstName: 'Sophie', lastName: 'Clarke' } }]), findFirst: jest.fn(async () => null) },
      groundObjective: { findMany: jest.fn(async () => created) },
      groundContextItem: { createManyAndReturn: jest.fn(async (a: any) => a.data.map((d: any, i: number) => ({ id: `k${i}`, text: d.text }))) },
    };
    const grounds: any = { create: jest.fn(), createForLead: jest.fn(async () => ({ id: 'g-reefers', joinToken: 'jt', initiatorId: 'u-thabo' })), addParticipant: jest.fn() };
    const anthropic: any = { extract: jest.fn(async () => ({ targets: [
      { name: 'Reefer dwell', target: 4, unit: 'days', whose: 'team', limit: true },
      { name: 'Signed cold chain SOP sent', whose: 'Sophie Clarke', dueOn: '2027-02-15' },
    ] })) };
    const board: any = { createObjective: jest.fn(async (_g: string, _u: string, row: any) => { created.push(row); return row; }) };
    const service = new EntryService(anthropic, prisma, grounds, {} as any, {} as any, {} as any, { emit: jest.fn() } as any, undefined, board);
    await service.commit('org1', 'baraka', {
      groundLabel: 'D2W2 Cape Town reefers', scenario: 'TEAM_UPDATES', history: [{ role: 'user', content: BARAKA }] as any, report: null,
      keyFacts: [{ label: 'Cold chain SOP', fact: 'Sophie sends the signed cold chain SOP by 15 February.' }],
      contributors: [{ email: 'thabo@baraka.test', displayName: 'Thabo Ndlovu', runsIt: true }, { email: 'sophie@baraka.test', displayName: 'Sophie Clarke' }],
    } as any);
    await new Promise((r) => setTimeout(r, 20));
    expect(String(anthropic.extract.mock.calls[0][1][0].content)).toContain(BARAKA);
    expect(board.createObjective).toHaveBeenCalledTimes(2);
    expect(board.createObjective.mock.calls.map((c: any[]) => c[0])).toEqual(['g-reefers', 'g-reefers']);
    expect(board.createObjective.mock.calls[0][1]).toBe('u-thabo');
    expect(board.createObjective.mock.calls[0][2]).toMatchObject({ name: 'Reefer dwell', target: 4, direction: 'LIMIT' });
    expect(board.createObjective.mock.calls[1][2]).toMatchObject({ name: 'Signed cold chain SOP sent', dueOn: '2027-02-15' });
    expect(prisma.groundContextItem.createManyAndReturn.mock.calls[0][0].data[0]).toMatchObject({ groundId: 'g-reefers', kind: 'KEY_FACT' });
  });
});

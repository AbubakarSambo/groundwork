import { GroundsService } from '../grounds/grounds.service';
import { AssistantService } from '../assistant/assistant.service';
import { WhatsAppAddOnService } from '../billing/whatsapp-add-on.service';
import { SCENARIO_FAMILY, BoardFamily } from '../board/board-families';
import { KINDS_OF_WORK } from '../board/the-kind-of-work';
import { KINDS_OFFERED_AT_RELEASE, theBoardKindsOffered, aKindMayBeGiven, contextIsInAskGroundwork, theAnchorScenarioIsOn, theOldContextChatIsOpen } from './what-is-hidden-at-release';

/**
 * WHAT THE RELEASE HIDES (decisions 78, 88 and 90): a hidden thing is not offered to anything NEW,
 * and a check-in or an organisation that already has it, or already uses the old way, is unchanged.
 */
const settings = (rows: Record<string, unknown>) => ({ platformSetting: { findUnique: jest.fn(async ({ where }: any) => (where.key in rows ? { value: rows[where.key] } : null)) } });

describe('the anchor scenario switch (piece 0 of docs/anchor-scenario-plan.md)', () => {
  it('is ON with no row (the anchor now uses the normal flow, decision 114), and off only when the row says so', async () => {
    expect(await theAnchorScenarioIsOn(settings({}))).toBe(true);
    expect(await theAnchorScenarioIsOn(settings({ 'release.anchorScenario': { on: true } }))).toBe(true);
    expect(await theAnchorScenarioIsOn(settings({ 'release.anchorScenario': { on: false } }))).toBe(false);
    expect(await theAnchorScenarioIsOn(settings({ 'release.anchorScenario': false }))).toBe(false);
  });
  it('is off when the row cannot be read, so a database fault never starts one', async () => {
    expect(await theAnchorScenarioIsOn({ platformSetting: { findUnique: async () => { throw new Error('down'); } } })).toBe(false);
  });
});

/*
 * UPDATED 23 November 2026 (Hafsah, 22 November: "nothing switch off from now on"): every kind of work is offered, and the row
 * that could narrow it (`release.boardKindsOffered`) is no longer read; the billing parts' setting (`release.planAndBillingNewParts`)
 * is gone, as nothing read it; the old context chat is on unless its row says off.
 */
describe('the settings, with no row and with any row', () => {
  it('offer every kind of work, whatever a row says, and have Context in Ask', async () => {
    expect(await theBoardKindsOffered(settings({}))).toEqual([...KINDS_OF_WORK]);
    expect(await theBoardKindsOffered(settings({ 'release.boardKindsOffered': { kinds: ['sales org'] } }))).toEqual([...KINDS_OF_WORK]);
    expect(await contextIsInAskGroundwork(settings({}))).toBe(true);
    expect(await aKindMayBeGiven(settings({}), 'a law firm matter', null)).toBe(true);
  });
  it('keep the old context chat open unless its row says off', async () => {
    expect(await theOldContextChatIsOpen(settings({}))).toBe(true);
    expect(await theOldContextChatIsOpen(settings({ 'release.oldContextChat': { on: false } }))).toBe(false);
  });
  it('a context row nobody can read still fails closed', async () => {
    expect(await contextIsInAskGroundwork(settings({ 'release.contextInAskGroundwork': 'yes' }))).toBe(false);
  });
});

function grounds(ground: Record<string, any>, answer: any) {
  const updates: any[] = [];
  const prisma: any = {
    ...settings({}),
    ground: {
      findUnique: jest.fn(async () => ground),
      updateMany: jest.fn(async (a: any) => { const by = ground.kindOfWorkSetBy ?? null; if (by !== null && by !== 'read') return { count: 0 }; updates.push(a.data); Object.assign(ground, a.data); return { count: 1 }; }),
      update: jest.fn(async (a: any) => { updates.push(a.data); Object.assign(ground, a.data); return { id: 'g1', ...ground }; }),
    },
    user: { findUnique: jest.fn(async () => ({ role: 'MEMBER', organizationId: 'org1' })) },
  };
  const anthropic: any = { extract: jest.fn(async () => answer) };
  return { svc: new GroundsService(prisma, {} as any, {} as any, {} as any, {} as any, {} as any, anthropic), updates, ground };
}
const aCheckIn = (more: Record<string, any> = {}) => ({
  initiatorId: 'lead', organizationId: 'org1', scenario: 'NEW_PROJECT', createdByUserId: 'lead', participants: [],
  label: 'Our matter', brief: 'A dispute with a supplier.', kindOfWork: null, kindOfWorkSetBy: null, workStages: null, ...more,
});

describe('boards for kinds of work nobody uses yet', () => {
  it('lets a lead give a NEW check-in any kind of work, and still refuses a name that is not a kind, in a sentence', async () => {
    const { svc, updates } = grounds(aCheckIn(), {});
    await svc.setKindOfWork('g1', 'lead', { kind: 'a law firm matter' });
    expect(updates).toEqual([{ kindOfWork: 'a law firm matter', kindOfWorkSetBy: 'lead' }]);
    const { svc: svc2, updates: updates2 } = grounds(aCheckIn(), {});
    /* Changed 17 December 2026: one sentence refuses a kind Groundwork does not know and none alike (Hafsah, "never give the generic board"). */
    await expect(svc2.setKindOfWork('g1', 'lead', { kind: 'a flower shop' })).rejects.toThrow(/^Choose the kind of work that fits this check-in best, one of these: /);
    expect(updates2).toEqual([]);
  });
  it('lets a lead give a new check-in a kind that is offered', async () => {
    const { svc, updates } = grounds(aCheckIn(), {});
    await svc.setKindOfWork('g1', 'lead', { kind: 'sales org' });
    expect(updates).toEqual([{ kindOfWork: 'sales org', kindOfWorkSetBy: 'lead' }]);
  });
  it('lets a lead give a new check-in the engineering kind, which the project board uses', async () => {
    const { svc, updates } = grounds(aCheckIn(), {});
    await svc.setKindOfWork('g1', 'lead', { kind: 'engineering release' });
    expect(updates).toEqual([{ kindOfWork: 'engineering release', kindOfWorkSetBy: 'lead' }]);
  });
  it('lets the read at setup give a new project check-in the engineering kind', async () => {
    const { svc, updates } = grounds(aCheckIn({ label: 'Release by 30 September' }), { kind: 'engineering release' });
    await svc.readTheKindOfWork('g1');
    expect(updates).toEqual([{ kindOfWork: 'engineering release', kindOfWorkSetBy: 'read' }]);
  });
  it('lets the read at setup pick any kind of work', async () => {
    const { svc, updates } = grounds(aCheckIn(), { kind: 'a law firm matter' });
    await svc.readTheKindOfWork('g1');
    expect(updates).toEqual([{ kindOfWork: 'a law firm matter', kindOfWorkSetBy: 'read' }]);
  });
  it('leaves a check-in whose kind the lead set exactly as it is, on a read and on a save of the same kind', async () => {
    const held = grounds(aCheckIn({ kindOfWork: 'a law firm matter', kindOfWorkSetBy: 'lead' }), { kind: 'MarketView Q4' });
    await held.svc.readTheKindOfWork('g1');
    expect(held.updates).toEqual([]);
    expect(held.ground.kindOfWork).toBe('a law firm matter');
    const saved = grounds(aCheckIn({ kindOfWork: 'a law firm matter', kindOfWorkSetBy: 'lead' }), {});
    await saved.svc.setKindOfWork('g1', 'lead', { kind: 'a law firm matter', stages: ['Opened', 'Closed'] });
    expect(saved.ground.kindOfWork).toBe('a law firm matter');
  });
});

describe('the Context tab\'s move to Ask Groundwork', () => {
  function assistant(on: boolean) {
    const contextChat = jest.fn(async () => ({ reply: 'How long does this check-in run for?', gaps: ['duration'], done: false, proposal: null }));
    const prisma: any = {
      ...settings({ 'release.contextInAskGroundwork': { on } }),
      person: { findFirst: jest.fn(async () => ({ id: 'p1', externalId: 'u-1', active: true, linkedUserId: 'lead-1' })) },
      user: { findUnique: jest.fn(async () => ({ role: 'MEMBER', organizationId: 'org-a' })) },
      ground: { findMany: jest.fn(async () => [{ id: 'g1', label: 'Q4 sales', initiatorId: 'lead-1', organizationId: 'org-a', scenario: 'NEW_PROJECT' }]) },
      assistantTurn: { count: jest.fn(async () => 5), createMany: jest.fn(async () => ({ count: 2 })) },
      assistantProposal: { findFirst: jest.fn(async () => null), create: jest.fn(), update: jest.fn() },
      subject: { findMany: jest.fn(async () => []), count: jest.fn(async () => 0) },
      detectionQuietPeriod: { findMany: jest.fn(async () => []) },
    };
    const grounds: any = { contextChat, applyContextProposal: jest.fn(), mayOpenSetupChatFor: jest.fn(async () => true), questionsForPeople: jest.fn(async () => []) };
    const service = new AssistantService(
      prisma, { respond: jest.fn(async () => { throw new Error('model off'); }) } as any,
      { retrieve: jest.fn(async () => ({ cards: [], truncated: false })) } as any,
      { waitingAcrossTheOrg: async () => ({ waiting: [], waitedOn: [] }) } as any,
      { statusFor: async () => ({ roleName: null, gates: [], left: [] }) } as any,
      { pendingFor: async () => [], decide: async () => { throw new Error('x'); } } as any,
      { start: async () => { throw new Error('x'); } } as any,
      { forPerson: async () => { throw new Error('x'); } } as any,
      { read: async () => ({ read: false, because: 'x' }) } as any,
      { sendRoundDigest: async () => { throw new Error('x'); } } as any,
      grounds,
    );
    return { service, contextChat };
  }
  it('is not taken while hidden, even when the screen says it was opened from setup', async () => {
    const { service, contextChat } = assistant(false);
    const typed = await service.respond('org-a', 'p1', 'add this as context', 'g1');
    const fromSetup = await service.respond('org-a', 'p1', 'twelve weeks', 'g1', true);
    expect(typed.lane).toBe('unplaced');
    expect(fromSetup.lane).not.toBe('add_context');
    expect(contextChat).not.toHaveBeenCalled();
  });
  it('is taken when Hafsah turns it on', async () => {
    const { service, contextChat } = assistant(true);
    const r = await service.respond('org-a', 'p1', 'add this as context', 'g1');
    expect(r.lane).toBe('add_context');
    expect(contextChat).toHaveBeenCalled();
  });
});

describe('plan and billing\'s new parts', () => {
  async function read(on: boolean, isAdmin: boolean) {
    const prisma: any = settings(on ? { 'release.planAndBillingNewParts': { on: true } } : {});
    const svc = new WhatsAppAddOnService(prisma, {} as any);
    (svc as any).standing = async () => ({
      /* An organisation that pays for Starter: a free one is never told a plan's price (release blocker, 5 October). */
      sending: true, heldBecause: null, addOnOn: false, plan: 'STARTER', addOnCents: 2000, switchOn: false, onTheFreePlan: false,
      inAFreeRun: false, freeTrial: null, charged: false, limit: 100, sent: 3, month: '2026-10', personCents: 400, flatKept: false, peopleUsedIt: 0,
    });
    return svc.whatTheyRead('org1', isAdmin);
  }
  /*
   * CHANGED 14 OCTOBER, BY HAFSAH'S DECISION D1 (13 October, evening): "This screen is meant to be there." The WhatsApp part of
   * Plan and billing is no longer hidden by the release setting: an admin reads it, with the free month, the price, the use and
   * the limit, whether the setting is on or off. A member still never reads a price or a charge.
   */
  /* Hafsah, 10 December 2026: WhatsApp is part of every plan; the add-on, its switch, the $4 per person and the 20-person cap are gone. */
  it('shows an admin the WhatsApp part, that it is included, the use and the limit, whatever the release setting says', async () => {
    for (const setting of [false, true]) {
      const admin: any = await read(setting, true);
      expect(admin.says.included).toBe('WhatsApp is included in your plan.');
      expect(admin.says.use).toContain('3 of its 100 WhatsApp messages this month');
      expect(admin.says.atTheLimit).toContain('all 100 messages in a month');
      expect(JSON.stringify(admin)).not.toMatch(/\$4|per person/);
    }
  });
  it('a member never reads a price or a charge, whatever the release setting says', async () => {
    for (const setting of [false, true]) {
      const member: any = await read(setting, false);
      /* Hafsah, 10 December 2026: WhatsApp is part of every plan; the add-on, its switch, the $4 per person and the 20-person cap are gone. */
      expect(member).toEqual({ sending: true, says: null });
      expect(JSON.stringify(member)).not.toMatch(/costs|charged|\$/);
      expect('on' in member).toBe(false);
    }
  });
  it('reads the same to everybody else, hidden or not', async () => {
    expect(await read(false, false)).toEqual(await read(true, false));
  });
});

describe('onboarding and project check-ins get their board without a kind', () => {
  it('puts a new hire, a new manager, a new advisor and a new project on their own boards', () => {
    expect(SCENARIO_FAMILY.NEW_HIRE).toBe(BoardFamily.ONBOARDING);
    expect(SCENARIO_FAMILY.NEW_MANAGER).toBe(BoardFamily.ONBOARDING);
    expect(SCENARIO_FAMILY.NEW_ADVISOR).toBe(BoardFamily.ONBOARDING);
    expect(SCENARIO_FAMILY.NEW_PROJECT).toBe(BoardFamily.DELIVERY);
  });
  it('offers nothing but the two kinds the paid client needs', () => {
    expect([...KINDS_OFFERED_AT_RELEASE]).toEqual([...KINDS_OF_WORK]);
  });
});

/* Updated 23 November 2026: on unless its row says off (Hafsah, 22 November: nothing is switched off). */
describe('the old context chat switch', () => {
  it('is ON with no row, with a row it cannot read and with a row that says on, and off only when the row says off', async () => {
    expect(await theOldContextChatIsOpen(settings({}))).toBe(true);
    expect(await theOldContextChatIsOpen({ platformSetting: { findUnique: async () => { throw new Error('down'); } } } as any)).toBe(true);
    expect(await theOldContextChatIsOpen(settings({ 'release.oldContextChat': 'garbage' }))).toBe(true);
    expect(await theOldContextChatIsOpen(settings({ 'release.oldContextChat': { on: true } }))).toBe(true);
    expect(await theOldContextChatIsOpen(settings({ 'release.oldContextChat': true }))).toBe(true);
    expect(await theOldContextChatIsOpen(settings({ 'release.oldContextChat': { on: false } }))).toBe(false);
    expect(await theOldContextChatIsOpen(settings({ 'release.oldContextChat': false }))).toBe(false);
  });
});

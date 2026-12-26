import { AssistantService } from './assistant.service';

/**
 * 20-DAY RUN, DAY 02, RETEST 6 (D-347M), AS KWABENA BY EMAIL. "That is not a new target. It is the reason Yaw has the bigger share on D2U
 * Client billing. Keep it with Yaw's target, please." was said back as Yaw's goal taking the place of itself, "because yaw's share is bigger
 * because ...", and on his yes the goal was re-written, the reason was not kept, and the board said the goal had changed. A reason for a goal
 * as it stands is said back once, as that, and kept as what the goal rests on; nothing else about the goal changes.
 */
const SAID = "That is not a new target. It is the reason Yaw has the bigger share on D2U Client billing. Keep it with Yaw's target, please.";
const YAWS = { id: 'o-yaw', name: 'Yaw Darko is aiming for 32 billed hours by 5 March.', target: 32, ownerParticipantId: 'p-yaw', dueOn: new Date('2027-03-05T00:00:00Z') };

function asKwabena() {
  const proposals: any[] = [];
  const updates: any[] = [];
  const s: any = Object.create(AssistantService.prototype);
  s.logger = { warn: () => undefined, log: () => undefined, error: () => undefined };
  s.prompts = null;
  s.engine = {
    extract: jest.fn(async (_p: string, _h: any[], tool: any) => (tool.name === 'a_goal_change'
      ? { changes: true, each: [{ replaces: ['o-yaw'], aim: 'Yaw Darko is aiming for 32 billed hours by 5 March', target: 32, whose: 'Yaw Darko', because: "Yaw's share is bigger because Volta Cement is his client", dueOn: '2027-03-05' }] }
      : null)),
  };
  s.prisma = {
    person: { findFirst: jest.fn(async () => ({ linkedUserId: 'u-kwabena' })) },
    assistantTurn: { findMany: jest.fn(async () => []) },
    checkIn: { findFirst: jest.fn(async () => ({ sessionNumber: 1 })) },
    groundObjective: {
      findUnique: jest.fn(async () => ({ assumes: [] })),
      update: jest.fn(async (a: any) => { updates.push(a); return { id: a.where.id }; }),
      deleteMany: jest.fn(async () => ({ count: 0 })),
    },
    ground: {
      findMany: jest.fn(async () => [{
        id: 'g-billing', label: 'D2U Client billing', objectives: [YAWS],
        participants: [
          { id: 'p-kwabena', partyType: 'INITIATOR', nameGiven: null, user: { id: 'u-kwabena', firstName: 'Kwabena', lastName: 'Boateng' } },
          { id: 'p-yaw', partyType: 'PARTICIPANT', nameGiven: null, user: { id: 'u-yaw', firstName: 'Yaw', lastName: 'Darko' } },
        ],
      }]),
      findUnique: jest.fn(async () => ({ groundAuditLog: {} })),
      update: jest.fn(async () => ({})),
    },
    assistantProposal: {
      create: jest.fn(async ({ data }: any) => { const row = { id: `pr${proposals.length + 1}`, ...data }; proposals.push(row); return row; }),
      update: jest.fn(async ({ where, data }: any) => Object.assign(proposals.find((p) => p.id === where.id) ?? {}, data)),
      findFirst: jest.fn(async ({ where }: any) => proposals.find((p) => p.id === where.id) ?? null),
    },
  };
  s.signedInAs = async () => 'u-kwabena';
  return { s, proposals, updates };
}

const textOf = (r: any) => (r?.blocks ?? []).filter((b: any) => b.type === 'text').map((b: any) => b.body).join('\n');

describe('Kwabena: a reason for a target is kept with it, and nothing else changes', () => {
  it('is said back once as the reason for Yaw Darko’s goal, with Yaw’s name as written, never as the goal taking the place of itself', async () => {
    const k = asKwabena();
    const said = textOf(await k.s.aGoalChangeSaidBack('org-m', 'x-kwabena', 'u-kwabena', null, SAID));
    console.log(`KWABENA READS (D-347M)\n${said}`);
    expect(said).toBe('I will keep this with Yaw Darko’s “Yaw Darko is aiming for 32 billed hours by 5 March” as the reason for it. Yaw\'s share is bigger because Volta Cement is his client. Nothing else about the goal changes. Is that right? When you say yes, I keep it.');
    expect(said).not.toMatch(/takes the place of|yaw's/);
  });

  it('on his yes keeps the reason on what Yaw’s target assumes, and writes nothing else and no change to the log', async () => {
    const k = asKwabena();
    await k.s.aGoalChangeSaidBack('org-m', 'x-kwabena', 'u-kwabena', null, SAID);
    const done = textOf(await k.s.resolveParkedGoalChange('org-m', 'x-kwabena', k.proposals[0], 'accept'));
    console.log(`KWABENA READS AFTER HIS YES (D-347M)\n${done}`);
    /* Changed 18 December 2026 (fix round 3, D-02-R2-01): the Done line says the reason that was kept, in his words. */
    expect(done).toBe('Done. I have kept the reason you gave, “Yaw\'s share is bigger because Volta Cement is his client”, with Yaw Darko’s “Yaw Darko is aiming for 32 billed hours by 5 March” on “D2U Client billing”, and nothing else about it changed.');
    expect(k.updates).toEqual([{ where: { id: 'o-yaw' }, data: { assumes: ["Yaw's share is bigger because Volta Cement is his client"] } }]);
    expect(k.s.prisma.ground.update).not.toHaveBeenCalled();
  });
});

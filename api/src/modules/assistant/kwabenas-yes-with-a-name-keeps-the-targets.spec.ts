import { AssistantService } from './assistant.service';
import { GOAL_CHANGE_KIND } from './a-goal-changed-in-ask';

/**
 * 20-DAY RUN, DAY 02, RETEST 3 (D-242M, D-226, D-227), AS KWABENA. His targets on D2 Tax weekly were said back with "Nana" for Nana Ama; his
 * "Yes. It is Nana Ama, not Nana." got "I have changed the two lines" and nothing was kept; "for January" was kept with no due day. Here the
 * say-back names her as the record does, and his yes with the name in it keeps both targets, Nana Ama's with her as the owner, due 31 January.
 */
const SAID = 'Put targets on D2 Tax weekly please. 150 billable hours for January between the two of them, Selorm 90 because her clients are bigger, Nana Ama 60.';
const ADDS = [
  { checkIn: 'D2 Tax weekly', aim: 'Billable hours for January', target: 90, unit: 'billable hours', whose: 'Selorm', dueOn: '2027-01-31', because: 'her clients are bigger' },
  { checkIn: 'D2 Tax weekly', aim: 'Billable hours for January', target: 60, unit: 'billable hours', whose: 'Nana Ama', dueOn: '2027-01-31' },
];

function asKwabena() {
  const proposals: any[] = [];
  const kept: any[] = [];
  const s: any = Object.create(AssistantService.prototype);
  s.logger = { warn: () => undefined, log: () => undefined, error: () => undefined };
  s.prompts = null;
  s.engine = {
    extract: jest.fn(async (_p: string, _h: any[], tool: any) => {
      if (tool.name === 'a_goal_change') return { changes: true, adds: ADDS };
      if (tool.name === 'what_they_do') return { does: 'changes', andYes: true };
      return null;
    }),
  };
  s.board = { createObjective: jest.fn(async (groundId: string, userId: string, dto: any) => { kept.push({ groundId, userId, ...dto }); return { id: `o${kept.length}` }; }) };
  s.prisma = {
    person: { findFirst: jest.fn(async () => ({ linkedUserId: 'u-kwabena' })) },
    assistantTurn: { findMany: jest.fn(async () => []) },
    ground: {
      findMany: jest.fn(async () => [{
        id: 'g-tax', label: 'D2 Tax weekly', objectives: [],
        participants: [
          { id: 'p-kwabena', partyType: 'INITIATOR', nameGiven: null, user: { id: 'u-kwabena', firstName: 'Kwabena' } },
          { id: 'p-selorm', partyType: 'PARTICIPANT', nameGiven: null, user: { id: 'u-selorm', firstName: 'Selorm' } },
          { id: 'p-nana', partyType: 'PARTICIPANT', nameGiven: 'Nana Ama Owusu', user: null },
        ],
      }]),
    },
    assistantProposal: {
      create: jest.fn(async ({ data }: any) => { const row = { id: `pr${proposals.length + 1}`, ...data }; proposals.push(row); return row; }),
      update: jest.fn(async ({ where, data }: any) => Object.assign(proposals.find((p) => p.id === where.id) ?? {}, data)),
      findFirst: jest.fn(async ({ where }: any) => proposals.find((p) => p.id === where.id) ?? null),
    },
  };
  s.signedInAs = async () => 'u-kwabena';
  return { s, proposals, kept };
}

const textOf = (r: any) => (r?.blocks ?? []).filter((b: any) => b.type === 'text').map((b: any) => b.body).join('\n');

describe('Kwabena: a yes with her name in it keeps the targets', () => {
  it('said back with Nana Ama by name, and his "Yes. It is Nana Ama" keeps both, hers owned by her and due 31 January', async () => {
    const k = asKwabena();
    const back = await (k.s as any).aGoalChangeSaidBack('org-m', 'x-kwabena', 'u-kwabena', null, SAID);
    console.log(`KWABENA READS\n${textOf(back)}`);
    expect(textOf(back)).toContain('Nana Ama');
    expect(textOf(back)).not.toMatch(/\bNana is\b/);

    const parked = k.proposals[0];
    expect(parked.kind).toBe(GOAL_CHANGE_KIND);
    const after = await (k.s as any).resolveParked('org-m', 'p-kw', 'x-kwabena', parked, 'Yes. It is Nana Ama, not Nana.', { read: true });
    console.log(`AFTER "YES. IT IS NANA AMA"\n${textOf(after)}`);
    expect(k.kept).toHaveLength(2);
    const hers = k.kept.find((o) => o.ownerParticipantId === 'p-nana');
    expect(hers).toMatchObject({ target: 60, dueOn: '2027-01-31' });
    expect(k.kept.find((o) => o.ownerParticipantId === 'p-selorm')).toMatchObject({ target: 90, dueOn: '2027-01-31' });
    expect(textOf(after)).not.toMatch(/I have changed/);
    expect(parked.state).toBe('DROPPED');
  });
});

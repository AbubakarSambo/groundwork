import { AssistantService } from './assistant.service';

/**
 * 20-DAY RUN, DAY 02, RETEST 5 (D-340M), AS KWABENA ON WHATSAPP. His targets for D2U Client billing were said back; "Yes. And note why Yaw has
 * the bigger share, Volta Cement is his." kept them, then read "Say the kind and the line - for example "decision: ..."", and the reason was
 * lost. A reason beside his yes is read with his targets by the same reader, and kept on Yaw Darko's target.
 */
const SAID = 'Same again for D2U Client billing: team 40 billed hours by 26 February, Yaw 25, Kojo 15.';
const YES = 'Yes. And note why Yaw has the bigger share, Volta Cement is his.';
const ADDS = [
  { checkIn: 'D2U Client billing', aim: 'Billed hours', target: 40, unit: 'billed hours', whose: 'The team', dueOn: '2027-02-26' },
  { checkIn: 'D2U Client billing', aim: 'Billed hours', target: 25, unit: 'billed hours', whose: 'Yaw Darko', dueOn: '2027-02-26' },
  { checkIn: 'D2U Client billing', aim: 'Billed hours', target: 15, unit: 'billed hours', whose: 'Kojo Antwi', dueOn: '2027-02-26' },
];

function asKwabena(besides: string, readAgain: any[]) {
  const proposals: any[] = [];
  const kept: any[] = [];
  let reads = 0;
  const s: any = Object.create(AssistantService.prototype);
  s.logger = { warn: () => undefined, log: () => undefined, error: () => undefined };
  s.prompts = null;
  s.engine = {
    extract: jest.fn(async (_p: string, _h: any[], tool: any) => {
      if (tool.name === 'a_goal_change') return { changes: true, adds: reads++ === 0 ? ADDS : readAgain };
      if (tool.name === 'what_they_do') return { does: 'yes', answer: 'Yes.', besides };
      return null;
    }),
  };
  s.board = { createObjective: jest.fn(async (groundId: string, userId: string, dto: any) => { kept.push({ groundId, userId, ...dto }); return { id: `o${kept.length}` }; }) };
  s.prisma = {
    person: { findFirst: jest.fn(async () => ({ linkedUserId: 'u-kwabena' })) },
    assistantTurn: { findMany: jest.fn(async () => []) },
    ground: {
      findMany: jest.fn(async () => [{
        id: 'g-billing', label: 'D2U Client billing', objectives: [],
        participants: [
          { id: 'p-kwabena', partyType: 'INITIATOR', nameGiven: null, user: { id: 'u-kwabena', firstName: 'Kwabena', lastName: 'Boateng' } },
          { id: 'p-yaw', partyType: 'PARTICIPANT', nameGiven: null, user: { id: 'u-yaw', firstName: 'Yaw', lastName: 'Darko' } },
          { id: 'p-kojo', partyType: 'PARTICIPANT', nameGiven: null, user: { id: 'u-kojo', firstName: 'Kojo', lastName: 'Antwi' } },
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

describe('Kwabena: a reason beside his yes is kept on the target', () => {
  it('"note why Yaw has the bigger share" keeps the three targets, with the reason on Yaw Darko’s, and nothing is said about how to type a line', async () => {
    const withTheReason = ADDS.map((a) => (a.whose === 'Yaw Darko' ? { ...a, because: 'Volta Cement is his client' } : a));
    const k = asKwabena('And note why Yaw has the bigger share, Volta Cement is his.', withTheReason);
    await k.s.aGoalChangeSaidBack('org-m', 'x-kwabena', 'u-kwabena', null, SAID);
    const heard = await k.s.theirAnswerToTheTargets('org-m', 'x-kwabena', k.proposals[0], YES);
    console.log(`KWABENA READS AFTER HIS YES (D-340M)\n${textOf(heard.reply)}`);
    expect(heard.besides).toBeUndefined();
    expect(k.kept).toHaveLength(3);
    expect(k.kept.find((o) => o.ownerParticipantId === 'p-yaw')).toMatchObject({ target: 25, assumes: ['Volta Cement is his client'] });
    /* The say-back itself is kept, with the reason put on it before the yes is acted on (retest 8: no second say-back in between). */
    expect(k.proposals[0].state).toBe('ACCEPTED');
    expect(textOf(heard.reply)).not.toMatch(/Say the kind and the line/);
  });

  it('something else beside his yes leaves the targets as said back, and is handed on to be answered as itself', async () => {
    const k = asKwabena('Also tell Kojo well done on Kasa Foods.', ADDS);
    await k.s.aGoalChangeSaidBack('org-m', 'x-kwabena', 'u-kwabena', null, SAID);
    const heard = await k.s.theirAnswerToTheTargets('org-m', 'x-kwabena', k.proposals[0], 'Yes. Also tell Kojo well done on Kasa Foods.');
    expect(heard.besides).toBe('Also tell Kojo well done on Kasa Foods.');
    expect(k.kept).toHaveLength(3);
    /* His yes keeps the one item said back and writes no copy of it (D-376M): the copy is what a later message was matched to. */
    expect(k.proposals).toHaveLength(1);
    expect(k.proposals[0].state).toBe('ACCEPTED');
  });
});

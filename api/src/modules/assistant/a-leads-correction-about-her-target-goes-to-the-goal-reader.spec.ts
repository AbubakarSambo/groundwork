import { readFileSync } from 'fs';
import { join } from 'path';
import { AssistantService } from './assistant.service';

/*
 * D-351M (20-day run, day 02, retest 7, Kwabena on WhatsApp). "You left out what I said. The Volta Cement files is the reason Nana Ama has
 * more, keep it on her target. It is not a new target." was read as a correction and checked like a claim: "I do not have anything yet showing
 * Nana Ama's target of 18 ... Please send the email or note that sets out her target". He had set that 18 two minutes before. A lead's words
 * about a goal she runs go to the goal reader first, by the same road as Ask's own lane, and are said back as the reason for her 18.
 */
const SAID = 'You left out what I said. The Volta Cement files is the reason Nana Ama has more, keep it on her target. It is not a new target.';
const NANA = { id: 'o-nana', name: 'Nana Ama is aiming for 18 audit requests by 5 March.', target: 18, ownerParticipantId: 'p-nana', dueOn: new Date('2027-03-05T00:00:00Z') };

function asKwabena() {
  const s: any = Object.create(AssistantService.prototype);
  s.logger = { warn: () => undefined, log: () => undefined, error: () => undefined };
  s.prompts = null;
  s.engine = {
    extract: jest.fn(async (_p: string, _h: any[], tool: any) => (tool.name === 'a_goal_change'
      ? { changes: true, each: [{ replaces: ['o-nana'], aim: 'Nana Ama is aiming for 18 audit requests by 5 March', target: 18, whose: 'Nana Ama', because: 'The Volta Cement files are why Nana Ama has more', dueOn: '2027-03-05' }] }
      : null)),
  };
  const proposals: any[] = [];
  s.prisma = {
    person: { findFirst: jest.fn(async () => ({ linkedUserId: 'u-kwabena' })) },
    assistantTurn: { findMany: jest.fn(async () => []) },
    checkIn: { findFirst: jest.fn(async () => ({ sessionNumber: 1 })) },
    objectiveDraft: { updateMany: jest.fn(async () => ({ count: 0 })) },
    groundObjective: { findUnique: jest.fn(async () => ({ assumes: [] })), update: jest.fn(async () => ({})), deleteMany: jest.fn(async () => ({ count: 0 })) },
    ground: {
      findMany: jest.fn(async () => [{
        id: 'g-audit', label: 'D2Z Audit requests', objectives: [NANA],
        participants: [
          { id: 'p-kwabena', partyType: 'INITIATOR', nameGiven: null, user: { id: 'u-kwabena', firstName: 'Kwabena', lastName: 'Boateng' } },
          { id: 'p-nana', partyType: 'PARTICIPANT', nameGiven: null, user: { id: 'u-nana', firstName: 'Nana Ama', lastName: 'Owusu' } },
        ],
      }]),
      findUnique: jest.fn(async () => ({ groundAuditLog: {} })),
    },
    assistantProposal: { create: jest.fn(async ({ data }: any) => { const row = { id: `pr${proposals.length + 1}`, ...data }; proposals.push(row); return row; }) },
  };
  return s;
}
const textOf = (r: any) => (r?.blocks ?? []).filter((b: any) => b.type === 'text').map((b: any) => b.body).join('\n');

describe('a lead correcting Groundwork about her own target', () => {
  it('is said back as the reason for Nana Ama’s 18, never asked for proof', async () => {
    const said = textOf(await asKwabena().theGoalChangeSaidBackFirst('org', 'x-kwabena', 'u-kwabena', null, SAID));
    console.log(`KWABENA READS (D-351M)\n${said}`);
    expect(said).toContain('as the reason for it.');
    expect(said).toContain('Nothing else about the goal changes.');
    expect(said).not.toMatch(/send the email|do not have anything/i);
  });
  it('the correction lane asks the goal reader before it checks anything as a claim', () => {
    const src = readFileSync(join(__dirname, 'assistant.service.ts'), 'utf8');
    /* Since B3 the lane reads beside the targets just kept first, then the goal reader; both before any claim is checked. */
    const goal = src.indexOf('const aGoalChanged = userId && who && !toTheSetUp && aCorrection\n      ? (await this.aboutTheTargetsJustKept(');
    expect(goal).toBeGreaterThan(0);
    expect(goal).toBeLessThan(src.indexOf('const checked = await this.aCorrectionChecked(organizationId, userId, message);'));
  });
});

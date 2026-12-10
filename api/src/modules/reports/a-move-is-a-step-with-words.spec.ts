import { GroundScenario } from '@prisma/client';
import { ReportsService } from './reports.service';
import { boardAs, AMINA, BARAKA, JUMA } from '../board/the-switchboards-sections-harness';
import { aJudgementThatReadsRight, aMoveWithWords } from './the-judgement-reads-right';
import { whatIsADifferenceAndWhatIsStillOpen } from './a-difference-is-two-people-disagreeing';
import { readFileSync } from 'fs';
import { join } from 'path';

/**
 * A MOVE IS A STEP WITH WORDS (group H, 6 December 2026). The model sent judgement moves with an empty `move` and only a reason,
 * so a reader saw an empty step. A move with no words is never stored and never served. Read as the lead, an admin and the
 * participant, on the report and on the board.
 */
const THE_JUDGEMENT = {
  theGap: 'The office move is held up.',
  whatToDo: [
    { move: '', because: 'Tobi has not said when the lease is signed.' },
    { move: '   ', because: 'Nobody has the keys.' },
    { because: 'There is no move here at all.' },
    { move: 'Ask Tobi for the signed lease by Friday.', because: 'The move cannot start without it.' },
  ],
  whatTheNumbersSay: [],
  whatWeFailedToAsk: [],
  whatThisCannotTellYou: [],
};
const THE_ONE_STEP = 'Ask Tobi for the signed lease by Friday.';

function makeParticipant(overrides: Partial<Record<string, any>> = {}) {
  return {
    id: 'p1', userId: 'user-1', partyType: 'INITIATOR', email: 'amina@test.com',
    soloArtifact: null, roleAsDescribed: null, remitAsGiven: null, nameGiven: null, organisationGiven: null,
    managingOnly: false, detectedFunction: null, detectedFunctionConfidence: null,
    createdAt: new Date('2026-09-01T09:00:00Z'), user: { firstName: 'Dr Amina', lastName: 'Bello' },
    ...overrides,
  };
}

function makeGround() {
  return {
    id: 'g1',
    organizationId: 'org-1',
    initiatorId: 'user-1',
    createdByUserId: null,
    whoSeesTargets: 'THEIR_OWN',
    scenario: 'NEW_HIRE',
    peersVisibleToEachOther: null,
    objectives: [],
    participants: [
      makeParticipant({ id: 'lead', userId: 'user-1', partyType: 'INITIATOR' }),
      makeParticipant({
        id: 'subject', userId: 'user-2', partyType: 'PARTICIPANT', email: 'tobi@test.com',
        createdAt: new Date('2026-09-01T09:05:00Z'), user: { firstName: 'Tobi', lastName: 'Adewale' },
      }),
    ],
    report: {
      id: 'r1', groundId: 'g1',
      sharedPicture: 'Both people have answered.',
      theOpening: null,
      agreements: [],
      divergences: [], centralQuestion: null,
      releasedAt: new Date('2026-09-23T17:00:00Z'), engagement: {}, findings: [], overTime: null,
      networkPicture: null, sharedAs: null, theJudgement: THE_JUDGEMENT,
      createdAt: new Date('2026-09-20T09:00:00Z'), updatedAt: new Date('2026-09-23T15:02:00Z'),
    },
  };
}

function makeService(ground: any, userRole: 'ADMIN' | 'MEMBER' = 'MEMBER', untold: any[] = []) {
  const clone = () => structuredClone(ground);
  const entries = [
    { id: 'e1', text: 'Amina leads the client calls.', saidWordForWord: true, participantId: 'subject' },
  ];
  const prisma: any = new Proxy({
    ground: { findUnique: jest.fn(async () => clone()) },
    user: {
      findUnique: jest.fn(async ({ select }: any) => {
        if (select && 'awaitingOrgApproval' in select) return { awaitingOrgApproval: false };
        return { role: userRole, organizationId: 'org-1' };
      }),
    },
    groundDocument: { findMany: jest.fn(async () => []) },
    personObjective: { findMany: jest.fn(async () => untold) },
    checkIn: { findMany: jest.fn(async () => []), aggregate: jest.fn(async () => ({ _max: { sessionNumber: 1 } })), count: jest.fn(async () => 0) },
    reportActivation: { findUnique: jest.fn(async () => ({ status: 'ACTIVATED' })), findMany: jest.fn(async () => []) },
    recordEntry: { findMany: jest.fn(async () => entries), count: jest.fn(async () => entries.length) },
    groundObjective: { findMany: jest.fn(async () => []) },
    groundCommitment: { findMany: jest.fn(async () => []) },
  }, {
    get(target: any, prop: string) {
      if (!(prop in target) && typeof prop === 'string' && !prop.startsWith('$')) {
        target[prop] = { findMany: jest.fn(async () => []), findFirst: jest.fn(async () => null), findUnique: jest.fn(async () => null), count: jest.fn(async () => 0) };
      }
      return target[prop];
    },
  });
  const email: any = {};
  const config: any = { get: () => 'http://localhost:5173' };
  const grounds: any = { getSessionProgress: jest.fn(async () => null) };
  return new ReportsService(prisma, {} as any, {} as any, email, config, { emit: () => Promise.resolve() } as any, grounds, { tell: async () => [] } as any);
}





describe('a move with no words is not served', () => {
  it('on the lead\'s report, only the step with words', async () => {
    const j: any = (await makeService(makeGround()).get('g1', 'user-1', 'org-1') as any).theJudgement;
    expect(j.whatToDo.map((m: any) => m.move)).toEqual([THE_ONE_STEP]);
  });
  it('an admin who set it up reads the same one step', async () => {
    const j: any = (await makeService({ ...makeGround(), createdByUserId: 'user-admin' }, 'ADMIN').get('g1', 'user-admin', 'org-1') as any).theJudgement;
    expect(j.whatToDo.map((m: any) => m.move)).toEqual([THE_ONE_STEP]);
  });
  it('the participant reads no judgement', async () => {
    expect(((await makeService(makeGround()).get('g1', 'user-2', 'org-1')) as any).theJudgement).toBeUndefined();
  });
});

describe('on the board', () => {
  const report = { releasedAt: new Date('2026-09-23T17:00:00Z'), theJudgement: THE_JUDGEMENT };
  it('Amina, who runs it, reads only the step with words', async () => {
    const b: any = await boardAs({ scenario: GroundScenario.OKR_ALIGNMENT, report } as any, ...AMINA);
    expect(b.theJudgement.whatToDo.map((m: any) => m.move)).toEqual([THE_ONE_STEP]);
  });
  it('an admin reads no empty step', async () => {
    const b: any = await boardAs({ scenario: GroundScenario.OKR_ALIGNMENT, report } as any, ...JUMA);
    for (const m of b.theJudgement?.whatToDo ?? []) expect(m.move.trim()).not.toBe('');
  });
  it('Baraka, who checks in, is sent no judgement', async () => {
    const b: any = await boardAs({ scenario: GroundScenario.OKR_ALIGNMENT, report } as any, ...BARAKA);
    expect(b.theJudgement ?? null).toBeNull();
  });
});

describe('what it keeps', () => {
  it('a judgement whose moves all have words comes back as the same object', () => {
    const j = { whatToDo: [{ move: THE_ONE_STEP, because: 'The move cannot start without it.' }], whatThisCannotTellYou: [] };
    expect(aJudgementThatReadsRight(j).whatToDo).toEqual(j.whatToDo);
  });
  it.each([[null, false], ['text', false], [{ move: '' }, false], [{ move: ' ' }, false], [{ move: 3 }, false], [{ move: 'Call Tobi.' }, true]])(
    'aMoveWithWords(%p) is %p', (m, ok) => expect(aMoveWithWords(m)).toBe(ok));
});

describe('what the final check left goes back through its own reader before it is stored', () => {
  const source = readFileSync(join(__dirname, 'reports.service.ts'), 'utf8').replace(/\/\*[\s\S]*?\*\/|\/\/[^\n]*/g, '');
  const finalCheck = source.indexOf('everyLineTheFinalCheckPasses(stored');
  it('the still-open rows are read again by the reader that wrote them, after the final check', () => {
    const at = source.indexOf('(result as any).stillOpen = whatIsADifferenceAndWhatIsStillOpen([], (result as any).stillOpen, theItemIds).stillOpen;');
    expect(at).toBeGreaterThan(finalCheck);
    expect(at).toBeLessThan(source.indexOf('this.prisma.report.upsert'));
  });
  it('and the judgement\'s moves, by the same test the serve applies', () => {
    const at = source.indexOf('whatToDo: (theJudgement.judgement as any).whatToDo.filter(aMoveWithWords)');
    expect(at).toBeGreaterThan(finalCheck);
    expect(at).toBeLessThan(source.indexOf('this.prisma.report.upsert'));
  });
  it('a still-open row the check emptied is not kept, and one with words is', () => {
    const rows = whatIsADifferenceAndWhatIsStillOpen([], [{ says: '', settledBy: 'Fatuma' }, { says: '  ' }, { says: 'Whether the week 2 sheet has been sent', settledBy: 'Fatuma' }]).stillOpen;
    expect(rows.map((r) => r.says)).toEqual(['Whether the week 2 sheet has been sent.']);
  });
});

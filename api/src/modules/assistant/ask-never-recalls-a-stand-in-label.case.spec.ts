import { AssistantService } from './assistant.service';
import { aCheckInWithItsRounds } from './__fixtures__/a-check-in-with-its-rounds';
import { ReportsService } from '../reports/reports.service';

/**
 * DECISION 139, ITEM 1: ASK NEVER RECALLS "PARTICIPANT A".
 *
 * "What came of it" recalls a finished check-in's central question, agreements and differences. They are stored
 * in labels, and the recall read them straight off the row, so a person asking Ask what was agreed would read
 * "Agreed: The price list has been sent by Participant B." This reads the recall as the person who asks it,
 * with the real report door wired in, and then without it (the last-line guard alone).
 */
const WAIRIMU = { id: 'pL', userId: 'u-wairimu', email: 'wairimu@example.test', partyType: 'INITIATOR', createdAt: new Date('2026-09-01T09:00:00Z'), managingOnly: false, nameGiven: null, organisationGiven: null, roleAsDescribed: null, remitAsGiven: null, user: { firstName: 'Wairimu', lastName: 'Njoroge' } };
const KEVIN = { id: 'pA', userId: 'u-kevin', email: 'kevin@example.test', partyType: 'PARTICIPANT', createdAt: new Date('2026-09-01T10:00:00Z'), managingOnly: false, nameGiven: null, organisationGiven: null, roleAsDescribed: null, remitAsGiven: null, user: { firstName: 'Kevin', lastName: 'Odhiambo' } };
const FATUMA = { id: 'pB', userId: 'u-fatuma', email: 'fatuma@example.test', partyType: 'PARTICIPANT', createdAt: new Date('2026-09-01T11:00:00Z'), managingOnly: false, nameGiven: null, organisationGiven: null, roleAsDescribed: null, remitAsGiven: null, user: { firstName: 'Fatuma', lastName: 'Bello' } };

/*
 * CHANGED 2 December 2026 (Halden round 3, group 5): the what_came_of_it lane and its composer (`whatCameOfIt`) are gone. "What came of it"
 * reaches Ask's one road, which reads the latest released report of each check-in the reader may read only through the report's own door,
 * asked as the reader, and answers from that. So this now reads what the model is given when each person asks. The door here runs the real
 * naming read (ReportsService.theReportAsItWasShared, which every report and board goes through) on the stored, labelled row; with no door
 * (`door: false`), Ask has nothing of the report to read, so no label can reach it from the row either.
 */
async function askAs(person: { email: string; linkedUserId: string; participantId: string }, opts: { door: boolean; sharedAs?: string | null }) {
  const ground = {
    id: 'g1', label: 'WhatsApp ordering pilot', organizationId: 'org1', initiatorId: 'u-wairimu', createdByUserId: 'u-wairimu', scenario: 'OKR_ALIGNMENT', peersVisibleToEachOther: true,
    whoSeesTargets: 'EVERYBODY', objectives: [], personObjectives: [],
    participants: [WAIRIMU, KEVIN, FATUMA],
    report: {
      releasedAt: new Date('2026-10-20T17:00:00Z'), releasedSessions: null, sharedAs: opts.sharedAs ?? null,
      centralQuestion: 'What Participant A is waiting for from the initiator and from Participant B.',
      agreements: ['The price list has been sent by Participant B.'],
      divergences: [{ topic: 'The shop list', text: "Participant A's latest update counts 31 shops on the list." }],
    },
  };
  const prisma: any = {
    person: { findFirst: jest.fn(async () => ({ id: 'person-1', externalId: person.linkedUserId, email: person.email, active: true, linkedUserId: person.linkedUserId })), findMany: jest.fn(async () => []) },
    organizationMembership: { findUnique: jest.fn(async () => ({ role: 'MEMBER' })) },
    organization: { findUnique: jest.fn(async () => ({ name: 'Baridi', personJudgementsOn: true })) },
    ground: {
      findFirst: jest.fn(async () => null),
      /* Its round 1, finished, as the one count of the round reads it. */
      findUnique: jest.fn(async ({ where }: any) => (where.id === ground.id ? aCheckInWithItsRounds({ ...ground, organizationId: 'org1' }, [{ sessionNumber: 1, completedAt: new Date() }]) : null)),
      findMany: jest.fn(async ({ where }: any) => {
        if (where?.id?.in) return [{ id: ground.id, report: { releasedAt: ground.report.releasedAt, releasedSessions: null } }];
        if (where?.OR || where?.NOT || where?.initiatorId || where?.overWhatsApp === false) return [];
        return [{ id: ground.id, label: ground.label, organizationId: 'org1', scenario: ground.scenario, initiatorId: ground.initiatorId, createdByUserId: ground.createdByUserId, participants: ground.participants.map((p) => ({ userId: p.userId })) }];
      }),
    },
    checkIn: { findMany: jest.fn(async ({ where }: any) => (where?.status === 'COMPLETED' ? [{ sessionNumber: 1, completedAt: new Date() }] : [])), findFirst: jest.fn(async () => null) },
    groundParticipant: { findMany: jest.fn(async () => []), findFirst: jest.fn(async () => null) },
    groundDocument: { findMany: jest.fn(async () => []) },
    assistantTurn: { count: jest.fn(async () => 5), createMany: jest.fn(async () => ({ count: 2 })), findMany: jest.fn(async () => []) },
    assistantProposal: { findFirst: jest.fn(async () => null), findMany: jest.fn(async () => []), create: jest.fn(async () => ({})), update: jest.fn(async () => ({})) },
    coachingState: { findFirst: jest.fn(async () => null) },
    subject: { findMany: jest.fn(async () => []), count: jest.fn(async () => 0) },
    detectionQuietPeriod: { findMany: jest.fn(async () => []) },
  };
  /* The report's own door, as the reader: the real naming read on the stored row, then the parts Ask reads. */
  const naming = Object.create(ReportsService.prototype) as ReportsService;
  const reports: any = opts.door ? {
    sessionReport: jest.fn(async (_groundId: string, _session: number, asker: string) => {
      const me = ground.participants.find((p) => p.userId === asker)!;
      const shared: any = naming.theReportAsItWasShared(ground as any, me.id, asker === ground.initiatorId);
      return { position: shared.centralQuestion, whereThingsStand: { settled: shared.agreements, openWithReasons: (shared.divergences ?? []).map((d: any) => ({ topic: d.text ?? d.topic })) } };
    }),
  } : undefined;
  const given: string[] = [];
  const engine: any = {
    respond: jest.fn(async () => { throw new Error('model off'); }),
    extract: jest.fn(async (_s: string, history: any[], tool: any) => {
      if (tool?.name === 'what_the_message_is') return { is: 'question' };
      if (tool?.name === 'answer_from_the_documents') { given.push(String(history[0].content)); return { found: true, lead: 'Here is what came of it.' }; }
      return null;
    }),
  };
  const none = (what: string) => async () => { throw new Error(`no ${what} in these tests`); };
  const service = new AssistantService(
    prisma, engine,
    { retrieve: jest.fn(async () => ({ cards: [], truncated: false })) } as any,
    { waitingAcrossTheOrg: async () => ({ waiting: [], waitedOn: [] }), whoNeedsYouThisWeek: async () => ({ buckets: [] }) } as any,
    { statusFor: async () => ({ roleName: null, gates: [], left: [] }) } as any,
    { pendingFor: async () => [], decide: none('suggestions') } as any,
    { start: none('drafting') } as any, { forPerson: none('assembly') } as any,
    { read: async () => ({ read: false, because: 'no reading in these tests' }) } as any,
    { sendRoundDigest: none('mail') } as any, { create: none('ground creation') } as any,
    reports,
  );
  const reply = await service.respond('org1', 'person-1', 'What came of the WhatsApp ordering pilot?');
  return { reply, given: given.join('\n') };
}

const A_LABEL = /Participant [A-Z]\b|the initiator/i;

describe('Ask recalls what came of a check-in, with names in and never a stand-in label', () => {
  for (const door of [true, false]) {
    it(`to Kevin, who took part (${door ? 'through the report door' : 'with only the last-line guard'})`, async () => {
      const { reply, given } = await askAs({ email: 'kevin@example.test', linkedUserId: 'u-kevin', participantId: 'pA' }, { door });
      const said = JSON.stringify(reply) + given;
      expect(said).not.toMatch(A_LABEL);
      if (door) {
        expect(given).toContain('THE LATEST REPORT OF WhatsApp ordering pilot');
        expect(given).toContain('The price list has been sent by Fatuma Bello.');
      }
    });

    it(`to Wairimu, who runs it (${door ? 'through the report door' : 'with only the last-line guard'})`, async () => {
      const { reply, given } = await askAs({ email: 'wairimu@example.test', linkedUserId: 'u-wairimu', participantId: 'pL' }, { door });
      const said = JSON.stringify(reply) + given;
      expect(said).not.toMatch(A_LABEL);
      if (door) expect(given).toContain('Fatuma Bello');
    });
  }

  it('on a copy shared without names, Kevin is told nobody by name, and no label either', async () => {
    const { reply, given } = await askAs({ email: 'kevin@example.test', linkedUserId: 'u-kevin', participantId: 'pA' }, { door: true, sharedAs: 'ANONYMOUS' });
    expect(given).toContain('THE LATEST REPORT OF WhatsApp ordering pilot');
    const said = JSON.stringify(reply) + given;
    expect(said).not.toMatch(A_LABEL);
    expect(said).not.toMatch(/Fatuma|Wairimu/);
  });
});

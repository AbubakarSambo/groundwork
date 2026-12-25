import { GroundScenario, PartyType, CheckInStatus } from '@prisma/client';
import { ConversationService } from '../conversation.service';

/**
 * FOR SPECS: ONE CHECK-IN, WITH A STAND-IN MODEL THAT ANSWERS IN TURN, SO WHAT A PERSON READS FROM sendMessage CAN BE CHECKED. `ground` adds to
 * the check-in's ground (a brief, the people in it); `replies` are what the model says, one per call, the last one repeated. `systems` is what
 * the model was told on each call; `saved` the AI turns as they were kept.
 */
export function aCheckIn(replies: string[], ground: Record<string, unknown> = {}, participant: Record<string, unknown> = {}) {
  const systems: string[] = [];
  const saved: { id: string; content: string }[] = [];
  const prisma: any = {
    ground: {
      findUnique: jest.fn(async () => ({
        id: 'g1', scenario: GroundScenario.OKR_ALIGNMENT, label: 'Halden Finance', initiatorId: 'init-1', resolutionState: null, brief: null,
        cadence: 'WEEKLY', moment: 'STARTING', organizationId: 'org1', timelineDays: 90, ...ground,
      })),
    },
    personStyleProfile: { findUnique: jest.fn(async () => null), upsert: jest.fn(async () => ({})) },
    checkIn: { count: jest.fn(async () => 0), findMany: jest.fn(async () => []), update: jest.fn(async () => ({})), updateMany: jest.fn(async () => ({ count: 1 })) },
    participantNote: { findMany: async () => [], updateMany: async () => ({ count: 0 }) },
    delivery: { findMany: async () => [], updateMany: async () => ({ count: 0 }) },
    conversationTurn: {
      count: jest.fn(async () => 0),
      create: jest.fn(async (a: any) => { const row = { id: `t${saved.length + 1}`, content: a.data.content }; if (a.data.role === 'AI') saved.push(row); return row; }),
      update: jest.fn(async (a: any) => { const row = saved.find((r) => r.id === a.where.id)!; if (typeof a.data.content === 'string') row.content = a.data.content; return row; }),
      findMany: jest.fn(async () => []),
      findFirst: jest.fn(async () => null),
      delete: jest.fn(async () => ({})),
    },
    recordEntry: { findMany: jest.fn(async () => []) },
    groundParticipant: { count: jest.fn(async () => 2) },
    adminProfile: { findUnique: jest.fn(async () => null) },
    groundDocument: { findMany: jest.fn(async () => []) },
  };
  const prompts: any = { getActiveContent: jest.fn(async (k: string) => (k === 'system' ? 'SYSTEM_PROMPT_BASE' : Promise.reject(new Error('none')))) };
  let n = 0;
  const anthropic: any = { respond: jest.fn(async (full: string) => { systems.push(full); return replies[Math.min(n++, replies.length - 1)]; }) };
  const context: any = { build: jest.fn(async () => ({ block: '' })) };
  const none = { get: () => undefined } as any;
  const service = new ConversationService(prisma, prompts, anthropic, context, none, none, none, none, none, none);
  prisma.checkIn.findUnique = jest.fn(async () => ({
    id: 'ci1', groundId: 'g1', participantId: 'p1', sessionNumber: 2,
    status: CheckInStatus.IN_PROGRESS, isClarification: false, clarificationTarget: null,
    isSelfCorrection: false, selfCorrectionTargetSession: null,
    participant: { id: 'p1', userId: 'user-1', groundId: 'g1', partyType: PartyType.PARTICIPANT, roleAsDescribed: null, user: { firstName: 'Patience', lastName: 'Okoro' }, ...participant },
  }));
  /* The end card and the record that follow a close are not what is read here. */
  (service as any).startTheEndCard = jest.fn();
  return { service, systems, saved };
}

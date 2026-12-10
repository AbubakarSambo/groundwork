import { ConversationService } from './conversation.service';
import { anAssessmentHolding } from './an-assessment-for-a-spec';

/**
 * ONE WAIT, HOWEVER MANY PEOPLE SPEAK OF IT (Msingi round 7, R7-10).
 *
 * From the round 7 record. Tobi wrote "Mombasa: the port is holding the scanners for a standards check, so cutover moves to 4 Dec", and
 * the board kept his wait: "Release of the Mombasa depot scanners from a standards check", on the port. Lerato then said "Kisumu is
 * running. Mombasa waiting for scanners.", and a second wait was written, "Scanners for Mombasa depot", with nobody holding it, which
 * Today read as "You need to find out who can provide scanners". Her account is now read against the waits already open, by the model
 * from both people's words, and where it is the same hold-up nothing new is written.
 */
const TOBIS_WAIT = { id: 'dep-tobi', what: 'Release of the Mombasa depot scanners from a standards check', onParticipantId: null, onLabel: 'the port', fromParticipantId: 'p-tobi', then: null, dueSaid: null };
const LERATO_SAID = { what: 'Scanners for Mombasa depot', onName: null, onLabel: null, status: 'WAITING', then: 'Mombasa can go live', namedTheThing: true };

function aCheckIn(o: { peersVisibleToEachOther?: boolean; theModelSays?: string | null } = {}) {
  const created: any[] = [];
  const updated: any[] = [];
  const asked: any[] = [];
  const prisma: any = {
    checkIn: {
      findUnique: async () => ({ completedAt: new Date('2026-11-11T09:00:00Z'), sessionNumber: 3, sessionReport: { ...anAssessmentHolding({ blockers: [LERATO_SAID] }), messages: [{ n: 1, turnId: 't1', where: 'check-in', at: '2026-11-11T07:30:00.000Z' }] } }),
      findMany: async () => [],
    },
    ground: {
      findUnique: async () => ({
        mode: 'SHARED', scenario: 'OKR_ALIGNMENT', organizationId: 'org-msingi', peersVisibleToEachOther: o.peersVisibleToEachOther ?? true,
        participants: [
          { id: 'p-baraka', partyType: 'INITIATOR', managingOnly: false, email: 'baraka@msingi.test', user: { firstName: 'Baraka', lastName: 'Mutua' } },
          { id: 'p-tobi', partyType: 'PARTICIPANT', managingOnly: false, email: 'tobi@msingi.test', user: { firstName: 'Tobi', lastName: 'Adeyemi' } },
          { id: 'p-lerato', partyType: 'PARTICIPANT', managingOnly: false, email: 'lerato@msingi.test', user: { firstName: 'Lerato', lastName: 'Nkosi' } },
        ],
      }),
      findMany: async () => [],
    },
    conversationTurn: { findMany: async () => [{ role: 'PERSON', content: 'Kisumu is running. Mombasa waiting for scanners.' }] },
    groundDependency: {
      findMany: async ({ where }: any) => (typeof where.fromParticipantId === 'string' ? [] : [TOBIS_WAIT]),
      create: async ({ data }: any) => { created.push(data); return { id: `d${created.length}`, ...data }; },
      update: async (args: any) => { updated.push(args); return {}; },
    },
    blockerTrace: { deleteMany: async () => ({}), findUnique: async () => null, upsert: async () => ({}) },
  };
  const svc = Object.create(ConversationService.prototype) as any;
  svc.prisma = prisma;
  svc.anthropic = {
    extract: async (system: string, history: any[]) => {
      asked.push({ system, said: history[0].content });
      return { links: [{ wait: 1, sameAs: o.theModelSays === undefined ? 'W1' : o.theModelSays }] };
    },
  };
  svc.events = { emit: () => {} };
  svc.logger = { log: () => {}, warn: () => {} };
  svc.prompts = { getActive: async () => { throw new Error('none'); } };
  return { svc, created, updated, asked };
}

describe('one wait, however many people speak of it', () => {
  it("Lerato's \"Mombasa waiting for scanners\" is Tobi's wait on the port: no second wait, and what she adds fills what his did not say", async () => {
    const { svc, created, updated, asked } = aCheckIn();
    await svc.extractDependencies('c-lerato', 'p-lerato', 'g-stock');
    console.log(`WHAT THE MODEL IS ASKED\n${asked[0].said}`);
    /* The model is given both people's words, and judges. */
    expect(asked[0].said).toContain('1. Scanners for Mombasa depot');
    expect(asked[0].said).toContain('W1. Release of the Mombasa depot scanners from a standards check (waiting on the port), said by Tobi Adeyemi');
    expect(created).toEqual([]);
    expect(updated).toEqual([{ where: { id: 'dep-tobi' }, data: { then: 'Mombasa can go live' } }]);
  });

  it('a different hold-up, as the model reads it, is its own wait', async () => {
    const { svc, created, updated } = aCheckIn({ theModelSays: null });
    await svc.extractDependencies('c-lerato', 'p-lerato', 'g-stock');
    expect(created.map((c) => c.what)).toEqual(['Scanners for Mombasa depot']);
    expect(updated).toEqual([]);
  });

  it('where people in the check-in may not read each other, nothing of Tobi\'s is offered, and nothing is asked', async () => {
    const { svc, created, asked } = aCheckIn({ peersVisibleToEachOther: false });
    await svc.extractDependencies('c-lerato', 'p-lerato', 'g-stock');
    expect(asked).toEqual([]);
    expect(created.map((c) => c.what)).toEqual(['Scanners for Mombasa depot']);
  });
});

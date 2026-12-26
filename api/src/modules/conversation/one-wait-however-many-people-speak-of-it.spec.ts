import { ConversationService } from './conversation.service';
import { anAssessmentHolding } from './an-assessment-for-a-spec';

/**
 * ONE WAIT, HOWEVER MANY PEOPLE SPEAK OF IT (Msingi round 7, R7-10).
 *
 * From the round 7 record. Tobi wrote "Mombasa: the port is holding the scanners for a standards check, so cutover moves to 4 Dec", and
 * the board kept his wait: "Release of the Mombasa depot scanners from a standards check", on the port. Lerato then said "Kisumu is
 * running. Mombasa waiting for scanners.", and a second wait was written, "Scanners for Mombasa depot", with nobody holding it, which
 * Today read as "You need to find out who can provide scanners". Her account is now read against the waits already open, by the model
 * from both people's words.
 *
 * Changed in retest 14 (D-08-R14-03): where it is the same hold-up, her own wait is written under the name the thing already has, held by
 * whoever holds it on record where she named nobody. Folding it into Tobi's row left her waiting on nobody in her own history while Ask
 * and the judgement said she waited (Neema and Kamau in R9-08).
 *
 * Changed 23 December (one-source plan, step 2): which wait on record hers is, is read by her assessment (`sameAs`, given the waits on record
 * she may read by the-board-the-read-is-given.ts), so the wait writer makes no call of its own. What the read is offered is checked in
 * the-board-the-read-is-given.spec.ts, the walled check-in included.
 */
const TOBIS_WAIT = { id: 'dep-tobi', what: 'Release of the Mombasa depot scanners from a standards check', onParticipantId: null, onLabel: 'the port', fromParticipantId: 'p-tobi', then: null, dueSaid: null };
const LERATO_SAID = { what: 'Scanners for Mombasa depot', onName: null, onLabel: null, status: 'WAITING', then: 'Mombasa can go live', namedTheThing: true };

function aCheckIn(o: { theModelSays?: string | null } = {}) {
  const created: any[] = [];
  const updated: any[] = [];
  const prisma: any = {
    checkIn: {
      findUnique: async () => ({ completedAt: new Date('2026-11-11T09:00:00Z'), sessionNumber: 3, sessionReport: { ...anAssessmentHolding({ blockers: [{ ...LERATO_SAID, sameAs: o.theModelSays === undefined ? 'dep-tobi' : o.theModelSays }] }), messages: [{ n: 1, turnId: 't1', where: 'check-in', at: '2026-11-11T07:30:00.000Z' }] } }),
      findMany: async () => [],
    },
    ground: {
      findUnique: async () => ({
        mode: 'SHARED', scenario: 'OKR_ALIGNMENT', organizationId: 'org-msingi', peersVisibleToEachOther: true,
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
  svc.anthropic = { extract: async () => { throw new Error('which wait it is, is the assessment\'s to read, never a call of its own'); } };
  svc.events = { emit: () => {} };
  svc.logger = { log: () => {}, warn: () => {} };
  svc.prompts = { getActive: async () => { throw new Error('none'); } };
  return { svc, created, updated };
}

describe('one wait, however many people speak of it', () => {
  /* Changed 21 December (fix plan 16, V3: D-08-R16-03): her row is written in her own words, on the holder of the same thing, never in Tobi's
     words. A row written in a colleague's words told Neema she waited for a menu she never asked for. */
  it("Lerato's \"Mombasa waiting for scanners\" is Tobi's wait on the port: hers is written in her own words, on the port, and his is left as he said it", async () => {
    const { svc, created, updated } = aCheckIn();
    await svc.extractDependencies('c-lerato', 'p-lerato', 'g-stock');
    expect(created.map((c) => ({ from: c.fromParticipantId, what: c.what, onLabel: c.onLabel, onParticipantId: c.onParticipantId })))
      .toEqual([{ from: 'p-lerato', what: 'Scanners for Mombasa depot', onLabel: 'the port', onParticipantId: null }]);
    expect(updated).toEqual([]);
  });

  it('a different hold-up, as the model reads it, is its own wait', async () => {
    const { svc, created, updated } = aCheckIn({ theModelSays: null });
    await svc.extractDependencies('c-lerato', 'p-lerato', 'g-stock');
    expect(created.map((c) => c.what)).toEqual(['Scanners for Mombasa depot']);
    expect(updated).toEqual([]);
  });
});

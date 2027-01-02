import { ConversationService } from './conversation.service';

/**
 * THE SAME WAIT IS ONE ROW, WHATEVER THE WORDS (evaluation, 24 November 2026). Nafiu said three weeks running that the Kano state
 * ministry had not signed the data-sharing MoU. Each week's assessment linked the wait to last week's (previousItem), but the rows
 * were matched on words, so "the Kano state ministry" and "Kano state ministry" made two open rows, then a third, and Today said the
 * same wait three times. A wait the model links to last time's item now carries that row on, with its newest words.
 */
function world(rows: any[], assessments: Record<string, any>) {
  const created: any[] = [];
  const updated: any[] = [];
  const prisma: any = {
    ground: { findMany: jest.fn(async () => []), findUnique: jest.fn(async () => ({ mode: 'SHARED', scenario: 'PULSE_CHECK', organizationId: 'o', participants: [{ id: 'nafiu', email: 'n@x.test', user: { firstName: 'Nafiu', lastName: 'Bello' } }] })) },
    conversationTurn: { findMany: jest.fn(async () => [{ role: 'PERSON', content: 'Kano MoU still not signed, three weeks now.' }]) },
    checkIn: {
      findUnique: jest.fn(async ({ where, select }: any) => (select?.sessionReport ? { sessionReport: assessments[where.id] ?? null } : { sessionNumber: where.id === 'ci-3' ? 3 : 2, completedAt: new Date('2026-12-08T10:00:00Z'), createdAt: new Date('2026-12-08T10:00:00Z') })),
      findMany: jest.fn(async () => [{ id: 'ci-2' }, { id: 'ci-1' }]),
    },
    groundDependency: {
      findMany: jest.fn(async () => rows),
      update: jest.fn(async (a: any) => { updated.push(a); return a; }),
      create: jest.fn(async (a: any) => { created.push(a); return { id: 'new', ...a.data }; }),
    },
    recordEntry: { findMany: jest.fn(async () => []) },
  };
  const service = new ConversationService(prisma, {} as any, {} as any, {} as any, { emit: jest.fn() } as any, {} as any, {} as any, {} as any, { emit: jest.fn(() => Promise.resolve()) } as any, {} as any);
  return { service, created, updated };
}

const anAssessment = (blockers: any[]) => ({ kind: 'assessment', version: 1, about: { checkInId: 'x', participantId: 'nafiu' }, blockers, messages: [] });

describe('the same wait is one row', () => {
  it('a wait the model links to last time carries that row on, with its newest words and party', async () => {
    const rows = [{ id: 'dep-1', what: 'A new data-sharing MoU', onParticipantId: null, onLabel: 'Kano state ministry', status: 'BLOCKING', sourceCheckInId: 'ci-2' }];
    const { service, created, updated } = world(rows, {
      'ci-2': anAssessment([{ id: 'r1.blockers.0', what: 'A new data-sharing MoU', onLabel: 'Kano state ministry', status: 'BLOCKING' }]),
      'ci-3': anAssessment([{ id: 'r1.blockers.0', what: 'Kano data-sharing MoU to be signed', onLabel: 'the Kano state ministry', status: 'BLOCKING', previousItem: 'r1.blockers.0' }]),
    });
    await (service as any).extractDependencies('ci-3', 'nafiu', 'g');
    expect(created).toHaveLength(0);
    expect(updated[0]).toMatchObject({ where: { id: 'dep-1' }, data: { what: 'Kano data-sharing MoU to be signed', onLabel: 'the Kano state ministry', status: 'BLOCKING' } });
  });

  it('a new wait the model does not link is still a new row', async () => {
    const { service, created } = world([], { 'ci-3': anAssessment([{ id: 'r1.blockers.0', what: 'The Abuja venue booking', onLabel: 'the hotel', status: 'WAITING' }]) });
    await (service as any).extractDependencies('ci-3', 'nafiu', 'g');
    expect(created).toHaveLength(1);
  });

  /* Retest 14, D-12-R14-02 (S3-12): Mercy's one re-inspection of Chemka 2 was written twice, in two wordings, and the board said it was
     cleared and blocking at once. The model reads her waits against her own on record and against each other. */
  /* Changed 23 December (one-source plan, step 2): which wait on record each one is, is read by the assessment (`sameAs`), given the waits
     on record by the-board-the-read-is-given.ts, so the wait writer makes no call of its own. */
  it("Mercy's re-inspection said again in other words is her row on record, and the same thing twice in one list is written once", async () => {
    const rows = [{ id: 'dep-chemka2', what: 'a re-inspection of Chemka 2 after the new tap stand valve was installed', onParticipantId: 'peter', onLabel: null, status: 'BLOCKING', sourceCheckInId: 'ci-2', fromParticipantId: 'nafiu' }];
    const { service, created, updated } = world(rows, { 'ci-3': anAssessment([
      { id: 'r1.blockers.0', what: 'reinspection of the new tap stand valve at Chemka 2', onName: 'Peter', status: 'CLEARED', sameAs: 'dep-chemka2' },
      { id: 'r1.blockers.1', what: 'Peter to look at the Chemka 2 valve again', onName: 'Peter', status: 'CLEARED', sameAs: 'dep-chemka2' },
      { id: 'r1.blockers.2', what: 'the inspection of Chemka 4', onName: 'Peter', status: 'BLOCKING' },
    ]) });
    (service as any).prisma.ground.findUnique = jest.fn(async () => ({ mode: 'SHARED', scenario: 'PULSE_CHECK', organizationId: 'o', participants: [{ id: 'nafiu', email: 'm@x.test', user: { firstName: 'Mercy', lastName: 'Jeptoo' } }, { id: 'peter', email: 'p@x.test', user: { firstName: 'Peter', lastName: 'Langat' } }] }));
    (service as any).anthropic = { extract: jest.fn() };
    (service as any).logger = { log: () => {}, warn: () => {} };
    await (service as any).extractDependencies('ci-3', 'nafiu', 'g');
    expect((service as any).anthropic.extract).not.toHaveBeenCalled();
    expect(updated.filter((u) => u.where.id === 'dep-chemka2')).toHaveLength(1);
    /* Changed 21 December (fix plan 15, U2): the reading carries the row on and leaves whether it is over to the one wait reading, which
       ends it only on a line that shows it done. The reading saying "cleared" is what wrote 881cc1b7 already over at the minute it was raised. */
    expect(updated[0].data.status).toBeUndefined();
    expect(updated[0].data.clearedAt).toBeUndefined();
    expect(created.map((c) => c.data.what)).toEqual(['the inspection of Chemka 4']);
  });

  /* Retest 14, D-08-R14-03 (R9-08): Neema asked Amani for the dhow sail's length and price; Kamau already waited on Amani for the dhow
     details. Her wait was folded into his and her history said she waited on nobody. She now has her own row, under the thing's one name. */
  /* Changed 21 December (fix plan 16, V3: D-08-R16-03): her row is written in her own words, never Kamau's; it held his words, so Ask told her
     she waited for a menu she never asked for. She is still her own wait, on the person who holds it. */
  it("Neema's request to Amani, the same thing Kamau waits on, is her own wait in her own words", async () => {
    const rows = [{ id: 'dep-kamau', what: 'the dhow trip prices and the sunset tour times from the guesthouse owner', onParticipantId: 'amani', onLabel: null, status: 'BLOCKING', sourceCheckInId: 'ci-k', fromParticipantId: 'kamau' }];
    const { service, created, updated } = world(rows, { 'ci-3': anAssessment([
      { id: 'r1.blockers.0', what: 'the sunset sail duration and 2027 price per person from the dhow captain, Bwana Athman', onName: 'Amani', status: 'BLOCKING', sameAs: 'dep-kamau' },
    ]) });
    (service as any).prisma.ground.findUnique = jest.fn(async () => ({ mode: 'SHARED', scenario: 'PULSE_CHECK', organizationId: 'o', peersVisibleToEachOther: true, participants: [
      { id: 'nafiu', email: 'n@x.test', user: { firstName: 'Neema', lastName: 'Mwakio' } }, { id: 'kamau', email: 'k@x.test', user: { firstName: 'Kamau', lastName: 'Njoroge' } }, { id: 'amani', email: 'a@x.test', partyType: 'INITIATOR', user: { firstName: 'Amani', lastName: 'Kibet' } },
    ] }));
    (service as any).prisma.groundDependency.findMany = jest.fn(async ({ where }: any) => (typeof where.fromParticipantId === 'string' ? [] : rows));
    (service as any).anthropic = { extract: jest.fn() };
    (service as any).logger = { log: () => {}, warn: () => {} };
    await (service as any).extractDependencies('ci-3', 'nafiu', 'g');
    expect(updated).toEqual([]);
    expect(created.map((c) => ({ from: c.data.fromParticipantId, on: c.data.onParticipantId, what: c.data.what })))
      .toEqual([{ from: 'nafiu', on: 'amani', what: 'the sunset sail duration and 2027 price per person from the dhow captain, Bwana Athman' }]);
  });

  /* Three of six made-up statements in the 1 January 2027 runs: "the InfoSec contractor" was tied to somebody whose whole name on record was "A". */
  it('a wait is on a person only when it says that person, and anybody else keeps the name they were given', async () => {
    const person = (id: string, firstName: string, lastName: string) => ({ id, email: `${id}@x.test`, user: { firstName, lastName } });
    const here = [person('nafiu', 'Nafiu', 'Bello'), person('a', 'A', ''), person('p-musa', 'Musa', 'Ibrahim'), person('p-amina-1', 'Amina', 'Otieno'), person('p-amina-2', 'Amina', 'Yusuf'), person('p-chris', 'Christopher', 'Adu'), person('p-titi', 'Titilayo', 'Ojo')];
    const waitsOn = async (named: { onName?: string; onLabel?: string }) => {
      const { service, created } = world([], { 'ci-3': anAssessment([{ id: 'r1.blockers.0', what: 'the signed form', status: 'WAITING', ...named }]) });
      (service as any).prisma.ground.findUnique = jest.fn(async () => ({ mode: 'SHARED', scenario: 'PULSE_CHECK', organizationId: 'o', participants: here }));
      await (service as any).extractDependencies('ci-3', 'nafiu', 'g');
      expect(created).toHaveLength(1);
      return [created[0].data.onParticipantId, created[0].data.onLabel];
    };
    for (const called of ['Musa', 'musa ibrahim', 'Ibrahim', 'Dr Musa Ibrahim']) expect(await waitsOn({ onName: called })).toEqual(['p-musa', null]);
    expect(await waitsOn({ onLabel: 'Musa' })).toEqual(['p-musa', null]);
    /* Two people called Amina: nobody is guessed, and the name stays on the wait. */
    expect(await waitsOn({ onName: 'Amina' })).toEqual([null, 'Amina']);
    expect(await waitsOn({ onName: 'Amina Yusuf' })).toEqual(['p-amina-2', null]);
    for (const outside of ['HR', 'IT', 'the InfoSec contractor', 'Musa Ibrahim Stores']) expect(await waitsOn({ onLabel: outside })).toEqual([null, outside]);
    expect(await waitsOn({ onName: 'Brian' })).toEqual([null, 'Brian']);
  });
});

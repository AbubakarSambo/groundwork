import { fileProofThatWasFiledOnNothing, keepTheProofOfACheckIn } from './proof-filed-on-its-item';
import { whatTheRiskWriterReads } from '../board/the-risk-writer';
import { BoardListener } from '../board/board.listener';

/** Kevin's Kilele Hotel slip, sent at 11:03 on Monday 12 October, three minutes before the check-in put the deal on record (polish round 1). */
describe('proof sent before its deal was on record is filed on it once it is', () => {
  const slip = 'QJK4TL2MX9 Confirmed. Ksh200,000.00 received from KILELE HOTEL LTD on 12/10/26 at 3:41 PM. Account: DROP ACCESS LTD. Ref: 40 water dispensers.';
  const setup = (items: any[]) => {
    const evidence = [{ id: 'e1', groundId: 'g', documentId: 'd1', participantId: 'p-kevin', workItemId: null as string | null, itemName: null as string | null, countsAsProof: true }];
    const prisma: any = {
      itemEvidence: {
        findMany: jest.fn(async ({ where }: any) => evidence.filter((e) => e.groundId === where.groundId && e.workItemId === null && e.countsAsProof)),
        update: jest.fn(async ({ where, data }: any) => Object.assign(evidence.find((e) => e.id === where.id)!, data)),
      },
      workItem: { findMany: jest.fn(async () => items) },
      groundDocument: { findUnique: jest.fn(async () => ({ fileName: 'mpesa-kilele-hotel.pdf', uploaderNote: null, content: slip })) },
    };
    return { prisma, evidence };
  };
  it('the slip goes on Kilele Hotel once the deal is there', async () => {
    const { prisma, evidence } = setup([
      { id: 'w-kilele', kind: 'deal', name: 'Kilele Hotel', ownerParticipantId: 'p-kevin', fields: { Units: '40' } },
      { id: 'w-green', kind: 'deal', name: 'Greenfield Supermarket', ownerParticipantId: 'p-mercy', fields: {} },
    ]);
    expect(await fileProofThatWasFiledOnNothing(prisma, { extract: async () => ({ itemId: 'w-kilele' }) }, 'g')).toBe(1);
    expect(evidence[0]).toMatchObject({ workItemId: 'w-kilele', itemName: 'Kilele Hotel' });
  });
  /* Updated for change D of fix-plan-round-2: any item in the check-in may be the one, so Mercy's Greenfield is offered too; the reading,
     which finds no Kilele Hotel among them, is what keeps the slip on nothing (it was "Greenfield is Mercy's, so the model is not asked"). */
  it('with no deal its words name, it stays on nothing', async () => {
    const { prisma, evidence } = setup([{ id: 'w-green', kind: 'deal', name: 'Greenfield Supermarket', ownerParticipantId: 'p-mercy', fields: {} }]);
    const model = { extract: jest.fn(async (_s: string, h: any[]) => ({ itemId: /Kilele Hotel \(/.test(String(h[0].content)) ? 'w-kilele' : '' })) };
    expect(await fileProofThatWasFiledOnNothing(prisma, model, 'g')).toBe(0);
    expect(model.extract).toHaveBeenCalledTimes(1);
    expect(evidence[0].workItemId).toBeNull();
  });

  it('with no item come on record in this check-in, nothing is read again', async () => {
    const { prisma } = setup([{ id: 'w-kilele', kind: 'deal', name: 'Kilele Hotel', ownerParticipantId: 'p-kevin', fields: {} }]);
    const model = { extract: jest.fn(async () => ({ itemId: 'w-kilele' })) };
    expect(await fileProofThatWasFiledOnNothing(prisma, model, 'g', [])).toBe(0);
    expect(model.extract).not.toHaveBeenCalled();
  });
});

/**
 * Msingi round 7, R7-2. Kito's temperature log photo of the Nakuru cold room came in on 11 November at 06:21:06.402, and his words put
 * "Cold room" on the record at 06:21:06.411. Filed as it came in, it went on "Nakuru", the depot, and the cold room's risk told Baraka that
 * nothing showed any temperature check. A document sent in a check-in is now kept on no item as it comes in, and filed once the check-in's
 * records are kept, whether the words that put its item on record came 9 milliseconds after it or two minutes after it.
 */
describe("a document sent in a check-in is filed once that check-in's records are kept", () => {
  const log = 'NAKURU DEPOT COLD ROOM 1\nTemp log (keep 2 - 6 C)\nDate 05/11, AM 4 C, PM 5 C, sign KD\nDate 10/11, AM 9 C, PM 11 C, sign KD\nCompressor noisy at night. Door seal ordered.';
  const BEGAN = new Date('2026-11-11T06:20:38.073Z');
  const COLD_SAID = new Date('2026-11-11T06:21:06.411Z');
  const setup = (photoAt: Date, filedOn: string | null = null) => {
    const evidence: any[] = [];
    const items: any[] = [
      { id: 'w-nakuru', kind: 'office item', name: 'Nakuru', stage: 'Done', ownerParticipantId: 'p-kito', fields: { 'Business unit': 'Nakuru' }, createdAt: new Date('2026-11-04T11:20:19.906Z') },
    ];
    const prisma: any = {
      ground: { findUnique: jest.fn(async () => ({ organizationId: 'org-msingi' })) },
      itemEvidence: {
        findFirst: jest.fn(async ({ where }: any) => evidence.find((e) => e.documentId === where.documentId) ?? null),
        findMany: jest.fn(async ({ where }: any) => evidence.filter((e) => e.groundId === where.groundId
          && (where.workItemId === null ? e.workItemId === null : !where.workItemId?.in || where.workItemId.in.includes(e.workItemId)))),
        create: jest.fn(async ({ data }: any) => { const row = { id: `e-${evidence.length + 1}`, createdAt: photoAt, ...data }; evidence.push(row); return { id: row.id, itemName: row.itemName }; }),
        update: jest.fn(async ({ where, data }: any) => { const row = Object.assign(evidence.find((e) => e.id === where.id)!, data); return { id: row.id, itemName: row.itemName }; }),
      },
      workItem: { findMany: jest.fn(async () => items), update: jest.fn() },
      conversationTurn: { findFirst: jest.fn(async () => ({ content: 'Cold room is a bit warm, 9 to 11.' })) },
      groundDocument: { findUnique: jest.fn(async () => ({ fileName: 'photo sent on 11 November.jpeg', mimeType: 'image/jpeg', uploaderNote: null, content: log })) },
    };
    if (filedOn) evidence.push({ id: 'e-earlier', groundId: 'g', documentId: 'd-photo', participantId: 'p-kito', workItemId: filedOn, itemName: 'Nakuru', readAs: 'A temperature log', createdAt: photoAt });
    /* The reading names the cold room once it is offered, as the model reads "COLD ROOM 1", the depot where it is the only one, and nothing where it is offered none. */
    const model = { extract: jest.fn(async (_s: string, h: any[]) => {
      const offered = String(h[0].content);
      return { whatItIs: 'A temperature log', whatItShows: 'It shows the Nakuru cold room above 2 to 6 C from 7 to 10 November.', itemId: /id w-cold: Cold room/.test(offered) ? 'w-cold' : /id w-nakuru/.test(offered) ? 'w-nakuru' : '' };
    }) };
    const doc = { id: 'd-photo', groundId: 'g', participantId: 'p-kito', fileName: 'photo sent on 11 November.jpeg', mimeType: 'image/jpeg', uploaderNote: null, content: log };
    /* What the check-in's records put on record: the cold room, from Kito's words. */
    const theRecordsAreKept = () => items.push({ id: 'w-cold', kind: 'office item', name: 'Cold room', stage: 'Logged', ownerParticipantId: 'p-kito', fields: { 'Amount at stake': 'About 2.3m' }, createdAt: COLD_SAID });
    return { prisma, evidence, model, doc, theRecordsAreKept };
  };

  for (const [when, photoAt] of [['9 milliseconds before the words', new Date('2026-11-11T06:21:06.402Z')], ['two minutes after the words', new Date('2026-11-11T06:23:06.411Z')]] as const) {
    it(`the photo sent ${when} is kept on no item, then filed on the cold room once the records are kept`, async () => {
      const { prisma, evidence, model, doc, theRecordsAreKept } = setup(photoAt);
      if (photoAt > COLD_SAID) theRecordsAreKept();
      await keepTheProofOfACheckIn(prisma, model, doc);
      /* As it came in: read for what it is, on no item, and the depot is never offered to it. */
      expect(evidence).toHaveLength(1);
      expect(evidence[0]).toMatchObject({ workItemId: null, itemName: null, readAs: 'A temperature log' });
      expect(prisma.workItem.findMany).not.toHaveBeenCalled();
      if (photoAt < COLD_SAID) theRecordsAreKept();
      expect(await fileProofThatWasFiledOnNothing(prisma, model, 'g', ['w-cold'], { participantId: 'p-kito', since: BEGAN })).toBe(1);
      expect(evidence).toHaveLength(1);
      expect(evidence[0]).toMatchObject({ workItemId: 'w-cold', itemName: 'Cold room', readAs: 'A temperature log' });
      /* Read against every item, the depot too, so it is the reading that chose the cold room. */
      expect(String(model.extract.mock.calls[1][1][0].content)).toMatch(/id w-nakuru: Nakuru[\s\S]*id w-cold: Cold room/);

      /* And the risk writer is handed the photo on the cold room. */
      const reading = (await whatTheRiskWriterReads({
        prisma: {
          ground: { findUnique: async () => ({ id: 'g', label: 'Depot move to Ledgerline', organizationId: 'org-msingi', initiatorId: 'u-baraka', brief: '', whatACompleteAnswerHolds: null, whoSeesTargets: 'THEIR_OWN', participants: [{ id: 'p-kito', userId: 'u-kito', nameGiven: null, leftAt: null, managingOnly: false, user: { firstName: 'Kito' } }] }) },
          workItem: { findMany: async () => (prisma.workItem.findMany as any)() },
          itemEvidence: prisma.itemEvidence,
          recordEntry: { findMany: async () => [] },
        } as any,
        anthropic: null,
        history: async () => null,
      }, 'g', new Date('2026-11-13T03:00:00Z')))!;
      /* What the file shows is beside its name (the risk writer, since the merge of the recording branch). Changed 25 December: since 24 December
         the writer reads the check-in's account, as JSON, so the photo is read in the cold room's own files. */
      const items: any[] = JSON.parse(reading.content.split('\n').find((l) => l.startsWith('{"items":'))!).items;
      const filesOf = (id: string) => items.find((i) => i.id === id).files.map((f: any) => [f.name, f.shows]);
      expect(filesOf('w-cold')).toEqual([['the temperature log', 'It shows the Nakuru cold room above 2 to 6 C from 7 to 10 November.']]);
      expect(filesOf('w-nakuru')).toEqual([]);
    });
  }

  it('a document from an earlier check-in stays where it was filed', async () => {
    const { prisma, evidence, model, theRecordsAreKept } = setup(new Date('2026-11-09T10:00:00.000Z'), 'w-nakuru');
    theRecordsAreKept();
    expect(await fileProofThatWasFiledOnNothing(prisma, model, 'g', ['w-cold'], { participantId: 'p-kito', since: BEGAN })).toBe(0);
    expect(model.extract).not.toHaveBeenCalled();
    expect(evidence[0]).toMatchObject({ workItemId: 'w-nakuru', itemName: 'Nakuru' });
  });

  it("a document of this person's on nothing from before the check-in began is offered only what came on record", async () => {
    const { prisma, evidence, model, theRecordsAreKept } = setup(new Date('2026-11-09T10:00:00.000Z'));
    evidence.push({ id: 'e-waiting', groundId: 'g', documentId: 'd-photo', participantId: 'p-kito', workItemId: null, itemName: null, readAs: 'A photo', createdAt: new Date('2026-11-09T10:00:00.000Z') });
    theRecordsAreKept();
    expect(await fileProofThatWasFiledOnNothing(prisma, model, 'g', ['w-cold'], { participantId: 'p-kito', since: BEGAN })).toBe(1);
    expect(String(model.extract.mock.calls[0][1][0].content)).not.toContain('id w-nakuru');
    expect(evidence[0]).toMatchObject({ workItemId: 'w-cold' });
  });
});

/*
 * Through the board's own listener (board.listener.ts): the check-in's documents are filed after its records are kept, even where its
 * words keep no new record, as Kito's next check-in, a photo of the cold room with "Here is this week's log", would.
 */
describe("the board's listener files the documents sent in a check-in once its records are kept", () => {
  it('a photo kept on no item in this check-in is filed on the cold room already on record, though the words kept nothing new', async () => {
    const evidence: any[] = [{ id: 'e-1', groundId: 'g', documentId: 'd-photo', participantId: 'p-kito', workItemId: null, itemName: null, readAs: 'A photo', createdAt: new Date('2026-11-18T06:05:00Z') }];
    const items = [{ id: 'w-cold', kind: 'office item', name: 'Cold room', stage: 'Logged', ownerParticipantId: 'p-kito', fields: {}, createdAt: new Date('2026-11-11T06:21:06.411Z') }];
    const prisma: any = {
      ground: { findUnique: jest.fn(async () => ({ organizationId: 'org-msingi', kindOfWork: "an office's open items", participants: [] })) },
      checkIn: { findUnique: jest.fn(async () => ({ participantId: 'p-kito', startedAt: new Date('2026-11-18T06:00:00Z'), createdAt: new Date('2026-11-11T23:00:00Z') })) },
      recordEntry: { findMany: jest.fn(async () => []) },
      itemEvidence: {
        findFirst: jest.fn(async ({ where }: any) => evidence.find((e) => e.documentId === where.documentId) ?? null),
        findMany: jest.fn(async ({ where }: any) => evidence.filter((e) => where.workItemId === null ? e.workItemId === null : true)),
        update: jest.fn(async ({ where, data }: any) => { const row = Object.assign(evidence.find((e) => e.id === where.id)!, data); return { id: row.id, itemName: row.itemName }; }),
      },
      workItem: { findMany: jest.fn(async () => items), update: jest.fn() },
      conversationTurn: { findFirst: jest.fn(async () => ({ content: "Here is this week's log." })) },
      groundDocument: { findUnique: jest.fn(async () => ({ fileName: 'cold room log.jpeg', mimeType: 'image/jpeg', uploaderNote: null, content: 'NAKURU DEPOT COLD ROOM 1 Temp log, 17/11 AM 5 C' })) },
    };
    const reader = { extract: jest.fn(async (_s: string, h: any[]) => ({ whatItIs: 'A temperature log', whatItShows: 'It shows the cold room at 5 C on 17 November.', itemId: /id w-cold: Cold room/.test(String(h[0]?.content)) ? 'w-cold' : '' })) };
    const listener = new BoardListener(prisma, reader as any);
    await (listener as any).readTheRecordsFrom({ groundId: 'g', checkInId: 'c-kito-3' });
    expect(evidence[0]).toMatchObject({ workItemId: 'w-cold', itemName: 'Cold room', readAs: 'A temperature log' });
  });
});

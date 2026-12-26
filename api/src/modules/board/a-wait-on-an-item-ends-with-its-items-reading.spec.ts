import { BoardListener } from './board.listener';
import { theWaitsOverMadeSafe } from '../conversation/a-wait-is-over-from-what-it-means';

/**
 * A WAIT ON AN ITEM ENDS WITH THE READING THAT MOVES THE ITEM (recording 18, F4.E5).
 *
 * The packaging machinery's wait was ended by the waits' own reading at 07:22, while the reading of Tunde's lines left the item waiting,
 * and Ask told Hajiya Fatima in one answer that it was still waiting and that its wait had ended. The item's reading is now handed the
 * open waits on each item with the item, and ends them from the same reading that gives the item's stage; the waits' reading ends only
 * waits about no item.
 */
const TUNDE = 'p-tunde';
const DONE = { id: 'e-done', text: 'Done.', participantId: TUNDE, createdAt: new Date('2027-01-08T07:18:02Z'), anchoredDocumentId: null, standing: 'said' };
const WAIT = { id: 'd-pack', groundId: 'g-fed', workItemId: 'w-pack', fromParticipantId: TUNDE, onParticipantId: null, onLabel: 'the Ministry', what: 'a reply on the packaging machinery IDEC', status: 'WAITING', clearedAt: null, createdAt: new Date('2027-01-07T08:34:16Z'), workItem: { stage: 'Waiting on someone else' } };

function theBed() {
  const items: any[] = [{ id: 'w-pack', kind: 'office item', name: 'IDEC for the packaging machinery', stage: 'Waiting on someone else', dueAt: null, sourceEntryId: 'e-old', ownerParticipantId: TUNDE, fields: {} }];
  const waits: any[] = [{ ...WAIT }];
  const prisma: any = {
    ground: { findUnique: jest.fn(async () => ({ kindOfWork: "an office's open items", workStages: null, organizationId: null, brief: 'Tunde tells Hajiya Fatima where the federal requests stand.', participants: [{ id: TUNDE, partyType: 'MEMBER', user: { firstName: 'Tunde', lastName: 'Adeyemi' } }] })) },
    checkIn: { findMany: jest.fn(async () => [{ id: 'c-tunde' }]), findUnique: jest.fn(async () => null) },
    recordEntry: { findMany: jest.fn(async ({ where }: any) => (where?.checkInId === 'c-tunde' ? [DONE] : [])), findUnique: jest.fn(async () => null) },
    workItem: {
      findMany: jest.fn(async () => items.map((i) => ({ ...i }))),
      create: jest.fn(async ({ data }: any) => ({ id: 'w-new', ...data })),
      update: jest.fn(async ({ where, data }: any) => Object.assign(items.find((i) => i.id === where.id), data)),
      delete: jest.fn(async () => undefined),
    },
    itemEvidence: { findMany: jest.fn(async () => []) },
    groundDependency: {
      findMany: jest.fn(async () => waits.map((w) => ({ ...w }))),
      updateMany: jest.fn(async ({ where, data }: any) => { const w = waits.find((x) => x.id === where.id && !x.clearedAt); if (w) Object.assign(w, data); return { count: w ? 1 : 0 }; }),
    },
  };
  return { prisma, items, waits };
}

describe('a wait on an item ends with the reading that moves the item (recording 18, F4.E5)', () => {
  it('the reading is handed the wait with its item, and ends it on the day of the line that shows it, with the item moved', async () => {
    const { prisma, items, waits } = theBed();
    const extract = jest.fn(async () => ({
      records: [{ lineId: 'e-done', kind: 'office item', name: 'IDEC for the packaging machinery', sameAs: 'w-pack', stage: 'Done' }],
      waitsOver: [{ waitId: 'd-pack', lineId: 'e-done' }],
    }));
    await new BoardListener(prisma, { extract } as any).onKindOfWorkRead({ groundId: 'g-fed', checkInId: 'c-tunde' } as any);
    const asked = String((extract.mock.calls[0] as any[])[1][0].content);
    expect(asked).toContain('wait [d-pack]: Tunde Adeyemi is waiting on the Ministry for a reply on the packaging machinery IDEC');
    expect(waits[0]).toMatchObject({ status: 'CLEARED', clearedAt: DONE.createdAt });
    expect(items[0].stage).toBe('Done');
  });

  it('a wait no line of the reading shows is over stays open', async () => {
    const { prisma, waits } = theBed();
    const extract = jest.fn(async () => ({ records: [{ lineId: 'e-done', kind: 'office item', name: 'IDEC for the packaging machinery', sameAs: 'w-pack' }], waitsOver: [{ waitId: 'd-pack', lineId: 'e-not-a-line' }] }));
    await new BoardListener(prisma, { extract } as any).onKindOfWorkRead({ groundId: 'g-fed', checkInId: 'c-tunde' } as any);
    expect(waits[0]).toMatchObject({ status: 'WAITING', clearedAt: null });
  });

  it('the waits\' own reading never ends a wait about an item', () => {
    const witness = { id: 'e-done', who: 'Tunde Adeyemi', kind: 'what happened', where: 'Federal requests', on: DONE.createdAt, text: 'Done.' };
    const raw = { over: [{ waitId: 'd-pack', shownBy: 'e-done', why: 'He said it was done.' }, { waitId: 'd-free', shownBy: 'e-done', why: 'He said it was done.' }] };
    const free = { ...WAIT, id: 'd-free', workItemId: null };
    expect(theWaitsOverMadeSafe(raw, [WAIT as any, free as any], [witness])!.map((o) => o.id)).toEqual(['d-free']);
  });

  /*
   * A MESSAGE SENT THROUGH GROUNDWORK ENDS A WAIT ON AN ITEM IN THE SAME READING. Messages people in the check-in sent each other are
   * something their sender said; once the waits' own reading left waits about items alone, nothing read them for those waits. The item's
   * reading is handed them, read only for its waits, and a carried message asks for that reading on no check-in.
   */
  it('a message passed between two people in the check-in is read for the wait on the item, and ends it on its own day, with no record from it', async () => {
    const { prisma, items, waits } = theBed();
    const FATIMA = 'p-fatima';
    const sent = new Date('2027-01-08T09:40:00Z');
    prisma.ground.findUnique = jest.fn(async () => ({
      kindOfWork: "an office's open items", workStages: null, organizationId: 'org-halden', brief: 'Tunde tells Hajiya Fatima where the federal requests stand.',
      participants: [
        { id: TUNDE, userId: 'u-tunde', leftAt: null, partyType: 'MEMBER', user: { firstName: 'Tunde', lastName: 'Adeyemi' } },
        { id: FATIMA, userId: 'u-fatima', leftAt: null, partyType: 'INITIATOR', user: { firstName: 'Fatima', lastName: 'Bello' } },
      ],
    }));
    prisma.persistentJob = { findMany: jest.fn(async () => [{ id: 'job-1', principalUserId: 'u-fatima', createdAt: sent, details: { to: { userId: 'u-tunde' }, words: 'The Ministry replied on the packaging machinery this morning. It is approved.', went: 'whatsapp' } }]) };
    const extract = jest.fn(async () => ({
      records: [{ lineId: 'job-1', kind: 'office item', name: 'packaging machinery approval letter', stage: 'Done' }],
      waitsOver: [{ waitId: 'd-pack', lineId: 'job-1' }],
    }));
    await new BoardListener(prisma, { extract } as any).onTheRecordWritten({ groundId: 'g-fed', checkInId: null } as any);
    const asked = String((extract.mock.calls[0] as any[])[1][0].content);
    expect(asked).toContain('Messages people in this check-in sent each other through Groundwork, read only for the waits on the items (give no record and no detail from them):');
    expect(asked).toContain('[job-1] On 2027-01-08, Fatima Bello sent Tunde Adeyemi: The Ministry replied on the packaging machinery this morning. It is approved.');
    expect(waits[0]).toMatchObject({ status: 'CLEARED', clearedAt: sent });
    /* A message gives no record: only the item that was there, unmoved. */
    expect(prisma.workItem.create).not.toHaveBeenCalled();
    expect(items.map((x) => x.id)).toEqual(['w-pack']);
  });

  it('with no wait on an item, a carried message asks the model nothing', async () => {
    const { prisma, waits } = theBed();
    waits.length = 0;
    prisma.persistentJob = { findMany: jest.fn(async () => [{ id: 'job-1', principalUserId: 'u-fatima', createdAt: new Date(), details: { to: { userId: 'u-tunde' }, words: 'Thanks.', went: 'whatsapp' } }]) };
    const extract = jest.fn();
    await new BoardListener(prisma, { extract } as any).onTheRecordWritten({ groundId: 'g-fed', checkInId: null } as any);
    expect(extract).not.toHaveBeenCalled();
  });
});

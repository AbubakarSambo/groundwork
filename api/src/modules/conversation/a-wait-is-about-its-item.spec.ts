import { theWaitsAsTheAccountReadsThem } from '../account/the-account';
import { PartyType } from '@prisma/client';
import { linkTheWaitsToTheirItems } from './a-wait-is-about-its-item';
import { forTheLeadFrom, type Reader } from '../reports/what-today-reads-from-the-record';

/**
 * THE 21 DECEMBER DEMO RUN, F2.3, AS HAJIYA FATIMA. Tunde said "The ministry approved the IDEC for the sugar refinery spare parts today." The
 * item writer moved the spare parts item to Done, while the wait for that approval stayed open, so her "What needs you" said the spare parts
 * were said to be done and, in the same list, "Decide what to do about approval of the IDEC for the sugar refinery spare parts. Tunde
 * Adeyemi cannot move until it is settled, and it is waiting on the Ministry of Finance." A wait is now linked to the item its own message
 * was put on, by what the item writer did and never by its words, and "What needs you" reads that item's stage.
 */
const RAISED = new Date('2027-01-04T09:28:11.878Z');
const ELSEWHEN = new Date('2027-01-04T09:31:40.938Z');

function theRecord(o: { lines: { id: string; participantId: string; createdAt: Date }[]; items?: { id: string; sourceEntryId: string | null }[] }) {
  const waits = [
    { id: 'w-spare', fromParticipantId: 'p-tunde', createdAt: RAISED, workItemId: null as string | null },
    { id: 'w-pack', fromParticipantId: 'p-tunde', createdAt: ELSEWHEN, workItemId: null as string | null },
  ];
  const prisma: any = {
    groundDependency: {
      findMany: jest.fn(async ({ where }: any) => waits.filter((w) => !w.workItemId
        && (!where.id || where.id.in.includes(w.id))
        && (!where.createdAt || where.createdAt.in.some((t: Date) => t.getTime() === w.createdAt.getTime())))),
      updateMany: jest.fn(async ({ where, data }: any) => { const w = waits.find((x) => x.id === where.id && !x.workItemId); if (w) w.workItemId = data.workItemId; return { count: w ? 1 : 0 }; }),
    },
    recordEntry: { findMany: jest.fn(async ({ where }: any) => (where.id
      ? o.lines.filter((l) => where.id.in.includes(l.id))
      : o.lines.filter((l) => where.participantId.in.includes(l.participantId) && where.createdAt.in.some((t: Date) => t.getTime() === l.createdAt.getTime())))) },
    workItem: { findMany: jest.fn(async ({ where }: any) => (o.items ?? []).filter((i) => where.sourceEntryId.in.includes(i.sourceEntryId))) },
  };
  return { prisma, waits };
}

describe('a wait is about the item its own message was put on (the 21 December demo run, F2.3)', () => {
  it('the item writer links the wait to the item it just put the line of the same message on', async () => {
    const { prisma, waits } = theRecord({ lines: [{ id: 'l-letter', participantId: 'p-tunde', createdAt: RAISED }] });
    expect(await linkTheWaitsToTheirItems(prisma, 'g-fed', { itemOfLine: new Map([['l-letter', 'i-spare']]) })).toBe(1);
    expect(waits.find((w) => w.id === 'w-spare')!.workItemId).toBe('i-spare');
    /* A wait whose message put nothing on an item stays as it was. */
    expect(waits.find((w) => w.id === 'w-pack')!.workItemId).toBeNull();
  });

  it('the wait writer, finishing second, finds the item by the line it came from', async () => {
    const { prisma, waits } = theRecord({ lines: [{ id: 'l-letter', participantId: 'p-tunde', createdAt: RAISED }], items: [{ id: 'i-spare', sourceEntryId: 'l-letter' }] });
    await linkTheWaitsToTheirItems(prisma, 'g-fed', { waitIds: ['w-spare'] });
    expect(waits.find((w) => w.id === 'w-spare')!.workItemId).toBe('i-spare');
  });

  it('a message whose lines went on two items names no one item, and somebody else\'s line at the same moment is not his', async () => {
    const { prisma, waits } = theRecord({ lines: [
      { id: 'l-a', participantId: 'p-tunde', createdAt: RAISED }, { id: 'l-b', participantId: 'p-tunde', createdAt: RAISED },
      { id: 'l-ngozi', participantId: 'p-ngozi', createdAt: ELSEWHEN },
    ] });
    expect(await linkTheWaitsToTheirItems(prisma, 'g-fed', { itemOfLine: new Map([['l-a', 'i-spare'], ['l-b', 'i-pack'], ['l-ngozi', 'i-bill']]) })).toBe(0);
    expect(waits.every((w) => w.workItemId === null)).toBe(true);
  });

  it('an older message is never linked again later, once its lines have moved on (the wait for the spare parts, linked to the packaging)', async () => {
    /* 8 January: one line on the spare parts, one on the packaging machinery. The item writer put them on two items, so no one item. */
    const lines = [{ id: 'l-spare', participantId: 'p-tunde', createdAt: RAISED }, { id: 'l-pack', participantId: 'p-tunde', createdAt: RAISED }, { id: 'l-boiler', participantId: 'p-tunde', createdAt: ELSEWHEN }];
    const items = [{ id: 'i-spare', sourceEntryId: 'l-spare' }, { id: 'i-pack', sourceEntryId: 'l-pack' }];
    const { prisma, waits } = theRecord({ lines, items });
    waits.find((w) => w.id === 'w-pack')!.workItemId = 'i-boiler';
    expect(await linkTheWaitsToTheirItems(prisma, 'g-fed', { itemOfLine: new Map([['l-spare', 'i-spare'], ['l-pack', 'i-pack']]) })).toBe(0);
    /* 11 January: his new line on the spare parts moves that item's line on, and the packaging item still holds his 8 January line. */
    items[0].sourceEntryId = 'l-new';
    /* A later read, by either writer, of something else he said, never reaches back to the 8 January wait. */
    expect(await linkTheWaitsToTheirItems(prisma, 'g-fed', { itemOfLine: new Map([['l-boiler', 'i-boiler']]) })).toBe(0);
    expect(await linkTheWaitsToTheirItems(prisma, 'g-fed', { waitIds: [] })).toBe(0);
    expect(waits.find((w) => w.id === 'w-spare')!.workItemId).toBeNull();
  });

  it('a link once made stays, and a failed read links nothing and never throws', async () => {
    const { prisma, waits } = theRecord({ lines: [{ id: 'l-letter', participantId: 'p-tunde', createdAt: RAISED }] });
    await linkTheWaitsToTheirItems(prisma, 'g-fed', { itemOfLine: new Map([['l-letter', 'i-spare']]) });
    await linkTheWaitsToTheirItems(prisma, 'g-fed', { itemOfLine: new Map([['l-letter', 'i-other']]) });
    expect(waits.find((w) => w.id === 'w-spare')!.workItemId).toBe('i-spare');
    prisma.groundDependency.findMany = jest.fn(async () => { throw new Error('down'); });
    await expect(linkTheWaitsToTheirItems(prisma, 'g-fed', { waitIds: ['w-spare'] })).resolves.toBe(0);
  });
});

describe('what needs Hajiya Fatima reads the stage of the item a wait is about', () => {
  const person = (id: string, userId: string, partyType: PartyType, first: string, last: string, t: number) => ({
    id, userId, partyType, email: null, roleAsDescribed: null, nameGiven: null, organisationGiven: null, managingOnly: false,
    createdAt: new Date(2027, 0, 1, 0, t), user: { firstName: first, lastName: last },
  });
  const FATIMA = person('p-fatima', 'u-fatima', PartyType.INITIATOR, 'Fatima', 'Bello', 0);
  const TUNDE = person('p-tunde', 'u-tunde', PartyType.PARTICIPANT, 'Tunde', 'Adeyemi', 1);
  const PEOPLE = [FATIMA, TUNDE];
  const theWait = (workItem: { stage: string } | null) => ({
    id: 'w-spare', fromParticipantId: 'p-tunde', onParticipantId: null, onLabel: 'the Ministry of Finance', what: 'approval of the IDEC for the sugar refinery spare parts',
    status: 'BLOCKING', blockerKind: null, then: null, createdAt: RAISED, clearedAt: null, workItemId: workItem ? 'i-spare' : null, workItem,
  });
  async function herList(wait: any) {
    const ground = { initiatorId: 'u-fatima', organizationId: 'org', kindOfWork: "an office's open items", whoSeesTargets: 'THEIR_OWN', participants: PEOPLE, dependencies: [wait], objectives: [], personObjectives: [] };
    const prisma: any = {
      report: { findUnique: jest.fn(async () => ({ divergences: [] })) },
      checkIn: { findMany: jest.fn(async () => [{ participantId: 'p-tunde' }]) },
      organization: { findUnique: jest.fn(async () => ({ release1SalesBoardOn: false })) },
      groundContextItem: { findMany: async () => [] },
      wordedLine: { findUnique: async () => null },
    };
    const reader: Reader = { userId: 'u-fatima', isAdmin: false };
    const nameOf = (pid: string) => { const p = PEOPLE.find((x) => x.id === pid); return p ? `${p.user.firstName} ${p.user.lastName}` : 'a colleague'; };
    const waits = theWaitsAsTheAccountReadsThem((ground as any).dependencies ?? []);
    const list = (await forTheLeadFrom(prisma, 'g-fed', { waits, account: { waits, items: [], documents: [], asOf: null }, ground, participants: PEOPLE, checkIns: [], nameOf } as any, reader, 8))!;
    return list.map((x) => `${x.decide} ${x.why}`);
  }

  it('the spare parts item is Done on Tunde\'s word, so she is not asked to decide on an approval still waiting', async () => {
    const said = await herList(theWait({ stage: 'Done' }));
    console.log(`WITH THE ITEM DONE, HER "WHAT NEEDS YOU" FROM THE WAITS READS\n${said.join('\n') || '(nothing)'}`);
    expect(said.join('\n')).not.toContain('approval of the IDEC for the sugar refinery spare parts');
  });

  it('while the item is still waiting on the ministry, she is asked, as before', async () => {
    const said = await herList(theWait({ stage: 'Waiting on someone else' }));
    console.log(`WITH THE ITEM WAITING, SHE READS\n${said.join('\n')}`);
    /* Changed in fix round 27 (D-08-R26-01): the wait is said by the account's one sentence for it, not dropped into "Decide what to do about ...". */
    expect(said).toContain('Tunde Adeyemi is waiting on the Ministry of Finance for approval of the IDEC for the sugar refinery spare parts. Tunde Adeyemi said so on Monday 4 January 2027. Tunde Adeyemi cannot move until it is settled.');
  });

  it('a wait with no item keeps its own status', async () => {
    expect((await herList(theWait(null))).join('\n')).toContain('approval of the IDEC for the sugar refinery spare parts');
    expect((await herList({ ...theWait(null), status: 'CLEARED', clearedAt: new Date() })).join('\n')).not.toContain('approval of the IDEC');
  });

  it('a wait that has ended stays ended while its item is still open (retest 20, D-02-R20-01, Hamid and the reefer plugs)', async () => {
    const said = await herList({ ...theWait({ stage: 'Waiting on someone else' }), status: 'CLEARED', clearedAt: new Date() });
    console.log(`WITH THE WAIT ENDED AND ITS ITEM STILL OPEN, SHE READS\n${said.join('\n') || '(nothing)'}`);
    expect(said.join('\n')).not.toContain('approval of the IDEC');
    expect((await herList({ ...theWait({ stage: null as any }), status: 'CLEARED', clearedAt: new Date() })).join('\n')).not.toContain('approval of the IDEC');
  });
});

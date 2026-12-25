import { BoardListener } from './board.listener';
import { theCollectionsBoardFor } from './the-collections-board.service';
import { theRecordsPrompt, THE_RECORDS_SCHEMA } from './the-kind-of-work';
import { aFoldedItemIsOnNoList } from '../prisma/a-folded-item-is-on-no-list';

/**
 * ONE THING SAID THREE WAYS IS ONE ITEM (Halden round 3, group 8; R74, the NCS forum and the ₦90,000 payment each held three times).
 *
 * Items were matched one line at a time, by the model's sameAs for an item already on record and otherwise by the exact name, so the
 * same bill said three ways in one check-in became three items, "HB 1423 solid minerals bill" and "Levy bill" sat side by side on the
 * National Assembly board, and an item said by its owner's colleague stayed under the speaker. The batch is now read whole: every line
 * about one thing carries the same `thing`, the item on record it is comes by its id, a correction may merge two items into one, and
 * the owner is whoever will do it. Read here as Ebele, who runs the check-in, reads her board.
 *
 * Changed 2 December 2026 (review of group 8). A fold deleted the other item, with its name, stages and risk, and a failed delete aborted
 * the batch. Nothing is deleted now: the other item is kept, marked as folded (`mergedIntoId`), and every list of items leaves it out
 * through the rule on the database client (aFoldedItemIsOnNoList), which this stand-in database runs the way Prisma does. The merge case
 * now checks that the folded item is kept with its history, its stages and risk carried across, and new cases check a fold of two kinds is refused and one fold that fails
 * leaves the rest of the batch to go on.
 */
/* Where-clauses this stand-in database understands: what the rule on the database client adds, and nothing else. */
const matches = (row: any, where: any): boolean => {
  if (!where || typeof where !== 'object') return true;
  if (Array.isArray(where.AND)) return where.AND.every((w: any) => matches(row, w));
  if ('mergedIntoId' in where) return (row.mergedIntoId ?? null) === where.mergedIntoId;
  return true;
};
const NOW = new Date('2026-11-27T09:00:00Z');
const at = (day: string) => new Date(`${day}T10:00:00Z`);

const PEOPLE = [
  { id: 'p-ebele', userId: 'u-ebele', nameGiven: null, partyType: 'INITIATOR', user: { firstName: 'Ebele', lastName: 'Dagogo Tamuno' } },
  { id: 'p-ibrahim', userId: 'u-ibrahim', nameGiven: null, partyType: 'PARTICIPANT', user: { firstName: 'Ibrahim', lastName: 'Sani' } },
  { id: 'p-hajiya', userId: 'u-hajiya', nameGiven: null, partyType: 'PARTICIPANT', user: { firstName: 'Hajiya', lastName: 'Musa' } },
];

function theNationalAssemblyDesk(lines: any[], items: any[] = [], evidence: any[] = []) {
  const ground: any = {
    id: 'g-nass', organizationId: 'org-halden', initiatorId: 'u-ebele', scenario: 'PULSE_CHECK', label: 'National Assembly desk',
    brief: 'Each week Ibrahim and Hajiya tell me where every bill before the National Assembly stands and what we owe on it.',
    kindOfWork: "an office's open items", workStages: null, participants: PEOPLE,
  };
  const deleted: string[] = [];
  const prisma: any = {
    ground: { findUnique: jest.fn(async () => ground), findMany: jest.fn(async () => [ground]) },
    platformSetting: { findUnique: jest.fn(async () => null) },
    organization: { findUnique: jest.fn(async () => ({ billWord: null, timeZone: 'Africa/Lagos' })) },
    checkIn: { findMany: jest.fn(async () => []) },
    recordEntry: {
      findMany: jest.fn(async ({ where }: any) => (where?.checkInId ? lines.filter((l) => l.checkInId === where.checkInId) : where?.id?.in ? lines.filter((l) => where.id.in.includes(l.id)) : lines)),
    },
    workItem: {
      findMany: jest.fn(async (args: any) => items.filter((i) => matches(i, aFoldedItemIsOnNoList({ model: 'WorkItem', action: 'findMany', args: args ?? {} }).args.where))),
      create: jest.fn(async ({ data }: any) => { const made = { id: `w-${items.length + deleted.length + 1}`, createdAt: NOW, ...data }; items.push(made); return made; }),
      update: jest.fn(async ({ where, data }: any) => Object.assign(items.find((i) => i.id === where.id), data)),
      delete: jest.fn(async ({ where }: any) => { deleted.push(where.id); items.splice(items.findIndex((i) => i.id === where.id), 1); return { id: where.id }; }),
    },
    itemEvidence: {
      findMany: jest.fn(async ({ where }: any) => evidence.filter((e) => (!where?.countsAsProof || e.countsAsProof) && (!where?.workItemId?.in || where.workItemId.in.includes(e.workItemId)))),
      updateMany: jest.fn(async ({ where, data }: any) => { const moved = evidence.filter((e) => e.workItemId === where.workItemId); for (const e of moved) Object.assign(e, data); return { count: moved.length }; }),
    },
  };
  return { prisma, items, evidence, deleted };
}

const EBELE = { runsIt: true, participantId: 'p-ebele' };

describe('one bill said three ways in one check-in is one item', () => {
  const LINES = [
    { id: 'e-1', checkInId: 'c-1', participantId: 'p-ibrahim', createdAt: at('2026-11-18'), text: 'HB 1423, the solid minerals bill, is at second reading.' },
    { id: 'e-2', checkInId: 'c-1', participantId: 'p-ibrahim', createdAt: at('2026-11-18'), text: 'The Finance Committee wants our memorandum on the levy bill by 10 December.' },
    { id: 'e-3', checkInId: 'c-1', participantId: 'p-ibrahim', createdAt: at('2026-11-18'), text: 'Hajiya will sign the memorandum on the solid minerals levy before it goes.' },
  ];
  /* What the reading offers: three names for one thing, all carrying the same `thing`, and the last one Hajiya's to do. */
  const OFFERED = [
    { lineId: 'e-1', kind: 'office item', name: 'HB 1423', thing: 'the solid minerals levy bill', stage: 'In progress', details: [{ label: 'Bill number', value: 'HB 1423' }, { label: 'Stage in the house', value: 'Second reading' }] },
    { lineId: 'e-2', kind: 'office item', name: 'levy bill', thing: 'The solid minerals levy bill', due: '2026-12-10', details: [{ label: 'Committee', value: 'Finance Committee' }, { label: 'How', value: 'A memorandum' }] },
    { lineId: 'e-3', kind: 'office item', name: 'solid minerals levy', thing: 'the solid minerals levy bill', owner: 'Hajiya' },
  ];

  it('the reading is asked to read the batch whole, and who will do each thing', () => {
    const p = theRecordsPrompt("an office's open items");
    expect(p).toContain('Read all the lines together, with the items on record, before you give anything.');
    expect(p).toContain('The owner of a record is whoever will do the thing');
    const props = (THE_RECORDS_SCHEMA.input_schema.properties.records.items as any).properties;
    expect(Object.keys(props)).toEqual(expect.arrayContaining(['thing', 'owner', 'merges', 'sameAs']));
  });

  it('makes one item, with every detail the three lines gave, and Ebele reads one row for it', async () => {
    const o = theNationalAssemblyDesk(LINES);
    await new BoardListener(o.prisma, { extract: jest.fn(async () => ({ records: OFFERED })) } as any).onCheckInCompleted({ checkInId: 'c-1', groundId: 'g-nass', participantId: 'p-ibrahim', sessionNumber: 1 });
    expect(o.items).toHaveLength(1);
    expect(o.items[0].name).toBe('HB 1423');
    expect(o.items[0].fields).toMatchObject({ 'Bill number': 'HB 1423', 'Stage in the house': 'Second reading', Committee: 'Finance Committee', How: 'A memorandum' });

    const b = (await theCollectionsBoardFor(o.prisma, 'g-nass', EBELE, NOW))!;
    expect(b.every.rows.map((r) => r.who)).toEqual(['HB 1423']);
    expect(b.answer).toMatch(/^One item is on record\./);
  });

  it('a thing said once is never matched to an item by its exact name or its kind: only the reading says which item it is', async () => {
    const onRecord = [{ id: 'w-old', groundId: 'g-nass', kind: 'office item', name: 'HB 1423', stage: 'Logged', fields: {}, ownerParticipantId: 'p-ibrahim', sourceEntryId: null, createdAt: at('2026-11-01') }];
    const o = theNationalAssemblyDesk([LINES[0]], onRecord);
    /* The reading says this HB 1423 is a new bill (another session's), so it is kept apart, though its name is the same. */
    await new BoardListener(o.prisma, { extract: jest.fn(async () => ({ records: [OFFERED[0]] })) } as any).onCheckInCompleted({ checkInId: 'c-1', groundId: 'g-nass', participantId: 'p-ibrahim', sessionNumber: 1 });
    expect(o.items.map((i) => i.id)).toEqual(['w-old', 'w-2']);
    /* And where it says it is the one on record, that one moves on, whatever it is called. */
    const p = theNationalAssemblyDesk([LINES[1]], [{ ...onRecord[0] }]);
    await new BoardListener(p.prisma, { extract: jest.fn(async () => ({ records: [{ ...OFFERED[1], sameAs: 'w-old' }] })) } as any).onCheckInCompleted({ checkInId: 'c-1', groundId: 'g-nass', participantId: 'p-ibrahim', sessionNumber: 1 });
    expect(p.items.map((i) => [i.id, i.name])).toEqual([['w-old', 'HB 1423']]);
    expect(p.items[0].fields).toMatchObject({ Committee: 'Finance Committee' });
  });
});

describe('a correction that two items are one thing makes them one, everywhere', () => {
  it('"The levy bill and HB 1423 are the same bill" folds the levy bill into HB 1423, with its proof, and Ebele reads one row', async () => {
    const items = [
      { id: 'w-hb', groundId: 'g-nass', kind: 'office item', name: 'HB 1423 solid minerals bill', stage: 'In progress', dueAt: new Date('2026-12-10T00:00:00Z'), fields: { 'Bill number': 'HB 1423' }, ownerParticipantId: 'p-ibrahim', sourceEntryId: 'e-a', createdAt: at('2026-11-04') },
      { id: 'w-levy', groundId: 'g-nass', kind: 'office item', name: 'Levy bill', stage: 'In progress', dueAt: null, fields: { Committee: 'Finance Committee' }, ownerParticipantId: 'p-ibrahim', sourceEntryId: 'e-b', createdAt: at('2026-11-11') },
    ];
    const evidence = [{ workItemId: 'w-levy', readAs: 'The committee notice', countsAs: 'In progress', shows: 'It shows the hearing on 2 December.', countsAsProof: true, createdAt: at('2026-11-12'), participantId: 'p-ibrahim' }];
    const lines = [
      { id: 'e-a', checkInId: 'c-0', participantId: 'p-ibrahim', createdAt: at('2026-11-04'), text: 'HB 1423 solid minerals bill is in progress.' },
      { id: 'e-b', checkInId: 'c-0', participantId: 'p-ibrahim', createdAt: at('2026-11-11'), text: 'Levy bill is with the Finance Committee.' },
      { id: 'e-c', checkInId: 'c-2', participantId: 'p-ibrahim', createdAt: at('2026-11-25'), text: 'The levy bill and HB 1423 are the same bill. The hearing is on 2 December.' },
    ];
    const o = theNationalAssemblyDesk(lines, items, evidence);
    const offered = [{ lineId: 'e-c', kind: 'office item', name: 'HB 1423', sameAs: 'w-hb', merges: ['w-levy'], thing: 'the solid minerals levy bill' }];
    await new BoardListener(o.prisma, { extract: jest.fn(async () => ({ records: offered })) } as any).onCheckInCompleted({ checkInId: 'c-2', groundId: 'g-nass', participantId: 'p-ibrahim', sessionNumber: 3 });

    /* Nothing is deleted: the levy bill is kept, with its own name, and points at HB 1423. */
    expect(o.deleted).toEqual([]);
    expect(o.items.map((i) => [i.id, i.name, i.mergedIntoId ?? null])).toEqual([['w-hb', 'HB 1423 solid minerals bill', null], ['w-levy', 'Levy bill', 'w-hb']]);
    expect(o.items[0].fields).toMatchObject({ 'Bill number': 'HB 1423', Committee: 'Finance Committee' });
    expect(o.evidence[0].workItemId).toBe('w-hb');

    const b = (await theCollectionsBoardFor(o.prisma, 'g-nass', EBELE, NOW))!;
    expect(b.every.rows.map((r) => r.who)).toEqual(['HB 1423 solid minerals bill']);
    expect(JSON.stringify(b)).not.toMatch(/Levy bill/);
  });
});

describe('the owner is whoever will do it', () => {
  it('an item Ibrahim said Hajiya will do moves to Hajiya, and Ebele reads Hajiya as the one following it up', async () => {
    const items = [{ id: 'w-memo', groundId: 'g-nass', kind: 'office item', name: 'memorandum on the levy bill', stage: 'In progress', dueAt: null, fields: {}, ownerParticipantId: 'p-ibrahim', sourceEntryId: 'e-a', createdAt: at('2026-11-04') }];
    const lines = [
      { id: 'e-a', checkInId: 'c-0', participantId: 'p-ibrahim', createdAt: at('2026-11-04'), text: 'The memorandum on the levy bill is being drafted.' },
      { id: 'e-c', checkInId: 'c-2', participantId: 'p-ibrahim', createdAt: at('2026-11-25'), text: 'The memorandum on the levy bill is with Hajiya to sign this week.' },
    ];
    const o = theNationalAssemblyDesk(lines, items);
    await new BoardListener(o.prisma, { extract: jest.fn(async () => ({ records: [{ lineId: 'e-c', kind: 'office item', name: 'memorandum on the levy bill', sameAs: 'w-memo', owner: 'Hajiya' }] })) } as any)
      .onCheckInCompleted({ checkInId: 'c-2', groundId: 'g-nass', participantId: 'p-ibrahim', sessionNumber: 3 });
    expect(o.items[0].ownerParticipantId).toBe('p-hajiya');
  });

  it('a name that is nobody in the check-in leaves the item with whoever said it', async () => {
    const lines = [{ id: 'e-1', checkInId: 'c-1', participantId: 'p-ibrahim', createdAt: at('2026-11-18'), text: 'Cement legal will come back on the waiver letter.' }];
    const o = theNationalAssemblyDesk(lines);
    await new BoardListener(o.prisma, { extract: jest.fn(async () => ({ records: [{ lineId: 'e-1', kind: 'office item', name: 'waiver letter', owner: 'Cement legal' }] })) } as any)
      .onCheckInCompleted({ checkInId: 'c-1', groundId: 'g-nass', participantId: 'p-ibrahim', sessionNumber: 1 });
    expect(o.items.map((i) => [i.name, i.ownerParticipantId])).toEqual([['waiver letter', 'p-ibrahim']]);
  });
});

describe('a fold keeps the history and is refused across two kinds', () => {
  const lines = [
    { id: 'e-a', checkInId: 'c-0', participantId: 'p-ibrahim', createdAt: at('2026-11-04'), text: 'HB 1423 is at first reading.' },
    { id: 'e-b', checkInId: 'c-0', participantId: 'p-ibrahim', createdAt: at('2026-11-11'), text: 'The levy bill is with the Finance Committee.' },
    { id: 'e-c', checkInId: 'c-2', participantId: 'p-ibrahim', createdAt: at('2026-11-25'), text: 'The levy bill and HB 1423 are the same bill.' },
  ];
  const hb = () => ({ id: 'w-hb', groundId: 'g-nass', kind: 'office item', name: 'HB 1423', stage: 'In progress', dueAt: null, ownerParticipantId: 'p-ibrahim', sourceEntryId: 'e-a', createdAt: at('2026-11-04'),
    fields: { 'Bill number': 'HB 1423', _stages: [{ stage: 'Logged', on: '2026-11-04T10:00:00.000Z', by: 'check-in' }, { stage: 'In progress', on: '2026-11-18T10:00:00.000Z', by: 'check-in' }] } });
  const levy = (over: Record<string, any> = {}) => ({ id: 'w-levy', groundId: 'g-nass', kind: 'office item', name: 'Levy bill', stage: 'Waiting on someone else', dueAt: null, ownerParticipantId: 'p-ibrahim', sourceEntryId: 'e-b', createdAt: at('2026-11-11'),
    fields: { Committee: 'Finance Committee', _stages: [{ stage: 'Waiting on someone else', on: '2026-11-11T10:00:00.000Z', by: 'check-in' }], _risk: { key: 'k', says: 'The memorandum is due on 10 December.', actBy: '2026-12-03' } }, ...over });
  const offered = [{ lineId: 'e-c', kind: 'office item', name: 'HB 1423', sameAs: 'w-hb', merges: ['w-levy'], thing: 'the solid minerals levy bill' }];

  it('two items folded into one: the kept item has both histories, in order, and the folded one keeps its name, stages and risk', async () => {
    const o = theNationalAssemblyDesk(lines, [hb(), levy()]);
    await new BoardListener(o.prisma, { extract: jest.fn(async () => ({ records: offered })) } as any).onCheckInCompleted({ checkInId: 'c-2', groundId: 'g-nass', participantId: 'p-ibrahim', sessionNumber: 3 });
    const [kept, folded] = o.items;
    expect(kept.fields._stages.map((x: any) => [x.stage, x.on.slice(0, 10)])).toEqual([['Logged', '2026-11-04'], ['Waiting on someone else', '2026-11-11'], ['In progress', '2026-11-18']]);
    expect(kept.fields._risk).toMatchObject({ says: 'The memorandum is due on 10 December.' });
    expect(folded).toMatchObject({ id: 'w-levy', name: 'Levy bill', mergedIntoId: 'w-hb' });
    expect(folded.fields._stages).toHaveLength(1);
    expect(folded.fields._risk).toMatchObject({ says: 'The memorandum is due on 10 December.' });
    /* Every list of items leaves the folded one out; a read that names it on purpose still finds it. */
    expect((await o.prisma.workItem.findMany({ where: { groundId: 'g-nass' } })).map((i: any) => i.id)).toEqual(['w-hb']);
    expect(aFoldedItemIsOnNoList({ model: 'WorkItem', action: 'findMany', args: { where: { mergedIntoId: 'w-hb' } } }).args.where).toEqual({ mergedIntoId: 'w-hb' });
    expect(aFoldedItemIsOnNoList({ model: 'WorkItem', action: 'findUnique', args: { where: { id: 'w-levy' } } }).args.where).toEqual({ id: 'w-levy' });
    expect(aFoldedItemIsOnNoList({ model: 'WorkItem', action: 'count', args: { where: { groundId: 'g' } } }).args.where).toEqual({ AND: [{ groundId: 'g' }, { mergedIntoId: null }] });
    expect(aFoldedItemIsOnNoList({ model: 'Ground', action: 'findMany', args: { where: { id: 'g' } } }).args.where).toEqual({ id: 'g' });
  });

  it('a fold of two kinds of thing is refused: both stay as they were', async () => {
    const o = theNationalAssemblyDesk(lines, [hb(), levy({ kind: 'deal' })]);
    await new BoardListener(o.prisma, { extract: jest.fn(async () => ({ records: offered })) } as any).onCheckInCompleted({ checkInId: 'c-2', groundId: 'g-nass', participantId: 'p-ibrahim', sessionNumber: 3 });
    expect(o.items.map((i) => [i.id, i.mergedIntoId ?? null])).toEqual([['w-hb', null], ['w-levy', null]]);
    expect(o.items[0].fields).not.toHaveProperty('Committee');
  });

  it('a fold that fails is logged and the rest of the batch goes on', async () => {
    const o = theNationalAssemblyDesk([...lines, { id: 'e-d', checkInId: 'c-2', participantId: 'p-ibrahim', createdAt: at('2026-11-25'), text: 'The Finance Committee hearing is on 2 December.' }], [hb(), levy()]);
    const update = o.prisma.workItem.update;
    o.prisma.workItem.update = jest.fn(async (a: any) => { if (a.data?.mergedIntoId) throw new Error('foreign key'); return update(a); });
    await new BoardListener(o.prisma, { extract: jest.fn(async () => ({ records: [...offered, { lineId: 'e-d', kind: 'office item', name: 'Finance Committee hearing', due: '2026-12-02', thing: 'the hearing' }] })) } as any)
      .onCheckInCompleted({ checkInId: 'c-2', groundId: 'g-nass', participantId: 'p-ibrahim', sessionNumber: 3 });
    expect(o.deleted).toEqual([]);
    expect(o.items.map((i) => i.name)).toEqual(['HB 1423', 'Levy bill', 'Finance Committee hearing']);
  });
});

describe('two people\'s items are folded only where each may read the other\'s records (the fold guard)', () => {
  const lines = [
    { id: 'e-a', checkInId: 'c-0', participantId: 'p-ibrahim', createdAt: at('2026-11-04'), text: 'HB 1423 is at first reading.' },
    { id: 'e-b', checkInId: 'c-1', participantId: 'p-hajiya', createdAt: at('2026-11-11'), text: 'The levy bill is with the Finance Committee.' },
    { id: 'e-c', checkInId: 'c-2', participantId: 'p-ibrahim', createdAt: at('2026-11-25'), text: 'The levy bill and HB 1423 are the same bill.' },
  ];
  const items = () => [
    { id: 'w-hb', groundId: 'g-nass', kind: 'office item', name: 'HB 1423', stage: 'In progress', dueAt: null, ownerParticipantId: 'p-ibrahim', sourceEntryId: 'e-a', createdAt: at('2026-11-04'), fields: { 'Bill number': 'HB 1423' } },
    { id: 'w-levy', groundId: 'g-nass', kind: 'office item', name: 'Levy bill', stage: 'Waiting on someone else', dueAt: null, ownerParticipantId: 'p-hajiya', sourceEntryId: 'e-b', createdAt: at('2026-11-11'), fields: { Committee: 'Finance Committee' } },
  ];
  const offered = [{ lineId: 'e-c', kind: 'office item', name: 'HB 1423', sameAs: 'w-hb', merges: ['w-levy'], thing: 'the solid minerals levy bill' }];
  const fold = async (switched: boolean | null) => {
    const o = theNationalAssemblyDesk(lines, items());
    const g = await o.prisma.ground.findUnique();
    g.peersVisibleToEachOther = switched;
    await new BoardListener(o.prisma, { extract: jest.fn(async () => ({ records: offered })) } as any).onCheckInCompleted({ checkInId: 'c-2', groundId: 'g-nass', participantId: 'p-ibrahim', sessionNumber: 3 });
    return o;
  };

  it('on a desk where Ibrahim and Hajiya are named to each other, her levy bill folds into his HB 1423', async () => {
    const o = await fold(null);
    expect(o.items.map((i) => [i.id, i.mergedIntoId ?? null])).toEqual([['w-hb', null], ['w-levy', 'w-hb']]);
  });

  it('where the lead has switched off people seeing each other, both stay apart and Ibrahim\'s item takes nothing of Hajiya\'s', async () => {
    const o = await fold(false);
    expect(o.items.map((i) => [i.id, i.mergedIntoId ?? null])).toEqual([['w-hb', null], ['w-levy', null]]);
    expect(o.items[0].fields).not.toHaveProperty('Committee');
  });
});


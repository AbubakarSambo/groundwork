import { BadRequestException, ForbiddenException, NotFoundException } from '@nestjs/common';
import { StockService, STOCK_REFUSED } from './the-stock.service';
import { SUITES } from './the-ten-suites';

/**
 * THE STOCK LIST, A SUITE OF ITS OWN, AS EACH PERSON IS SERVED IT (the 19 December demo run, issues 10 and 12).
 *
 * Halden's office. Comfort, a member, keeps the stock list; Fatima is an admin; Musa a member; Tomas a guest. The rules under test, each
 * read from what the server hands each reader:
 *   - it is a suite of its own, and starts off like every suite; nobody reads or changes it while it is off;
 *   - an admin and its keeper open and change it; anybody else is refused, and nothing changes;
 *   - the keeper chooses what each item records, her own details included, and the board shows only that;
 *   - the count has one writer: in, out, a count set, each kept with who and when, and out never below nothing;
 *   - everybody here but a guest reads the list as it stands, for Ask and the reports, and nobody reads it while it is off.
 */

const ORG = 'org-halden';
const roles: Record<string, string> = { 'u-fatima': 'ADMIN', 'u-musa': 'MEMBER', 'u-tomas': 'GUEST', 'u-comfort': 'MEMBER', 'u-hauwa': 'MEMBER' };
/* Hauwa, a member, leads one of the office's check-ins (Hafsah, 26 December 2026: a lead of the office reads the stock list). */
const LEADS: Record<string, string> = { 'u-hauwa': 'g-federal' };

function setup(opts: { on?: boolean; records?: string[] } = {}) {
  let n = 0;
  const items: any[] = [];
  const moves: any[] = [];
  const suite: any = { isOn: opts.on ?? true, answers: { keeper: 'u-comfort', ...(opts.records ? { records: opts.records } : {}) } };
  const pick = (i: any) => ({ id: i.id, name: i.name, count: i.count ?? null, unit: i.unit ?? null, place: i.place ?? null, lowAt: i.lowAt ?? null, details: i.details ?? {} });
  const prisma: any = {
    organizationSuite: {
      findUnique: jest.fn(async ({ where }: any) => (where.organizationId_suite.organizationId === ORG && where.organizationId_suite.suite === 'stock' ? suite : null)),
      update: jest.fn(async ({ data }: any) => Object.assign(suite, data)),
    },
    organization: { findUnique: jest.fn(async () => ({ timeZone: "Africa/Lagos" })) },
    ground: { findFirst: jest.fn(async ({ where }: any) => (where.organizationId === ORG && LEADS[where.initiatorId] ? { id: LEADS[where.initiatorId] } : null)) },
    user: {
      findUnique: jest.fn(async ({ where }: any) => (where.id === 'u-comfort' ? { firstName: 'Comfort', lastName: 'Adaji' } : null)),
      findMany: jest.fn(async () => [{ id: 'u-comfort', firstName: 'Comfort', lastName: 'Adaji' }]),
    },
    organizationMembership: { findUnique: jest.fn(async ({ where }: any) => {
      const { userId, organizationId } = where.userId_organizationId;
      return organizationId === ORG && roles[userId] ? { role: roles[userId] } : null;
    }) },
    stockMove: {
      create: jest.fn(async ({ data }: any) => { const m = { id: `m-${moves.length + 1}`, at: new Date('2026-12-18T10:00:00Z'), ...data }; moves.unshift(m); return m; }),
      findMany: jest.fn(async () => moves.map((m) => ({ ...m, item: { name: items.find((i) => i.id === m.itemId)?.name, unit: items.find((i) => i.id === m.itemId)?.unit ?? null } }))),
    },
    $transaction: jest.fn(async (f: any) => f(prisma)),
    stockItem: {
      findMany: jest.fn(async () => [...items].sort((a, b) => a.name.localeCompare(b.name)).map(pick)),
      findUnique: jest.fn(async ({ where }: any) => items.find((i) => i.id === where.id) ?? null),
      findFirst: jest.fn(async ({ where }: any) => items.find((i) => i.name.toLowerCase() === where.name.equals.toLowerCase()) ?? null),
      create: jest.fn(async ({ data }: any) => { const i = { id: `s-${++n}`, ...data }; items.push(i); return i; }),
      update: jest.fn(async ({ where, data }: any) => pick(Object.assign(items.find((i) => i.id === where.id), data))),
      upsert: jest.fn(async ({ where, create, update }: any) => {
        const found = items.find((i) => i.name === where.organizationId_name.name);
        if (found) return pick(Object.assign(found, update));
        const i = { id: `s-${++n}`, ...create }; items.push(i); return pick(i);
      }),
    },
  };
  return { svc: new StockService(prisma), as: (userId: string) => ({ userId, organizationId: ORG }), items, moves, suite };
}

describe('a suite of its own', () => {
  it('is on the Suites page beside Equipment, asks who keeps it, and speaks of supplies, never laptops', () => {
    const stock = SUITES.find((s) => s.key === 'stock')!;
    expect(stock.name).toBe('Stock list');
    expect(stock.questions.map((q) => q.ask)).toEqual(['Who keeps the stock list?']);
    expect(stock.line).not.toMatch(/laptop/i);
    expect(SUITES.find((s) => s.key === 'equipment')!.line).not.toMatch(/paper|toner|soap/i);
  });

  it('while it is off nobody reads or changes it, and Ask and the reports read nothing', async () => {
    const { svc, as, moves } = setup({ on: false });
    await expect(svc.board(as('u-fatima'))).rejects.toThrow(new NotFoundException(STOCK_REFUSED.notOn));
    await expect(svc.applyStock(ORG, 'u-comfort', [{ how: 'in', amount: 5, name: 'Soap' }])).rejects.toThrow(NotFoundException);
    expect(await svc.theStockListSaid(ORG, 'u-fatima')).toBeNull();
    expect(moves).toHaveLength(0);
  });
});

describe('only an admin, or its keeper', () => {
  for (const [who, userId] of [['Musa, a member', 'u-musa'], ['a guest', 'u-tomas'], ['somebody outside', 'u-nobody']]) {
    it(`${who} is refused the board and every change, and nothing changes`, async () => {
      const { svc, as, items } = setup();
      await expect(svc.board(as(userId))).rejects.toThrow(new ForbiddenException(STOCK_REFUSED.onlyTheKeeper));
      await expect(svc.add(as(userId), { name: 'Soap' })).rejects.toThrow(new ForbiddenException(STOCK_REFUSED.onlyTheKeeperChanges));
      await expect(svc.chooseWhatEachItemRecords(as(userId), ['count'])).rejects.toThrow(ForbiddenException);
      expect(items).toHaveLength(0);
    });
  }

  it('Comfort, a member named as its keeper, adds paper with its count and place, and the move says who', async () => {
    const { svc, as, moves } = setup();
    const b = await svc.add(as('u-comfort'), { name: 'A4 printer paper', count: 10, unit: 'boxes', place: 'the store room' });
    /* CHANGED (recording 18, F3): the list serves a place as a name with a capital and no "the", as its email does, so every row reads alike. */
    expect(b.items[0]).toMatchObject({ name: 'A4 printer paper', count: 10, unit: 'boxes', place: 'Store room', low: false });
    expect(moves[0]).toMatchObject({ kind: 'count', countAfter: 10, byUserId: 'u-comfort' });
    expect(b.moves[0].said).toMatch(/^Comfort Adaji added 10 boxes of A4 printer paper to the stock list on /);
  });

  it('the same item under another case is one item', async () => {
    const { svc, as } = setup();
    await svc.add(as('u-comfort'), { name: 'Envelopes (large brown)' });
    await expect(svc.add(as('u-fatima'), { name: 'envelopes (LARGE brown)' })).rejects.toThrow(new BadRequestException(STOCK_REFUSED.alreadyThere));
  });
});

describe('the keeper chooses what each item records', () => {
  it('until she chooses, each item records how many, what they are counted in, and where', async () => {
    const { svc, as } = setup();
    expect((await svc.board(as('u-comfort'))).records.map((r) => r.id)).toEqual(['count', 'unit', 'place']);
    expect(await svc.hasChosenWhatEachItemRecords(ORG)).toBe(false);
  });

  /* The 20 December demo run, F5.I1: by email she was never asked; the question is now one, wherever she is asked it. */
  it('she is asked what each item should record until she has said, and then only for her list', async () => {
    const { svc, as } = setup();
    expect(await svc.whatTheKeeperIsAsked(ORG)).toBe('What should I record for each item? For example its name, how many there are, what they are counted in, and where they are kept. Tell me in your own words, and add anything else you want kept, such as the supplier. Please send me your current stock list, as a spreadsheet, a photo of the paper list, or typed out, and I will set it up and send it back to you to check. After that, tell me what comes in and goes out, for example “5 boxes of printer paper in”.');
    await svc.chooseWhatEachItemRecords(as('u-comfort'), ['count', 'place']);
    expect(await svc.whatTheKeeperIsAsked(ORG)).toBe('Each item on the stock list records its name, how many there are and where they are kept. Please send me your current stock list, as a spreadsheet, a photo of the paper list, or typed out, and I will set it up and send it back to you to check. After that, tell me what comes in and goes out, for example “5 boxes of printer paper in”.');
  });

  it('she chooses the count, when it is running low and a supplier of her own, and the board and an item follow', async () => {
    const { svc, as, suite } = setup();
    const b = await svc.chooseWhatEachItemRecords(as('u-comfort'), ['count', 'lowAt', ' Supplier ', 'supplier']);
    expect(b.records).toEqual([{ id: 'count', label: 'How many there are', own: false }, { id: 'lowAt', label: 'When it is running low', own: false }, { id: 'Supplier', label: 'Supplier', own: true }]);
    expect(suite.answers).toEqual({ keeper: 'u-comfort', records: ['count', 'lowAt', 'Supplier'] });
    const added = await svc.add(as('u-comfort'), { name: 'Toner cartridges', count: 8, lowAt: 2, details: { Supplier: 'Kano Stationers' } });
    expect(added.items[0]).toMatchObject({ count: 8, lowAt: 2, details: { Supplier: 'Kano Stationers' } });
  });

  it('an empty choice is refused, and nothing changes', async () => {
    const { svc, as, suite } = setup();
    await expect(svc.chooseWhatEachItemRecords(as('u-comfort'), [' '])).rejects.toThrow(new BadRequestException(STOCK_REFUSED.badRecords));
    expect(suite.answers.records).toBeUndefined();
  });
});

describe('the count, kept by one writer', () => {
  it('logs items in and out with who and when, and the count follows', async () => {
    const { svc, moves } = setup();
    await svc.applyStock(ORG, 'u-comfort', [{ how: 'count', amount: 10, name: 'A4 printer paper', unit: 'boxes', place: 'the store room' }]);
    const paper = (await svc.theStock(ORG))[0];
    await svc.applyStock(ORG, 'u-comfort', [{ id: paper.id, how: 'in', amount: 5 }]);
    const { done, list } = await svc.applyStock(ORG, 'u-comfort', [{ id: paper.id, how: 'out', amount: 2, note: 'to the front desk' }]);
    expect(list[0].count).toBe(13);
    expect(done[0]).toMatchObject({ done: 'out', amount: 2, before: 15 });
    expect(moves.map((m) => [m.kind, m.change, m.countAfter])).toEqual([['out', -2, 13], ['in', 5, 15], ['count', 10, 10]]);
  });

  /* The 20 December demo re-record, F3.4: a spreadsheet and then a photo of the paper list, with the same counts, said every count twice under "What came in and went out". */
  it('a second list with the same counts records nothing again, and the board says each count once', async () => {
    const { svc, as, moves } = setup();
    const list = [
      { how: 'count' as const, amount: 12, name: 'A4 printer paper', unit: 'boxes', place: 'Store room' },
      { how: 'count' as const, amount: 6, name: 'Tea bags', unit: 'boxes', place: 'Kitchen' },
    ];
    await svc.applyStock(ORG, 'u-comfort', list);
    const { done } = await svc.applyStock(ORG, 'u-comfort', list);
    expect(done.map((d) => d.done)).toEqual(['count', 'count']);
    expect(moves).toHaveLength(2);
    const said = (await svc.board(as('u-comfort'))).moves.map((m) => m.said);
    expect(said).toHaveLength(2);
    expect(said.filter((x) => x.startsWith('Comfort Adaji added 6 boxes of tea bags to the stock list on '))).toHaveLength(1);
    expect(said.filter((x) => x.startsWith('Comfort Adaji added 12 boxes of A4 printer paper to the stock list on '))).toHaveLength(1);
    /* A count that does change is still a move. */
    await svc.applyStock(ORG, 'u-comfort', [{ ...list[1], amount: 4 }]);
    expect(moves[0]).toMatchObject({ kind: 'count', change: -2, countAfter: 4 });
  });

  it('never takes the count below nothing, and writes nothing for that line', async () => {
    const { svc, moves } = setup();
    await svc.applyStock(ORG, 'u-comfort', [{ how: 'count', amount: 1, name: 'Mops' }]);
    const mops = (await svc.theStock(ORG))[0];
    const { done } = await svc.applyStock(ORG, 'u-comfort', [{ id: mops.id, how: 'out', amount: 3 }]);
    expect(done[0]).toMatchObject({ done: 'not enough', amount: 3 });
    expect(moves).toHaveLength(1);
  });
});

describe('the list as it stands, for Ask and the reports', () => {
  /* The 21 December demo run, F3.3: where its keeper stands is read when nothing of hers is running, so she is never asked again for what she gave. */
  it('where its keeper stands is read for Comfort alone: what each item records chosen or not, and the list as it stands', async () => {
    const before = setup();
    expect(await before.svc.whereItsKeeperStands(ORG, 'u-comfort')).toBe('They keep the office stock list. They have not said yet what each item on it records.\nComfort Adaji keeps the office stock list. The list has no counts on it yet.');
    const { svc } = setup({ records: ['count', 'place'] });
    await svc.applyStock(ORG, 'u-comfort', [{ how: 'count', amount: 12, name: 'A4 printer paper', unit: 'boxes' }]);
    expect(await svc.whereItsKeeperStands(ORG, 'u-comfort')).toMatch(/^They keep the office stock list\. They have already said what each item on it records\.\n[\s\S]*There are 12 boxes of A4 printer paper\./);
    for (const u of ['u-fatima', 'u-musa', 'u-tomas', null]) expect(await svc.whereItsKeeperStands(ORG, u)).toBeNull();
    expect(await setup({ on: false }).svc.whereItsKeeperStands(ORG, 'u-comfort')).toBeNull();
  });

  it('Fatima, an admin, and Musa, a member, read it; a guest and somebody outside do not', async () => {
    const { svc } = setup();
    await svc.applyStock(ORG, 'u-comfort', [{ how: 'count', amount: 13, name: 'A4 printer paper', unit: 'boxes' }]);
    for (const u of ['u-fatima', 'u-musa']) expect(await svc.theStockListSaid(ORG, u)).toContain('There are 13 boxes of A4 printer paper.');
    for (const u of ['u-tomas', 'u-nobody', null]) expect(await svc.theStockListSaid(ORG, u)).toBeNull();
  });

  /*
   * THE 21 DECEMBER DEMO RUN, F5.I5. Hajiya Fatima emailed "How much printer paper do we have?" while Comfort's spreadsheet was still being
   * read, Ask held no stock block because the list was still empty, and she read "Nothing about printer paper has come to you here". A minute
   * later the list held 17 boxes, and she was never told.
   */
  it('an empty list is still read, with who keeps it, by Fatima and Musa alike', async () => {
    const { svc } = setup();
    for (const u of ['u-fatima', 'u-musa']) expect(await svc.theStockListSaid(ORG, u)).toBe('Comfort Adaji keeps the office stock list. The list has no counts on it yet.');
    expect(await svc.theStockListSaid(ORG, 'u-tomas')).toBeNull();
  });

  it('asked while Comfort’s sheet is being read, Fatima waits for it and reads the count it wrote', async () => {
    const { svc } = setup();
    const sheetRead = svc.aSheetIsBeingRead(ORG, 'u-comfort');
    const asked = svc.theStockListSaid(ORG, 'u-fatima');
    await svc.applyStock(ORG, 'u-comfort', [{ how: 'count', amount: 17, name: 'Printer paper (A4)', unit: 'boxes' }]);
    sheetRead();
    const said = (await asked)!;
    expect(said).toContain('There are 17 boxes of printer paper (A4).');
    expect(said).not.toContain('being read');
  });

  it('a sheet still not read when the wait ends is said to be being read, by whoever reads the list', async () => {
    const { svc } = setup();
    const sheetRead = svc.aSheetIsBeingRead(ORG, 'u-comfort');
    for (const u of ['u-fatima', 'u-musa']) {
      expect(await svc.theStockListSaid(ORG, u, 5)).toBe('Comfort Adaji keeps the office stock list. Comfort Adaji has sent a stock sheet, and it is still being read into the list. Its counts will be on the list once it is read.');
    }
    expect(await svc.theStockListSaid(ORG, 'u-tomas', 5)).toBeNull();
    sheetRead();
    expect(await svc.theStockListSaid(ORG, 'u-fatima', 5)).toBe('Comfort Adaji keeps the office stock list. The list has no counts on it yet.');
  });
});

/* Hafsah, 26 December 2026: Fatima leads the Halden office's check-ins and is not an admin, and was refused the stock list. */
describe('a lead of the office', () => {
  it('Hauwa, who leads a check-in here, reads the list and what came in and went out, and changes nothing', async () => {
    const { svc, as } = setup();
    await svc.add(as('u-comfort'), { name: 'Paper', count: 10 });
    const board = await svc.board(as('u-hauwa'));
    expect(board.items.map((i) => i.name)).toEqual(['Paper']);
    expect(board.moves.length).toBeGreaterThan(0);
    expect(board.mayChange).toBe(false);
    await expect(svc.add(as('u-hauwa'), { name: 'Toner' })).rejects.toThrow(new ForbiddenException(STOCK_REFUSED.onlyTheKeeperChanges));
    await expect(svc.change(as('u-hauwa'), board.items[0].id, { count: 3 })).rejects.toThrow(new ForbiddenException(STOCK_REFUSED.onlyTheKeeperChanges));
    await expect(svc.chooseWhatEachItemRecords(as('u-hauwa'), ['count'])).rejects.toThrow(new ForbiddenException(STOCK_REFUSED.onlyTheKeeperChanges));
    expect((await svc.board(as('u-comfort'))).items[0].count).toBe(10);
    expect((await svc.board(as('u-comfort'))).mayChange).toBe(true);
  });

  it('Musa, a member who neither keeps it nor leads a check-in, is still refused', async () => {
    const { svc, as } = setup();
    await expect(svc.board(as('u-musa'))).rejects.toThrow(new ForbiddenException(STOCK_REFUSED.onlyTheKeeper));
    expect(await svc.mayRead(ORG, 'u-musa')).toBe(false);
    expect(await svc.mayRead(ORG, 'u-tomas')).toBe(false);
  });
});

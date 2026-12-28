import { BoardListener } from './board.listener';
import { keepTheItemsAFileLists } from './the-items-a-file-lists';
import { theRecordChangedIsToldBy } from '../account/the-record-changed';
import { aReadIsUnderWay, whenTheDocumentsBeingReadAreDone, theReadsUnderWayOn } from '../conversation/the-read-is-owed';

/**
 * the 19 December demo recording, issue 6. Ngozi sent the list of bills she follows before the Assembly, and it was kept as a file and nothing more:
 * no bill reached the record, so her check-in never asked what happened to any of them. The file is now read the way her check-in's lines
 * are, and each bill it lists that is not on record yet becomes one of the check-in's items, hers, at the stage the file gives it.
 */
describe('the things a file sent to a check-in lists become its open items', () => {
  const theList = 'Bills we follow. Finance Bill 2027, second reading. Data Protection Amendment Bill, at committee. Cooperatives Bill, gazetted.';

  function aBoard(onRecord: any[], offered: any[]) {
    const created: any[] = [];
    const prisma: any = {
      ground: { findUnique: jest.fn(async () => ({ kindOfWork: null, workStages: null, organizationId: 'o-1', participants: [
        { id: 'p-ngozi', nameGiven: null, partyType: 'PARTICIPANT', user: { firstName: 'Ngozi', lastName: 'Eze' } },
      ] })) },
      recordEntry: { findMany: jest.fn(async () => []) },
      workItem: {
        findMany: jest.fn(async () => onRecord),
        create: jest.fn(async (a: any) => { created.push(a.data); return { id: `w-${created.length}` }; }),
        update: jest.fn(async () => ({})),
      },
    };
    const extract = jest.fn(async () => ({ records: offered }));
    const listener = new BoardListener(prisma, { extract } as any);
    return { listener, prisma, created, extract };
  }

  /*
   * The 21 December demo run, F2.3 and F2.8: Tunde's photo of the Ministry's letter put the spare parts on record from inside its own read,
   * and waited there for the record-changed follower, which waits for every document still being read. Neither ever ended: the photo stayed
   * "being read" for days, and nothing in the check-in was written again after a change.
   */
  it('keeping the items a file lists, inside that file\'s own read, never waits for the follower that waits for the read', async () => {
    const { created } = aBoard([], [{ lineId: 'd-photo', kind: 'office item', name: 'Spare parts exemption', stage: 'Waiting on someone else' }]);
    theRecordChangedIsToldBy({ emitAsync: async (_e: string, p: any) => [await whenTheDocumentsBeingReadAreDone(p.groundId)] });
    const read = aReadIsUnderWay({ groundId: 'g-1', participantId: 'p-ngozi', document: 'photo sent on 4 January.jpeg' });
    const kept = keepTheItemsAFileLists({ id: 'd-photo', groundId: 'g-1', participantId: 'p-ngozi', fileName: 'photo sent on 4 January.jpeg', words: 'Spare parts exemption. The Ministry acknowledges the application and will reply by 30 November.', at: new Date('2027-01-04T09:29:00Z') });
    const settled = await Promise.race([kept.then(() => 'kept'), new Promise((r) => setTimeout(() => r('still waiting'), 500))]);
    read();
    expect(created.map((c) => c.name)).toEqual(['Spare parts exemption']);
    expect(settled).toBe('kept');
    expect(theReadsUnderWayOn('g-1')).toEqual([]);
  });

  /* Fix round 25, cause B (D-03-R25-01): Moses told Ask "five still to go", a line on no check-in, and his tanks kept "seven" for good. */
  it('what was said on no check-in is read for the items it is about, and moves the one on record', async () => {
    const tanks = { id: 'w-tanks', kind: 'office item', name: 'Remaining nine rainwater tanks', stage: 'At risk', fields: {}, ownerParticipantId: 'p-ngozi', sourceEntryId: 'e-plan' };
    const { listener, prisma, extract } = aBoard([tanks], [{ lineId: 'e-news', sameAs: 'w-tanks', kind: 'office item', name: 'Remaining nine rainwater tanks', details: [{ label: 'Still to do', value: 'Five tanks are still to go.' }] }]);
    const news = { id: 'e-news', text: 'Of the remaining nine rainwater tanks, I finished the Kakumiro prison one, so five are still to go.', participantId: 'p-ngozi', createdAt: new Date('2027-01-21T08:16:54Z') };
    prisma.recordEntry.findMany = jest.fn(async ({ where }: any) => (where.checkInId === null && where.participant?.groundId === 'g-1' ? [news] : []));
    await listener.onTheRecordWritten({ groundId: 'g-1', checkInId: null });
    expect(JSON.stringify((extract.mock.calls[0] as any[])[1])).toContain('five are still to go');
    const moved = prisma.workItem.update.mock.calls.map((c: any[]) => c[0]).find((u: any) => u.where.id === 'w-tanks' && u.data.fields);
    expect(moved.data.fields['Still to do']).toBe('Five tanks are still to go.');
  });

  it('each bill on the list is kept as an item of hers, at its stage, from the file itself', async () => {
    const { created, extract } = aBoard([], [
      { lineId: 'd-bills', kind: 'office item', name: 'Finance Bill 2027', stage: 'In progress' },
      { lineId: 'd-bills', kind: 'office item', name: 'Data Protection Amendment Bill', stage: 'In progress' },
      { lineId: 'd-bills', kind: 'office item', name: 'Cooperatives Bill', stage: 'Done' },
    ]);
    const made = await keepTheItemsAFileLists({ id: 'd-bills', groundId: 'g-1', participantId: 'p-ngozi', fileName: 'bills.pdf', words: theList, at: new Date('2026-12-14T09:00:00Z') });
    /* The model was handed the file's own words, as one line of hers. */
    expect(JSON.stringify((extract.mock.calls[0] as any[])[1])).toContain('Finance Bill 2027, second reading');
    expect(created.map((c) => c.name)).toEqual(expect.arrayContaining(['Finance Bill 2027', 'Data Protection Amendment Bill']));
    expect(created.every((c) => c.ownerParticipantId === 'p-ngozi' && c.groundId === 'g-1')).toBe(true);
    expect(made?.length).toBe(created.length);
  });

  /*
   * CHANGED FOR THE 21 DECEMBER DEMO RUN (F4.E1). This case once said a bill already on record is not touched at all by a file. That dropped
   * the dates a file gives: the list of bills gave the Sugar bill's hearing on 13 January and its memo by 8 January, the bill was on record
   * from the set-up, and Ngozi's morning said no hearing date had been given. A file now adds its dates and details to the item it is about;
   * it still never moves the item's stage (the filing of proof owns that), never makes it somebody else's, and never takes over the words
   * the item came from.
   */
  it('a bill already on record keeps its stage, its owner and its words, and takes the dates and details the file gives', async () => {
    const { created, prisma } = aBoard(
      [{ id: 'w-fin', kind: 'office item', name: 'Finance Bill 2027', stage: 'In progress', fields: { Committee: 'House Committee on Finance' }, ownerParticipantId: 'p-ngozi', sourceEntryId: 'e-setup', createdAt: new Date() }],
      [{ lineId: 'd-bills', kind: 'office item', name: 'Finance Bill 2027', stage: 'Done', sameAs: 'w-fin', due: '2027-01-08', owner: 'Somebody Else', details: [{ label: 'Hearing date', value: '13 January 2027' }] }],
    );
    await keepTheItemsAFileLists({ id: 'd-bills', groundId: 'g-1', participantId: 'p-ngozi', fileName: 'bills.pdf', words: `${theList} Finance Bill 2027 public hearing on 13 January 2027, memo by 8 January 2027.`, at: new Date('2027-01-07T09:00:00Z') });
    expect(created).toEqual([]);
    expect(prisma.workItem.update).toHaveBeenCalledTimes(1);
    const { where, data } = (prisma.workItem.update.mock.calls[0] as any[])[0];
    expect(where).toEqual({ id: 'w-fin' });
    expect(data.fields).toMatchObject({ Committee: 'House Committee on Finance', 'Hearing date': '13 January 2027' });
    expect(data.dueAt).toEqual(new Date('2027-01-08T00:00:00.000Z'));
    expect(data).not.toHaveProperty('stage');
    expect(data).not.toHaveProperty('sourceEntryId');
    expect(data).not.toHaveProperty('ownerParticipantId');
  });

  /* The 27 December Busara recording, B4.5: Faraja sent the bank slip for invoice MDT-001. The invoice became an office's item, its own reader no longer
     found it, and the board showed a second MDT-001 as paid while the real one stayed unpaid. */
  it('an invoice on record stays an invoice, at its own stage, when a bank slip or a line about it is read', async () => {
    const invoice = () => ({ id: 'w-mdt', kind: 'bill', name: 'Savings groups, the design report', stage: 'Invoiced', fields: { Number: 'MDT-001', Client: 'Mavuno Demo Trust' }, ownerParticipantId: 'p-ngozi', sourceEntryId: 'e-invoice', createdAt: new Date() });
    const said = (lineId: string) => [{ lineId, kind: 'office item', name: 'MDT-001', stage: 'Done', sameAs: 'w-mdt', details: [{ label: 'Reference', value: 'DB-7741' }] }];
    const slip = aBoard([invoice()], said('d-slip'));
    await keepTheItemsAFileLists({ id: 'd-slip', groundId: 'g-1', participantId: 'p-ngozi', fileName: 'slip.jpg', words: 'Demo Bank. MDT-001 paid in full. Reference DB-7741.', at: new Date('2027-11-29T07:01:09Z') });
    const line = aBoard([invoice()], said('e-news'));
    line.prisma.recordEntry.findMany = jest.fn(async ({ where }: any) => (where.checkInId === null && where.participant?.groundId === 'g-1' ? [{ id: 'e-news', text: 'MDT-001 is done, reference DB-7741.', participantId: 'p-ngozi', createdAt: new Date('2027-11-29T07:02:00Z') }] : []));
    await line.listener.onTheRecordWritten({ groundId: 'g-1', checkInId: null });
    for (const b of [slip, line]) {
      expect(b.created).toEqual([]);
      const moved = b.prisma.workItem.update.mock.calls.map((c: any[]) => c[0]).filter((u: any) => u.where.id === 'w-mdt');
      expect(moved.some((u: any) => u.data.fields?.Reference === 'DB-7741')).toBe(true);
      for (const u of moved) { expect(u.data).not.toHaveProperty('kind'); expect(u.data.stage ?? 'Invoiced').toBe('Invoiced'); }
    }
  });

  /*
   * The 21 December demo run, F5.E2: a letter from another ministry about an application on record (asking for the bill of lading) replaced the
   * application's own details, and nothing kept that Ngozi had said otherwise.
   *
   * CHANGED IN THE MERGE INTO ONE-SOURCE (one-source plan, step 1, part 5). This case once said a file never replaces a detail an item already
   * has and only fills what is missing. One-source keeps every detail with where it came from instead (account/a-detail-keeps-its-source.ts):
   * the latest reading's value stands, and what was said before is kept beside it under `_from` with its own source, so the account can say
   * both. So a file no longer loses the person's word, and neither does it lose its own.
   */
  it('a file that says a detail differently keeps both values, each with its source, under _from', async () => {
    const ngozis = { kind: 'a line', entryId: 'e-1', documentId: null, by: 'p-ngozi', on: '2026-11-20T09:00:00.000Z' };
    const { prisma } = aBoard(
      [{ id: 'w-spare', kind: 'office item', name: 'TED/IDEC/2026/0418 sugar refinery spare parts', stage: 'Waiting on someone else', dueAt: new Date('2026-11-30T00:00:00Z'), fields: {
        From: 'Ministry of Finance', 'What is asked': 'IDEC for the sugar refinery spare parts',
        _from: { From: [{ value: 'Ministry of Finance', from: ngozis }], 'What is asked': [{ value: 'IDEC for the sugar refinery spare parts', from: ngozis }] },
      }, ownerParticipantId: 'p-ngozi', sourceEntryId: 'e-1', createdAt: new Date() }],
      [{ lineId: 'd-letter', kind: 'office item', name: 'sugar refinery spare parts', sameAs: 'w-spare', due: '2027-01-12', details: [{ label: 'From', value: 'Ministry of Industry, Trade and Investment' }, { label: 'What is asked', value: 'Send the bill of lading' }, { label: 'Business unit', value: 'sugar refinery' }] }],
    );
    await keepTheItemsAFileLists({ id: 'd-letter', groundId: 'g-1', participantId: 'p-ngozi', fileName: 'letter.pdf', words: 'The Ministry of Industry, Trade and Investment asks for the bill of lading on TED/IDEC/2026/0418 by 12 January 2027.', at: new Date('2027-01-11T07:17:00Z') });
    const { data } = (prisma.workItem.update.mock.calls[0] as any[])[0];
    expect(data.fields).toMatchObject({ From: 'Ministry of Industry, Trade and Investment', 'Business unit': 'sugar refinery' });
    const theLetter = expect.objectContaining({ entryId: 'd-letter', by: 'p-ngozi' });
    expect(data.fields._from.From).toEqual([
      { value: 'Ministry of Finance', from: ngozis },
      { value: 'Ministry of Industry, Trade and Investment', from: theLetter },
    ]);
    expect(data.fields._from['What is asked']).toEqual([
      { value: 'IDEC for the sugar refinery spare parts', from: ngozis },
      { value: 'Send the bill of lading', from: theLetter },
    ]);
    /* A file is not a line: the item keeps the words it came from, its stage and its owner. */
    expect(data).not.toHaveProperty('sourceEntryId');
    expect(data).not.toHaveProperty('stage');
    expect(data).not.toHaveProperty('ownerParticipantId');
  });

  it('what the lead wrote while setting the check-in up is read the same way, as a line of his (the 19 December demo run, F1.3)', async () => {
    const { created, extract } = aBoard([], [{ lineId: 'set-up:g-1', kind: 'office item', name: 'Finance Bill 2027', stage: 'In progress' }]);
    await keepTheItemsAFileLists({ id: 'set-up:g-1', groundId: 'g-1', participantId: 'p-ngozi', fileName: 'the set-up', words: 'Watch the Finance Bill 2027, at second reading.', at: new Date() });
    expect(JSON.stringify((extract.mock.calls[0] as any[])[1])).toContain('Ngozi Eze said: Watch the Finance Bill 2027, at second reading.');
    expect(created.map((c) => c.name)).toEqual(['Finance Bill 2027']);
  });
});

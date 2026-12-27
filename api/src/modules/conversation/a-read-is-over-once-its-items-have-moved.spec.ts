import { EventEmitter2 } from '@nestjs/event-emitter';
import { GroundworkEvents, type AssessmentReadyEvent } from '../../common/events';
import { theAssessmentIsReady } from './assess-the-conversation';
import { THE_ASSESSMENT_KIND } from './the-assessment';
import { theReadIsStillToCome } from './the-read-is-owed';
import { BoardListener } from '../board/board.listener';

/**
 * A READ IS OVER ONCE THE ITEMS IT MOVES HAVE MOVED (the 21 December demo run, F2.3).
 *
 * Tunde said at 8:15 that the ministry had approved the spare parts. His line was on the record at 8:18, and the read counted as over,
 * but the board moved the item to Done only at 8:19:47, after the read had ended. Hajiya Fatima opened the Federal board in between and
 * read "Last updated at 8:15am", "None is done yet" and that the ministry "has not approved" it. The pattern, on every path that ends a
 * read: the board's items are read from the record before the read is said to be ready, the read is "still being read" until then, and
 * the items are read once.
 */
/* The stored column, as the assessment writer keeps it. */
const stored = (x: Record<string, unknown>) => ({ kind: THE_ASSESSMENT_KIND, version: 1, ...x });
const e: AssessmentReadyEvent = { checkInId: 'c-tunde-2', groundId: 'g-federal', participantId: 'p-tunde', sessionNumber: 2, howItEnded: 'still open' };

describe('a read is over once the items it moves have moved', () => {
  it('reads the board\'s items before it stamps the read ready and before anything reads it as ready', async () => {
    const order: string[] = [];
    let column: any = stored({ messages: [{ turnId: 't-approved' }], measure: { modelCalls: 1, msFromCloseToReady: 1, modelFailed: false } });
    const prisma = {
      checkIn: {
        findUnique: async () => ({ sessionReport: column }),
        update: async ({ data }: any) => { order.push('stamped ready'); column = data.sessionReport; },
      },
    };
    const events = new EventEmitter2();
    events.on(GroundworkEvents.RECORD_WRITTEN, async () => {
      /* While the items are being read, the read is still in flight for every page and for Ask. */
      expect(theReadIsStillToCome({ sessionReport: column, turns: [{ id: 't-approved', content: 'The ministry approved the IDEC.' }] })).toBe(true);
      await new Promise((r) => setTimeout(r, 5));
      order.push('items moved');
    });
    events.on(GroundworkEvents.ASSESSMENT_READY, () => { order.push('ready announced'); });
    await theAssessmentIsReady({ events, prisma }, e);
    expect(order).toEqual(['items moved', 'stamped ready', 'ready announced']);
    expect(theReadIsStillToCome({ sessionReport: column, turns: [{ id: 't-approved', content: 'The ministry approved the IDEC.' }] })).toBe(false);
  });

  it('is still being read while the assessment holds the words but is not ready, and is not once it is', () => {
    const turns = [{ id: 't-1', content: 'Done.' }];
    expect(theReadIsStillToCome({ sessionReport: stored({ messages: [{ turnId: 't-1' }], measure: { modelFailed: false } }), turns })).toBe(true);
    expect(theReadIsStillToCome({ sessionReport: stored({ messages: [{ turnId: 't-1' }], measure: { modelFailed: false, readyAt: '2027-01-05T07:19:47Z' } }), turns })).toBe(false);
    /* Words the ready read does not hold are still to come; a check-in nobody spoke in has nothing to read. */
    expect(theReadIsStillToCome({ sessionReport: stored({ messages: [{ turnId: 't-0' }], measure: { modelFailed: false, readyAt: '2027-01-05T07:19:47Z' } }), turns })).toBe(true);
    expect(theReadIsStillToCome({ sessionReport: stored({ messages: [], measure: {} }), turns: [] })).toBe(false);
  });

  it('a read that cannot read the items still ends, and is said ready', async () => {
    const said: string[] = [];
    const events = new EventEmitter2();
    events.on(GroundworkEvents.RECORD_WRITTEN, async () => { throw new Error('the model could not be reached'); });
    events.on(GroundworkEvents.ASSESSMENT_READY, () => { said.push('ready'); });
    await theAssessmentIsReady({ events }, e);
    expect(said).toEqual(['ready']);
  });

  describe('the board reads the items of one read once', () => {
    const prisma: any = new Proxy({}, { get: () => new Proxy({}, { get: (_t, m) => async () => (String(m) === 'findMany' ? [] : null) }) });
    const listener = () => {
      const l = new BoardListener(prisma, { extract: async () => null } as any);
      const keep = jest.spyOn(l as any, 'keepTheRecordsFrom').mockResolvedValue(['item-1']);
      const follow = jest.spyOn(l as any, 'readWhatFollowsFromTheRecords').mockResolvedValue(undefined);
      const read = jest.spyOn(l as any, 'readTheRecordsFrom');
      return { l, read, keep, follow };
    };

    /* The sixth recording: what is read from the items (risks, proof, promises; minutes of model calls) held the read open for half an hour. */
    it('moves only the items before the read is ready, and reads what follows from them once it is, without moving them again', async () => {
      const { l, keep, follow } = listener();
      const one = { ...e };
      await l.onTheRecordWritten(one);
      expect(keep).toHaveBeenCalledTimes(1);
      expect(follow).not.toHaveBeenCalled();
      await l.onCheckInCompleted(one);
      expect(keep).toHaveBeenCalledTimes(1);
      expect(follow).toHaveBeenCalledTimes(1);
      expect(follow.mock.calls[0][1]).toEqual(['item-1']);
    });

    /*
     * AND THE ITEMS' READ GOES AHEAD OF THE REPORTS (the sixth recording, F5.E5 and F5.E6). Moving the items is part of the read, which an
     * answer waits for, but its model call queued behind the reports' judgements and took 160 seconds; the read of Tunde's "Done." landed
     * thirteen minutes after he said it, and both of Hajiya Fatima's answers waited their full five minutes for it.
     */
    it('reads the items from the record ahead of every report waiting, as the assessment is read', async () => {
      const db: any = new Proxy({
        ground: { findUnique: async () => ({ kindOfWork: null, organizationId: 'o', participants: [{ id: 'p-tunde', user: { firstName: 'Tunde', lastName: 'Adeyemi' } }] }) },
        recordEntry: { findMany: async () => [{ id: 'l-done', text: 'The ministry has replied on the packaging machinery.', participantId: 'p-tunde', createdAt: new Date('2027-01-11T07:21:43Z') }] },
      } as any, { get: (t, k) => t[k] ?? new Proxy({}, { get: (_t, m) => async () => (String(m) === 'findMany' ? [] : null) }) });
      const extract = jest.fn(async () => ({ records: [] }));
      const l = new BoardListener(db, { extract } as any);
      await (l as any).keepTheRecordsFrom(e);
      const itemsRead = extract.mock.calls.find((c: any[]) => c[2]?.name === 'emit_work_records') as any[] | undefined;
      expect(itemsRead).toBeDefined();
      expect(itemsRead![3]).toEqual({ theRecord: true });
    });

    /* The report waits for this (27 December 2026): written beside these reads, it was written again as each of them landed. */
    it('says the check-in is read onto the board once what follows from its items is read, and says so where a read failed', async () => {
      const said: string[] = [];
      const events = new EventEmitter2();
      events.on(GroundworkEvents.READ_ONTO_THE_BOARD, (x: AssessmentReadyEvent) => { said.push(`said of ${x.checkInId}`); });
      const l = new BoardListener(prisma, { extract: async () => null } as any, events);
      const follow = jest.spyOn(l as any, 'readTheRecordsFrom').mockImplementation(async () => { await new Promise((r) => setTimeout(r, 5)); said.push('read'); });
      await l.onCheckInCompleted({ ...e });
      expect(said).toEqual(['read', 'said of c-tunde-2']);
      follow.mockRejectedValue(new Error('the model could not be reached'));
      await l.onCheckInCompleted({ ...e }).catch(() => undefined);
      expect(said).toEqual(['read', 'said of c-tunde-2', 'said of c-tunde-2']);
    });

    it('when only told it is ready, as a caller that never said the record was written', async () => {
      const { l, read } = listener();
      await l.onCheckInCompleted({ ...e });
      expect(read).toHaveBeenCalledTimes(1);
    });
  });
});

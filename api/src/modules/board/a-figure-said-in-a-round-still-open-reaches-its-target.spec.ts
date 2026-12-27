import { BoardListener } from './board.listener';
import { theAnswersStillBeingRead } from '../conversation/the-read-is-owed';
import { theRecordChangedIsToldBy } from '../account/the-record-changed';

/*
 * D-360W (20-day run, day 02, web retest 10, Achieng, check-in aaec04c1). In her second check-in on D2U2 Kitengela yard she said "About 1,150
 * dollars, over the limit because of the two late reefer vessels on Monday night." It was said back and quoted on the board, but "Yard overtime
 * a week" stayed at 0, so the headline, the target and My work all said "Nothing has been reported yet". The record was read for numbers only
 * when a round closed, and Hamid, Musa and Wairimu had not answered. A check-in's lines now reach the targets when they are written.
 */
const SAID = 'About 1,150 dollars, over the limit because of the two late reefer vessels on Monday night. I’ll have the timesheet totals by Friday.';
const OVERTIME = { id: 'o-overtime', name: 'Yard overtime a week', target: 900, count: 0, prevCount: 0, ownerParticipantId: null, suggestedCount: null, suggestedSaid: null };

function theBed(roundClosed: boolean, otherReadsHang = false) {
  const update = jest.fn(async () => ({}));
  const anyTable = () => ({ findMany: jest.fn(async () => []), findFirst: jest.fn(async () => null), findUnique: jest.fn(async () => null), update: jest.fn(async () => ({})), updateMany: jest.fn(async () => ({ count: 0 })), upsert: jest.fn(async () => ({})), create: jest.fn(async () => ({})), count: jest.fn(async () => 0) });
  const tables: Record<string, any> = {
    groundObjective: { ...anyTable(), findMany: jest.fn(async () => [OVERTIME]), update },
    recordEntry: { ...anyTable(), findMany: jest.fn(async (args: any) => ((args?.where?.replacedAt === null && !args?.where?.participant?.partyType) || args?.where?.checkInId ? [{ id: 'r1', createdAt: new Date(), text: SAID, type: 'COMMITMENT', participantId: 'p-achieng', participant: { partyType: 'INITIATOR' }, recallBased: false, standing: 'said' }] : [])) },
    roundCompletion: { ...anyTable(), findFirst: jest.fn(async () => (roundClosed ? { id: 'rc' } : null)) },
  };
  const prisma: any = new Proxy(tables, { get: (t, k: string) => (k in t ? t[k] : typeof k === 'string' && !k.startsWith('$') ? (t[k] = anyTable()) : undefined) });
  const model: any = {
    extract: jest.fn(async (_prompt: string, m: any[], schema: any) => {
      if (String(m?.[0]?.content ?? '').includes('1,150') && schema?.name === 'emit_numbers_the_record_reports') return { numbers: [{ objectiveId: 'o-overtime', count: 1150, said: SAID, restsOn: [SAID] }] };
      /* Every other read (the records, the promises, the risks) as slow as on the bed: it never answers. */
      return otherReadsHang ? new Promise(() => undefined) : null;
    }),
    respond: jest.fn(async () => null),
  };
  return { listener: new BoardListener(prisma, model), update };
}

describe('D-360W: a figure the lead said in a round still open reaches its target', () => {
  it('Achieng’s "About 1,150 dollars" is the overtime count once her check-in’s lines are written, before her people answer', async () => {
    const b = theBed(false);
    await b.listener.onCheckInCompleted({ groundId: 'g-kitengela', checkInId: 'aaec04c1', sessionNumber: 2 } as any);
    expect(b.update).toHaveBeenCalledWith(expect.objectContaining({ where: { id: 'o-overtime' }, data: expect.objectContaining({ count: 1150, suggestedSaid: SAID }) }));
  });

  /*
   * Retest 3 (check-in 423f55f6): the read was right but came last, behind five slow reads one after another. Her "Overtime this week is 640
   * dollars" landed 33 minutes after her check-in, and every page said nothing was reported in between. It no longer waits for them.
   */
  it('lands while the slower reads of the same check-in are still running', async () => {
    const b = theBed(false, true);
    void b.listener.onCheckInCompleted({ groundId: 'g-kitengela', checkInId: '423f55f6', sessionNumber: 2 } as any);
    for (let i = 0; i < 50 && !b.update.mock.calls.length; i++) await new Promise((r) => setImmediate(r));
    expect(b.update).toHaveBeenCalledWith(expect.objectContaining({ where: { id: 'o-overtime' }, data: expect.objectContaining({ count: 1150 }) }));
  });

  /* D-02-R4-01 (retest 4): the report and Today's "What needs you" were written before the figures landed, and said "no newer weekly figure
     was reported in check-ins 4, 5, or 6". A figure that lands says so, and the report is written again from it (reports.listener.ts).
     Changed 24 December (one-source plan, step 3): it says so as the one "the record changed" event, not a "figures landed" event of its own. */
  it('says the record changed once the figures land, so the report is written again from them', async () => {
    const emitAsync = jest.fn(async () => []);
    theRecordChangedIsToldBy({ emitAsync });
    const b = theBed(false, false);
    await b.listener.onCheckInCompleted({ groundId: 'g-kitengela', checkInId: '3f623f49', sessionNumber: 7 } as any);
    /* Changed 27 December (the merge with the full handoff): since one-source's 374fea218 the figures landing say they are derived, so a
       report write already under way is not stopped by them; only a change people made stops one. The report is still written again. */
    expect(emitAsync).toHaveBeenCalledWith('record.changed', { groundId: 'g-kitengela', heard: null, derived: true });
  });

  /*
   * D-08-R11-01 (retest 11, R9-08): Nia's check-in closed the round. Her figures were read, yet her row, both targets and Ask said what she
   * said was "being read" for eighteen minutes, while the records, the round's read and the items ran. Being read is her figures' read, and
   * it ends when they land, whatever else is still running.
   */
  it('in a round her check-in closed, what she said is being read only until her figures land, not while the slower reads run', async () => {
    const b = theBed(true, true);
    const nobody = { checkIn: { findMany: jest.fn(async () => []) }, groundParticipant: { findMany: jest.fn(async () => [{ id: 'p-achieng', nameGiven: 'Achieng Oduya' }]) } };
    void b.listener.onCheckInCompleted({ groundId: 'g-kitengela', checkInId: 'c-closing', participantId: 'p-achieng', sessionNumber: 2 } as any);
    for (let i = 0; i < 50 && !b.update.mock.calls.length; i++) await new Promise((r) => setImmediate(r));
    for (let i = 0; i < 10; i++) await new Promise((r) => setImmediate(r));
    expect(b.update).toHaveBeenCalledWith(expect.objectContaining({ where: { id: 'o-overtime' }, data: expect.objectContaining({ count: 1150 }) }));
    expect(await theAnswersStillBeingRead(nobody, 'g-kitengela')).toEqual([]);
  });
});

import { EVENT_LISTENER_METADATA } from '@nestjs/event-emitter/dist/constants';
import { GroundworkEvents } from '../../common/events';
import { GroundsService } from '../grounds/grounds.service';
import { theProjectBoard } from './release-5-projects';

/*
 * D-12-R10-03 and D-12-R11-03 (20-day run, retest 11). S3-12, four kiosks handed over to the community water committees, was read as "a
 * government programme" from its first words and kept that board: "No county is on record", and its items, read for counties, had no stage, so
 * Chemka 1 and 3, inspected and passed, read "The activity is Inspections are done ... Due on 25 January". The read of its board scores every
 * board against what the record holds, and now runs each time a check-in's lines land; on the project board each milestone keeps the name it
 * was said with ("Chemka 2", never "chemka 2"), and finished work says it is finished, with no day it is due.
 */
describe('a board is read again as its record grows (D-12-R10-03)', () => {
  /* Changed in fix round 30 (DJ): the read ran when a check-in's lines landed; it now runs whenever the record moves, by any lane, from the
     one follower of the record-changed event, so S3-10's board (D-10-R26-01) is read again too. */
  it('the read of the board runs when the targets land, and whenever the record moves, from the one follower of the record-changed event', async () => {
    const on = (Reflect.getMetadata(EVENT_LISTENER_METADATA, GroundsService.prototype.aKindOnceTheTargetsLand) ?? []).map((x: any) => x.event);
    expect(on).toEqual([GroundworkEvents.SETUP_READ]);
    jest.resetModules();
    const doors: any[] = [];
    jest.doMock('./the-risk-writer', () => ({ ...jest.requireActual('./the-risk-writer'), afterTheRecordChanged: async (d: any) => { doors.push(d); return null; } }));
    const { ReportsListener } = await import('../reports/reports.listener');
    const listener: any = Object.create(ReportsListener.prototype);
    const readTheKindOfWork = jest.fn(async () => undefined);
    Object.assign(listener, { prisma: {}, grounds: { readTheKindOfWork }, reports: { writeTheStoryAgain: jest.fn(async () => undefined) }, weekly: null, storyUnderWay: new Map(), logger: { warn: jest.fn() } });
    await listener.onTheRecordChanged({ groundId: 'g-s3-10' });
    await doors[0].story('g-s3-10');
    await new Promise((r) => setImmediate(r));
    expect(readTheKindOfWork).toHaveBeenCalledWith('g-s3-10');
    jest.dontMock('./the-risk-writer');
  });
});

describe('Lilian reads the kiosks as they were named, and the finished ones as finished (D-12-R11-03)', () => {
  const kiosks = [
    { id: 'k1', kind: 'milestone', name: 'Chemka 1', stage: 'Delivered', due: '2027-01-25', fields: {} },
    { id: 'k2', kind: 'milestone', name: 'Chemka 2', stage: 'At risk', due: '2027-01-25', fields: {} },
    { id: 'k4', kind: 'milestone', name: 'Chemka 4', stage: 'Planned', due: '2027-01-25', fields: {} },
  ];
  it('each kiosk keeps its capital, and Chemka 1 says it is delivered with no day it is due', () => {
    const plan = theProjectBoard(kiosks, '2027-01-16').plan.map((r) => `${r.title}. ${r.says}`);
    console.log(`WHAT LILIAN READS ON THE PLAN\n${plan.join('\n')}`);
    expect(plan).toEqual([
      'Milestone 1, Chemka 1. It is delivered.',
      'Milestone 2, Chemka 2. Due 25 January. It is at risk.',
      'Milestone 3, Chemka 4. Due 25 January.',
    ]);
  });
});

/* D-12-R16-02 (retest 16): Money in and out said "Kiosk float. No amount is on record for it yet." beside What needs you's 45,000 shillings.
   The section read money in and out by month, which nothing on S3-12 gives; the amount is what the record kept on the item (fix plan 16, V1). */
describe('the kiosk float says the amount the record holds (D-12-R16-02)', () => {
  const AMOUNT = 'Mercy Jeptoo reported on 17 January 2027 that the committee treasurer wants the kiosk float to be 45,000 shillings instead of 40,000 shillings so the committee can keep a spare meter in stock.';
  it('Lilian reads the 45,000 shillings, never that no amount is on record', () => {
    const months = theProjectBoard([{ id: 'm1', kind: 'money', name: 'kiosk float', stage: null, fields: { Amount: AMOUNT } }], '2027-01-17').money.months;
    console.log(`WHAT LILIAN READS UNDER MONEY IN AND OUT\n${months.map((m) => `${m.month}. ${m.says}`).join('\n')}`);
    expect(months).toEqual([{ month: 'Kiosk float', says: AMOUNT, tightest: false }]);
  });
  it('a money item with nothing said of its amount still says so', () => {
    expect(theProjectBoard([{ id: 'm2', kind: 'money', name: 'kiosk float', stage: null, fields: {} }], '2027-01-17').money.months[0].says).toBe('No amount is on record for it yet.');
  });
});

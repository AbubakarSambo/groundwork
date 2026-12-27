import { theAccountOf } from '../account/the-account';
import { theItemSaid } from '../account/the-facts-said';
import { aPeriodMadeSafe, theDayTheWorkIsReadAsOf } from './the-report-on-request';

/**
 * A REPORT FOR A PERIOD BEFORE THE RECORD BEGAN READS ITS WORK AS THE RECORD FIRST STOOD (recording 14, F4.E6). Halden Abuja's record began on
 * 7 January 2027. Hajiya Fatima's October to December report read each check-in's work as of 31 December, when nothing was on record yet, so
 * it had no list of the work, and left out Ngozi's Customs and Excise Tariff Bill, on her watchlist and at second reading. The work is read
 * as it stood at the end of the day the record began; what came after that day (the boiler parts application, sent on 8 January) stays out.
 */
const QUARTER = aPeriodMadeSafe({ said: 'October to December 2026', from: '2026-10-01', to: '2026-12-31' })!;
const BEGAN = new Date('2027-01-07T07:30:00Z');
const NOW = new Date('2027-01-08T07:23:23Z');
const BILL = { id: 'w-customs', kind: 'office item', name: 'Customs and Excise Tariff (Amendment) Bill 2026', stage: 'In progress', ownerParticipantId: 'p-ngozi', dueAt: null, fields: { _stages: [{ stage: 'In progress', on: '2027-01-07T08:35:16Z', by: 'check-in' }] }, createdAt: new Date('2027-01-07T08:35:16Z'), sourceEntryId: null };
const BOILER = { id: 'w-boiler', kind: 'office item', name: 'IDEC application for the boiler parts', stage: 'Waiting on someone else', ownerParticipantId: 'p-ngozi', dueAt: null, fields: {}, createdAt: new Date('2027-01-08T07:16:13Z'), sourceEntryId: null };

function theCheckIn() {
  return {
    ground: { findUnique: jest.fn(async () => ({ id: 'g-na', label: 'National Assembly', organizationId: 'o-halden', initiatorId: 'u-fatima', brief: null, whoSeesTargets: 'EVERYONE',
      participants: [{ id: 'p-fatima', userId: 'u-fatima', nameGiven: null, leftAt: null, managingOnly: false, user: { firstName: 'Fatima' } }, { id: 'p-ngozi', userId: 'u-ngozi', nameGiven: null, leftAt: null, managingOnly: false, user: { firstName: 'Ngozi' } }] })) },
    organization: { findUnique: jest.fn(async () => ({ timeZone: 'Africa/Lagos', createdAt: BEGAN })) },
    platformSetting: { findUnique: jest.fn(async () => null) },
    workItem: { findMany: jest.fn(async () => [BILL, BOILER]) },
    recordEntry: { findMany: jest.fn(async () => []) },
    itemEvidence: { findMany: jest.fn(async () => []) },
  } as any;
}

describe('a report for a period before the record began reads its work (recording 14, F4.E6)', () => {
  it('reads the work at the end of the day the record began, never after today', () => {
    expect(theDayTheWorkIsReadAsOf(QUARTER, BEGAN, NOW)).toEqual(new Date('2027-01-07T23:59:59.999Z'));
    /* A period the record covers is read at its end, as before. */
    expect(theDayTheWorkIsReadAsOf(QUARTER, new Date('2026-09-01T09:00:00Z'), NOW)).toEqual(new Date('2026-12-31T23:59:59.999Z'));
    expect(theDayTheWorkIsReadAsOf(null, BEGAN, NOW)).toBeNull();
  });

  it('so the October to December report lists the Customs bill, and not the boiler parts sent on 8 January', async () => {
    const asOf = theDayTheWorkIsReadAsOf(QUARTER, BEGAN, NOW)!;
    const account = await theAccountOf(theCheckIn(), 'g-na', NOW, { asOf });
    const work = account.items.map((i) => theItemSaid(i, account, () => 'Ngozi Eze').join(' '));
    expect(work).toHaveLength(1);
    expect(work[0]).toMatch(/^Customs and Excise Tariff \(Amendment\) Bill 2026 /);
    /* As it was read before: nothing at all. */
    const before = await theAccountOf(theCheckIn(), 'g-na', NOW, { asOf: new Date('2026-12-31T23:59:59.999Z') });
    expect(before.items).toHaveLength(0);
  });
});

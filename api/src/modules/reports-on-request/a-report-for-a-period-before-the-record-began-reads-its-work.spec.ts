import { theAccountOf } from '../account/the-account';
import { theItemSaid } from '../account/the-facts-said';
import { aPeriodMadeSafe, theDayDueDaysAreSaidAgainst } from './the-report-on-request';

/**
 * A REPORT FOR A PERIOD BEFORE THE RECORD BEGAN READS ITS WORK (recording 14, F4.E6; recording 24, F2.1A and F2.8). Halden Abuja's record
 * began on 7 January 2027. Hajiya Fatima's October to December report read each check-in's work as of 31 December, when nothing was on record
 * yet, so it had no list of the work. It was then read as of the day the record began, which left out what was filed on record after that day
 * about October ("with nothing filed yet"), and judged a reply due on 5 January as missed. Now the report reads everything on record by the
 * day it is written, and says each due day against the end of the period it is about.
 */
const QUARTER = aPeriodMadeSafe({ said: 'October to December 2026', from: '2026-10-01', to: '2026-12-31' })!;
const BEGAN = new Date('2027-01-07T07:30:00Z');
const NOW = new Date('2027-01-08T07:23:23Z');
const BILL = { id: 'w-customs', kind: 'office item', name: 'Customs and Excise Tariff (Amendment) Bill 2026', stage: 'In progress', ownerParticipantId: 'p-ngozi', dueAt: null, fields: { _stages: [{ stage: 'In progress', on: '2027-01-07T08:35:16Z', by: 'check-in' }] }, createdAt: new Date('2027-01-07T08:35:16Z'), sourceEntryId: null };
const PACKAGING = { id: 'w-packaging', kind: 'office item', name: 'IDEC application for the packaging machinery', stage: 'Waiting on someone else', ownerParticipantId: 'p-tunde', dueAt: new Date('2027-01-05T12:00:00Z'), fields: {}, createdAt: new Date('2027-01-08T07:16:13Z'), sourceEntryId: null };

function theCheckIn() {
  return {
    ground: { findUnique: jest.fn(async () => ({ id: 'g-na', label: 'National Assembly', organizationId: 'o-halden', initiatorId: 'u-fatima', brief: null, whoSeesTargets: 'EVERYONE',
      participants: [{ id: 'p-fatima', userId: 'u-fatima', nameGiven: null, leftAt: null, managingOnly: false, user: { firstName: 'Fatima' } }, { id: 'p-ngozi', userId: 'u-ngozi', nameGiven: null, leftAt: null, managingOnly: false, user: { firstName: 'Ngozi' } }] })) },
    organization: { findUnique: jest.fn(async () => ({ timeZone: 'Africa/Lagos', createdAt: BEGAN })) },
    platformSetting: { findUnique: jest.fn(async () => null) },
    workItem: { findMany: jest.fn(async () => [BILL, PACKAGING]) },
    recordEntry: { findMany: jest.fn(async () => []) },
    itemEvidence: { findMany: jest.fn(async () => []) },
  } as any;
}

describe('a report for a period before the record began reads its work (recording 14, F4.E6; recording 24, F2.1A and F2.8)', () => {
  it('says due days against the end of the period, never after today', () => {
    expect(theDayDueDaysAreSaidAgainst(QUARTER, NOW)).toEqual(new Date('2026-12-31T23:59:59.999Z'));
    expect(theDayDueDaysAreSaidAgainst(aPeriodMadeSafe({ said: 'January 2027', from: '2027-01-01', to: '2027-01-31' })!, NOW)).toEqual(NOW);
    expect(theDayDueDaysAreSaidAgainst(null, NOW)).toBeNull();
  });

  it('so the October to December report lists everything on record, and a reply due on 5 January is still to come', async () => {
    const account = await theAccountOf(theCheckIn(), 'g-na', NOW, { dueSaidAsOf: theDayDueDaysAreSaidAgainst(QUARTER, NOW) });
    const work = account.items.map((i) => theItemSaid(i, account, () => 'Ngozi Eze').join(' '));
    expect(work).toHaveLength(2);
    expect(work[0]).toMatch(/^Customs and Excise Tariff \(Amendment\) Bill 2026 /);
    expect(work[1]).toMatch(/IDEC application for the packaging machinery is due on Tuesday 5 January/);
    expect(work.join(' ')).not.toMatch(/which has passed/);
    /* Read on the day it is written, the same reply has passed. */
    const today = await theAccountOf(theCheckIn(), 'g-na', NOW);
    expect(today.items.map((i) => i.dueSaid).join(' ')).toMatch(/was due on Tuesday 5 January, which has passed/);
  });
});

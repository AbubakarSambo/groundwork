import { whatHappensWhenThisPersonJoins, whatHappensWhenYouJoin } from './named-when-an-admin-approved';
import { theScheduleOfACheckIn } from './when-it-asks';

/**
 * 20-DAY RUN, DAY 02, RETEST 3 (D-246M). Harriet's D2T Field plan mail said "every Tuesday, from 8am, until 31 March" with no first day, and
 * "When you join, you go straight in and can check in at once", while its first check-in opens on Tuesday 19 January. Here what Harriet
 * reads is printed, from rows like the bed's: no start was typed, the first check-in row opens on 19 January.
 */
const NOW = new Date('2027-01-13T12:00:00Z');
beforeAll(() => { jest.useFakeTimers({ now: NOW, doNotFake: ['nextTick', 'setImmediate', 'setTimeout', 'setInterval', 'queueMicrotask'] }); });
afterAll(() => { jest.useRealTimers(); });

function aBed(firstOpens: Date | null): any {
  return {
    groundParticipant: { findUnique: jest.fn(async () => ({ email: 'harriet.achan@mwangaza.test', createdAt: NOW, addedByUserId: 'u-patrick', groundId: 'g-field', user: null, ground: { organizationId: 'org-m', initiatorId: 'u-patrick', approvedById: 'u-rose', approvedAt: NOW, startsAt: null, organization: { name: 'Mwangaza' } } })) },
    ground: { findUnique: jest.fn(async () => ({ organizationId: 'org-m', cadence: 'WEEKLY', cadenceAnchorDay: 2, cadenceDays: null, workingDays: null, label: 'D2T Field plan', createdAt: NOW, startsAt: null, endsAt: new Date('2027-03-31T00:00:00Z'), timelineDays: 77, runsUntilEnded: false, initiator: { firstName: 'Patrick' } })) },
    checkIn: { findFirst: jest.fn(async () => (firstOpens ? { availableFrom: firstOpens } : null)) },
    organization: { findUnique: jest.fn(async () => ({ id: 'org-m', timeZone: 'Africa/Kampala' })) },
    organizationMembership: { findUnique: jest.fn(async () => ({ id: 'm1', role: 'ADMIN' })) },
    user: { findUnique: jest.fn(async () => ({ id: 'u-patrick', organizationId: 'org-m', role: 'ADMIN' })), findFirst: jest.fn(async () => null) },
    person: { findFirst: jest.fn(async () => null) },
  };
}

describe('an invitation says the day it first asks', () => {
  it('Harriet reads that her first check-in opens on Tuesday 19 January, never "at once"', async () => {
    const bed = aBed(new Date('2027-01-19T05:00:00Z'));
    const joining = await whatHappensWhenThisPersonJoins(bed, 'p-harriet');
    const schedule = await theScheduleOfACheckIn(bed, 'g-field');
    console.log(`HARRIET READS\n${schedule}\n${joining}`);
    expect(joining).not.toMatch(/at once/);
    expect(joining).toMatch(/your first check-in opens on Tuesday 19 January\.$/);
    expect(schedule).toMatch(/starting on Tuesday 19 January/);
  });

  it('a check-in open now still says "at once"', async () => {
    const joining = await whatHappensWhenThisPersonJoins(aBed(new Date('2027-01-13T05:00:00Z')), 'p-harriet');
    expect(joining).toMatch(/can check in at once\.$/);
  });

  it('each sentence is whole', () => {
    expect(whatHappensWhenYouJoin(false, 'Mwangaza', 'Tuesday 19 January')).toBe('When you join, you go straight in, and your first check-in opens on Tuesday 19 January.');
    expect(whatHappensWhenYouJoin('a week', 'Mwangaza', 'Tuesday 19 January')).toBe('When you join, your first check-in opens on Tuesday 19 January. An admin at Mwangaza has to add you to Mwangaza within a week, and the board and the reports open once they do.');
    /* D-02-R15-04: who adds them, by name, where the door knows the admin it asks. */
    expect(whatHappensWhenYouJoin('a week', 'Baraka Logistics Group', null, 'Joseph Mwangi')).toBe('When you join, you can check in at once. Joseph Mwangi, an admin at Baraka Logistics Group, has to add you to Baraka Logistics Group within a week, and the board and the reports open once they do.');
  });
});

/* D-02-R15-04 (retest 15): Otieno, of Baraka Logistics Group, was added by Achieng, who is not an admin. His invite page said "An admin at
   Baraka Logistics Group has a week to let you in", and went on saying it after he had checked in. Read through the door's one reader. */
describe('who adds somebody a lead added, and nothing once they have checked in', () => {
  function otieno(answered: boolean): any {
    const bed = aBed(new Date('2027-01-13T05:00:00Z'));
    return {
      ...bed,
      groundParticipant: { findUnique: jest.fn(async () => ({ email: 'otieno@baraka.test', createdAt: NOW, addedByUserId: 'u-achieng', groundId: 'g-field', user: null, ground: { organizationId: 'org-m', initiatorId: 'u-achieng', approvedById: null, approvedAt: null, startsAt: null, organization: { name: 'Baraka Logistics Group' } } })) },
      user: { findUnique: jest.fn(async () => ({ id: 'u-otieno', organizationId: 'org-m' })), findMany: jest.fn(async () => [{ id: 'u-joseph', email: 'j@baraka.test', firstName: 'Joseph', lastName: 'Mwangi' }]), findFirst: jest.fn(async () => null) },
      organization: { findUnique: jest.fn(async () => ({ id: 'org-m', timeZone: 'Africa/Nairobi', ownerUserId: 'u-joseph' })) },
      organizationMembership: { findUnique: jest.fn(async () => ({ heldForASeat: true })), findMany: jest.fn(async () => [{ userId: 'u-otieno', user: { email: 'otieno@baraka.test' } }]) },
      membershipRequest: { findFirst: jest.fn(async () => ({ id: 'r1' })), findMany: jest.fn(async () => [{ userId: 'u-otieno', status: 'PENDING', decidedByUserId: null, decidedAt: null, createdAt: NOW }]) },
      checkIn: { ...bed.checkIn, findMany: jest.fn(async () => (answered ? [{ participantId: 'p-otieno', isSetup: false, turns: [{ id: 't1' }] }] : [])) },
    };
  }
  it('before he checks in, he reads who adds him, by name', async () => {
    expect(await whatHappensWhenThisPersonJoins(otieno(false), 'p-otieno')).toBe('When you join, you can check in at once. Joseph Mwangi, an admin at Baraka Logistics Group, has to add you to Baraka Logistics Group within a week, and the board and the reports open once they do.');
  });
  it('once he has checked in, nothing says he waits', async () => {
    const said = await whatHappensWhenThisPersonJoins(otieno(true), 'p-otieno');
    expect(said).not.toMatch(/admin|week|wait/);
  });
});

import { theAccountOf } from '../account/the-account';
import { theFactSaid } from '../account/the-facts-said';

/**
 * A WEEKLY CHECK-IN IS NOT "DAYS RUNNING" (browser test, 20 October 2026). Achieng Otieno, a borrower in Pesa Ndogo Lenders (test),
 * checks in each Monday and has answered on time five Mondays running. Her own report read "You checked in on time yesterday, 5 days
 * running", which is not true.
 *
 * CHANGED 24 DECEMBER (one-source plan, step 4, part 3): the count is the account's (people[].checkIns), said by the one renderer, and it
 * counts check-ins, never days or weeks, so a weekly and a daily check-in read alike and neither can say a unit that is not true.
 */
const session = (n: number, day: string, answeredAt: string) => ({ id: `c${n}`, participantId: 'p-achieng', sessionNumber: n, status: 'COMPLETED', availableFrom: new Date(`${day}T06:00:00Z`), createdAt: new Date(`${day}T06:00:00Z`), completedAt: new Date(`${day}T${answeredAt}Z`), turns: [{ id: `t${n}` }] });
const MONDAYS = ['2026-09-21', '2026-09-28', '2026-10-05', '2026-10-12', '2026-10-19'].map((d, i) => session(i + 1, d, '07:00:00'));
const WEEKDAYS = ['2026-10-13', '2026-10-14', '2026-10-15', '2026-10-16', '2026-10-19'].map((d, i) => session(i + 1, d, '07:00:00'));
const TUESDAY = new Date('2026-10-20T06:00:00Z');
const aGround = (checkIns: any[]) => {
  const ground = { id: 'g-pesa', initiatorId: 'u-lender', participants: [{ id: 'p-achieng', userId: 'u-achieng', partyType: 'PARTICIPANT' }], checkIns };
  return { ground: { findUnique: async () => ground, findFirst: async () => ground }, checkIn: { findMany: async () => checkIns } } as any;
};
const whatAchiengReads = async (checkIns: any[]) => theFactSaid({ fact: 'onTime', ref: 'p-achieng' }, await theAccountOf(aGround(checkIns), 'g-pesa', TUESDAY), new Map([['p-achieng', 'you']]));

describe('how many times on time, in check-ins, whatever the check-in runs in', () => {
  it('Achieng, five Mondays on time, reads check-ins, never days', async () => {
    const said = await whatAchiengReads(MONDAYS);
    expect(said).toBe('answered 5 of 5 check-ins, 5 of them on time, the last 5 in a row');
    expect(said).not.toMatch(/\bdays?\b/);
  });
  it('a daily check-in, over a weekend, reads the same way', async () => {
    expect(await whatAchiengReads(WEEKDAYS)).toBe('answered 5 of 5 check-ins, 5 of them on time, the last 5 in a row');
  });
  it('sessions with no steady gap read as check-ins in a row too', async () => {
    const odd = ['2026-09-01', '2026-09-20', '2026-10-19'].map((d, i) => session(i + 1, d, '07:00:00'));
    expect(await whatAchiengReads(odd)).toBe('answered 3 of 3 check-ins, 3 of them on time, the last 3 in a row');
  });
});

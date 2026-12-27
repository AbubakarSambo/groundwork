import { whereTheTrialStands, whatCoversThem, theFreeEnd, type TheGrace } from '../../common/subscription';
import { theGraceSettingFrom, theGraceInForce } from './the-trial-grace';

/** Hafsah, 11 December 2026: "now until 1st of Feb is free for everyone", and nobody is nudged to pay before then. */
const FEB_1 = new Date('2027-02-01T23:59:59+03:00');
const grace = (everyoneFreeUntil: Date | null): TheGrace => ({ weeks: 4, notBefore: null, payingIsPossible: true, everyoneFreeUntil });
const org = (freeUntil: string) => ({ subscriptionPlan: null, subscriptionStatus: null, freeUntil: new Date(freeUntil), freePlan: 'SMALL_TEAM', freeTrialStartedAt: new Date('2026-12-01'), freeMonthOfReleaseAt: null });

describe('free for everyone until 1 February', () => {
  it('a free month that already ended is free again, and its four weeks start on 1 February', () => {
    const ended = org('2026-12-05');
    const now = new Date('2026-12-20T10:00:00Z');
    expect(whereTheTrialStands(ended, grace(FEB_1), now).stands).toBe('in its trial');
    expect(whatCoversThem(ended, now, grace(FEB_1))).toMatchObject({ covers: 'on the house', until: FEB_1 });
    const after = whereTheTrialStands(ended, grace(FEB_1), new Date('2027-02-10T10:00:00Z'));
    expect(after).toMatchObject({ stands: 'after its trial', trialEnded: FEB_1 });
    expect(after.pausesAt!.getTime()).toBe(FEB_1.getTime() + 28 * 86_400_000);
  });

  it('a free month that runs past 1 February keeps its own end', () => {
    expect(theFreeEnd(org('2027-02-20'), grace(FEB_1))!.toISOString().slice(0, 10)).toBe('2027-02-20');
  });

  it('without the day set, nothing changes', () => {
    const ended = org('2026-12-05');
    expect(whereTheTrialStands(ended, grace(null), new Date('2026-12-20T10:00:00Z')).stands).toBe('after its trial');
  });

  it('a paying organisation is untouched', () => {
    const paying = { ...org('2026-12-05'), subscriptionPlan: 'SMALL_TEAM', subscriptionStatus: 'active' };
    expect(whereTheTrialStands(paying, grace(FEB_1), new Date('2026-12-20')).stands).toBe('a customer');
  });

  it('is one setting, read as the end of that day in Nairobi', async () => {
    expect(theGraceSettingFrom({ everyoneFreeUntil: '2027-02-01' }).everyoneFreeUntil).toBe('2027-02-01');
    expect(theGraceSettingFrom({ everyoneFreeUntil: 'soon' }).everyoneFreeUntil).toBeUndefined();
    const prisma = { platformSetting: { findUnique: async ({ where }: any) => (where.key === 'pricing.freeTrial' ? { value: { on: true } } : { value: { everyoneFreeUntil: '2027-02-01' } }) } };
    expect((await theGraceInForce(prisma))!.everyoneFreeUntil).toEqual(FEB_1);
  });
});

import { cannotOpen, mayOpen, theAdminsToAsk } from '../grounds/who-may-open-a-check-in';
import { aDecisionDone, aLeaveRequest } from '../suites/a-request-in-words';

/**
 * WHAT ASK SAYS ABOUT WHOM TO ASK AND WHEN SOMEBODY IS TOLD (fix round 30, DH).
 * - Omari was told to "ask an admin" to open check-ins, and Mercy to "ask one of your admins": the admins are named (D-19-03, D-16-09).
 * - Clare read "I have let Daniel know" while the message to him was held for quiet hours (D-13-R30-01).
 */
describe('Ask names whom to ask, and says when a held message goes', () => {
  it('names the admins to ask, and keeps "an admin" where none is named', async () => {
    const prisma = { organizationMembership: { findMany: async () => [{ user: { firstName: 'Zuri' } }, { user: { firstName: 'Amani' } }] } };
    const admins = await theAdminsToAsk(prisma, 'o1');
    expect(admins).toBe('Zuri or Amani');
    expect(mayOpen({ role: 'MEMBER' }, { whoMayOpen: 'NAMED_LEADS', needsApproval: true }, admins))
      .toEqual({ may: false, because: 'Opening a check-in here is limited to people your admin has named. You can still take part in any check-in somebody adds you to. Ask Zuri or Amani if you should be able to open them.' });
    expect(cannotOpen()).toContain('Ask an admin if you should be able to open them.');
  });

  it('says the person is told in the morning when the message to them is held, and told now when it went', () => {
    const r = aLeaveRequest('l1', 'u-daniel', 'Daniel', '2027-09-16', '2027-09-17');
    expect(aDecisionDone(r, 'approved', null, 'at 7am in the morning')).toMatch(/is approved now\. I will let Daniel know at 7am in the morning\.$/);
    expect(aDecisionDone(r, 'approved', null, null)).toMatch(/is approved now\. I have let Daniel know\.$/);
  });
});

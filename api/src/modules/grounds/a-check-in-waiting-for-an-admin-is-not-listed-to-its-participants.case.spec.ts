import { groundsAViewerMayList, whatTheyMayRead } from './who-may-read-this-check-in';

/** B-126: Pia's list offered 'Hiring plan for next quarter', waiting for an admin to accept it, and opening it said 'That check-in could not be found, so go back to your check-ins and open it from the list.'. */
describe('what a member is offered in the list', () => {
  const where: any = groundsAViewerMayList('u-pia', { role: 'MEMBER', organizationId: 'o' } as any, 'o');
  it('leaves out a check-in still waiting for an admin, even where she is on its roster', () => {
    expect(where.OR).toContainEqual({ participants: { some: { userId: 'u-pia' } }, status: { notIn: ['AWAITING_APPROVAL', 'AWAITING_LEAD'] } });
    expect(where.OR).not.toContainEqual({ participants: { some: { userId: 'u-pia' } } });
  });
  it('leaves out a check-in still waiting for the person who will run it to confirm it (D-203)', () => {
    expect(whatTheyMayRead('u-aisha', { role: 'MEMBER', organizationId: 'o' } as any, { organizationId: 'o', initiatorId: 'u-brian', createdByUserId: 'u-wanjiru', status: 'AWAITING_LEAD', participants: [{ userId: 'u-aisha' }] } as any)).toBeNull();
    expect(whatTheyMayRead('u-brian', { role: 'MEMBER', organizationId: 'o' } as any, { organizationId: 'o', initiatorId: 'u-brian', createdByUserId: 'u-wanjiru', status: 'AWAITING_LEAD', participants: [{ userId: 'u-aisha' }] } as any)).toBe('lead');
    expect(whatTheyMayRead('u-aisha', { role: 'MEMBER', organizationId: 'o' } as any, { organizationId: 'o', initiatorId: 'u-brian', status: 'OPEN', participants: [{ userId: 'u-aisha' }] } as any)).toBe('own');
  });
  it('still offers what she set up or runs, so she can see it is waiting', () => {
    expect(where.OR).toContainEqual({ createdByUserId: 'u-pia' });
    expect(where.OR).toContainEqual({ initiatorId: 'u-pia' });
  });
});

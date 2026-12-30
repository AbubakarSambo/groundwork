import { aDelegateGranted, aDelegateSaidBack, whatSomebodyActingForYouMayDo } from './a-delegate-acts-for-a-principal';
import { approveTheDraft } from '../year-end/the-year-end-versions';

/**
 * D-038 (20-day run, day 01): SOMEBODY WHO ACTS FOR HER MAY PREPARE AND REVISE, NEVER APPROVE, AND SHE IS TOLD SO.
 *
 * Grace: "My assistant Wanjiku Mutua ... can draft and revise, but only I approve." Then "Can Wanjiku approve the final report for me?" read
 * "Groundwork only says Wanjiku Mutua can act for you and does not say it blocks Wanjiku Mutua from approving." The manual (01.09): a delegate
 * cannot approve, or receive the final unless she names them. Checked as Grace reads it when the grant is said back and done, and in the
 * rule that refuses Wanjiku's approval.
 */
const RULE = 'Wanjiku Mutua can prepare and change things for you, but cannot approve anything for you, because only your own word approves. Wanjiku Mutua receives the final version of your year-end report only if you name Wanjiku Mutua to receive it.';

describe('what Grace reads when she lets Wanjiku act for her', () => {
  it('the rule is said back before her yes, and again when it is done', () => {
    expect(whatSomebodyActingForYouMayDo('Wanjiku Mutua')).toBe(RULE);
    expect(aDelegateSaidBack('Wanjiku Mutua', 'Grace')).toContain(RULE);
    expect(aDelegateGranted('Wanjiku Mutua')).toBe(`Done. Wanjiku Mutua can now act for you. ${RULE} To end it, tell me that Wanjiku Mutua can no longer act for you.`);
  });
});

describe('Wanjiku approving the year-end report for Grace', () => {
  it('is refused, nothing is marked approved, and the draft is never read', async () => {
    const prisma: any = { yearEndDraft: { findFirst: jest.fn(async () => { throw new Error('read'); }), findMany: jest.fn(async () => []) } };
    const r = await approveTheDraft(prisma, { organizationId: 'o1', principalUserId: 'u-grace', by: { userId: 'u-wanjiku', isPrincipal: false } as any, firstName: 'Grace', now: new Date('2027-01-11T09:00:00Z') });
    expect(r).toEqual({ said: 'Only Grace can approve this. I have not marked anything as approved, and I have told nobody it is.', approved: null });
    expect(prisma.yearEndDraft.findFirst).not.toHaveBeenCalled();
  });
});

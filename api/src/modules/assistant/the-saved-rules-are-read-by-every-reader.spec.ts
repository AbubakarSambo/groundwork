import { AssistantService } from './assistant.service';
import { howSpendingWorksHere } from '../suites/the-spend-requests-read-elsewhere';
import { ReviewsService } from '../suites/the-reviews.service';

/**
 * 20-day retest 5, D-15-R5-01. Lydia (a lead), Kofi and Gloria (members) and Collins asked how a switched-on part works ("When does my week
 * lock?", "Which kinds of spending need a receipt here, and who approves mine?", "How often are reviews done here, and who writes mine?") and
 * read "Your organisation has not written anything down about that here." Zuri, an admin, asking the same read the rules. The gate was the
 * set-up read of the rules, which only an admin or the duty holder may make. Every reader is now answered from what they may read, and the
 * rules each suite serves to everyone are among it. Read as a member, a lead and an admin.
 */
const ORG = 'org-outside';
const roles: Record<string, string> = { 'u-kofi': 'MEMBER', 'u-lydia': 'LEAD', 'u-zuri': 'ADMIN', 'u-guest': 'GUEST' };
const first: Record<string, string> = { 'u-kofi': 'Kofi', 'u-lydia': 'Lydia', 'u-zuri': 'Zuri', 'u-felix': 'Felix' };

describe('How a switched-on part works is answered for every reader, not only an admin (D-15-R5-01)', () => {
  it.each(['u-kofi', 'u-lydia', 'u-zuri'])('with nothing on the Desk, %s is answered from what they may read, never told nothing is written down', async (userId) => {
    const service: any = Object.create(AssistantService.prototype);
    service.knowledge = { retrieve: jest.fn(async () => ({ cards: [], truncated: false })) };
    service.keptThatMatches = jest.fn(async () => []);
    /* The set-up read refuses anybody who is not an admin: it is no longer asked. */
    service.theRulesAsSaved = jest.fn(async () => (roles[userId] === 'ADMIN' ? [{ fileName: 'x', content: 'y' }] : []));
    service.aQuestionAnsweredFromTheDocuments = jest.fn(async () => ({ lane: 'answer_from_documents', composedBy: 'model', blocks: [{ type: 'text', body: 'Your week locks on Monday, and Zuri can reopen it.' }] }));
    const r = await service.howWeWork(ORG, userId, 'week lock', userId, 'When does my week lock, and who can open it again if I forget something?');
    expect(r.blocks[0].body).toBe('Your week locks on Monday, and Zuri can reopen it.');
    expect(r.blocks[0].body).not.toMatch(/not written anything down/);
  });

  const prisma: any = {
    organizationSuite: {
      findUnique: async ({ where }: any) => {
        const suite = where.organizationId_suite.suite;
        if (suite === 'spend') return { isOn: true, answers: { currency: 'KES' } };
        if (suite === 'spendRules') return { answers: { categories: [{ name: 'Travel', evidence: 'receipt' }, { name: 'Office' }] } };
        if (suite === 'duties') return { answers: { finance: 'u-felix' } };
        if (suite === 'reviews') return { isOn: true, answers: { every: 'Every 6 months', writer: 'Their manager' } };
        return null;
      },
    },
    organizationMembership: { findUnique: async ({ where }: any) => (roles[where.userId_organizationId.userId] ? { role: roles[where.userId_organizationId.userId] } : null) },
    person: { findMany: async () => Object.keys(first).map((u) => ({ externalId: `p-${u}`, linkedUserId: u, email: null, department: null, managerExternalId: null })) },
    user: { findMany: async ({ where }: any) => (where.id?.in ?? []).map((id: string) => ({ id, firstName: first[id] ?? null, lastName: null })) },
  };

  it.each(['u-kofi', 'u-lydia', 'u-zuri'])('%s reads which spending needs a receipt and who checks it, as the spending rules say it', async (userId) => {
    const said = await howSpendingWorksHere(prisma, { organizationId: ORG, userId });
    expect(said).toContain('Spending on Travel needs a receipt.');
    expect(said).toContain('Once it is approved, Felix in finance checks it, notes the receipt or quote, and records it paid.');
  });

  it.each(['u-kofi', 'u-lydia', 'u-zuri'])('%s reads how often reviews are done and who writes them', async (userId) => {
    expect(await new ReviewsService(prisma).howReviewsWorkHere({ organizationId: ORG, userId } as any)).toBe(
      'Each person is reviewed every 6 months. The person’s manager writes each review with them. If the person has no manager in Groundwork, an admin writes it instead.',
    );
  });

  it('a guest from outside the organisation reads neither', async () => {
    expect(await howSpendingWorksHere(prisma, { organizationId: ORG, userId: 'u-guest' })).toBeNull();
    expect(await new ReviewsService(prisma).howReviewsWorkHere({ organizationId: ORG, userId: 'u-guest' } as any)).toBeNull();
  });
});

import { AssistantService } from './assistant.service';
import { withNothing } from '../board/the-persons-record-bed';
import { theArrangementSaid, AN_ARRANGEMENT_PROMPT } from './an-arrangement-said-in-ask';
import { WHAT_THEY_MEAN_PART } from './ask-understands-with-the-model';

/**
 * D-14-02 (20-day run, day 14). Amani, an admin, wrote "The S14 Donor programme team's budget for this month is 30 million shillings." and
 * read "I cannot answer that one yet."; said with who holds the budget, the holder was kept and the 30 million dropped; Esther read "I cannot
 * set a team's monthly budget here". A team's budget is part of how the organisation is arranged: read by the model, said back whole, and
 * kept on the admin's yes by the Spending page's own writer (SpendingService.setBudget). The model is given its reading here.
 */
const ORG = 'org-s14';
const AMANI = { id: 'pe-amani', externalId: 'amani', email: 'amani@mwangaza.test', linkedUserId: 'u-amani' };
const MEMBERS = [
  { userId: 'u-amani', role: 'ADMIN', team: null, reportsToUserId: null, user: { firstName: 'Amani', lastName: 'Otieno' } },
  { userId: 'u-felix', role: 'MEMBER', team: 'S14 Donor programme', reportsToUserId: null, user: { firstName: 'Felix', lastName: 'Mutua' } },
];
const said = (reply: any) => (reply.blocks ?? []).filter((b: any) => b.type === 'text').map((b: any) => b.body).join('\n');

function anAssistant(reading: any, role = 'ADMIN') {
  const proposals: any[] = [];
  const prisma = withNothing({
    person: { findFirst: jest.fn(async () => AMANI), findMany: jest.fn(async () => []) },
    organizationMembership: { findMany: jest.fn(async () => MEMBERS), findUnique: jest.fn(async () => ({ role })) },
    organizationSuite: { findUnique: jest.fn(async () => ({ answers: { currency: 'KES' } })) },
    assistantProposal: {
      create: jest.fn(async ({ data }: any) => { const p = { id: `pr-${proposals.length + 1}`, state: 'PARKED', createdAt: new Date(), ...data }; proposals.push(p); return p; }),
      findMany: jest.fn(async () => []),
      findFirst: jest.fn(async () => null),
      update: jest.fn(async ({ where, data }: any) => Object.assign(proposals.find((p) => p.id === where.id) ?? {}, data)),
    },
  });
  const spending = { setBudget: jest.fn(async () => ({})) };
  const svc: any = Object.create(AssistantService.prototype);
  Object.assign(svc, { logger: { warn: jest.fn() }, prisma, engine: { extract: jest.fn(async () => reading) }, spending, signedInAs: async () => 'u-amani', compose: async (r: any) => r });
  return { svc, spending, proposals };
}

describe('a team’s budget, said in Ask (D-14-02)', () => {
  const MESSAGE = 'The S14 Donor programme team’s budget for this month is 30 million shillings.';

  it('is said back whole, with its month, and kept on the admin’s yes by the Spending page’s writer', async () => {
    const { svc, spending, proposals } = anAssistant({ budgets: [{ team: 'S14 Donor programme team', amount: 30000000, month: '2027-01' }] });
    const back = said(await svc.theRoleMapSaid(ORG, 'amani', 'u-amani', MESSAGE));
    console.log(`AMANI SAYS "${MESSAGE}" AND READS\n${back}`);
    expect(back).toBe('The S14 Donor programme team’s budget for January 2027 will be KES 30,000,000. Shall I do this? Nothing changes until you say yes.');
    expect(spending.setBudget).not.toHaveBeenCalled();
    const done = said(await svc.resolveParkedRoleMap(ORG, AMANI.id, 'amani', proposals[0], 'yes'));
    console.log(`SHE SAYS "yes" AND READS\n${done}`);
    expect(done).toBe('The S14 Donor programme team’s budget for January 2027 is now KES 30,000,000.');
    expect(spending.setBudget).toHaveBeenCalledWith({ userId: 'u-amani', organizationId: ORG }, { team: 'S14 Donor programme', amount: 30000000 }, new Date('2027-01-01T12:00:00Z'));
  });

  it('with who holds it, both are said back, and neither is dropped', async () => {
    const { svc } = anAssistant({ duties: [{ duty: 'budgetOwner', person: 'Felix', team: 'S14 Donor programme' }], budgets: [{ team: 'S14 Donor programme', amount: 30000000, month: '2027-01' }] });
    const back = said(await svc.theRoleMapSaid(ORG, 'amani', 'u-amani', 'The S14 Donor programme team has 30 million shillings to spend this month, and Felix holds that budget.'));
    console.log(`AMANI SAYS BOTH AND READS\n${back}`);
    expect(back).toBe('Felix Mutua will hold the S14 Donor programme team’s budget. The S14 Donor programme team’s budget for January 2027 will be KES 30,000,000. Shall I do this? Nothing changes until you say yes.');
  });

  it('somebody who is not an admin is told who can set it, and nothing is kept', async () => {
    const { svc, proposals } = anAssistant({ budgets: [{ team: 'S14 Donor programme', amount: 25000000, month: '2027-02' }] }, 'MEMBER');
    const back = said(await svc.theRoleMapSaid(ORG, 'amani', 'u-amani', 'For February, the S14 Donor programme team has 25 million shillings to spend.'));
    console.log(`FELIX ASKS AND READS\n${back}`);
    expect(back).toBe('Only an admin can set teams, a team’s budget, who looks after finance or HR, the time zone or add somebody senior here, so I have not changed anything. Ask one of your admins to tell me.');
    expect(proposals).toHaveLength(0);
  });

  it('with no month said, the month it is said in is kept', async () => {
    const a = await theArrangementSaid({ extract: async () => ({ budgets: [{ team: 'S14 Donor programme', amount: 30000000 }] }) }, null, MESSAGE, [], null, new Date('2027-01-14T09:00:00Z'));
    expect(a!.budgets).toEqual([{ team: 'S14 Donor programme', amount: 30000000, month: '2027-01' }]);
  });

  it('the reading is told a team’s budget is part of the arrangement, and to write the whole amount', () => {
    expect(WHAT_THEY_MEAN_PART).toContain('or a team\'s budget for a month');
    expect(AN_ARRANGEMENT_PROMPT).toContain('"30 million" is 30000000');
  });
});

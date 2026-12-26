import { theDirectionAsRead } from '../direction/the-direction';

/**
 * D-07-R7-01 (20-day run, retest 7). Thandiwe asked "Where are we with the new company direction? Who has agreed what it means for their
 * team, and who am I still waiting on?" and was told only that both priorities had stalled. The strategy lane now reads where the direction
 * stands from its owner, the Direction page's own read, before the priorities.
 */
const ORION = {
  version: 2, setAt: '2027-01-14T09:00:00.000Z', setBy: 'Thandiwe Nkosi',
  now: { achieve: 'Pay every supplier on time' }, whatChanged: { newDirection: 'No supplier payment waits on a statement difference' },
  teams: [
    { groundId: 'g-vat', team: 'D2T VAT monthly', means: 'File VAT on time without holding supplier payments.', leadUserId: 'u-thandiwe', leadName: 'Thandiwe Nkosi', approvedAt: null, brief: null },
    { groundId: 'g-r06', team: 'R06 Supplier statements', means: 'Reconcile every held supplier first.', leadUserId: 'u-sipho', leadName: 'Sipho Dlamini', approvedAt: null, brief: null },
    { groundId: 'g-close', team: 'Month-end close', means: 'Close in five working days.', leadUserId: 'u-lerato', leadName: 'Lerato Mokoena', approvedAt: '2027-01-15T08:00:00.000Z', brief: null },
  ],
};
const read = theDirectionAsRead({ ...ORION, whoMustAgreeSetAt: '2027-01-14T09:00:00.000Z' } as any, { today: '2027-01-16' });
let asks: string | null = null;

jest.mock('../direction/direction.service', () => ({
  DirectionService: jest.fn().mockImplementation(() => ({
    read: jest.fn(async (r: any) => ({ on: true, direction: { ...read, whoMustAgreeAsks: r.userId === 'u-thandiwe' ? asks : null, setByYou: r.userId === 'u-thandiwe', teams: read.teams.map((t: any) => ({ ...t, youLeadIt: t.groundId === 'g-vat' && r.userId === 'u-thandiwe' })) } })),
  })),
}));
jest.mock('../grounds/company.service', () => ({
  NOT_YOUR_COMPANY: 'not yours',
  readTheCompanyPage: jest.fn(async () => ({ priorities: [{ number: 1, title: 'Pay suppliers on time', reading: { says: 'This priority is stalled.' } }], notReaching: [] })),
}));

// eslint-disable-next-line @typescript-eslint/no-var-requires
const { isTheStrategyMoving } = require('./about-your-check-ins-and-the-company');

describe('where the company direction stands, as Thandiwe reads it in Ask', () => {
  it('says who has agreed, whose approval it waits for, the count, then the priorities', async () => {
    const said = await isTheStrategyMoving({}, {}, { userId: 'u-thandiwe', organizationId: 'org-orion', role: 'ADMIN' });
    expect(said).toBe([
      'The company direction was set on 14 January by you.',
      /* Changed 20 December 2026 (D-07-R10-05): this is now Ask's one reading of the direction, which the answer from the documents reads too,
         so it carries what was set and what each entry is written as; you are told you can agree by telling Ask, which now keeps it (D-07-R11-02). */
      'What we’re trying to achieve. Pay every supplier on time.',
      'The new direction. No supplier payment waits on a statement difference.',
      'Lerato Mokoena has agreed what it means for Month-end close, written as “Close in five working days”.',
      'What it means for D2T VAT monthly, written as “File VAT on time without holding supplier payments”, is still waiting for you to agree to it, on the Direction page or by telling me.',
      'What it means for R06 Supplier statements, written as “Reconcile every held supplier first”, is still waiting for Sipho Dlamini to agree to it.',
      /* Changed 19 December 2026 (D-07-05): the count is the list of who must agree, so it says the three listed, not the organisation's six teams. */
      '1 of the 3 people who must agree has agreed, and no goal has been continued, changed or stopped yet.',
      'Priority 1, "Pay suppliers on time". This priority is stalled.',
    ].join('\n'));
  });

  /* D-07-05 (Hafsah, 19 December: "whatever Thandiwe decides, ask her"): until she says who must agree, she is asked in the same answer. */
  it('asks the person who set it who must agree, while she has not said', async () => {
    asks = 'Who needs to agree to what your new direction means for them? It can be the head of each team, the lead of each check-in, or people you name.';
    const said = await isTheStrategyMoving({}, {}, { userId: 'u-thandiwe', organizationId: 'org-orion', role: 'ADMIN' });
    asks = null;
    expect(said.split('\n')).toContain('Who needs to agree to what your new direction means for them? It can be the head of each team, the lead of each check-in, or people you name.');
    expect((await isTheStrategyMoving({}, {}, { userId: 'u-sipho', organizationId: 'org-orion', role: 'LEAD' })).includes('Who needs to agree')).toBe(false);
  });

  it('names who set it to anybody else (retest 8: the one who set it is "you")', async () => {
    const said = await isTheStrategyMoving({}, {}, { userId: 'u-sipho', organizationId: 'org-orion', role: 'LEAD' });
    expect(said.split('\n')[0]).toBe('The company direction was set on 14 January by Thandiwe Nkosi.');
  });
});

import { theDirectionWaitingForYou } from './direction.service';

/**
 * D-07-02 (20-day run, day 07): Sipho's approval of what the new direction means for his team waited on the Direction page, and Today listed
 * nothing. It is a Today item for whoever is on the list of who must agree, and for nobody else.
 *
 * Changed 19 December 2026 (D-07-05, Hafsah: "whatever Thandiwe decides, ask her"): who it waits for is read from the list the setter chose,
 * not from who runs a check-in, and the setter is asked who must agree until she says. The wording says "agree", as the page now does, and
 * the detail no longer joins its pieces with a colon.
 */
function theOrganisation(over: { on?: boolean; approvedAt?: string | null; whoMustAgreeSetAt?: Date | null; teams?: any[] } = {}) {
  const teams = over.teams ?? [
    { groundId: 'g-statements', team: 'R06 Supplier statements', means: 'Statements are matched weekly, not monthly', leadUserId: 'u-sipho', leadName: 'Sipho Dlamini', approvedAt: over.approvedAt ?? null, brief: null },
    { groundId: 'g-vat', team: 'D2T VAT monthly', means: null, leadUserId: 'u-riaan', leadName: 'Riaan Botha', approvedAt: null, brief: null },
  ];
  return {
    organization: { findUnique: jest.fn(async () => ({ release6DirectionOn: over.on ?? true })) },
    directionVersion: { findFirst: jest.fn(async () => ({ version: 2, setAt: new Date('2027-01-12'), setByUserId: 'u-thandiwe', now: {}, whatChanged: {}, teams, whoMustAgreeSetAt: 'whoMustAgreeSetAt' in over ? over.whoMustAgreeSetAt : new Date('2027-01-12') })) },
    user: { findUnique: jest.fn(async () => ({ firstName: 'Thandiwe' })) },
  };
}

describe('the direction waits on the Today of whoever must agree', () => {
  it('Sipho reads that it waits for him, in full sentences, with the way to the Direction page', async () => {
    const needs = await theDirectionWaitingForYou(theOrganisation() as any, 'org', 'u-sipho');
    expect(needs).toHaveLength(1);
    expect(needs[0].kind).toBe('decide');
    expect(needs[0].title).toBe('Thandiwe has set a new direction for the company, and it waits for you to agree to what it means for R06 Supplier statements.');
    expect(needs[0].detail).toBe('What it means for R06 Supplier statements is written as “Statements are matched weekly, not monthly”. You can agree to it as it is, or change it into your own words first.');
    expect(needs[0].action).toEqual({ label: 'Open the direction', to: '/direction' });
  });

  /* D-07-R5-01: Thandiwe, who set the direction and must agree for D2T VAT monthly, read "Thandiwe has set a new direction ... waits for you". */
  it('the person who set the direction reads it as her own', async () => {
    const teams = [{ groundId: 'g-vat', team: 'D2T VAT monthly', means: null, leadUserId: 'u-thandiwe', leadName: 'Thandiwe Nkosi', approvedAt: null, brief: null }];
    const needs = await theDirectionWaitingForYou(theOrganisation({ teams }) as any, 'org', 'u-thandiwe');
    expect(needs.map((n) => n.title)).toEqual(['Your new direction for the company waits for you to agree to what it means for D2T VAT monthly.']);
  });

  it('a check-in with nothing written yet asks whoever must agree to write it', async () => {
    const needs = await theDirectionWaitingForYou(theOrganisation() as any, 'org', 'u-riaan');
    expect(needs.map((n) => n.detail)).toEqual(['Nobody has written what it means for D2T VAT monthly yet. You can write it in your own words and agree to it.']);
  });

  it('the head of a team, and a person named, are asked too, each in their own words', async () => {
    const teams = [
      { key: 'team:Payables', for: 'team', groundId: null, team: 'Payables', means: null, leadUserId: 'u-sipho', leadName: 'Sipho Dlamini', approvedAt: null, brief: null },
      { key: 'person:u-riaan', for: 'person', groundId: null, team: 'Riaan Botha', means: null, leadUserId: 'u-riaan', leadName: 'Riaan Botha', approvedAt: null, brief: null },
    ];
    expect((await theDirectionWaitingForYou(theOrganisation({ teams }) as any, 'org', 'u-sipho')).map((n) => n.title)).toEqual(['Thandiwe has set a new direction for the company, and it waits for you to agree to what it means for Payables.']);
    expect((await theDirectionWaitingForYou(theOrganisation({ teams }) as any, 'org', 'u-riaan')).map((n) => n.title)).toEqual(['Thandiwe has set a new direction for the company, and it waits for you to agree to what it means for you.']);
  });

  it('the person who set it is asked who must agree, once, until she says', async () => {
    const needs = await theDirectionWaitingForYou(theOrganisation({ whoMustAgreeSetAt: null }) as any, 'org', 'u-thandiwe');
    expect(needs.map((n) => [n.title, n.detail])).toEqual([[
      'Who needs to agree to your new direction for the company?',
      'Who needs to agree to what your new direction means for them? It can be the head of each team, the lead of each check-in, or people you name. You can say it in Ask, or choose on the Direction page.',
    ]]);
    /* Nobody else is asked it. */
    expect((await theDirectionWaitingForYou(theOrganisation({ whoMustAgreeSetAt: null, approvedAt: '2027-01-13T09:00:00Z' }) as any, 'org', 'u-sipho'))).toEqual([]);
  });

  it('nothing once agreed, nothing for somebody not on the list, and nothing where the direction is off', async () => {
    expect(await theDirectionWaitingForYou(theOrganisation({ approvedAt: '2027-01-13T09:00:00Z' }) as any, 'org', 'u-sipho')).toEqual([]);
    expect(await theDirectionWaitingForYou(theOrganisation() as any, 'org', 'u-thandiwe')).toEqual([]);
    expect(await theDirectionWaitingForYou(theOrganisation({ on: false }) as any, 'org', 'u-sipho')).toEqual([]);
  });
});

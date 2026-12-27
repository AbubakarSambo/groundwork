import { everyQuoteFromTheRecord } from '../reports/a-quote-is-what-they-said';
import { theDeskTheyMayRead, thePlanAndPricesTheyMayRead, theReviewsTheyMayRead } from './a-question-is-answered-from-the-documents';
import { ReviewsService } from '../suites/the-reviews.service';
import { DirectionService } from '../direction/direction.service';
import { theDirectionTheyMayRead } from './a-question-is-answered-from-the-documents';

/**
 * D-06-04 and D-18-01 (20-day run, sweep 1). Thandiwe asked which policies are approved and read "Nothing about your policies has come to you
 * here", with the policies on the Desk; Amani, an admin, read "there is no plan pricing on record" while the billing page showed every price.
 * What Ask is given for each reader is read here, as each reader.
 */
const ORG = 'org-1';
const ADMIN = 'u-amani';
const MEMBER = 'u-neema';
const NOW = new Date('2027-01-14T08:00:00Z');

function aFakePrisma() {
  return {
    deskDocument: {
      findMany: async () => [
        { id: 'd-1', title: 'Delegation and leave standard', summary: 'Who approves leave and spending.', text: 'Spending above R50,000 is approved by the finance lead.', forEveryone: true, addedByUserId: ADMIN, createdAt: new Date('2027-01-10') },
        { id: 'd-2', title: 'Board pay review', summary: 'Kept for the leads.', text: 'The pay of each director.', forEveryone: false, addedByUserId: ADMIN, createdAt: new Date('2027-01-11') },
      ],
    },
    organizationMembership: {
      findUnique: async ({ where }: any) => ({ role: where.userId_organizationId.userId === ADMIN ? 'ADMIN' : 'MEMBER' }),
      findMany: async () => [],
    },
    groundParticipant: { findMany: async () => [] },
    ground: { findMany: async () => [] },
    pricingPlan: {
      findMany: async () => [
        { plan: 'STARTER', amountCents: 2500, memberCap: 5, extraSeatCents: null, whatsappPersonCents: 400 },
        { plan: 'GROWTH', amountCents: 40000, memberCap: 50, extraSeatCents: 800, whatsappPersonCents: 400 },
        { plan: 'ENTERPRISE', amountCents: 0, memberCap: null },
      ],
    },
    platformSetting: { findUnique: async ({ where }: any) => (where.key === 'pricing.freeTrial' ? { value: { on: true, teamsUnder: 50, months: 1 } } : null) },
    organization: { findUnique: async () => ({ subscriptionPlan: null, subscriptionStatus: null, freeUntil: new Date('2027-02-12T20:59:59Z'), freePlan: 'SMALL_TEAM', freeTrialStartedAt: new Date('2027-01-12'), freeMonthOfReleaseAt: null }) },
  };
}

describe('Ask reads the Desk and the plan, as each reader may', () => {
  it('a member is given the Desk documents for everyone, and never one kept for the leads', async () => {
    const docs = await theDeskTheyMayRead(aFakePrisma(), { organizationId: ORG, userId: MEMBER });
    const all = docs.map((d) => `${d.fileName}\n${d.standing ?? ''}\n${d.content}`).join('\n');
    expect(all).toContain('“Delegation and leave standard”');
    expect(all).toContain('Spending above R50,000 is approved by the finance lead.');
    expect(all).not.toMatch(/Board pay review|pay of each director/);
  });

  it('an admin is given the prices, the free month and the day it ends, and that she can change the plan', async () => {
    const doc = await thePlanAndPricesTheyMayRead(aFakePrisma(), { organizationId: ORG, userId: ADMIN }, NOW);
    expect(doc!.content).toContain('- Starter is $25 a month for up to 5 people. WhatsApp is included.');
    expect(doc!.content).toContain('- Growth is $400 a month for up to 50 people, and $8 a month for each person past that.');
    expect(doc!.content).toContain('- Every new organisation gets a free month, whatever its size, with WhatsApp included.');
    expect(doc!.content).toMatch(/- Your organisation is free on the Small Team plan until Friday 12 February 2027\. Nothing is paid before then\./);
    expect(doc!.content).toContain('You are an admin, so you can change the plan');
    expect(doc!.content).not.toContain('Enterprise');
  });

  it('a member is given the prices and the plan, never the day the free month ends, and that only an admin can change it', async () => {
    const doc = await thePlanAndPricesTheyMayRead(aFakePrisma(), { organizationId: ORG, userId: MEMBER }, NOW);
    expect(doc!.content).toContain('- Your organisation is free on the Small Team plan for now.');
    expect(doc!.content).not.toMatch(/12 February/);
    expect(doc!.content).toContain('- Only an admin can change the plan.');
  });

  it('D-18-R3-01, D-18-02, D-18-01: ending the plan, leaving, and contributor codes are on record, as the billing and payment pages say them', async () => {
    const doc = await thePlanAndPricesTheyMayRead(aFakePrisma(), { organizationId: ORG, userId: ADMIN }, NOW);
    console.log(`AMANI'S ASK IS GIVEN\n${doc!.content}`);
    expect(doc!.content).toContain('- Your organisation pays for nothing now, so there is no paid plan to cancel. Nothing is charged unless an admin chooses a paid plan and pays for it under Plan and billing.');
    expect(doc!.content).toContain('- Leaving the organisation is not the same as ending the plan. Leaving only takes away your own sign-in, and the organisation goes on.');
    expect(doc!.content).toContain('- A contributor code is also called an access code. Groundwork gives them out, and one switches the organisation\'s plan on without a payment. It is typed on a check-in\'s payment page, under "Have an access code?".');
  });

  it('D-18-R25-02: what happens if nobody pays is on record, in the pause\'s own words, with the pause day for an admin only', async () => {
    /* Where nothing can be paid for, the weeks after the free month never run out (whereTheTrialStands), so no pause day is said. */
    const nothingToPayWith = (await thePlanAndPricesTheyMayRead(aFakePrisma(), { organizationId: ORG, userId: ADMIN }, NOW))!.content;
    expect(nothingToPayWith).not.toMatch(/pauses at/);
    expect(nothingToPayWith).toContain('- While Groundwork is paused, no check-ins open and no messages go out.');
    const before = process.env.STRIPE_SECRET_KEY;
    process.env.STRIPE_SECRET_KEY = 'sk_test_madeUpForThisTestOnly00';
    const admin = (await thePlanAndPricesTheyMayRead(aFakePrisma(), { organizationId: ORG, userId: ADMIN }, NOW))!.content;
    if (before === undefined) delete process.env.STRIPE_SECRET_KEY; else process.env.STRIPE_SECRET_KEY = before;
    console.log(`AMANI ASKS WHAT HAPPENS IF THEY STOP PAYING, AND IS GIVEN\n${admin}`);
    /* Four weeks after the free month ends on 12 February. */
    expect(admin).toMatch(/- Groundwork pauses at your organisation in \d+ days, on Friday 12 March 2027\./);
    expect(admin).toContain('- While Groundwork is paused, no check-ins open and no messages go out. Nothing is deleted, and everyone can still sign in and read what is there.');
    expect(admin).toContain('- To keep everything running, choose a plan on Plan and billing. Everything starts again as soon as you do.');
    const member = (await thePlanAndPricesTheyMayRead(aFakePrisma(), { organizationId: ORG, userId: MEMBER }, NOW))!.content;
    expect(member).toContain('- While Groundwork is paused, no check-ins open and no messages go out.');
    expect(member).not.toMatch(/March|pauses at/);
  });
});

/* D-16-06: Janet, an admin who may decide Collins's appeal, is given it as the reviews page gives it to her; the reader reads it through ReviewsService with her own sign-in. */

describe('Ask reads the reviews and appeals, as the reviews page serves them', () => {
  afterEach(() => jest.restoreAllMocks());

  it('an admin who may decide an appeal is given the person’s reasons and the decision it is about', async () => {
    jest.spyOn(ReviewsService.prototype, 'mine').mockResolvedValue([]);
    jest.spyOn(ReviewsService.prototype, 'board').mockResolvedValue({ reader: 'admin', every: null, next: [], startNow: [] } as any);
    jest.spyOn(ReviewsService.prototype, 'appealsToDecide').mockResolvedValue({ appeals: [{ id: 'r-1', name: 'Collins Kipkemboi', firstName: 'Collins', dueOn: '2027-01-20', appealedOn: 'Monday 18 January', reviewerFirstName: 'Lilian' }], waitingForAnotherAdmin: [] });
    jest.spyOn(ReviewsService.prototype, 'one').mockResolvedValue({ decision: { says: 'Collins is put on a plan to improve.', reasons: 'Two pump payments were missed.' }, appeal: { says: 'Collins appealed on Monday 18 January, and it waits for an admin to decide it.', theirReasons: 'The payments were held by finance, not by me.', additions: [], mayDecide: true } } as any);
    const doc = await theReviewsTheyMayRead({ performanceReview: {} }, { organizationId: 'org-1', userId: 'u-janet' });
    expect(doc!.content).toContain('Collins Kipkemboi appealed the review due on 2027-01-20, on Monday 18 January, which Lilian decided.');
    /* Whose reasons are whose is said (D-16-R2-01): "What is his argument?" was answered with Lilian's reasons for the decision. */
    expect(doc!.content).toContain('Collins\'s own argument, the reasons Collins gave for appealing, in Collins\'s words: "The payments were held by finance, not by me."');
    expect(doc!.content).toContain('The decision Collins appealed is this. Collins is put on a plan to improve. These are Lilian\'s reasons for that decision, not Collins\'s. Two pump payments were missed.');
    expect(doc!.content).toContain('You may decide it');
    /* D-16-R2-01, retest 4: "tell me in his own words why he disagrees" had his words taken out as a quote of nothing on record. His typed
       words are served to her, so an answer that quotes them keeps them. */
    expect(doc!.mayBeQuoted).toEqual(['The payments were held by finance, not by me.']);
    const answer = 'Collins says "The payments were held by finance, not by me." Lilian\'s reasons were that two pump payments were missed.';
    expect(everyQuoteFromTheRecord({ answer }, doc!.mayBeQuoted!).value.answer).toBe(answer);
  });

  it('somebody who may read no review is given nothing about reviews', async () => {
    jest.spyOn(ReviewsService.prototype, 'mine').mockResolvedValue([]);
    jest.spyOn(ReviewsService.prototype, 'board').mockRejectedValue(new Error('Only an admin or a lead'));
    jest.spyOn(ReviewsService.prototype, 'appealsToDecide').mockRejectedValue(new Error('Only an admin'));
    expect(await theReviewsTheyMayRead({ performanceReview: {} }, { organizationId: 'org-1', userId: 'u-neema' })).toBeNull();
  });
});

/* D-07-02: Sipho leads a team the new direction waits on, and is told so, as the Direction page tells him. */
describe('Ask reads the company direction, as the Direction page serves it', () => {
  afterEach(() => jest.restoreAllMocks());

  it('the lead of a team is told the approval waits for him', async () => {
    const read = jest.spyOn(DirectionService.prototype, 'read').mockResolvedValue({ on: true, mayChange: false, direction: { setOn: '12 January', setBy: 'Thandiwe Nkosi', now: [{ title: 'What we are trying to achieve', says: 'Close every month in five working days.' }], whatChanged: [], teams: [{ groundId: 'g-1', title: 'D2 Month-end close', says: 'Payables close by day three.', written: true, tag: 'Waiting for Sipho', approved: false, youLeadIt: true }], realignedSays: null, yourManager: { name: 'Thandiwe Nkosi', mustAgree: false, agreed: false } } } as any);
    const prisma = { directionVersion: {}, organizationMembership: { findUnique: async () => ({ role: 'MEMBER' }) } };
    const doc = await theDirectionTheyMayRead(prisma, { organizationId: 'org-1', userId: 'u-sipho' });
    expect(read).toHaveBeenCalledWith(expect.objectContaining({ userId: 'u-sipho', role: 'MEMBER' }));
    /* Changed 20 December 2026 (D-07-R10-05): the document is now Ask's one reading of the direction (whereTheDirectionStands), the same
       sentences the strategy answer gives, so the reader's manager is in it too; the wording is that reading's, the facts the same. */
    expect(doc!.content).toContain('What we are trying to achieve. Close every month in five working days.');
    expect(doc!.content).toContain('What it means for D2 Month-end close, written as “Payables close by day three”, is still waiting for you to agree to it, on the Direction page or by telling me.');
    expect(doc!.content).toContain('Thandiwe Nkosi is your manager. Thandiwe Nkosi is not one of the people asked to agree to the direction.');
  });
});

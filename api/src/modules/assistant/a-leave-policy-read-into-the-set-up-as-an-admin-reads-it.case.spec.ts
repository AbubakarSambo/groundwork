import { anOrganisationToSetUp } from './an-organisation-to-set-up-for-specs';
import { planFromStored, theSpendingRowsOf } from './a-suite-set-up-by-talking';

/**
 * A WRITTEN LEAVE POLICY, PASTED INTO THE SET-UP (Hafsah, 20 November 2026): "ask if weekends, public holidays count as leave day ...
 * what about compassion leave, maternity leave, sick leave, how early must someone apply ... how does annual leave accrue ... is this
 * for biological parents or adoptive parents".
 *
 * Grace, the admin of Baridi Appliances, pastes her policy. The model reads it into the set-up's own answers (here a stand-in that
 * answers only what the policy says); the set-up's rules read those, ask only what the policy did not say, one question at a time,
 * say the whole policy back, and write nothing until she says yes.
 */

const POLICY = `Baridi Appliances leave policy.
Annual leave is 21 days a year, built up each month, and the leave year starts in January. Up to 5 unused days can be carried into the next year, and they must be used by the end of March. Annual leave needs two weeks' notice.
Sick leave is 14 days a year, paid, and a doctor's note is needed after 2 days.
Compassionate leave is 5 days each time, paid.
Maternity leave is 3 months, paid, for mothers, including adoptive mothers.
Paternity leave is 2 weeks, paid, for fathers, including adoptive fathers.
Unpaid leave is by agreement with your manager.
People work Monday to Friday. Weekends and public holidays do not count as leave days. We give Kenya's public holidays.
Our Lagos office follows Nigeria's public holidays; Omar Said works from Lagos.
Leave is approved by the person's manager, nobody after them, HR is not told, and if the manager does not answer it waits.`;

/** What the policy says, as the model would write each answer. Only these are given; anything else is left out. */
const WHAT_IT_SAYS: Record<string, string> = {
  days: '21',
  forSome: 'no',
  'policy:kinds': 'annual, sick, compassionate, maternity, paternity, unpaid',
  'kind:annual:notice': '2 weeks',
  'kind:sick:days': '14 a year', 'kind:sick:paid': 'yes', 'kind:sick:whoFor': 'everyone', 'kind:sick:document': "a doctor's note after 2 days",
  'kind:compassionate:days': '5 each time', 'kind:compassionate:paid': 'yes', 'kind:compassionate:whoFor': 'everyone',
  'kind:maternity:days': '3 months each time', 'kind:maternity:paid': 'yes', 'kind:maternity:whoFor': 'mothers', 'kind:maternity:adoptive': 'adoptive parents too',
  'kind:paternity:days': '2 weeks each time', 'kind:paternity:paid': 'yes', 'kind:paternity:whoFor': 'fathers', 'kind:paternity:adoptive': 'adoptive parents too',
  'kind:unpaid:days': 'no set number', 'kind:unpaid:whoFor': 'anyone, by agreement with their manager',
  'policy:week': 'Monday to Friday', 'policy:weekends': 'no', 'policy:holidays': 'no',
  'policy:country': 'Kenya', 'policy:usual': 'yes', 'policy:offices': 'Lagos in Nigeria', 'office:0:people': 'Omar Said',
  'policy:accrual': 'each month', 'policy:yearStarts': 'January', 'policy:carryOver': '5', 'policy:carryExpires': 'March',
  approver: 'their manager', after: 'no', tellHr: 'no', escalate: 'it waits',
};

const theModel = async (_prompt: string, history: { content: string }[], tool: any) => {
  const content = String(history[0]?.content ?? '');
  if (tool?.name === 'the_answers') {
    /* Only the policy answers anything; a short reply ("none") is read by the set-up's rules, as before. Read in the admin's own words, not
       the instructions sent beside them, which name the leave policy too: the first message is read now as well (D-057). */
    if (!/leave policy/i.test(content.split("The admin's words:")[1] ?? '')) return { answers: [] };
    const keys = [...content.matchAll(/^- (\S+): /gm)].map((m) => m[1]);
    return { answers: keys.filter((k) => WHAT_IT_SAYS[k] !== undefined).map((key) => ({ key, answer: WHAT_IT_SAYS[key] })) };
  }
  if (tool?.name === 'the_holidays') {
    const year = Number(/The year: (\d{4})/.exec(content)?.[1]);
    return /Nigeria/.test(content)
      ? { holidays: [{ name: 'Independence Day', on: `${year}-10-01` }] }
      : { holidays: [{ name: 'Madaraka Day', on: `${year}-06-01` }, { name: 'New Year’s Day', on: `${year}-01-01` }, { name: 'Not a day', on: `${year}-02-30` }] };
  }
  return null;
};

describe('Grace pastes her written leave policy into the set-up', () => {
  it('is asked only what the policy did not say, then hears the whole policy back, and nothing is written before her yes', async () => {
    const o = anOrganisationToSetUp({ extract: theModel });
    const [opening, afterThePolicy, second, third, saidBack] = await o.talk('u-grace', ['Set up our employee leave process', POLICY, 'none', 'none', 'none']);
    expect(opening).toContain('If you have a written policy for leave requests, paste it here and I will set it up from it.');
    expect(opening).toContain('You can also tell me who reports to whom in one message, for example “Amina and Brian report to Joseph”, or paste your whole list of reporting lines.');
    /* The policy did not say how much notice maternity, paternity or unpaid leave needs: only that is asked, one at a time. */
    expect(afterThePolicy).toBe('How many days’ notice does maternity leave need before it starts? You can say none.');
    expect(second).toBe('How many days’ notice does paternity leave need before it starts? You can say none.');
    expect(third).toBe('How many days’ notice does unpaid leave need before it starts? You can say none.');

    for (const line of [
      'Each person has 21 days of annual leave a year.',
      'Annual leave needs two weeks’ notice.',
      'Each person has 14 days of sick leave a year.',
      'Sick leave is paid.',
      'Sick leave needs no notice.',
      'Sick leave of more than two working days needs a doctor\'s note.',
      'Compassionate leave is up to 5 days each time it is taken.',
      'Maternity leave is up to 90 days each time it is taken.',
      'Maternity leave is for mothers.',
      'Adoptive parents can take maternity leave as well as birth parents.',
      'Maternity leave counts every day, weekends and public holidays included.',
      'Paternity leave is up to 14 days each time it is taken.',
      'Adoptive parents can take paternity leave as well as birth parents.',
      'Unpaid leave has no set number of days.',
      'Unpaid leave is for anyone, by agreement with their manager.',
      'People work Monday to Friday.',
      'Saturday and Sunday do not count as leave days.',
      'Public holidays do not count as leave days.',
      'The leave year starts in January.',
      'Annual leave builds up each month, with a twelfth of the year\'s days added at the end of each month.',
      'Up to 5 days of annual leave that are not used can be carried into the next leave year.',
      'Carried-over days must be used by the end of March, or they are lost.',
      'The Lagos office is in Nigeria, and follows its public holidays. Omar Said works from it.',
      'Everybody not tied to an office follows the public holidays of Kenya.',
      /* Changed 20 November 2026: moon holidays are not guessed, and are added on the Suites page when announced. */
      'I drafted these dates, so please check each one before you say yes.',
      /* Changed 16 December 2026 (the long say-back): the note says the same in fewer words. */
      'Holidays that follow the moon, such as Eid, are not listed, because their dates are set when they are announced. You can add each one on the Suites page when it is.',
      'A leave request goes to the person’s manager.',
    ]) expect(saidBack).toContain(line);
    expect(saidBack).toMatch(/The public holidays for Kenya are New Year’s Day on \w+ 1 January and Madaraka Day on \w+ 1 June\./);
    /* Changed 16 December 2026: each country's holidays are said once, by country; the office line above already says Lagos follows Nigeria's. */
    expect(saidBack).toMatch(/The public holidays for Nigeria are Independence Day on \w+ 1 October\./);
    /* A date the model made up that is not a real day is never said. */
    expect(saidBack).not.toContain('Not a day');
    expect(saidBack).toMatch(/Shall I set it up like this\? Nothing changes until you say yes\.$/);
    expect(o.writes).toEqual([]);
    expect(o.offices).toEqual([]);
    expect(o.holidays).toEqual([]);
  });

  it('on her yes, the whole policy is stored: the types, the calendar, accrual and carry-over, the office, who works there, and the holidays she checked', async () => {
    const o = anOrganisationToSetUp({ extract: theModel });
    await o.talk('u-grace', ['Set up our employee leave process', POLICY, 'none', 'none', 'none']);
    const done = await o.says('u-grace', 'yes');
    expect(done).toMatch(/^I have set it up, and leave requests are switched on\./);
    expect(done).toContain('Maternity leave counts every day, weekends and public holidays included.');
    /* After the yes the dates are no longer a draft to check. */
    expect(done).not.toContain('please check each one');

    const rules = (await o.suites.leaveRules(o.as('u-grace'))).rules;
    expect(rules).toMatchObject({
      kinds: [
        { key: 'annual', name: 'Annual leave', days: 21, noticeDays: 14 },
        { key: 'sick', name: 'Sick leave', days: 14, paid: true, noticeDays: 0, document: "a doctor's note", documentAfterDays: 2 },
        { key: 'compassionate', name: 'Compassionate leave', days: 5, per: 'occasion', paid: true, noticeDays: 0 },
        { key: 'maternity', name: 'Maternity leave', days: 90, per: 'occasion', paid: true, whoFor: 'mothers', adoptive: true, noticeDays: 0, everyDay: true },
        { key: 'paternity', name: 'Paternity leave', days: 14, per: 'occasion', paid: true, whoFor: 'fathers', adoptive: true, noticeDays: 0, everyDay: true },
        { key: 'unpaid', name: 'Unpaid leave', days: null, paid: false, whoFor: 'anyone, by agreement with their manager', noticeDays: 0 },
      ],
      country: 'Kenya', accrual: 'monthly', carryOver: 5, carryExpires: 3,
    });
    /* Monday to Friday, January, and weekends and holidays not counting are what nothing set means, so they are not stored. */
    expect(rules.workingWeek).toBeUndefined();
    expect(rules.yearStarts).toBeUndefined();
    expect(rules.weekendsCount).toBeUndefined();
    expect(rules.holidaysCount).toBeUndefined();

    const places = await o.suites.leavePlaces(o.as('u-grace'));
    expect(places.offices).toEqual([{ id: 'o-1', name: 'Lagos', country: 'Nigeria', people: [{ id: 'u-omar', name: 'Omar Said' }] }]);
    expect(places.holidays.map((h) => [h.office, h.name, h.confirmed])).toEqual(expect.arrayContaining([
      [null, 'New Year’s Day', true], [null, 'Madaraka Day', true], ['Lagos', 'Independence Day', true],
    ]));
    expect(places.said).toContain('The Lagos office is in Nigeria. Omar Said works from it, and follows its public holidays.');
  });

  it('a change after the say-back, in any words, is read by the model and said back again before anything is written', async () => {
    const o = anOrganisationToSetUp({
      extract: async (prompt, history, tool) => {
        if (tool?.name === 'the_answers' && /14 days of sick leave a year is wrong/.test(String(history[0]?.content))) {
          return { answers: [{ key: 'kind:sick:days', answer: '10 a year' }] };
        }
        return theModel(prompt, history as any, tool);
      },
    });
    await o.talk('u-grace', ['Set up our employee leave process', POLICY, 'none', 'none', 'none']);
    const changed = await o.says('u-grace', '14 days of sick leave a year is wrong, it is 10');
    expect(changed).toMatch(/^I have changed that\. /);
    expect(changed).toContain('Each person has 10 days of sick leave a year.');
    expect(o.writes).toEqual([]);
  });
});

/**
 * EVERY POLICY PASTED WITH THE REQUEST (the Busara brief, B1.2). Grace pastes four policies and an invoice policy with "Please set up our rules
 * from them". She reads all of them back once, says yes once, and is never asked to paste what she has just pasted.
 */
const ALL_THE_POLICIES = `Here are our policies. Please set up our rules from them.
Leave policy. Each person has 24 days of annual leave a year. Leave needs the manager's approval. People should ask at least 5 working days before. No more than 2 people from one team may be away on the same day.
Spending policy. We spend in US dollars. A manager may approve up to USD 500. Anything above USD 500 also needs Peter Waweru, the Director of Research. Every request needs a quote or a receipt.
Time sheet policy. Everybody gives their hours each week against a project. The normal week is 40 hours.
Invoice policy. Our clients have 14 days to pay.
Review policy. Each person is reviewed every quarter. Their manager writes the review with them.`;
/* With no model to read what the whole message asks, the fixed words bring it to the set-up, and they read one line. */
const PASTED = `Set up our leave with these. ${ALL_THE_POLICIES}`.replace(/\n/g, ' ');

describe('every policy pasted with the request to set them up', () => {
  const answers: Record<string, string> = {
    days: '24', 'policy:kinds': 'annual', 'policy:notice': '5', approver: 'their manager', currency: 'USD', limit: '500', above: 'their manager, then Peter Waweru',
    hoursAWeek: '40', every: 'every quarter', writer: 'their manager',
  };
  const reads = (over: Record<string, unknown> = {}) => async (_prompt: string, history: { content: string }[], tool: any) => {
    const words = history[0].content;
    if (tool?.name === 'the_policies') {
      return { suites: ['leave', 'spend', 'time', 'reviews'], notHere: { name: 'Peter Waweru', title: 'Director of Research', above: 500 }, evidence: { what: 'quote', above: 0 }, paymentDays: 14, ...over };
    }
    /* The rules in the policies that what is said back does not hold, read beside it. */
    if (tool?.name === 'the_rules_not_held') return { notHeld: ['No more than 2 people from one team may be away on the same day', 'A receipt will do in place of a quote'] };
    if (tool?.name !== 'the_answers') return null;
    if (/make it 25 days/i.test(words)) return { answers: words.includes('- days:') ? [{ key: 'days', answer: '25' }] : [] };
    return { answers: Object.entries(answers).filter(([k]) => words.includes(`- ${k}:`)).map(([key, answer]) => ({ key, answer })) };
  };

  it('she reads them all back once, and one yes sets all of them', async () => {
    const o = anOrganisationToSetUp({ extract: reads() });
    const said = await o.says('u-grace', PASTED);
    console.log(`GRACE READS\n${said}`);
    for (const line of [
      'Each person has 24 days of leave a year.', 'Leave needs 5 days’ notice.', 'A leave request goes to the person’s manager.', 'People ask to spend in USD.', 'Every request needs a quote.',
      'People give their hours each week for Internal work, and for any project they are on.', 'Each person is asked for 40 hours a week.',
      'Peter Waweru, Director of Research, is not here yet. When you add Peter, spending above USD 500 will go to Peter after the manager. Until then it goes to an admin.',
      'Clients have 14 days to pay each invoice, unless their contract says otherwise.', 'No more than 2 people from one team may be away on the same day.', 'A receipt will do in place of a quote.',
      'Once a request is approved, finance pays it and marks it paid.',
    ]) expect(said).toContain(line);
    expect(said).not.toMatch(/paste it here|Before we start/);
    expect(said.match(/Is this right\?/g)).toHaveLength(1);
    expect(o.writes).toEqual([]);

    const done = await o.says('u-grace', 'yes');
    console.log(`AND AFTER THE YES\n${done}`);
    expect(done).toContain('I have set up leave requests, spending requests, time sheets and performance reviews, and they are switched on.');
    expect(['leave', 'spend', 'time', 'reviews'].map((s) => o.rows[s].isOn)).toEqual([true, true, true, true]);
    expect(o.rows.invoices.answers).toEqual({ paymentDays: 14 });
    expect((await o.suites.spendRules(o.as('u-grace'))).rules).toMatchObject({ evidence: { what: 'quote', above: 0 }, thresholds: [{ above: 500, steps: [['manager', 'admin'], ['admin']] }] });
  });

  it('the approver the policy named is put in once they are invited, and never over steps somebody has set since', async () => {
    const o = anOrganisationToSetUp({ extract: reads() });
    await o.talk('u-grace', [PASTED, 'yes']);
    o.prisma.assistantProposal.findMany = async () => o.proposals.filter((p) => p.state === 'ACCEPTED');
    /* Omar stands in for the person who has just joined under the name the policy gave. */
    o.prisma.organizationMembership.findFirst = async () => ({ userId: 'u-omar' });
    const joined = () => (o.assistant as any).theApproverThePolicyNamed('org-baridi', 'u-grace', [{ name: 'Peter Waweru', email: 'peter@baridi.test' }]);
    expect(await joined()).toBe('Peter Waweru now approves spending above 500 after the manager, as your spending policy says.');
    expect((await o.suites.spendRules(o.as('u-grace'))).rules.thresholds).toEqual([{ above: 500, steps: [['manager', 'admin'], [{ named: 'u-omar' }, 'admin']] }]);
    expect(await joined()).toBe('');
    /* Set up again from what is stored, the person named above the limit is still there. */
    const { rules } = await o.suites.spendRules(o.as('u-grace'));
    expect(theSpendingRowsOf(planFromStored('spend', { answers: { currency: 'USD', limit: 500 }, thresholds: rules.thresholds } as any))).toEqual(rules.thresholds);
  });

  it('a change is said back with the rest, and only what a suite cannot work without is asked', async () => {
    const o = anOrganisationToSetUp({ extract: reads() });
    await o.says('u-grace', PASTED);
    const changed = await o.says('u-grace', 'Make it 25 days of leave a year');
    expect(changed).toMatch(/^I have changed that\./);
    expect(changed).toContain('Each person has 25 days of leave a year.');
    expect(changed).toContain('Each person is asked for 40 hours a week.');
    expect(o.writes).toEqual([]);

    const noDays = anOrganisationToSetUp({ extract: async (p, h, t) => { const r: any = await reads({ suites: ['leave'], notHere: undefined })(p, h as any, t); return r?.answers ? { answers: r.answers.filter((a: any) => a.key !== 'days') } : r; } });
    expect(await noDays.says('u-grace', PASTED.replace('24 days', 'some days'))).toBe('How many days of leave does each person have in a year?');
  });

  it('pasted while one suite is being set up, they are read as all of them, never as the answer to its question', async () => {
    const o = anOrganisationToSetUp({ extract: reads() });
    await o.says('u-grace', 'Set up our time sheets');
    const said = await o.says('u-grace', ALL_THE_POLICIES);
    expect(said).toMatch(/^I have read your policies, and this is what I will set up from them\./);
    expect(o.proposals.filter((p) => p.state === 'PARKED')).toHaveLength(1);
  });

  it('somebody who may not set them up is told who may, and nothing is said back', async () => {
    const o = anOrganisationToSetUp({ extract: reads() });
    const said = await o.says('u-miriam', PASTED);
    expect(said).toContain('can set up how leave requests work in your organisation, so I have not changed anything.');
    expect(o.writes).toEqual([]);
  });

  /** The rows waiting as the database gives them, and enough of the roster for the next step to be said. */
  const asStored = (o: ReturnType<typeof anOrganisationToSetUp>) => {
    o.prisma.assistantProposal.findMany = async ({ where }: any = {}) => o.proposals.filter((p) => !where?.state || p.state === where.state);
    o.prisma.organizationMembership.count = async () => 6;
    (o.assistant as any).grounds.mayOpenHere = async () => ({ may: true });
    o.prisma.ground = { findFirst: async () => null, findMany: async () => [] };
    const members = o.prisma.organizationMembership.findMany;
    o.prisma.organizationMembership.findMany = async (x: any) => (await members(x)).map((m: any) => ({ role: 'MEMBER', ...m }));
    return o;
  };

  it('the yes ends a set-up of one of the suites left unfinished, and the reply says the next step', async () => {
    let times = 0;
    const o = asStored(anOrganisationToSetUp({ extract: async (p, h, t) => { if (t?.name === 'the_policies') times += 1; return reads()(p, h as any, t); } }));
    await o.says('u-grace', 'Set up performance reviews');
    const reviews = o.proposals[0];
    await o.says('u-grace', PASTED);
    expect(reviews.state).toBe('DROPPED');
    expect(times).toBe(1);
    const done = await o.says('u-grace', 'yes');
    console.log(`THE YES, WITH THE NEXT STEP\n${done}`);
    expect(o.proposals.filter((p) => p.state === 'PARKED')).toEqual([]);
    expect(done).toMatch(/\n\s*Next, you can [^\n]+$/);
  });

  it('a set-up waiting never takes a message that is another instruction, and still waits', async () => {
    const o = asStored(anOrganisationToSetUp({
      extract: async (p, h, t) => (t?.name === 'what_the_message_is' ? { is: 'request', means: { kind: /heads/.test(h[0].content) ? 'arrangement' : 'wants', about: '', parts: 1 } }
        : t?.name === 'the_arrangement' ? { duties: [{ duty: 'departmentHead', person: 'Omar Said', team: 'Finance' }] }
        : t?.name === 'who_it_is_for' ? { for: 'the_check_in' } : null),
    }));
    await o.says('u-grace', 'Set up performance reviews');
    const said = await o.says('u-grace', 'Omar Said heads Finance.');
    console.log(`ANOTHER INSTRUCTION\n${said}`);
    expect(said).toContain('Omar Said will head the Finance team.');
    expect(said).not.toMatch(/does not tell me|did not catch/);
    expect(o.proposals.find((p) => p.payload.suite === 'reviews').state).toBe('PARKED');
  });

  it('suites already on keep their rules when they are asked for again, and only what is said differently is said back', async () => {
    const wants = { suites: ['leave', 'time', 'spend', 'reviews'], invoices: true };
    const ask = 'Please switch on leave, time sheets, spending, invoices and performance reviews. Reviews are every quarter and the manager writes them.';
    const extract = async (p: string, h: any, t: any) => {
      if (t?.name === 'what_the_message_is') return { is: 'request', means: { kind: 'wants', guide: 'set_up_a_suite', about: '', parts: 1 } };
      if (t?.name === 'the_suites_they_want') return /25 days/.test(h[0].content) ? { suites: ['leave', 'time'], invoices: false } : wants;
      if (t?.name === 'the_policies' && !/Spending policy/.test(h[0].content)) return { suites: [] };
      if (t?.name === 'the_answers' && h[0].content.includes('Please switch on')) return { answers: [] };
      return reads()(p, h, t);
    };
    const o = asStored(anOrganisationToSetUp({ extract }));
    await o.talk('u-grace', [PASTED, 'yes']);
    o.writes.length = 0;
    const again = await o.says('u-grace', ask);
    console.log(`ASKED FOR AGAIN\n${again}`);
    expect(again).toContain('Leave requests, spending requests, time sheets and performance reviews are already switched on with their rules set, so I have not changed anything in them.');
    expect(again).toContain('Invoices are not one of the suites. They are followed in a “Collect what’s owed” check-in, and there is none yet.');
    expect(again.match(/Next, you can/g)).toHaveLength(1);
    expect(again).not.toMatch(/Before we start|paste it here|Who approves/);
    expect(o.writes).toEqual([]);

    const changed = await o.says('u-grace', 'Please have leave and time sheets on, and make it 25 days of leave a year');
    console.log(`ONE RULE SAID DIFFERENTLY\n${changed}`);
    expect(changed).toMatch(/^Time sheets are already switched on with their rules set, so I have not changed anything in them\./);
    expect(changed).toContain('This is what I will change.');
    expect(changed).toContain('Each person has 25 days of leave a year.');
    expect(changed).toContain('Leave needs 5 days’ notice.');
    expect(o.writes).toEqual([]);
    await o.says('u-grace', 'yes');
    expect((await o.suites.leaveRules(o.as('u-grace'))).rules).toMatchObject({ noticeDays: 5 });
  });

  it('policies pasted as the organisation was set up are read when she asks for them later, whatever became of the offer, and only for suites not set up yet', async () => {
    const all = { suites: ['leave', 'spend', 'time', 'reviews'], invoices: false };
    const ask = 'Please set up our rules from the policies I pasted';
    for (const state of ['PARKED', 'DECLINED']) {
      const o = asStored(anOrganisationToSetUp({
        extract: async (p, h, t) => {
          if (t?.name === 'what_the_message_is') return { is: 'request', means: { kind: 'wants', guide: 'set_up_a_suite', about: '', parts: 1 } };
          if (t?.name === 'the_suites_they_want') return all;
          if (t?.name === 'the_policies' && !h[0].content.includes('Spending policy')) return { suites: [] };
          return reads()(p, h as any, t);
        },
      }));
      const first = o.prisma.assistantProposal.findFirst;
      o.prisma.assistantProposal.findFirst = async (q: any) => (q.where.kind === 'suites_offer' ? o.proposals.find((p) => p.kind === 'suites_offer') ?? null : first(q));
      await o.prisma.assistantProposal.create({ data: { organizationId: 'org-baridi', personExternalId: 'p-grace', kind: 'suites_offer', summary: 'Your tools are switched off.', payload: { offered: all.suites, words: PASTED }, state } });
      const said = await o.says('u-grace', ask);
      console.log(`KEPT FROM THE START, ${state}\n${said}`);
      expect(said).toContain('I have read your policies, and this is what I will set up from them.');
      expect(said).toContain('Each person has 24 days of leave a year.');
      expect(said).not.toMatch(/paste it here/);
      await o.says('u-grace', 'yes');
      expect(all.suites.map((s) => o.rows[s].isOn)).toEqual([true, true, true, true]);
      expect(await o.says('u-grace', ask)).toContain('are already switched on with their rules set, so I have not changed anything in them.');
    }
  });

  it('suites asked for in one message with the rest of it split into parts are answered as one', async () => {
    const parts = ['Please switch on leave.', 'Switch on time sheets.', 'Switch on invoices.'];
    const o = asStored(anOrganisationToSetUp({
      extract: async (_p, h, t) => {
        const words = h[0].content.split('Their message: ').pop()!;
        if (t?.name === 'the_suites_they_want') return { suites: ['leave', 'time'], invoices: true };
        if (t?.name !== 'what_the_message_is') return null;
        return { is: 'request', means: { kind: 'wants', guide: /invoices\.$/.test(words) && words.length < 40 ? '' : 'set_up_a_suite', about: '', parts: 1, asks: words.length > 40 ? parts : [] } };
      },
    }));
    const said = await o.says('u-grace', 'Please switch on leave, time sheets and invoices for all of us.');
    console.log(`SPLIT, ANSWERED AS ONE\n${said}`);
    expect(said.match(/paste it here/g)).toHaveLength(1);
    expect(said).toContain('Invoices are not one of the suites.');
    expect(o.proposals.filter((p) => p.state === 'PARKED')).toHaveLength(1);
  });
});

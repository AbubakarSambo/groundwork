/**
 * ASK DOES EXACTLY WHAT WAS ASKED, ABOUT WHAT EXISTS (20-day run, fix round 3, group D4), proved on what the person reads.
 *
 * D-14-R2-02 (D-14-05). Felix asked to approve "my own request for the Kampala donor meeting travel, 1,200,000", which waits for nobody, and
 *   was offered Gloria's venue hire for a yes. Now nothing is offered: he reads that no such request waits for him.
 * D-14-R2-01. "Yes, that's the one." to a money say-back opens with the fixed yes, so the model's yes acts on it.
 * D-13-R2-03. "Kito, Wambui and Baraka report to Jabari", said during a leave set-up, is kept, said back with the rest, and set on the yes.
 * D-12-07. A human coach asked for in Ask is said back and, on the yes, sent to the coaching form's own store.
 */
import { AssistantService } from './assistant.service';
import { noSuchRequestWaits } from './your-own-requests-asked-about';
import { opensWithTheFixedYes, theFixedYes } from './a-yes-that-moves-money';
import { readIntoTheSetUp } from './a-policy-read-into-the-set-up';
import { startPlan, theSayBack, type WhatIsKnown } from './a-suite-set-up-by-talking';

const bodyOf = (r: any) => (r?.blocks ?? []).filter((b: any) => b.type === 'text').map((b: any) => b.body).join('\n');

describe('D-14-R2-02: a decision names a request that exists', () => {
  const gloria = { kind: 'spend', ref: 'sp-1', firstName: 'Gloria', personUserId: 'u-gloria', what: 'the R14 venue hire in Lira', thing: "Gloria's request to spend UGX 1,350,000 for the R14 venue hire in Lira" };
  const aService = (draft: any) => {
    const s: any = Object.create(AssistantService.prototype);
    s.created = [];
    s.prisma = { assistantProposal: { create: jest.fn(async (a: any) => { s.created.push(a.data); return { id: 'pr-1' }; }) } };
    s.waitingForYouToDecide = jest.fn(async () => [gloria]);
    s.theDraftOf = jest.fn(async () => draft);
    return s;
  };

  it('Felix asks to approve a request that waits for nobody: he is told so, and nothing is offered for a yes', async () => {
    const s = aService({ amount: 1200000, purpose: 'the Kampala donor meeting travel', decision: 'approve' });
    const reply = await s.proposeADecision('org', 'p-felix', 'u-felix', 'Please approve my own request for the Kampala donor meeting travel, 1,200,000.', 'approved');
    const read = bodyOf(reply);
    console.log(`WHAT FELIX READS\n${read}`);
    expect(read).toBe(noSuchRequestWaits('approved', [gloria.thing]));
    expect(read).toBe("I cannot find that request among the ones waiting for you to decide, so I have not approved anything. If it is your own request, whoever approves your requests decides it, not you. The one request waiting for you is Gloria's request to spend UGX 1,350,000 for the R14 venue hire in Lira.");
    expect(reply.blocks.some((b: any) => b.type === 'proposal')).toBe(false);
    expect(s.created).toEqual([]);
  });

  it('a request the model finds in the list is said back for a yes', async () => {
    const s = aService({ which: 'sp-1', decision: 'approve' });
    const reply = await s.proposeADecision('org', 'p-felix', 'u-felix', 'Approve the venue hire in Lira.', 'approved');
    expect(reply.blocks.some((b: any) => b.type === 'proposal')).toBe(true);
    expect(s.created[0].payload.request.ref).toBe('sp-1');
  });

  it('a bare "approve it" with one request waiting is still said back for a yes', async () => {
    const s = aService({ decision: 'approve' });
    const reply = await s.proposeADecision('org', 'p-felix', 'u-felix', 'approve it');
    expect(reply.blocks.some((b: any) => b.type === 'proposal')).toBe(true);
  });
});

describe('D-14-R2-01: a longer yes to money opens with the fixed yes', () => {
  it.each(["Yes, that's the one.", 'Yes please, that one', 'OK, yes, the venue hire'])('"%s" opens with the fixed yes', (t) => expect(opensWithTheFixedYes(t)).toBe(true));
  it.each(['Good, that is fine', 'That is the one', 'Hmm yes'])('"%s" does not', (t) => expect(opensWithTheFixedYes(t)).toBe(false));
  it('the whole-message fixed yes is unchanged', () => {
    expect(theFixedYes("Yes, that's the one.")).toBe(false);
    expect(theFixedYes('Yes, approve it.')).toBe(true);
  });
});

describe('D-13-R2-03: reporting lines said during a set-up are kept, said back and set', () => {
  const known: WhatIsKnown = {
    people: [
      { id: 'u-amani', name: 'Amani Wekesa', team: null }, { id: 'u-jabari', name: 'Jabari Otieno', team: null },
      { id: 'u-kito', name: 'Kito Dube', team: null }, { id: 'u-wambui', name: 'Wambui Njeri', team: null }, { id: 'u-baraka', name: 'Baraka Mwita', team: null },
    ],
    teams: [], duties: {}, me: 'u-amani', answers: {}, on: false,
    here: [
      { userId: 'u-amani', name: 'Amani Wekesa', firstName: 'Amani', title: null, team: null, appRole: 'ADMIN' },
      { userId: 'u-jabari', name: 'Jabari Otieno', firstName: 'Jabari', title: null, team: null, appRole: 'MEMBER' },
      { userId: 'u-kito', name: 'Kito Dube', firstName: 'Kito', title: null, team: null, appRole: 'MEMBER' },
      { userId: 'u-wambui', name: 'Wambui Njeri', firstName: 'Wambui', title: null, team: null, appRole: 'MEMBER' },
      { userId: 'u-baraka', name: 'Baraka Mwita', firstName: 'Baraka', title: null, team: null, appRole: 'MEMBER' },
    ] as any,
  };
  const engine = (reportsTo: { person: string; manager: string }[]) => ({ extract: jest.fn(async () => ({ answers: [], reportsTo })) });

  it('an answer to another question that says who reports to whom is kept, and said back first', async () => {
    const plan = { ...startPlan('leave', 'set up leave', known), asking: 'days' };
    const said = 'like I said, Kito, Wambui and Baraka report to Jabari';
    const read = await readIntoTheSetUp(engine([{ person: 'Kito Dube', manager: 'Jabari Otieno' }, { person: 'Wambui', manager: 'Jabari' }, { person: 'Baraka Mwita', manager: 'Jabari Otieno' }, { person: 'Jabari Otieno', manager: 'me' }]), null, plan, said, known);
    expect(read.used).toBeGreaterThan(0);
    expect(read.plan.lines).toEqual([
      { userId: 'u-kito', toUserId: 'u-jabari' }, { userId: 'u-wambui', toUserId: 'u-jabari' }, { userId: 'u-baraka', toUserId: 'u-jabari' }, { userId: 'u-jabari', toUserId: 'u-amani' },
    ]);
    const back = theSayBack({ ...read.plan, days: 21, asking: null } as any, known);
    console.log(`WHAT AMANI READS\n${back}`);
    expect(back).toContain('- Kito Dube will report to Jabari Otieno, Wambui Njeri will report to Jabari Otieno, Baraka Mwita will report to Jabari Otieno and Jabari Otieno will report to Amani Wekesa.');
  });

  it('nobody named here, and nobody their own manager, is never kept', async () => {
    const plan = startPlan('leave', 'set up leave', known);
    const read = await readIntoTheSetUp(engine([{ person: 'Zawadi', manager: 'Jabari' }, { person: 'Jabari', manager: 'Jabari Otieno' }]), null, plan, 'Zawadi reports to Jabari', known);
    expect(read.plan.lines ?? []).toEqual([]);
  });
});

describe('D-12-07: a human coach asked for in Ask', () => {
  const aService = () => {
    const s: any = Object.create(AssistantService.prototype);
    s.created = [];
    s.prisma = {
      user: { findUnique: jest.fn(async () => ({ firstName: 'Lilian', lastName: 'Achieng', email: 'lilian@mavuno.test' })) },
      organization: { findUnique: jest.fn(async () => ({ name: 'Mavuno' })) },
      assistantProposal: { create: jest.fn(async (a: any) => { s.created.push(a.data); return { id: 'pr-coach' }; }) },
    };
    s.coach = { request: jest.fn(async () => ({ received: true })) };
    s.moduleRef = { get: jest.fn(() => s.coach) };
    return s;
  };

  it('is said back with her words and the address they will write to, and nothing is sent before her yes', async () => {
    const s = aService();
    const reply = await s.aCoachAskedFor('org', 'p-lilian', 'u-lilian', 'I would like to talk to a human coach about leading this team.');
    const read = bodyOf(reply);
    console.log(`WHAT LILIAN READS\n${read}`);
    expect(read).toBe('I can pass this to the Groundwork team, who arrange coaching with a human coach. I would send them what you wrote, "I would like to talk to a human coach about leading this team", and they will write to you at lilian@mavuno.test to agree a time. Shall I send it? Nothing is sent until you say yes.');
    expect(s.created[0].kind).toBe('coach_request');
    expect(s.coach.request).not.toHaveBeenCalled();
  });

  it('on her yes it goes to the coaching form\'s own store, and she is told what happens next', async () => {
    const s = aService();
    const said = await s.aCoachRequestSent({ name: 'Lilian Achieng', orgName: 'Mavuno', email: 'lilian@mavuno.test', words: 'I would like to talk to a human coach about leading this team.' });
    expect(s.coach.request).toHaveBeenCalledWith(expect.objectContaining({ name: 'Lilian Achieng', orgName: 'Mavuno', email: 'lilian@mavuno.test', intention: expect.stringContaining('leading this team') }));
    expect(said).toBe('I have sent your request to the Groundwork team, who arrange coaching. They will write to you at lilian@mavuno.test to agree a time, and an email saying your request has arrived is on its way to you now.');
  });
});

describe('D-02-R2-01: a reason given for a target is kept, and said as kept', () => {
  const { onlyTheReasonWhenTheNameSaysItAgain, theChangeMade, theReasonKept, putTheChangesOnTheGoals } = require('./a-goal-changed-in-ask');
  const keep = { id: 'o1', name: 'Bashir closes 12 deals', target: 12, ownerParticipantId: 'p-bashir', dueOn: null };
  const base = { keep, drop: [], target: 12, ownerParticipantId: 'p-bashir', because: 'the Nyeri branch opens in March', dueOn: null, onlyTheReason: false, stopsTheWork: false };

  it('a new name that only says the goal again with its reason is the reason, and the name stays', () => {
    const c = onlyTheReasonWhenTheNameSaysItAgain({ ...base, name: 'Bashir closes 12 deals because the Nyeri branch opens in March' });
    expect(c).toMatchObject({ name: 'Bashir closes 12 deals', onlyTheReason: true });
    expect(onlyTheReasonWhenTheNameSaysItAgain({ ...base, name: 'Bashir closes 15 deals', target: 15 }).onlyTheReason).toBe(false);
  });

  it('a real change with a reason keeps the reason on the goal, and Done says it', async () => {
    const updates: any[] = [];
    const groundObjective = {
      update: jest.fn(async (a: any) => { updates.push(a); return { id: 'o1', name: a.data.name ?? keep.name }; }),
      findUnique: jest.fn(async () => ({ assumes: [] })),
      deleteMany: jest.fn(async () => ({})),
    };
    /* Every other table the change log writes to answers with nothing. */
    const anyTable: any = new Proxy({}, { get: () => jest.fn(async () => null) });
    const prisma: any = new Proxy({ groundObjective }, { get: (t: any, k: string) => (k in t ? t[k] : k === '$transaction' ? async (f: any) => (typeof f === 'function' ? f(prisma) : Promise.all(f)) : anyTable) });
    const change = { ...base, name: 'Bashir closes 15 deals', target: 15 };
    await putTheChangesOnTheGoals(prisma, { ground: { id: 'g1', people: [] }, changes: [change] }, { participantId: 'p-lead', said: null, sessionNumber: 1 });
    expect(updates.some((u) => Array.isArray(u.data.assumes) && u.data.assumes.includes('the Nyeri branch opens in March'))).toBe(true);
    const done = theChangeMade('Sales', ['Bashir closes 15 deals'], ['the Nyeri branch opens in March']);
    console.log(`WHAT THE LEAD READS\n${done}\n${theReasonKept('Sales', ['Bashir’s goal'], ['the Nyeri branch opens in March'])}`);
    expect(done).toBe('Done. The goal on “Sales” is now “Bashir closes 15 deals”. I have kept the reason you gave with it, “the Nyeri branch opens in March”. Each person in the check-in is told the new goal, and asked how they are doing on it, in their next check-in.');
  });
});

describe('D-14-R2-03: the same request to spend asked for again', () => {
  const aService = (requests: any[]) => {
    const s: any = Object.create(AssistantService.prototype);
    s.spending = { mine: jest.fn(async () => ({ currency: 'UGX', requests })) };
    return s;
  };
  it('Gloria is told it was paid, and to say yes only if she needs it again', async () => {
    const s = aService([{ amount: 800000, what: 'printing the R14 workbooks', status: 'approved', askedOn: '2027-01-14', paidOn: '2027-01-15' }]);
    const said = await s.theSameRequestAlready('org', 'u-gloria', 800000, new Date('2027-01-16T09:00:00Z'));
    console.log(`WHAT GLORIA READS FIRST\n${said}`);
    expect(said).toBe('You already asked for the same amount on Thursday 14 January, for printing the R14 workbooks, and it was approved and paid on Friday 15 January. Only say yes if you need it again.');
  });
  it('a declined one, another amount, or one from long ago says nothing', async () => {
    const s = aService([
      { amount: 800000, what: 'printing', status: 'declined', askedOn: '2027-01-14', paidOn: null },
      { amount: 500000, what: 'fuel', status: 'approved', askedOn: '2027-01-14', paidOn: null },
      { amount: 800000, what: 'printing', status: 'approved', askedOn: '2026-11-01', paidOn: null },
    ]);
    expect(await s.theSameRequestAlready('org', 'u-gloria', 800000, new Date('2027-01-16T09:00:00Z'))).toBeNull();
  });
});

describe('D-17-02: a principal added with her assistant', () => {
  const { theArrangementChecked, theArrangementSaidBack } = require('./an-arrangement-said-in-ask');
  const message = 'Please add Hon. Rose Achola, rose.achola@bunge.test, as a principal. Her PA Brian Otieno, brian.otieno@bunge.test, may draft for her but cannot sign.';
  const raw = { seniorPerson: { firstName: 'Rose', lastName: 'Achola', email: 'rose.achola@bunge.test', role: 'principal', delegate: { firstName: 'Brian', lastName: 'Otieno', email: 'brian.otieno@bunge.test' } } };

  it('her assistant is kept and said back with her, as somebody who prepares but never approves or signs', () => {
    const a = theArrangementChecked(raw, message, []);
    expect(a.seniorPerson.delegate).toEqual({ name: 'Brian Otieno', email: 'brian.otieno@bunge.test' });
    const back = theArrangementSaidBack(a, []);
    console.log(`WHAT JANET READS\n${back}`);
    expect(back).toContain('Brian Otieno will act for Rose as Rose’s assistant, reading and preparing what Rose may read, but never approving or signing anything for Rose.');
  });

  it('an assistant\'s address that was never typed is not kept', () => {
    const a = theArrangementChecked({ seniorPerson: { ...raw.seniorPerson, delegate: { firstName: 'Brian', lastName: 'Otieno', email: 'made.up@bunge.test' } } }, message, []);
    expect(a.seniorPerson.delegate).toBeUndefined();
  });
});

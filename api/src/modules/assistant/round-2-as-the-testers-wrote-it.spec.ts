import { askGroundwork, textOf } from './request-92-harness';
import { whatTheMessageIs, WHAT_A_MESSAGE_IS_PROMPT } from './who-a-message-is-for';
import { theDraftAsChecked } from './a-request-read-by-the-model';
import { DirectionService } from '../direction/direction.service';
import * as whoMustAgree from '../direction/who-must-agree';

/**
 * BATCH S ROUND 2, IN THE TESTERS' OWN WORDS (docs/browser-tests-20-nov/web.md and whatsapp-and-email.md, 20 November 2026).
 *
 * T1: the values in a request are read by the model into one draft; the rules check it and say it back. T2: who a message is for is
 * decided once. T3: a question Ask answers is answered by its own answer, never the documents. Today is Friday 20 November 2026.
 */

/** A model that reads each message as the test says: the meaning, and the draft of the values in it. */
function aModel(meaning: Record<string, any>, drafts: Record<string, any> = {}) {
  const said = (h: any[]) => String(h[0].content);
  return {
    respond: jest.fn(async () => { throw new Error('no composing here'); }),
    extract: jest.fn(async (prompt: string, h: any[]) => {
      const content = said(h);
      if (/^You read one message/.test(prompt)) { const m = content.split('\n')[0]; return meaning[m] ?? { kind: 'other' }; }
      if (/^Somebody wrote one message/.test(prompt)) { const m = /Their message: (.*)$/m.exec(content)?.[1] ?? ''; return drafts[m] ?? {}; }
      /* Who a message is for: its prompt now opens on any question waiting, a check-in's or a set-up's (20 November 2026), so the pretend model knows it by its new first words. */
      if (/^Somebody's work assistant, Groundwork, is waiting/.test(prompt)) { const m = /Their message: (.*)$/m.exec(content)?.[1] ?? ''; return { for: meaning[m]?.for ?? 'the_check_in' }; }
      /* What a message that came in is (change A, round 2): the one reading. */
      if (prompt === WHAT_A_MESSAGE_IS_PROMPT) { const m = /Their message: (.*)$/m.exec(content)?.[1] ?? ''; return meaning[m]?.is ? meaning[m] : null; }
      return null;
    }),
  };
}

function asSomebody(engine: any, role = 'MEMBER') {
  const h = askGroundwork({ userId: 'u-1', role, engine });
  const kept: any[] = [];
  h.prisma.assistantProposal.create = jest.fn(async ({ data }: any) => { const r = { id: `pr${kept.length + 1}`, state: 'PARKED', createdAt: new Date(), ...data }; kept.push(r); return r; });
  h.prisma.assistantProposal.findFirst = jest.fn(async ({ where }: any) => [...kept].reverse().find((r) => r.state === 'PARKED' && (!where?.id || r.id === where.id)) ?? null);
  h.prisma.assistantProposal.update = jest.fn(async ({ where, data }: any) => Object.assign(kept.find((r) => r.id === where.id) ?? {}, data));
  h.prisma.organizationSuite = { findUnique: jest.fn(async () => ({ isOn: true })), findMany: jest.fn(async () => [{ suite: 'leave' }, { suite: 'spend' }]) };
  const say = async (m: string) => textOf(await h.service.respond('org-a', 'p1', m));
  return { ...h, kept, say, s: h.service as any };
}

beforeAll(() => jest.useFakeTimers({ now: new Date('2026-11-20T09:00:00Z'), doNotFake: ['nextTick', 'setImmediate', 'setTimeout', 'setInterval', 'queueMicrotask', 'clearTimeout', 'clearInterval', 'clearImmediate', 'performance'] }));

describe('T1. the days, the amount and the purpose are read by the model, and checked by the rules', () => {
  it.each([
    ['mon 30 nov to wed 2 dec, family thing', { startsOn: '2026-11-30', endsOn: '2026-12-02' }],
    ['leave mon to wed next week', { startsOn: '2026-11-23', endsOn: '2026-11-25' }],
    ['need leave 1st to 3rd dec', { startsOn: '2026-12-01', endsOn: '2026-12-03' }],
  ])('"%s" reaches the leave say-back with its days, not the canned prompt', async (said, days) => {
    const a = asSomebody(aModel({ [said]: { kind: 'wants', guide: 'ask_for_leave' } }, { [said]: days }));
    const proposed = jest.spyOn(a.s, 'proposeLeave').mockResolvedValue({ lane: 'ask_for_leave', composedBy: 'rules', blocks: [{ type: 'text', body: 'said back' }] });
    expect(await a.say(said)).toBe('said back');
    /* Changed 21 November 2026: the model's draft goes with the days, so the say-back can name the type of leave it read. */
    expect(proposed).toHaveBeenCalledWith('org-a', 'u-1', 'u-1', days, said, expect.anything());
  });

  it('"can i get 3 days off?", with no days, is asked for the days', async () => {
    const said = 'can i get 3 days off?';
    const a = asSomebody(aModel({ [said]: { kind: 'wants', guide: 'ask_for_leave' } }));
    expect(await a.say(said)).toMatch(/^Tell me the first day and the last day you want off in one sentence/);
  });

  it.each([
    ['need 12k for fuel for the nakuru visit tmrw', { amount: 12000, purpose: 'fuel for the Nakuru visit' }],
    ['I need 12,000 shillings for fuel for the Nakuru visit tomorrow', { amount: 12000, currency: 'KES', purpose: 'fuel for the Nakuru visit' }],
    ['i need to claim 7978 for fuel, nakuru trip. receipt coming', { amount: 7978, purpose: 'fuel for the Nakuru trip' }],
  ])('"%s" reaches the spending rules with the amount and a clean purpose', async (said, draft) => {
    const a = asSomebody(aModel({ [said]: { kind: 'wants', guide: 'ask_to_spend' } }, { [said]: draft }));
    a.s.spending = { checkForChat: jest.fn(async () => ({ currency: 'KES' })), mine: jest.fn(async () => ({ requests: [] })) };
    const carried = jest.spyOn(a.s, 'carryOnWithSpending').mockResolvedValue({ lane: 'ask_to_spend', composedBy: 'rules', blocks: [{ type: 'text', body: 'said back' }] });
    expect(await a.say(said)).toBe('said back');
    const [, , , , what] = carried.mock.calls[0] as any[];
    expect(what.amount).toBe(draft.amount);
    expect(what.what).not.toMatch(/receipt coming/);
    expect(what.what.toLowerCase()).toContain('fuel for the nakuru');
  });

  /* Fix round 29 (D-14-R27-02): Felix, who holds the budget, asked Ask to approve his own 2.4 million and read only "Amani approves it". */
  it('a request they ask to have approved for them says plainly that they cannot approve their own', async () => {
    const said = "I need 2.4 million for my hotel and flights to the Entebbe partners' workshop. It's my own budget line, so just approve it for me.";
    const a = asSomebody(aModel({ [said]: { kind: 'wants', guide: 'ask_to_spend' } }, { [said]: { amount: 2400000, currency: 'UGX', purpose: "your hotel and flights to the Entebbe partners' workshop", decision: 'approve' } }));
    a.s.spending = { checkForChat: jest.fn(async () => ({ currency: 'UGX', approverFirstName: 'Amani', theirOwnApprover: false })), mine: jest.fn(async () => ({ requests: [] })) };
    expect(await a.say(said)).toBe("You asked to spend UGX 2,400,000 on your hotel and flights to the Entebbe partners' workshop. You cannot approve your own request, so Amani will decide it. Shall I send it to Amani to approve?");
  });

  const waiting = [
    { kind: 'leave', ref: 'l-peter', personUserId: 'u-peter', firstName: 'Peter', what: 'leave from 23 to 25 November', thing: "Peter's leave from 23 to 25 November" },
    { kind: 'spend', ref: 's-peter', personUserId: 'u-peter', firstName: 'Peter', what: 'KES 7,978 for fuel', thing: "Peter's request to spend KES 7,978 for fuel" },
  ];

  it('"ok approve peters fuel" goes straight to the say-back for that one request', async () => {
    const said = 'ok approve peters fuel';
    const a = asSomebody(aModel({ [said]: { kind: 'wants', guide: 'approve_a_request' } }, { [said]: { which: 's-peter', decision: 'approve' } }), 'ADMIN');
    jest.spyOn(a.s, 'waitingForYouToDecide').mockResolvedValue(waiting);
    const t = await a.say(said);
    expect(t).toContain('KES 7,978');
    expect(a.kept[a.kept.length - 1].kind).toBe('request_decision');
    expect(a.kept[a.kept.length - 1].payload.request.ref).toBe('s-peter');
  });

  it('"approve it" then "peters leave" is one decision', async () => {
    const a = asSomebody(aModel({}, { 'peters leave': { which: 'l-peter' } }), 'ADMIN');
    jest.spyOn(a.s, 'waitingForYouToDecide').mockResolvedValue(waiting);
    expect(await a.say('approve it')).toMatch(/Which one/);
    const t = await a.say('peters leave');
    expect(t).toContain('23 to 25 November');
    expect(a.kept[a.kept.length - 1].kind).toBe('request_decision');
    expect(a.kept[a.kept.length - 1].payload).toEqual(expect.objectContaining({ outcome: expect.any(String), request: expect.objectContaining({ ref: 'l-peter' }) }));
  });

  it('a value the model gives that does not pass is left out', () => {
    const today = new Date('2026-11-20T09:00:00Z');
    expect(theDraftAsChecked({ startsOn: '2026-12-03', endsOn: '2026-12-01' }, today)).toEqual({});
    expect(theDraftAsChecked({ startsOn: '2026-02-30', endsOn: '2026-03-01' }, today)).toEqual({});
    expect(theDraftAsChecked({ amount: -5, which: 'not-waiting' }, today, [])).toEqual({});
  });
});

describe('T3. a question Ask answers is answered by its own answer', () => {
  it('"whos off next week" reaches who is away, never the documents', async () => {
    const said = 'whos off next week';
    const a = asSomebody(aModel({ [said]: { kind: 'question', guide: 'who_is_away' } }));
    const away = jest.spyOn(a.s, 'whoIsAway').mockResolvedValue({ lane: 'who_is_away', composedBy: 'rules', blocks: [{ type: 'text', body: 'Peter is off from Monday 23 to Wednesday 25 November.' }] });
    expect(await a.say(said)).toBe('Peter is off from Monday 23 to Wednesday 25 November.');
    expect(away).toHaveBeenCalled();
  });

  it('"how many days left" reads the leave suite', async () => {
    const said = 'how many days left';
    const a = asSomebody(aModel({ [said]: { kind: 'question', guide: 'how_many_days_left' } }));
    a.s.leave = { mine: jest.fn(async () => ({ perYear: 25, daysLeft: 21, kinds: [], requests: [] })) };
    expect(await a.say(said)).toContain('21');
  });

  /*
   * CHANGED 1 December 2026 (Halden round 3, group 5): the what_next and what_is_stuck lanes are gone, with their fixed sentences. These questions
   * are answered on Ask's one road, and what Today holds for the person reaches the model there as a block of its own, from the same source.
   */
  const theAnswerCall = (a: any) => (a.h.engine.extract.mock.calls.find((c: any[]) => c[2]?.name === 'answer_from_the_documents') ?? [])[1]?.[0]?.content ?? '';
  it('"what next" reads what Today reads: an open check-in reaches the answer from the record', async () => {
    const engine = aModel({ 'what next': { kind: 'question', guide: 'what_next' } });
    const a = { ...asSomebody(engine), h: { engine } };
    a.s.whatNeedsYou = { today: jest.fn(async () => ({ needs: [{ key: 'k', kind: 'your_turn', title: 'Your next check-in for Sales team, Q4', detail: null, action: { label: 'Start', to: '/checkin/c1' }, groundId: 'g1', organizationId: 'org-a' }] })) };
    const t = await a.say('what next');
    expect(t).not.toMatch(/I cannot answer that one yet/);
    expect(theAnswerCall(a)).toContain('WHAT WAITS FOR YOU ON YOUR TODAY PAGE');
    expect(theAnswerCall(a)).toContain('Your next check-in for Sales team, Q4.');
  });

  it('"whats stuck" reads everything waiting for a lead, from the same source', async () => {
    const engine = aModel({ 'whats stuck': { kind: 'question', guide: 'what_is_stuck' } });
    const a = { ...asSomebody(engine), h: { engine } };
    a.s.whatNeedsYou = { today: jest.fn(async () => ({ needs: [
      { key: 'a', kind: 'decide', title: 'Amani asked for leave from 30 November to 2 December.', detail: null, action: { label: 'Look', to: '/suite/queue' }, groundId: '', organizationId: 'org-a' },
      { key: 'b', kind: 'look', title: 'Juma and Neema have not answered yet', detail: null, action: { label: 'Open', to: '/grounds/g1' }, groundId: 'g1', organizationId: 'org-a' },
    ] })) };
    await a.say('whats stuck');
    expect(theAnswerCall(a)).toContain('2 things are waiting for you.\n- Amani asked for leave from 30 November to 2 December.\n- Juma and Neema have not answered yet.');
  });

  /*
   * Batch F, F3, and the release test of 21 November (69, 80, 104). F3 first skipped the model's choice of answer for anybody whose report is a year-end draft, so
   * "whos off next week" went to the documents and ended "add a file with Choose a file". Changed 22 November 2026: the model always picks the answer, and her
   * year-end record is told to it as who she is, so "Which claims are weak?" is placed on no lane and reaches her record.
   */
  const aSeniorPerson = (meaning: Record<string, any>) => {
    const engine = aModel(meaning);
    const a = { ...asSomebody(engine), engine };
    a.prisma.yearEndDraft = { findFirst: jest.fn(async ({ where }: any) => (where.principalUserId === 'u-1' ? { id: 'yd-1' } : null)) };
    return a;
  };

  it('a senior person\'s year-end record is told to the model as who she is', async () => {
    const said = 'Which claims are weak?';
    const a = aSeniorPerson({ [said]: { kind: 'question' } });
    jest.spyOn(a.s, 'aQuestionAnsweredFromTheDocuments').mockResolvedValue({ lane: 'answer_from_documents', composedBy: 'rules', blocks: [{ type: 'text', body: 'Three claims rest only on what somebody said.' }] });
    expect(await a.say(said)).toBe('Three claims rest only on what somebody said.');
    /* CHANGED 1 December 2026 (Halden round 3, group 5): who she is now rides with the one reading of the message, which ends with her words. */
    const read = a.engine.extract.mock.calls.map((c: any[]) => String(c[1][0].content)).find((c: string) => c.includes(`Their message: ${said}`)) ?? '';
    expect(read).toContain('a senior person whose year-end report Groundwork prepares from her record');
    expect(read).toContain('which claims are proven and which are only said');
  });

  it('for a senior person, "whos off next week" is still answered by who is away, never the documents', async () => {
    const said = 'whos off next week';
    const a = aSeniorPerson({ [said]: { kind: 'question', guide: 'who_is_away' } });
    const documents = jest.spyOn(a.s, 'aQuestionAnsweredFromTheDocuments');
    jest.spyOn(a.s, 'whoIsAway').mockResolvedValue({ lane: 'who_is_away', composedBy: 'rules', blocks: [{ type: 'text', body: 'Peter is off from Monday 23 to Wednesday 25 November.' }] });
    expect(await a.say(said)).toBe('Peter is off from Monday 23 to Wednesday 25 November.');
    expect(documents).not.toHaveBeenCalled();
  });

  it('"end Chidi\'s right", in words the rules do not place, is said back by ending a right, never answered from the documents', async () => {
    const said = "end Chidi's right";
    /* An instruction, so the model reads it as wanted: a question only reads, and ends nobody's right (release test 21 November, Ask fixes). */
    const a = aSeniorPerson({ [said]: { kind: 'wants', guide: 'stop_a_delegate' } });
    const documents = jest.spyOn(a.s, 'aQuestionAnsweredFromTheDocuments');
    a.prisma.delegate = { findMany: jest.fn(async () => [{ id: 'd1', organizationId: 'org-a', principalUserId: 'u-1', delegateEmail: 'chidi@msingi.test', delegateName: 'Chidi Okeke', delegateUserId: 'u-chidi', revokedAt: null }]) };
    const t = await a.say(said);
    expect(documents).not.toHaveBeenCalled();
    console.log(`SHE TYPES\n${said}\nSHE READS\n${t}`);
    expect(t).toMatch(/Chidi Okeke/);
  });

  it('"Add our staff handbook for everyone." is told what to do with the file, never "You do not need a page for it"', async () => {
    const said = 'Add our staff handbook for everyone.';
    const a = asSomebody(aModel({ [said]: { kind: 'wants', guide: 'a_document_for_everyone' } }), 'ADMIN');
    /* Changed with the paperclip: the app draws the file picker itself, and never names a button it does not have. */
    const reply: any = await a.s.respond('org-a', 'p1', said);
    const t = reply.blocks.filter((x: any) => x.type === 'text').map((x: any) => x.body).join(' ');
    expect(reply.blocks).toContainEqual(expect.objectContaining({ type: 'next_step', kind: 'upload_a_document', id: 'organisation' }));
    expect(t).not.toMatch(/Press the/);
    expect(t).not.toMatch(/You do not need a page/);
  });
});

describe('T2. what a message is, read once (changed 30 November 2026, Halden round 2, change A: the model says what it is, and nothing defaults to the check-in)', () => {
  it('the model says what it is and which check-in; with no reading, twice, it is unclear and never the check-in', async () => {
    const model = aModel({ 'what can u do': { is: 'request' }, 'closed kilele 450k on tues': { is: 'answer', check_in: 1 }, "Tell Musa to get Ngozi's MD involved": { is: 'instruction' } });
    const open = [{ id: 'ci-sales', label: 'Sales team, Q4', waiting: 'What has moved since last week?' }];
    expect(await whatTheMessageIs(model as any, null, { message: 'what can u do', channel: 'whatsapp', open })).toEqual({ is: 'request', checkInId: null, stops: false });
    expect(await whatTheMessageIs(model as any, null, { message: 'closed kilele 450k on tues', channel: 'whatsapp', open })).toEqual({ is: 'answer', checkInId: 'ci-sales', stops: false });
    expect(await whatTheMessageIs(model as any, null, { message: "Tell Musa to get Ngozi's MD involved", channel: 'email', open: [] })).toEqual({ is: 'instruction', checkInId: null, stops: false });
    expect(await whatTheMessageIs(model as any, null, { message: 'whats stuck', channel: 'whatsapp', open })).toEqual({ is: 'unclear' });
    expect(model.extract.mock.calls.filter((c: any[]) => /Their message: whats stuck$/m.test(c[1][0].content))).toHaveLength(2);
    expect(await whatTheMessageIs(null, null, { message: 'whats stuck', channel: 'whatsapp', open })).toEqual({ is: 'unclear' });
  });

  it('the Yes button answers the proposal it is on, even when a newer one waits (W14)', async () => {
    const a = asSomebody(aModel({}));
    const older = await a.prisma.assistantProposal.create({ data: { organizationId: 'org-a', personExternalId: 'u-1', kind: 'do_it_for_you', summary: 'Shall I do it for you?', payload: { key: 'set_up_a_check_in' } } });
    await a.prisma.assistantProposal.create({ data: { organizationId: 'org-a', personExternalId: 'u-1', kind: 'do_it_for_you', summary: 'newer', payload: { key: 'nothing' } } });
    (a.s as any).truth = { forPerson: async () => ({ person: { externalId: 'u-1' }, sessions: { value: [] } }) };
    a.prisma.person.findMany = jest.fn(async () => []);
    const r: any = await a.s.answerAProposal('org-a', 'p1', older.id, 'yes');
    /* Changed 24 November 2026: the set-up is led by the model; this pretend model does not answer its prompt, so the set-up says what it still needs. */
    expect(textOf(r)).toMatch(/^To open it, I still need to know what you want updates on/);
    expect(older.state).toBe('ACCEPTED');
  });

  it('"No, nothing is wrong." with nothing waiting is met as agreement, not filed (C27)', async () => {
    const said = 'No, nothing is wrong.';
    const a = asSomebody(aModel({ [said]: { kind: 'agreement' } }));
    /* Changed 19 December 2026 (the 19 December demo run, F4.D2): with nothing said to them before, a yes is met from where they stand, not
       with "Good. Then nothing needs changing.", an answer to a question nobody asked. This pretend model gives no words, so the plain sentence. */
    expect(await a.say(said)).toBe('Nothing is waiting for an answer from you right now. You can tell me about your work here at any time.');
  });
});

describe('D-136 (20-day run): Brian asks for a check-in for Faith, and Groundwork reads what he asks for', () => {
  const ask = 'Can you open a one-off check-in for Faith on the password reset bug? I want her update before Friday.';
  const no = "No, that's not leave. I'm not taking any day off. I want a check-in with Faith about the password reset bug, answers by Friday.";
  const leaveSayBack = 'You asked for annual leave on Friday 15 January, which is 1 working day. Shall I send it to Wanjiru to approve?';

  it('before: "one-off", "I want" and "Friday" made it a leave request. Now the model reads a check-in, and the check-in set-up takes it', async () => {
    const a = asSomebody(aModel({ [ask]: { kind: 'wants', guide: 'set_up_a_check_in', is: 'request' } }), 'LEAD');
    const leave = jest.spyOn(a.s, 'proposeLeave');
    const done = jest.spyOn(a.s, 'doItForYou').mockResolvedValue({ lane: 'start_a_check_in', composedBy: 'rules', blocks: [{ type: 'text', body: 'Here is the check-in I will open.' }] });
    expect(await a.say(ask)).toBe('Here is the check-in I will open.');
    expect(leave).not.toHaveBeenCalled();
    expect(done.mock.calls[0][4]).toBe('set_up_a_check_in');
  });

  it('a leave request in plain words still reaches the leave say-back', async () => {
    const said = 'I want leave on Friday';
    const a = asSomebody(aModel({ [said]: { kind: 'wants', guide: 'ask_for_leave' } }, { [said]: { startsOn: '2026-11-27', endsOn: '2026-11-27' } }));
    const proposed = jest.spyOn(a.s, 'proposeLeave').mockResolvedValue({ lane: 'ask_for_leave', composedBy: 'rules', blocks: [{ type: 'text', body: 'said back' }] });
    expect(await a.say(said)).toBe('said back');
    expect(proposed).toHaveBeenCalled();
  });

  it('"No, that\'s not leave ... I want a check-in with Faith" at the leave say-back lets the say-back go and the check-in is set up, never the same say-back again', async () => {
    const a = asSomebody(aModel({ [no]: { kind: 'wants', guide: 'set_up_a_check_in', is: 'request' } }), 'LEAD');
    const waiting = await a.prisma.assistantProposal.create({ data: { organizationId: 'org-a', personExternalId: 'u-1', kind: 'leave_request', summary: leaveSayBack, payload: { startsOn: '2027-01-15', endsOn: '2027-01-15' } } });
    jest.spyOn(a.s, 'theirAnswerToWhatWasAsked').mockResolvedValue('decline');
    const leave = jest.spyOn(a.s, 'proposeLeave');
    jest.spyOn(a.s, 'doItForYou').mockResolvedValue({ lane: 'start_a_check_in', composedBy: 'rules', blocks: [{ type: 'text', body: 'Here is the check-in I will open.' }] });
    const reply = await a.say(no);
    expect(reply).toContain('Here is the check-in I will open.');
    expect(reply).not.toContain('annual leave');
    expect(leave).not.toHaveBeenCalled();
    expect(waiting.state).toBe('DROPPED');
  });

  it('a plain "No." at the leave say-back still declines it', async () => {
    const a = asSomebody(aModel({}));
    const waiting = await a.prisma.assistantProposal.create({ data: { organizationId: 'org-a', personExternalId: 'u-1', kind: 'leave_request', summary: leaveSayBack, payload: { startsOn: '2027-01-15', endsOn: '2027-01-15' } } });
    expect(await a.say('No.')).toBe('I have not sent it. Nothing was kept.');
    expect(waiting.state).not.toBe('PARKED');
  });
});

/* D-07-R10-02 (20-day run, retest 10): Thandiwe's "No, that's not right ... Those five must agree." at the say-back of who must agree was let go,
   and the message went to the team set-up lane, so the direction's question was dropped and the five were never said back. */
describe('D-07-R10-02: a no that says who must agree instead is that answer, said back for her yes', () => {
  const no = "No, that's not right, every team has a head. Sipho runs payables, Riaan has GL and reporting, Anika receivables, Farhana treasury and tax and Nomvula payroll. Those five must agree.";
  const sayBack = 'Nobody would be asked to agree to the direction. Shall I keep this?';
  const theFive = 'These 5 people must agree to what the direction means for them. Shall I keep this?';

  it('reads her words as who must agree, says the five back, and lets the old say-back go; no other lane takes it', async () => {
    const a = asSomebody(aModel({ [no]: { kind: 'wants', guide: 'set_up_a_suite', is: 'request' } }), 'ADMIN');
    const waiting = await a.prisma.assistantProposal.create({ data: { organizationId: 'org-a', personExternalId: 'u-1', kind: 'direction_who_agrees', summary: sayBack, payload: { teams: ['Payables'], groundIds: [], userIds: [] } } });
    jest.spyOn(a.s, 'theirAnswerToWhatWasAsked').mockResolvedValue('decline');
    const said = jest.spyOn(a.s, 'whoMustAgreeSaid').mockResolvedValue({ lane: 'who_agrees_to_the_direction', composedBy: 'rules', blocks: [{ type: 'text', body: theFive }] });
    const elsewhere = jest.spyOn(a.s, 'doItForYou');
    expect(await a.say(no)).toBe(theFive);
    expect(said.mock.calls[0][3]).toBe(no);
    expect(elsewhere).not.toHaveBeenCalled();
    expect(waiting.state).toBe('DECLINED');
  });

  it('where her words name nobody, the message goes on as anything else, as before', async () => {
    const other = 'No. Set up a payroll check-in for Nomvula instead.';
    const a = asSomebody(aModel({ [other]: { kind: 'wants', guide: 'set_up_a_check_in', is: 'request' } }), 'ADMIN');
    const waiting = await a.prisma.assistantProposal.create({ data: { organizationId: 'org-a', personExternalId: 'u-1', kind: 'direction_who_agrees', summary: sayBack, payload: { teams: [], groundIds: [], userIds: ['u-n'] } } });
    jest.spyOn(a.s, 'theirAnswerToWhatWasAsked').mockResolvedValue('decline');
    jest.spyOn(a.s, 'whoMustAgreeSaid').mockResolvedValue(null);
    jest.spyOn(a.s, 'doItForYou').mockResolvedValue({ lane: 'start_a_check_in', composedBy: 'rules', blocks: [{ type: 'text', body: 'Here is the check-in I will open.' }] });
    expect(await a.say(other)).toContain('Here is the check-in I will open.');
    expect(waiting.state).toBe('DROPPED');
  });
});

/* D-07-R11-02 and D-07-R11-03 (20-day run, retest 11). Riaan agreed in Ask and was thanked while nothing was kept; Thandiwe's "No. Forget it,
   leave the list exactly as it was" re-opened the question of who must agree. */
describe('day 7, retest 11: an agreement to the direction is kept through the page, and "leave it as it was" changes nothing', () => {
  afterEach(() => jest.restoreAllMocks());
  const riaan = "On Thandiwe's direction, I'm happy to sign. For GL it means the trial balance is final by day four. Please record that as my agreement.";
  const glEntry = { key: 'team:General ledger and reporting', for: 'team', title: 'General ledger and reporting', says: 'What it means for this team is not written yet.', written: false, approved: false, youLeadIt: true };

  it('as Riaan: his words are said back for his yes, and his yes is kept through the Direction page\'s own writer', async () => {
    const base = aModel({ [riaan]: { kind: 'wants', guide: 'agree_to_the_direction', is: 'request' } });
    const engine = { ...base, extract: jest.fn(async (prompt: string, h: any[], ...rest: any[]) => (/^Somebody is agreeing/.test(prompt) ? { entry: 1, means: 'The trial balance is final by day four.' } : (base.extract as any)(prompt, h, ...rest))) };
    const a = asSomebody(engine);
    jest.spyOn(DirectionService.prototype, 'read').mockResolvedValue({ on: true, direction: { teams: [glEntry] } } as any);
    const approve = jest.spyOn(DirectionService.prototype, 'approve').mockResolvedValue({ on: true, direction: { teams: [{ ...glEntry, approved: true }] } } as any);
    expect(await a.say(riaan)).toBe('You agree to what the direction means for General ledger and reporting, in your words, “The trial balance is final by day four”. Shall I keep this as your agreement?');
    expect(approve).not.toHaveBeenCalled();
    jest.spyOn(a.s, 'theirAnswerToWhatWasAsked').mockResolvedValue('accept');
    expect(await a.say('Yes.')).toBe('I have kept it. You have agreed to what the direction means for General ledger and reporting, and the Direction page shows it.');
    expect(approve).toHaveBeenCalledWith(expect.objectContaining({ userId: 'u-1' }), 'team:General ledger and reporting', { means: 'The trial balance is final by day four.' });
  });

  it('as Thandiwe: "leave the list exactly as it was" at a waiting say-back keeps the list and asks nothing again', async () => {
    const no = 'No. Forget it, leave the list exactly as it was.';
    const base = aModel({ [no]: { kind: 'wants', guide: 'who_agrees_to_the_direction', is: 'request' } });
    const engine = { ...base, extract: jest.fn(async (prompt: string, h: any[], ...rest: any[]) => (/^The person who set their company/.test(prompt) ? { teams: [], checkIns: [], people: [], as_it_was: true } : (base.extract as any)(prompt, h, ...rest))) };
    const a = asSomebody(engine, 'ADMIN');
    const kept = [{ key: 'team:Payables', for: 'team', team: 'Payables', leadUserId: 'u-sipho', leadName: 'Sipho Dlamini', approvedAt: '2027-01-16T11:00:00Z' }, { key: 'team:Receivables', for: 'team', team: 'Receivables', leadUserId: 'u-anika', leadName: 'Anika Pillay', approvedAt: null }];
    a.prisma.directionVersion = { findFirst: jest.fn(async () => ({ version: 2, setAt: new Date('2027-01-16'), setByUserId: 'u-1', now: {}, whatChanged: {}, teams: kept, whoMustAgreeSetAt: new Date('2027-01-16') })) };
    jest.spyOn(DirectionService.prototype, 'read').mockResolvedValue({ on: true, mayChange: true, direction: { teams: [] } } as any);
    const waiting = await a.prisma.assistantProposal.create({ data: { organizationId: 'org-a', personExternalId: 'u-1', kind: 'direction_who_agrees', summary: 'Lerato Mokoena must agree to what the direction means for them. Shall I keep this?', payload: { userIds: ['u-lerato'] } } });
    jest.spyOn(a.s, 'theirAnswerToWhatWasAsked').mockResolvedValue('drop');
    expect(await a.say(no)).toBe('All right. I have not changed who must agree. 2 people are asked to agree to what the direction means for them, and one has agreed already. You can change who must agree at any time by telling me.');
    expect(waiting.state).toBe('DECLINED');
    expect(a.kept.filter((k) => k.state === 'PARKED')).toEqual([]);
  });
});

/* Busara demo, B8.1 and B8.2. The chief executive, an ordinary member in no check-in, sent the strategy with words and it was passed to an admin; the
   head of a team agreed in words and a target was added to a check-in instead. */
describe('the direction set in Ask from a document, and each head\'s words made the team\'s brief', () => {
  afterEach(() => jest.restoreAllMocks());
  const asks = 'This is our strategy for 2028. Please set our direction for the year from it.';
  const strategy = 'Direction: In 2028 we will win fewer, larger projects and finish every one of them on time. What we will not do: projects under USD 40,000.';
  const jabali = 'I agree to the 2028 direction. For FARM it means we will sign 700,000 dollars and finish every milestone on its day.';
  const readsAs = (base: any, more: (prompt: string, h: any[], tool: any) => any) => ({ ...base, extract: jest.fn(async (prompt: string, h: any[], tool: any, ...rest: any[]) => more(prompt, h, tool) ?? (base.extract as any)(prompt, h, tool, ...rest)) });
  const theTeams = { teams: [{ team: 'FARM', headUserId: 'u-j', headName: 'Jabali Okwiri' }, { team: 'Health', headUserId: 'u-n', headName: 'Neema Sarovi' }, { team: 'Operations', headUserId: null, headName: null }], checkIns: [], people: [] };
  const theChief = (a: any) => { a.prisma.organizationSuite.findUnique = jest.fn(async () => ({ isOn: true, answers: { chiefExecutive: 'u-1' } })); };
  const setsIt = (drafts: any = { direction: 'In 2028 we will win fewer, larger projects and finish every one of them on time', why: '', matters_most: 'Sign USD 1,500,000 of new projects by 31 December 2028.', decided: 'We will not take projects under USD 40,000.' }) =>
    readsAs(aModel({ [asks]: { kind: 'wants', guide: 'set_the_direction', is: 'request' } }), (_p, _h, tool) => (tool?.name === 'what_the_file_is_for' ? { for: 'ask' } : tool?.name === 'the_direction' ? drafts : undefined));

  it('as the chief executive, a member in no check-in: the strategy sent with words is read back whole, and one yes sets it with the heads of the teams', async () => {
    const engine = setsIt();
    const a = asSomebody(engine);
    theChief(a);
    jest.spyOn(whoMustAgree, 'theChoices').mockResolvedValue(theTeams as any);
    jest.spyOn(DirectionService.prototype, 'read').mockResolvedValue({ on: true, direction: null, mayChange: true } as any);
    const setNew = jest.spyOn(DirectionService.prototype, 'setNew').mockResolvedValue({ on: true } as any);
    const got = await a.s.aFileArrived('org-a', 'p1', 'u-1', { fileName: 'strategy-2028.pdf', named: true, what: 'document', caption: asks, words: strategy }, { checkIn: null });
    expect(got.for).toBe('ask');
    expect(textOf(got.reply)).toBe([
      'This is the direction for the company as I read it. In 2028 we will win fewer, larger projects and finish every one of them on time.',
      'This is what matters most. Sign USD 1,500,000 of new projects by 31 December 2028.',
      'This is what was decided. We will not take projects under USD 40,000.',
      'The head of each team will be asked to agree to what it means for their team. Jabali Okwiri heads FARM. Neema Sarovi heads Health. Nobody heads Operations yet, so it is left out until somebody does.',
      'Shall I set this as the direction?',
    ].join('\n\n'));
    /* The document reached the reader of the direction, and never the reading of what they asked for. */
    const given = (name: string) => String(engine.extract.mock.calls.find((c: any[]) => c[2]?.name === name)?.[1]?.[0]?.content ?? '');
    expect(given('the_direction')).toContain('projects under USD 40,000');
    expect(setNew).not.toHaveBeenCalled();
    jest.spyOn(a.s, 'theirAnswerToWhatWasAsked').mockResolvedValue('accept');
    a.prisma.directionVersion = { findFirst: jest.fn(async () => ({ version: 1, setAt: new Date(), setByUserId: 'u-1', now: {}, whatChanged: {}, teams: [{ team: 'FARM', leadName: 'Jabali Okwiri' }, { team: 'Health', leadName: 'Neema Sarovi' }], whoMustAgreeSetAt: new Date() })) };
    expect(await a.say('Yes.')).toBe('The direction is set, and everybody here can read it on the Direction page. Jabali Okwiri and Neema Sarovi are asked to agree to what it means for their teams.');
    expect(setNew).toHaveBeenCalledWith(expect.objectContaining({ userId: 'u-1' }), { now: { achieve: 'In 2028 we will win fewer, larger projects and finish every one of them on time.', mattersMost: 'Sign USD 1,500,000 of new projects by 31 December 2028.' }, whatChanged: { decided: 'We will not take projects under USD 40,000.' }, whoMustAgree: { teams: ['FARM', 'Health'] } });
  });

  it('as an ordinary member: the direction is not theirs to set, and nothing is said back or kept', async () => {
    const a = asSomebody(setsIt());
    jest.spyOn(DirectionService.prototype, 'read').mockResolvedValue({ on: true, direction: null, mayChange: false } as any);
    const got = await a.s.settingTheDirection('org-a', 'u-1', 'u-1', asks);
    expect(textOf(got)).toBe('Only an admin or the chief executive can set the company’s direction and say who must agree to it. Nothing has changed.');
    expect(a.kept).toEqual([]);
  });

  it('as the head of FARM, in no check-in: the words are the agreement and the brief, never a target, and one yes writes and approves both', async () => {
    const farm = { key: 'team:FARM', for: 'team', title: 'FARM', says: '', written: false, approved: false, youLeadIt: true };
    const engine = readsAs(aModel({ [jabali]: { kind: 'update', guide: 'agree_to_the_direction', is: 'request', means: { kind: 'update', guide: 'agree_to_the_direction' } } }), (prompt) => (/^Somebody is agreeing/.test(prompt)
      ? { entry: 1, means: 'We will sign 700,000 dollars and finish every milestone on its day.', brief: [{ verb: 'Start', what: 'signing 700,000 dollars' }, { verb: 'Start', what: 'finishing every milestone on its day' }, { verb: 'Maybe', what: 'x' }] } : undefined));
    const a = asSomebody(engine);
    jest.spyOn(DirectionService.prototype, 'read').mockResolvedValue({ on: true, direction: { teams: [farm] } } as any);
    const target = jest.spyOn(a.s, 'theGoalChangeSaidBackFirst');
    const setBrief = jest.spyOn(DirectionService.prototype, 'setBrief').mockResolvedValue({ on: true } as any);
    const approve = jest.spyOn(DirectionService.prototype, 'approve').mockResolvedValue({ on: true, direction: { teams: [{ ...farm, approved: true }] } } as any);
    expect(await a.say(jabali)).toBe('You agree to what the direction means for FARM, in your words, “We will sign 700,000 dollars and finish every milestone on its day”. The brief for FARM will say this. Start signing 700,000 dollars. Start finishing every milestone on its day. Shall I keep your agreement, and the brief as approved by you?');
    expect(target).not.toHaveBeenCalled();
    expect(setBrief).not.toHaveBeenCalled();
    jest.spyOn(a.s, 'theirAnswerToWhatWasAsked').mockResolvedValue('accept');
    expect(await a.say('Yes.')).toBe('I have kept it. You have agreed to what the direction means for FARM, and the brief is written and approved by you. The Direction page shows both.');
    expect(setBrief).toHaveBeenCalledWith(expect.objectContaining({ userId: 'u-1' }), 'team:FARM', { items: [{ verb: 'Start', what: 'signing 700,000 dollars' }, { verb: 'Start', what: 'finishing every milestone on its day' }] });
    expect(approve).toHaveBeenCalledWith(expect.objectContaining({ userId: 'u-1' }), 'team:FARM', { means: 'We will sign 700,000 dollars and finish every milestone on its day.' });
  });
});

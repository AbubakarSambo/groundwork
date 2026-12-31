import { askGroundwork, textOf } from './request-92-harness';
import { askStartersFor } from './ask-name';
import { route } from './the-router-is-deterministic';
import { isAQuestion } from './a-question-is-answered-from-the-documents';
import { THE_GUIDE, mayUse, whyTheyMayNot } from './what-the-assistant-can-do';
import { whatTheModelSaid } from './ask-understands-with-the-model';
import { CHECK_IN_SETUP_PROMPT, saidBack, theModelsTurn, whatIsStillMissing } from './a-check-in-set-up-by-talking';
import { anAddressForANumberOnly } from '../auth/a-workspace-for-somebody-new';
import { AssistantService } from './assistant.service';
/* CHANGED 31 DECEMBER 2026: a refusal is now worded by the writer on the way out (why-not-is-said-by-the-writer.spec.ts). No writer runs here, so these
   read the reason itself as the code decides it and hands it over: who may, who may not, and why are held exactly as before. */
beforeEach(() => { jest.spyOn(AssistantService.prototype as any, 'whyNotSaidToThem').mockImplementation(async (_o: any, _p: any, _m: any, reply: any) => reply); });

/* The usual end of a check-in is said back before the yes (D-165), worked out from today, so the day is read as a day here. */
const withTheUsualEnd = (s: string) => s.replace(/runs until \w+ \d+ \w+ \d{4}\./g, 'runs until (the usual end).');


/**
 * ASK AS A GUIDE, AS EACH READER READS IT (Batch S, groups S5 and S6; Hafsah, 19 November 2026).
 *
 * "What can you help me with?" in any words, the first-open list, "How do I...?" with the offer to do it, and a check-in set up by
 * talking, one step at a time. Every answer is read from the one guide in what-the-assistant-can-do.ts. Each test reads the sentences
 * the person reads, for an admin, a lead and a member.
 */

/** A fake model: it reads the message the way the test says, and nothing else. */
function aModelThatReads(reading: (content: string) => any) {
  return { respond: jest.fn(async () => { throw new Error('no composing here'); }), extract: jest.fn(async (prompt: string, h: any[]) => (/You read one message/.test(prompt) ? reading(h[0].content) : null)) };
}

function asReader(role: 'ADMIN' | 'MEMBER', runsOne: boolean, engine?: any) {
  const h = askGroundwork({ userId: 'u-1', role, engine, participants: runsOne ? [{ groundId: 'g1', partyType: 'INITIATOR' }, { groundId: 'g1', partyType: 'PARTICIPANT' }] : [{ groundId: 'g1', partyType: 'PARTICIPANT' }] });
  /* The proposals are kept, so a yes reaches what was asked. */
  const kept: any[] = [];
  h.prisma.assistantProposal.create = jest.fn(async ({ data }: any) => { const r = { id: `pr${kept.length + 1}`, state: 'PARKED', createdAt: new Date(), ...data }; kept.push(r); return r; });
  h.prisma.assistantProposal.findFirst = jest.fn(async () => [...kept].reverse().find((r) => r.state === 'PARKED') ?? null);
  h.prisma.assistantProposal.update = jest.fn(async ({ where, data }: any) => Object.assign(kept.find((r) => r.id === where.id) ?? {}, data));
  h.prisma.person.findMany = jest.fn(async ({ where }: any) => where?.active === false ? [] : [
    { externalId: 'u-1', displayName: 'Grace Achieng', managerExternalId: null, active: true, email: 'grace@baridi.co.ke' },
    { externalId: 'm', displayName: 'Mercy Wairimu', managerExternalId: 'u-1', active: true, email: 'mercy@baridi.co.ke' },
    { externalId: 'k', displayName: 'Kevin Omondi', managerExternalId: 'u-1', active: true, email: 'kevin@baridi.co.ke' },
  ]);
  (h.service as any).truth = { forPerson: async () => ({ person: { externalId: 'u-1' }, sessions: { value: [] } }) };
  const say = async (m: string) => {
    const r: any = await h.service.respond('org-a', 'p1', m);
    return { lane: r.lane, text: textOf(r) };
  };
  return { ...h, say, kept };
}

/* An admin and a lead may add to the Desk, by the Desk's one rule (mayAddToTheDesk, D-06-R3-01). */
const ADMIN = { isAGuest: false, takesPartInOne: true, hasOneToUse: true, runsOne: false, isAnAdmin: true, mayAddToTheDesk: true, leaveIsOn: true, spendingIsOn: true, contextIsHere: true };
const LEAD = { ...ADMIN, isAnAdmin: false, runsOne: true };
const MEMBER = { ...ADMIN, isAnAdmin: false, mayAddToTheDesk: false };

describe('"What can you help me with?", as each reader reads it', () => {
  it('an admin reads what an admin does first, each with an example, and how to ask how', async () => {
    const r = await asReader('ADMIN', false).say('What can you help me with?');
    expect(r.lane).toBe('what_can_you_do');
    expect(r.text).toBe([
      'Here is what I can help you with.',
      'You can set up a check-in to hear from people regularly about their work. For example, say "Get updates from my team on deals, payments and visits."',
      'You can get a quarterly or an annual report. For example, say "Get me a quarterly report."',
      'You can set up how leave, spending, time sheets or reviews work. For example, say "Set up our leave process."',
      'You can add a document to the Desk for everyone in your organisation to open. For example, say "Add our staff handbook for everyone."',
      'You can connect Slack, Teams or WhatsApp. For example, say "Connect WhatsApp."',
      'You can read the role map. For example, say "Show me the role map."',
      'You can also ask me how to do anything in Groundwork, for example "How do I change my phone number?". I will tell you where it is on screen, and do it for you when I can.',
    ].join('\n\n'));
  });

  it('a lead reads what a lead does first', async () => {
    const r = await asReader('MEMBER', true).say('what can you do');
    expect(r.text.split('\n\n').slice(0, 5)).toEqual([
      'Here is what I can help you with.',
      'You can set up a check-in to hear from people regularly about their work. For example, say "Get updates from my team on deals, payments and visits."',
      'You can ask how your team is doing. For example, say "How is my team doing?"',
      'You can ask who has not checked in yet. For example, say "Who has not checked in?"',
      'You can add a document or a rule to a check-in you run. For example, say "Add our price list to my check-in."',
    ]);
    expect(r.text).not.toContain('role map');
  });

  it('a member reads their own check-in and their own work, and nothing a lead or an admin does', async () => {
    const r = await asReader('MEMBER', false).say('help');
    expect(r.text).toContain('You can ask what you said you would do. For example, say "What did I say I would do?"');
    expect(r.text).not.toMatch(/quarterly|role map|how your team is doing|Set up our leave/);
    expect(r.text).not.toMatch(/private|between you and me/);
  });

  it('is recognised in other words, by the model, and answered the same', async () => {
    const engine = aModelThatReads((c) => (/good for/.test(c) ? { kind: 'help' } : { kind: 'other' }));
    const r = await asReader('MEMBER', false, engine).say('I am new here, what is this thing good for');
    expect(r.lane).toBe('what_can_you_do');
    expect(r.text).toMatch(/^Here is what I can help you with\./);
  });
});

/* D-06-R3-01: Sipho, a lead, read "Only an admin can add a document for the whole organisation here", though the Desk lets a lead add one. */
describe('who may add a document to the Desk, as each reader reads it', () => {
  const desk = THE_GUIDE.find((g) => g.key === 'a_document_for_everyone')!;
  it('an admin and a lead may, by the Desk\'s one rule; a member is told who can', () => {
    expect(mayUse(desk, ADMIN as any)).toBe(true);
    expect(mayUse(desk, { ...MEMBER, mayAddToTheDesk: true } as any)).toBe(true);
    expect(mayUse(desk, MEMBER as any)).toBe(false);
    expect(whyTheyMayNot(desk, MEMBER as any)).toBe('Only an admin or a lead can add a document to the Desk for everyone in your organisation to open here.');
  });
});

describe('the first-open list, for each reader', () => {
  it('an admin, a lead and a member each see their own role first, four to six lines, none cut off', () => {
    expect(askStartersFor(ADMIN)).toEqual(['How do I set up a check-in?', 'Get a quarterly report.', 'Set up our leave process.', 'Add a document for the whole organisation.', 'What did I say I would do?', 'What is my check-in for, and who reads it?']);
    expect(askStartersFor(LEAD)).toEqual(['How do I set up a check-in?', 'How is my team doing?', 'Add a document or some context to my check-in.', 'Get a quarterly report.', 'What did I say I would do?', 'What is my check-in for, and who reads it?']);
    expect(askStartersFor(MEMBER)).toEqual(['What did I say I would do?', 'What is my check-in for, and who reads it?', 'When is my next check-in?', "What are the company's priorities right now?", 'Ask for leave.', 'Ask to spend money.']);
  });

  it('the person who looks after HR is offered setting up leave', () => {
    expect(askStartersFor({ ...MEMBER, looksAfterHr: true })[0]).toBe('Set up our leave process.');
  });

  /*
   * CHANGED 1 December 2026 (Halden round 3, group 5): "How is my team doing?" and the other questions the read-only lanes answered have no rule
   * on the words any more. A question is placed by the one reading and answered from the record, so a line offered is either placed by a rule
   * that does something, or is a question; neither is the shrug. "Get a quarterly report." lost its rule too: the one reading reads it as a
   * request for a report, which starts a report on request (checked below).
   */
  it('every line offered is answered by a lane or from the record, never the shrug', () => {
    for (const g of THE_GUIDE) if (g.starter && g.key !== 'quarterly_report') expect(route(g.starter).lane === 'unplaced' && !/^Ask (for leave|to spend)/.test(g.starter) && !isAQuestion(g.starter)).toBe(false);
  });

  it('"Get a quarterly report.", read as a request for a report, starts a report on request', async () => {
    const engine = { respond: jest.fn(async () => { throw new Error('no composing here'); }), extract: jest.fn(async (_p: string, _h: any[], tool: any) => (tool?.name === 'what_they_mean' ? { kind: 'report' } : null)) };
    const l = asReader('MEMBER', true, engine);
    const start = jest.fn(async () => ({ said: 'I can put a quarterly report together from your check-ins. What should it cover?' }));
    (l.service as any).reportsOnRequest = { start, hear: jest.fn(async () => null), openRequestOf: jest.fn(async () => null) };
    const r = await l.say('Get a quarterly report.');
    expect(start).toHaveBeenCalled();
    expect(r.text).toBe('I can put a quarterly report together from your check-ins. What should it cover?');
  });
});

describe('"How do I...?"', () => {
  const howTo = (key: string) => aModelThatReads((c) => (/How do I|how do we|How can I/i.test(c) ? (key ? { kind: 'how_to', guide: key } : { kind: 'question' }) : { kind: 'other' }));

  /* Changed 11 December 2026 (channels month, run 6, chat is king): the number is changed here by asking, said back for a yes, never pointed at Settings. */
  it('a member asking how to change her phone number is asked for the number, so it is changed here', async () => {
    const r = await asReader('MEMBER', false, howTo('change_your_phone_number')).say('How do I change my phone number?');
    expect(r.lane).toBe('how_do_i');
    expect(r.text).toBe('Which number should it be? Write it with the country code, for example "Change my number to +254 712 345 678".');
  });

  /* Updated 23 November 2026: anyone may add people unless an admin chose "Only admins" (Hafsah, 22 November), so this reader's
     organisation chose it. */
  it('a member asking how to add someone to Groundwork, where an admin chose "Only admins", is told an admin does it', async () => {
    const m = asReader('MEMBER', false, howTo('invite_someone'));
    m.prisma.organization.findUnique = jest.fn(async () => ({ name: 'Baridi', guestsMayJoin: false, whoMayAddPeople: 'ADMINS' }));
    const r = await m.say('How do I add someone to Groundwork?');
    /* The guide's words for inviting changed 20 December 2026 (the demo run, F5.D1): setting up a team is inviting its people, read the same on every door. */
    expect(r.text).toBe('Only an admin can set up your team or your office by inviting its people to your organisation here, so ask one of your admins to do it.');
  });

  /* Changed 11 December 2026 (chat is king): inviting is done here by asking, so the reader is asked who, never sent to People. */
  it('a member where anyone may add people is asked who to invite, not told an admin does it (Hafsah, 21 November 2026)', async () => {
    const m = asReader('MEMBER', false, howTo('invite_someone'));
    m.prisma.organization.findUnique = jest.fn(async () => ({ name: 'Baridi', guestsMayJoin: false, whoMayAddPeople: 'ANYONE' }));
    const r = await m.say('How do I add someone to Groundwork?');
    expect(r.text).toBe('Who should I invite? Tell me each person\'s name, their email address or WhatsApp number, and the area they work in, for example "Amina Yusuf, amina@example.com, finance".');
  });

  /* The steps gained one sentence (Hafsah, 21 November 2026): a member the organisation lets add people reads the same steps, and has no role to choose. */
  it('an admin asking the same is asked who to invite', async () => {
    const r = await asReader('ADMIN', false, howTo('invite_someone')).say('How do I add someone to Groundwork?');
    expect(r.text).toBe('Who should I invite? Tell me each person\'s name, their email address or WhatsApp number, and the area they work in, for example "Amina Yusuf, amina@example.com, finance".');
  });

  /*
   * Changed 1 December 2026 (Halden round 3, group 6, chat is king): asking how to set up a check-in starts the set-up here, on WhatsApp too, as
   * asking how to apply for leave starts leave. It used to give the web steps and ask "Shall I do it for you?", which on WhatsApp read "This is
   * done in Groundwork on the web". Nothing is opened before the say-back and her yes, as before.
   */
  it('a lead asking how to set up a check-in is taken straight into it, and nothing is opened', async () => {
    const l = asReader('MEMBER', true, howTo('set_up_a_check_in'));
    const create = jest.fn();
    (l.service as any).grounds = { create, mayOpenHere: async () => ({ may: true, waits: false }) };
    const r = await l.say('How do I set up a check-in?');
    /* This fake model reads only "How do I...", so the set-up falls back to saying what it still needs. */
    expect(r.text).toBe('To open it, I still need to know what you want updates on, who should be in it and how often they should check in.');
    expect(r.text).not.toMatch(/on the web|Press Start a check-in/);
    expect(create).not.toHaveBeenCalled();
  });

  it('asking how to add people to a check-in is taken into the set-up too, never sent to the web', async () => {
    const l = asReader('MEMBER', true, howTo('add_people_to_a_check_in'));
    const r = await l.say('How do I add someone to my check-in?');
    expect(r.text).not.toMatch(/on the web|Setup tab/);
  });

  /*
   * CHANNELS MONTH, RUN 9, R9-22. Amani, an admin whose own Monday check-in waited for his yes, wrote "Add Juma and Rehema from field to the
   * Monday check-in" and read "Only the lead who runs the check-in can add people to a check-in you run, ... so ask them to do it": a lead
   * who did not exist, and himself to ask. Somebody who runs none is taken into the set-up, which adds them; a refusal names nobody who is not there.
   */
  it('an admin who runs no check-in yet, adding people, is taken into the set-up and never told to ask a lead', async () => {
    const engine = aModelThatReads((c) => (/Add Juma/.test(c) ? { kind: 'wants', guide: 'add_people_to_a_check_in' } : { kind: 'other' }));
    const a = asReader('ADMIN', false, engine);
    const r = await a.say('Add Juma and Rehema from field to the Monday check-in. They don\'t use email.');
    expect(r.lane).toBe('start_a_check_in');
    expect(r.text).not.toMatch(/Only |ask them|lead who runs|you run/);
  });

  it('somebody who runs none, asking for what is done in a check-in you run, is told so truthfully', async () => {
    const r = await asReader('MEMBER', false, howTo('share_a_report')).say('How do I send the report to my team?');
    /* From their own check-ins and the organisation's rule on opening one (retest 25, D-20-R25-04). */
    expect(r.text).toBe('That is done by the person who runs a check-in, and you do not run one here. In a check-in you are in, say it in your next check-in there, and the person who runs it will have it. If you want one of your own, tell me what you want updates on, and I will set it up with you.');
  });

  /* D-06-R6-01: Thandiwe asked Ask to take Craig, who had left, off Orion and read that it cannot remove people, while People has Remove on every row. */
  it('an admin who wants somebody who has left taken off is pointed to Remove on People; a member is told an admin does it', async () => {
    const engine = aModelThatReads((c) => (/left us last week/.test(c) ? { kind: 'wants', guide: 'remove_someone' } : { kind: 'other' }));
    const asked = 'Craig Naidoo from Receivables left us last week. Please take him off Orion completely, he keeps showing up when I pick who owns a goal.';
    const admin = await asReader('ADMIN', false, engine).say(asked);
    console.log(`WHAT THE ADMIN READS\n${admin.text}`);
    expect(admin.text).toBe('Open People in the menu. On that person’s row, press Remove, then press Remove again to say you are sure. They lose access and their seat is freed, and what they shared stays in the check-ins they were part of.');
    const member = await asReader('MEMBER', false, engine).say(asked);
    expect(member.text).not.toContain('press Remove');
    expect(member.text).toMatch(/admin/);
  });

  /*
   * CHANGED 1 December 2026 (Halden round 3, group 5): a question is answered on Ask's one road, which reads what the organisation wrote down (the
   * Desk) first, before the record. It is checked there, not by the name of the lane that used to answer it.
   */
  it('a question about the organisation’s own rules still goes to what the organisation wrote down first', async () => {
    const l = asReader('MEMBER', false, howTo(''));
    const r = await l.say('How do we handle expenses?');
    /* CHANGED in channels month, run 8: this harness's model gives no answer, which used to be said as "ask me again" on the documents' lane.
       It is now kept to be answered later (NotReachedNow); the road it took is what this checks, below. */
    expect(r.lane).toBe('left_without_a_reply:web');
    expect((l.service as any).knowledge.retrieve).toHaveBeenCalledWith('org-a', 'u-1', 'How do we handle expenses?');
    expect(r.text).not.toMatch(/I cannot answer that one yet/);
  });

  it('a how-to the model names from outside the guide is read as a question, and help and how-to are never read without the guide', () => {
    expect(whatTheModelSaid({ kind: 'how_to', guide: 'nothing_like_it' }, new Set(['invite_someone']))?.kind).toBe('question');
    expect(whatTheModelSaid({ kind: 'help' })?.kind).toBe('question');
    expect(whatTheModelSaid({ kind: 'how_to', guide: 'invite_someone' }, new Set(['invite_someone']))).toEqual({ kind: 'how_to', about: null, parts: 1, guide: 'invite_someone' });
  });

  it('every thing Ask says it can do starts its own action on a yes, and never the shrug', async () => {
    for (const g of THE_GUIDE.filter((x) => x.askCanDoIt)) {
      const l = asReader('ADMIN', true);
      /* CHANGED 1 December 2026 (Halden round 3, group 5): a quarterly report is now a report on request, the one place a report is written, so
         the service is given one here, as the app gives it. */
      (l.service as any).reportsOnRequest = { start: jest.fn(async () => ({ said: 'I can put a quarterly report together from your check-ins. What should it cover?' })), hear: jest.fn(async () => null), openRequestOf: jest.fn(async () => null) };
      const r: any = await (l.service as any).doItForYou('org-a', 'p1', 'u-1', 'u-1', g.key).catch((e: any) => ({ blocks: [{ type: 'text', body: `threw ${e?.message}` }] }));
      expect(r).not.toBeNull();
      expect(textOf(r)).not.toMatch(/I cannot answer that one yet|^threw/);
    }
  });
});

/**
 * Changed 24 November 2026 (Hafsah, after a set-up on her own WhatsApp failed): the set-up was a form that asked what, then who, then how
 * often, in fixed sentences. The model leads it now, so this fake model answers the set-up's prompt as Gemini would, one turn for each thing
 * Grace says. What is still checked is the product's part: who is reached at which address, the say-back word for word, and nothing opened
 * before her yes. The fixed questions and thePeopleIn are gone, so the tests of them now test the same promises on theModelsTurn.
 */
function aSetUpModel(turns: Record<string, any>) {
  return {
    respond: jest.fn(async () => { throw new Error('no composing here'); }),
    extract: jest.fn(async (prompt: string, h: any[]) => {
      if (prompt !== CHECK_IN_SETUP_PROMPT) return null;
      const m = /Their new message: ([\s\S]*)$/.exec(String(h[0].content))?.[1] ?? '';
      return turns[m] ?? { reply: 'Go on.' };
    }),
  };
}

describe('a check-in set up by talking, turn by turn, as Grace the lead reads it', () => {
  /* The WhatsApp invitation is said as it goes: in the organisation's night it waits for seven in the morning (D-138). These tests read the
     day's wording, so they run at ten in the morning UTC, whatever hour the suite is run at; they failed every night before. */
  beforeAll(() => jest.useFakeTimers({ now: new Date(`${new Date().toISOString().slice(0, 10)}T10:00:00Z`), doNotFake: ['nextTick', 'setImmediate', 'setTimeout', 'setInterval', 'queueMicrotask', 'clearTimeout', 'clearInterval', 'clearImmediate', 'performance'] }));
  afterAll(() => jest.useRealTimers());
  const GRACE = aSetUpModel({
    'Set up a check-in': { reply: 'Happy to. What do you want updates on? Mercy Wairimu and Kevin Omondi report to you, if they are the people.' },
    'Deals, payments and visits': { reply: 'Deals, payments and visits it is. Who should be in it?', newCheckIns: [{ updatesOn: 'deals, payments and visits' }] },
    'Mercy\nJuma Otieno juma@baridi.co.ke +254 712 345 678': { reply: 'Mercy Wairimu and Juma Otieno, then. How often should they check in?', newCheckIns: [{ people: [{ id: 'm', name: 'Mercy' }, { name: 'Juma Otieno', email: 'juma@baridi.co.ke', phone: '+254 712 345 678' }] }] },
    'Every week': { reply: '', newCheckIns: [{ cadence: 'WEEKLY' }] },
    'Deals and visits': { reply: 'Who should be in it?', newCheckIns: [{ updatesOn: 'deals and visits' }] },
    'Mercy and Kevin, every two weeks': { reply: '', newCheckIns: [{ people: [{ id: 'm', name: 'Mercy' }, { id: 'k', name: 'Kevin' }], cadence: 'FORTNIGHTLY' }] },
  });

  it('reads what she says in her own words, says it all back, and opens it only on her yes', async () => {
    const created: any[] = [];
    const added: any[] = [];
    const numbers: any[] = [];
    const l = asReader('MEMBER', true, GRACE);
    (l.service as any).grounds = {
    mayOpenHere: async () => ({ may: true, waits: false }),
      create: jest.fn(async (_o: string, _u: string, dto: any) => { created.push(dto); return { id: 'g-new' }; }),
      /* What each sender did: the mail went, and Juma's number, on the roster since she gave it, took the invitation on WhatsApp too. */
      addParticipant: jest.fn(async (_g: string, _o: string, _u: string, dto: any) => { added.push(dto); return { id: `pp-${added.length}`, invitedAt: new Date(), onWhatsApp: dto.email === 'juma@baridi.co.ke' }; }),
      addTheirWhatsAppNumber: jest.fn(async (i: any) => { numbers.push(i); return { said: 'kept', onWhatsApp: false }; }),
    };
    l.prisma.person.findFirst = jest.fn(async () => ({ id: 'p1', externalId: 'u-1', displayName: 'Grace Achieng', active: true, linkedUserId: 'u-1' }));
    /* WhatsApp is on for her organisation, so the say-back reads how each invitation goes as the sender decides it (howTheInvitationGoes, D-094). */
    (l.service as any).whatsapp = { isEnabled: async () => true, reaches: async () => true };
    l.prisma.organization.findMany = jest.fn(async (a: any) => (a?.where?.id?.in ?? []).map((id: string) => ({ id })));

    expect((await l.say('Set up a check-in')).text).toBe('Happy to. What do you want updates on? Mercy Wairimu and Kevin Omondi report to you, if they are the people.');
    expect((await l.say('Deals, payments and visits')).text).toBe('Deals, payments and visits it is. Who should be in it?');
    expect((await l.say('Mercy\nJuma Otieno juma@baridi.co.ke +254 712 345 678')).text).toBe('Mercy Wairimu and Juma Otieno, then. How often should they check in?');
    expect(created).toEqual([]);
    /* Changed 22 November 2026: the situation is said in its card's words (the scenario table), the same words /start uses, since it is now read by the one reading. */
    const back = (await l.say('Every week')).text;
    /* Changed 15 December 2026 (round 4, group F, from group H, D-094): how each is invited is the sender's decision for each person, said by name, never "where I have their number". */
    expect(withTheUsualEnd(back)).toBe('Here is the check-in I will open. It asks for updates on deals, payments and visits.\n\nMercy Wairimu (mercy@baridi.co.ke) and Juma Otieno (juma@baridi.co.ke, +254 712 345 678) will be in it, and Mercy will be invited by email, and Juma will be invited by email and on WhatsApp.\n\nEach of them will read what it is for in these words, "You check in every week with your updates on deals, payments and visits."\n\nThey will check in every week, from 8 in the morning, and it runs until (the usual end). Tell me if you want it to end on another day.\n\nGroundwork picks the board that fits what it tracks as soon as it is saved. You can change it on the People page.\n\nYour own WhatsApp number is not on record, so your check-ins will reach you by email. Tell me your number if you want them on WhatsApp as well.\n\nYou can tell me more people to add at any time. Shall I open it?');
    expect(created).toEqual([]);
    expect((await l.say('yes')).text).toBe('I have opened "Updates on deals, payments and visits". Mercy Wairimu has been invited by email, and Juma Otieno has been invited by email and on WhatsApp.');
    expect(created[0]).toEqual(expect.objectContaining({ label: 'Updates on deals, payments and visits', scenario: 'PULSE_CHECK', cadence: 'WEEKLY' }));
    /* The number is kept with the person as they are added, so a WhatsApp invitation can go (the 19 December demo run, issue 5). */
    expect(added).toEqual([{ email: 'mercy@baridi.co.ke', displayName: 'Mercy Wairimu' }, { email: 'juma@baridi.co.ke', displayName: 'Juma Otieno', phone: '+254 712 345 678' }]);
    /* The number now goes in with the person (above), so nothing is written to them a second time. */
    expect(numbers).toEqual([]);
  });

  it('a no at the say-back opens nothing and invites nobody', async () => {
    const l = asReader('MEMBER', true, GRACE);
    const create = jest.fn();
    (l.service as any).grounds = { create, mayOpenHere: async () => ({ may: true, waits: false }) };
    await l.say('Set up a check-in');
    await l.say('Deals and visits');
    expect((await l.say('Mercy and Kevin, every two weeks')).text).toMatch(/Shall I open it\?$/);
    /* Changed 1 December 2026 (Halden round 3, group 6): the set-up can change a check-in too, so stopping says nothing was changed either. */
    expect((await l.say('no')).text).toBe('I have stopped setting it up. Nothing was opened or changed, and nobody was invited.');
    expect(create).not.toHaveBeenCalled();
  });

  /*
   * CHANGED 11 December 2026 (Hafsah: Groundwork writes first on WhatsApp now, so each person is invited by email and on WhatsApp, and either one
   * is enough). This case said Juma, given with only a number, still needed an email "because the invitation goes by email"; that is no longer
   * true, and holding him up for one is what Hafsah asked to stop.
   */
  it('somebody given with only a phone number is invited on WhatsApp, and nobody is held up for an email', () => {
    const start = { newOnes: [{ updatesOn: 'visits', people: [], cadence: 'WEEKLY' as const }], changes: [], asked: 'talking' as const, said: [] };
    const first = theModelsTurn({ reply: 'What is Juma’s email address?', newCheckIns: [{ people: [{ name: 'Juma', phone: '+254712345678' }] }] }, start, [], 'u-1', 'Juma +254712345678')!.so;
    expect(whatIsStillMissing(first)).toEqual([]);
    expect(first.newOnes[0].people).toEqual([{ name: 'Juma', phone: '+254712345678', email: anAddressForANumberOnly('+254712345678') }]);
    /* Changed 15 December 2026 (round 4, group F, D-094): the say-back reads how the sender will send it, decided for each person before it is said. */
    const back = saidBack({ ...first, newOnes: [{ ...first.newOnes[0], people: first.newOnes[0].people.map((p) => ({ ...p, invited: { byEmail: false, onWhatsApp: true } })) }] });
    expect(back).toContain('Juma (+254 712 345 678) will be in it, and Juma will be invited on WhatsApp.');
    expect(back).not.toContain('unclaimed');
    /* Her email for him, given later, takes the place of the one held for a number. */
    const then = theModelsTurn({ reply: '', newCheckIns: [{ people: [{ name: 'Juma', email: 'juma@baridi.co.ke', phone: '+254712345678' }] }] }, { ...first, said: [{ words: 'Juma +254712345678', asked: null }] }, [], 'u-1', 'juma@baridi.co.ke')!.so;
    expect(then.newOnes[0].people).toEqual([{ name: 'Juma', email: 'juma@baridi.co.ke', phone: '+254712345678' }]);
  });

  it('an address or a number the model gives that she never typed is not taken, so both are still asked for', () => {
    const so = theModelsTurn({ reply: 'Got it.', newCheckIns: [{ people: [{ name: 'Wanjiku', email: 'wanjiku@baridi.co.ke', phone: '+254700000000' }] }] }, { newOnes: [{ updatesOn: 'visits', people: [] }], changes: [], asked: 'talking', said: [] }, [], 'u-1', 'Wanjiku')!.so;
    expect(so.newOnes[0].people).toEqual([{ name: 'Wanjiku' }]);
    expect(whatIsStillMissing(so)).toContain('an email address and a WhatsApp number for Wanjiku, though either one is enough');
  });

  it('asks for both an email address and a WhatsApp number for each person, in one natural question, and goes ahead with either', () => {
    expect(CHECK_IN_SETUP_PROMPT).toContain('each person with an email address and a WhatsApp number, because each person is invited by email and on WhatsApp, though either one is enough to invite them');
    expect(CHECK_IN_SETUP_PROMPT).toContain('ask for both in one natural question ("What are Nadia\'s email address and WhatsApp number?"), and go ahead with whichever they give. Never hold anybody up for the second one.');
    expect(CHECK_IN_SETUP_PROMPT).not.toContain('because the invitation goes by email');
    const both = theModelsTurn({ reply: '', newCheckIns: [{ people: [{ name: 'Amina', email: 'amina@baridi.co.ke', phone: '+254 711 222 333' }, { name: 'Baraka', email: 'baraka@baridi.co.ke' }] }] }, { newOnes: [{ updatesOn: 'visits', people: [], cadence: 'WEEKLY' }], changes: [], asked: 'talking', said: [] }, [], 'u-1', 'Amina amina@baridi.co.ke +254 711 222 333, Baraka baraka@baridi.co.ke')!.so;
    expect(whatIsStillMissing(both)).toEqual([]);
    /* Changed 15 December 2026 (round 4, group F, D-094): each person is said with how the sender will reach them. */
    const told = { ...both, newOnes: [{ ...both.newOnes[0], people: both.newOnes[0].people.map((p) => ({ ...p, invited: { byEmail: true, onWhatsApp: !!p.phone } })) }] };
    expect(saidBack(told)).toContain('Amina (amina@baridi.co.ke, +254 711 222 333) and Baraka (baraka@baridi.co.ke) will be in it, and Amina will be invited by email and on WhatsApp, and Baraka will be invited by email.');
  });

  it('the say-back names every single person, never a count', () => {
    const people = ['A', 'B', 'C', 'D', 'E'].map((n) => ({ name: n, email: `${n.toLowerCase()}@x.co` }));
    const s = saidBack({ newOnes: [{ updatesOn: 'visits', people, cadence: 'MONTHLY' }], changes: [], asked: 'confirm', said: [] });
    expect(s).toContain('A (a@x.co), B (b@x.co), C (c@x.co), D (d@x.co) and E (e@x.co)');
    expect(s).not.toMatch(/others/);
  });
});

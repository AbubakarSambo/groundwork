import { isTheCheck, NOTHING_FOUND } from '../account/the-writers-check.stand-in';
import { askGroundwork, textOf } from './request-92-harness';
import { CHECK_IN_SETUP_KIND, CHECK_IN_SETUP_PROMPT } from './a-check-in-set-up-by-talking';
import { UNDERSTAND_PROMPT } from './ask-understands-with-the-model';
import { A_STEP_WAITING_PROMPT } from './who-a-message-is-for';
import { ANSWER_FROM_THE_DOCUMENTS_PROMPT } from './a-question-is-answered-from-the-documents';
import { SAID_WITH_NO_CHECK_IN_RUNNING_PROMPT } from './said-with-no-check-in-running';

/**
 * AMANI NAMES HIS DEPARTMENT HEADS, AND LATER ASKS FOR SOMETHING ELSE (channels month, run 6: R6-1, R6-6 and R6-7), AS HE READS IT ON WHATSAPP.
 *
 * On Monday Amani opened one check-in for his department heads, with Halima Said and Joseph Kirui in it. On Tuesday he wrote "Field operations
 * is Joseph Kirui ..., customer care is Faith Mwende ..., finance is Zawadi ...". It was read as adding people to a check-in, but the set-up was
 * never told so, took it for a new check-in and asked "What would you like updates on from them?". Nobody was added, so Faith was a stranger
 * when she wrote. Two days later, after a question had set that draft aside, "Stop asking finance about the December close" took it up again
 * and he read "We are still setting up the check-in with Joseph Kirui, Faith Mwende and Zawadi Achieng".
 *
 * The model is a stand-in that answers as Gemini answered on the bed (probed 11 December 2026): given what the reading understood, it puts the
 * people into the check-in he runs; without it, it opens a new one. The step reading says his December message is about something else, and a
 * reply about updates answers the draft. What is checked is what Amani reads and what is written.
 */
const MONDAY = 'Updates on what each department achieved, is working on and needs help with';
const LIVE = [{
  id: 'g-monday', label: MONDAY, brief: "Each Monday you tell me what your department achieved last week, what you are working on and where you need Amani's help.", cadence: 'WEEKLY', status: 'AWAITING_PARTIES',
  participants: [
    { id: 'pp-amani', userId: 'amani-u', email: 'amani@tumaini.test', user: { firstName: 'Amani', lastName: 'Otieno' } },
    { id: 'pp-halima', userId: 'halima-u', email: 'halima@tumaini.test', user: { firstName: 'Halima', lastName: 'Said' } },
    { id: 'pp-joseph', userId: null, email: 'whatsapp-254711200021@unclaimed.invalid', nameGiven: 'Joseph Kirui' },
  ],
}];
const ROSTER = [
  { externalId: 'amani', displayName: 'Amani Otieno', email: 'amani@tumaini.test', phone: '+254711200001', title: 'Founder and managing director' },
  { externalId: 'halima', displayName: 'Halima Said', email: 'halima@tumaini.test', phone: '+254711200002', title: 'Head of billing' },
  { externalId: 'zawadi', displayName: 'Zawadi Achieng', email: 'zawadi@tumaini.test', phone: '+254711200005', title: 'Finance officer' },
  { externalId: 'joseph', displayName: 'Joseph Kirui', email: null, phone: '+254711200021', title: 'Head of field operations' },
];

/* His messages, word for word from the run. */
const HEADS = 'Field operations is Joseph Kirui +254711200021, customer care is Faith Mwende +254711200004 for now, finance is Zawadi +254711200005.';
const DECEMBER = 'Stop asking finance about the December close. It is finished.';
const A_REPLY = 'Their weekly progress, what is stuck and where they need me.';
const STALE = 'We are still setting up the check-in with Joseph Kirui, Faith Mwende and Zawadi Achieng. What do you want updates on from them?';
const HEADS_PEOPLE = [{ id: 'joseph', name: 'Joseph Kirui', phone: '+254711200021' }, { name: 'Faith Mwende', phone: '+254711200004' }, { id: 'zawadi', name: 'Zawadi Achieng', phone: '+254711200005' }];
const NOTHING_TO_STOP = 'None of the check-ins you run asks finance about the December close, so there is nothing to stop. Zawadi Achieng is not in any of them yet.';

/* Channels month, run 9 (R9-5): his Monday check-in, said back on 12 January, and the empty turn of 16 January after it. */
const EMAILS = "Morning. Joseph's email is joseph@tumaini.test and Faith is faith@tumaini.test";
const NOTHING_RUNNING = 'You do not have any check-ins running yet, so nobody is being asked about the December close. Would you like to set up a check-in for something else?';
const ASKED_AGAIN = 'Good morning. I have Joseph and Faith down for a new check-in with those email addresses. What would you like updates from them on?';
const FOUR_HEADS = [
  { id: 'halima', name: 'Halima Said', email: 'halima@tumaini.test', phone: '+254711200002' },
  { id: 'joseph', name: 'Joseph Kirui', email: 'whatsapp-254711200021@unclaimed.invalid', phone: '+254711200021' },
  { name: 'Faith Mwende', email: 'whatsapp-254711200004@unclaimed.invalid', phone: '+254711200004' },
  { id: 'zawadi', name: 'Zawadi Achieng', email: 'zawadi@tumaini.test', phone: '+254711200005' },
];
/* Channels month, run 9 (R9-27): his three things on 9 February, word for word, and each ask as the reading wrote it. */
const THREE = "Three things. Move the Monday check-in to Tuesday from next week. Faith's waiver is settled so no need to keep asking about it. And who hasn't answered this week?";
const MOVE = 'Move the Monday check-in to Tuesday from next week.';
const WAIVER = "Faith's waiver is settled, so no need to keep asking about it.";
const WHO = "Who hasn't answered this week?";
const NO_MONDAY_ONE = 'You do not have a Monday check-in set up yet. I can open a weekly Tuesday check-in starting next week instead. What would you like updates on?';
/* Channels month, run 10 (R10-3): what he should read on 16 January, with the Monday check-in said back and waiting for his yes. */
const MONDAY_NOT_OPENED = 'Your Monday check-in has not opened yet, so nobody is being asked about the December close, and its questions do not ask about it. Shall I open it?';
const NOT_ANSWERED = 'Zawadi Achieng has not sent an update this week.';
/* Channels month, run 12 (R12-5): what the model writes for news with no check-in running, from what it is told happens with it. */
const WAIVER_KEPT = 'Thank you for telling me that Faith\'s waiver is settled. Your Monday check-in has not opened yet, and once it does it will not ask about the waiver.';
const DECEMBER_KEPT = 'Thank you for telling me the December close is finished. Your Monday check-in has not opened yet, and once it does it will not ask Zawadi Achieng about the December close.';
const THE_MONDAY_ONE = { updatesOn: "last week's achievements, current work and where they need help", brief: 'Each Monday you share what you achieved last week, what you are working on and where you need help.', cadence: 'WEEKLY', day: 1, startsOn: '2027-01-18', people: FOUR_HEADS };

/** `wait`: how long the stand-in model takes for each prompt, to time the reply as the bed would (R9-29). */
function amani(live: any[] = LIVE, wait: (prompt: string) => number = () => 0, decemberIsNews = false) {
  const turns: string[] = [];
  const engine = {
    respond: jest.fn(async () => { throw new Error('no composing here'); }),
    extract: jest.fn(async (prompt: string, h: any[], tool?: any) => {
      if (isTheCheck(tool)) return NOTHING_FOUND;
      const ms = wait(prompt);
      if (ms) await new Promise((r) => setTimeout(r, ms));
      const content = String(h[0].content);
      /* The one reading, as the bed read each message. */
      if (prompt === UNDERSTAND_PROMPT) {
        const m = content.split('\n')[0];
        if (m === HEADS) return { kind: 'wants', guide: 'add_people_to_a_check_in' };
        /* Run 12 (R12-5) read it as news, not a request. */
        if (m === DECEMBER) return decemberIsNews ? { kind: 'update' } : { kind: 'wants', guide: 'change_a_check_in' };
        if (m === A_REPLY) return { kind: 'wants', guide: 'set_up_a_check_in' };
        if (m === THREE) return { kind: 'wants', guide: 'change_a_check_in', asks: [MOVE, WAIVER, WHO] };
        if (m === MOVE) return { kind: 'wants', guide: 'change_a_check_in' };
        /* As the bed read it on 9 February: news, not a request. */
        if (m === WAIVER) return { kind: 'update' };
        if (m === WHO) return { kind: 'question', guide: 'who_has_not_checked_in' };
        return { kind: 'other' };
      }
      /* The step reading: his December message is about something else than the draft waiting; a reply about updates answers it. */
      if (prompt === A_STEP_WAITING_PROMPT) return { for: /Their message: (Stop asking finance|Three things|Faith's waiver|Who hasn't)/.test(content) ? 'ask' : 'the_check_in' };
      /* As the bed answered the move: with the Monday draft in front of it, the day is changed; with nothing, there is no Monday check-in. */
      if (prompt === CHECK_IN_SETUP_PROMPT && content.includes(`Their new message: ${MOVE}`)) {
        turns.push(content);
        return content.includes('Halima Said (id halima)') ? { reply: 'Thanks.', newCheckIns: [{ ...THE_MONDAY_ONE, day: 'Tuesday', startsOn: '2027-02-16' }] } : { reply: NO_MONDAY_ONE, newCheckIns: [{ cadence: 'WEEKLY', day: 'Tuesday' }] };
      }
      if (prompt === ANSWER_FROM_THE_DOCUMENTS_PROMPT && content.includes(`QUESTION: ${WHO}`)) return { found: true, lead: NOT_ANSWERED };
      if (prompt === SAID_WITH_NO_CHECK_IN_RUNNING_PROMPT) { turns.push(content); return content.includes('Zawadi Achieng') ? { reply: content.includes('December') ? DECEMBER_KEPT : WAIVER_KEPT } : null; }
      if (prompt === CHECK_IN_SETUP_PROMPT && content.includes(`Their new message: ${EMAILS}`)) {
        turns.push(content);
        /* As the bed answered: with the Monday draft in front of it, the addresses go on Joseph and Faith; with nothing, a new check-in. */
        return content.includes('Halima Said (id halima)')
          ? { reply: 'Thanks.', newCheckIns: [{ ...THE_MONDAY_ONE, people: [FOUR_HEADS[0], { ...FOUR_HEADS[1], email: 'joseph@tumaini.test' }, { ...FOUR_HEADS[2], email: 'faith@tumaini.test' }, FOUR_HEADS[3]] }] }
          : { reply: ASKED_AGAIN, newCheckIns: [{ people: [{ id: 'joseph', name: 'Joseph Kirui', email: 'joseph@tumaini.test' }, { name: 'Faith Mwende', email: 'faith@tumaini.test' }] }] };
      }
      if (prompt !== CHECK_IN_SETUP_PROMPT) return null;
      turns.push(content);
      const m = /Their new message: (.*)/.exec(content)?.[1] ?? '';
      if (m === HEADS) return /Groundwork read their new message as asking to add people to a check-in you run/.test(content)
        ? { reply: '', changes: [{ checkIn: 1, addPeople: HEADS_PEOPLE }] }
        : { reply: 'Got it, Joseph Kirui for field operations, Faith Mwende for customer care and Zawadi Achieng for finance. What would you like updates on from them?', newCheckIns: [{ people: HEADS_PEOPLE }] };
      /* As the bed would with his Monday check-in said back and waiting in front of it (R10-3): it has not opened, so nobody is asked. */
      if (m === DECEMBER && content.includes('Halima Said (id halima)')) return { reply: MONDAY_NOT_OPENED, newCheckIns: [THE_MONDAY_ONE] };
      if (m === DECEMBER) return /What the set-up has so far:\n- Nothing yet\./.test(content) ? { reply: NOTHING_TO_STOP } : { reply: STALE };
      if (m === A_REPLY) return { reply: 'How often should they check in?', newCheckIns: [{ updatesOn: 'their weekly progress, what is stuck and where they need you', people: HEADS_PEOPLE }] };
      return { reply: 'Go on.' };
    }),
  };
  const h = askGroundwork({ userId: 'amani-u', role: 'ADMIN', displayName: 'Amani Otieno', engine, participants: [{ groundId: 'g-monday', partyType: 'INITIATOR' }], whatsAppIsOn: true });
  const kept: any[] = [];
  const matches = (r: any, where: any = {}) => Object.entries(where).every(([k, v]) => (v === null || typeof v !== 'object' ? r[k] === v : Array.isArray((v as any).in) ? (v as any).in.includes(r[k]) : true));
  h.prisma.assistantProposal.create = jest.fn(async ({ data }: any) => { const r = { id: `pr${kept.length + 1}`, state: 'PARKED', createdAt: new Date(), ...data }; kept.push(r); return r; });
  h.prisma.assistantProposal.findFirst = jest.fn(async ({ where }: any = {}) => [...kept].reverse().find((r) => matches(r, where)) ?? null);
  /* Newest first, as asked, and only this person's rows of the kind asked for (channels month, run 9: the set-aside is found among his rows). */
  h.prisma.assistantProposal.findMany = jest.fn(async ({ where }: any = {}) => [...kept].reverse().filter((r) => matches(r, Object.fromEntries(Object.entries({ state: where?.state, kind: where?.kind }).filter(([, v]) => v !== undefined)))));
  h.prisma.assistantProposal.update = jest.fn(async ({ where, data }: any) => Object.assign(kept.find((r) => r.id === where.id) ?? {}, data));
  h.prisma.assistantProposal.updateMany = jest.fn(async ({ where, data }: any) => { const hit = kept.filter((r) => matches(r, where)); hit.forEach((r) => Object.assign(r, data)); return { count: hit.length }; });
  h.prisma.person.findFirst = jest.fn(async () => ({ id: 'p-amani', externalId: 'amani', displayName: 'Amani Otieno', active: true, linkedUserId: 'amani-u', email: 'amani@tumaini.test', phone: '+254711200001' }));
  h.prisma.person.findMany = jest.fn(async ({ where }: any) => (where?.active === false ? [] : ROSTER));
  h.prisma.ground.findMany = jest.fn(async () => live);
  h.prisma.organization.findUnique = jest.fn(async () => ({ name: 'Tumaini Water', whatsappAddOnOn: true, whatsappFreeUntil: null }));
  h.prisma.user.findUnique = jest.fn(async () => ({ role: 'ADMIN', organizationId: 'org-a', phoneNumber: '+254711200001' }));
  (h.service as any).truth = { forPerson: async () => ({ person: { externalId: 'amani' }, sessions: { value: [] } }) };
  const written = { opened: [] as any[], invited: [] as any[], numbers: [] as any[] };
  (h.service as any).grounds = {
    mayOpenHere: async () => ({ may: true, waits: false }),
    create: jest.fn(async (_o: string, _u: string, dto: any) => { written.opened.push(dto); return { id: `g-new-${written.opened.length}` }; }),
    /* What each sender did: mail goes only to a real address, and the opening goes to the number just added. */
    /* Changed 20 December 2026: a number now goes with the invitation itself (the 19 December demo run, issue 5), so addParticipant keeps it and sends the WhatsApp half, as the real writer does. */
    addParticipant: jest.fn(async (g: string, _o: string, _u: string, { phone, ...dto }: any) => { written.invited.push({ g, ...dto }); if (phone) written.numbers.push({ groundId: g, phone }); return { id: `pp-${written.invited.length}`, invitedAt: dto.email.endsWith('@unclaimed.invalid') ? null : new Date(), onWhatsApp: !!phone }; }),
    addTheirWhatsAppNumber: jest.fn(async (i: any) => { written.numbers.push(i); return { said: 'kept', onWhatsApp: true }; }),
  };
  const say = async (m: string) => textOf(await h.service.respondOnWhatsApp('org-a', 'p-amani', m));
  /* The draft his Tuesday message made on the bed, set aside by Thursday's question. */
  const setAside = () => kept.push({ id: 'pr-stale', kind: CHECK_IN_SETUP_KIND, state: 'DROPPED', createdAt: new Date(), personExternalId: 'amani', organizationId: 'org-a', summary: STALE, payload: { newOnes: [{ people: [{ id: 'joseph', name: 'Joseph Kirui', email: 'whatsapp-254711200021@unclaimed.invalid', phone: '+254711200021' }, { name: 'Faith Mwende', email: 'whatsapp-254711200004@unclaimed.invalid', phone: '+254711200004' }, { id: 'zawadi', name: 'Zawadi Achieng', email: 'zawadi@tumaini.test', phone: '+254711200005' }] }], changes: [], asked: 'talking', said: [{ asked: null, words: HEADS }] } });
  /* Said back on Tuesday 12 January and set aside by Thursday's question; then Saturday's "Stop asking finance" turn, which gathered nothing. */
  const theMondayOneThenAnEmptyTurn = () => {
    kept.push({ id: 'pr-monday', kind: CHECK_IN_SETUP_KIND, state: 'DROPPED', createdAt: new Date('2027-01-12T06:00:00Z'), personExternalId: 'amani', organizationId: 'org-a', summary: 'Here is the check-in I will open. Shall I open it?', payload: { newOnes: [THE_MONDAY_ONE], changes: [], asked: 'confirm', said: [{ asked: null, words: HEADS }] } });
    kept.push({ id: 'pr-empty', kind: CHECK_IN_SETUP_KIND, state: 'DROPPED', createdAt: new Date('2027-01-16T06:00:00Z'), personExternalId: 'amani', organizationId: 'org-a', summary: NOTHING_RUNNING, payload: { newOnes: [], changes: [], asked: 'talking', said: [{ asked: null, words: DECEMBER }] } });
  };
  const stepReadings = () => engine.extract.mock.calls.filter((c: any[]) => c[0] === A_STEP_WAITING_PROMPT).length;
  return { say, turns, kept, written, setAside, theMondayOneThenAnEmptyTurn, stepReadings };
}

describe('Amani names his department heads on WhatsApp, a day after opening their Monday check-in', () => {
  /* The WhatsApp invitation is said as it goes: in the organisation's night it waits for seven in the morning (D-138). These tests read the
     day's wording, so they run at ten in the morning UTC, whatever hour the suite is run at; they failed every night before. */
  beforeAll(() => jest.useFakeTimers({ now: new Date(`${new Date().toISOString().slice(0, 10)}T10:00:00Z`), doNotFake: ['nextTick', 'setImmediate', 'setTimeout', 'setInterval', 'queueMicrotask', 'clearTimeout', 'clearInterval', 'clearImmediate', 'performance'] }));
  afterAll(() => jest.useRealTimers());
  it('the people are put into the Monday check-in he runs, said back for his yes, never a new check-in', async () => {
    const a = amani();
    const back = await a.say(HEADS);
    expect(a.turns[0]).toContain('Groundwork read their new message as asking to add people to a check-in you run');
    /* Changed 15 December 2026 (round 4, group F, D-094): how each is invited is the sender's decision for each person, said by name. */
    expect(back).toBe(`I will add Faith Mwende (+254 711 200 004) and Zawadi Achieng (zawadi@tumaini.test, +254 711 200 005) to "${MONDAY}", and Faith will be invited on WhatsApp, and Zawadi will be invited by email and on WhatsApp. Shall I make this change?`);
    expect(back).not.toMatch(/What would you like updates on/);
    expect(a.written.invited).toEqual([]);
  });

  it('his yes adds Faith and Zawadi to it with their numbers, so Faith is known when she writes, and Joseph is not added twice', async () => {
    const a = amani();
    await a.say(HEADS);
    /* Changed 15 December 2026 (round 4, group F, D-094): the done line says how each invitation went, from what the senders returned. */
    expect(await a.say('Yes')).toBe(`I have added Faith Mwende and Zawadi Achieng to "${MONDAY}". Faith Mwende has been invited on WhatsApp, and Zawadi Achieng has been invited by email and on WhatsApp.`);
    expect(a.written.opened).toEqual([]);
    expect(a.written.invited.map((i) => [i.g, i.displayName])).toEqual([['g-monday', 'Faith Mwende'], ['g-monday', 'Zawadi Achieng']]);
    expect(a.written.numbers.map((n) => n.phone)).toEqual(['+254711200004', '+254711200005']);
  });
});

describe('a set-up set aside does not take a later message about something else', () => {
  it('"Stop asking finance about the December close" is answered on its own, and the old draft stays aside', async () => {
    const a = amani();
    a.setAside();
    const back = await a.say(DECEMBER);
    expect(back).toBe(NOTHING_TO_STOP);
    expect(back).not.toMatch(/still setting up|What do you want updates on/);
    expect(a.turns[0]).toContain('What the set-up has so far:\n- Nothing yet.');
    expect(a.kept.find((r) => r.id === 'pr-stale').state).toBe('DROPPED');
    /* Whether it answers the draft is read once, not again by the set-up (channels month, run 9, R9-7: one model call more on each such message). */
    expect(a.stepReadings()).toBe(1);
  });

  it('a reply to what the draft last asked still takes it up where it was', async () => {
    const a = amani();
    a.setAside();
    expect(await a.say(A_REPLY)).toBe('How often should they check in?');
    expect(a.turns[0]).toContain('people Joseph Kirui (id joseph), WhatsApp number known, no email yet; Faith Mwende, WhatsApp number known, no email yet; Zawadi Achieng (id zawadi), email and WhatsApp number known');
    expect(a.kept.find((r) => r.id === 'pr-stale').state).toBe('PARKED');
  });
});

describe('a set-up said back and waiting is carried across the days until he says yes or stops it (channels month, run 9, R9-5)', () => {
  it('on 18 January his two addresses go into the Monday check-in he described on 11 and 12 January, said back once more for his yes', async () => {
    const a = amani([]);
    a.theMondayOneThenAnEmptyTurn();
    const back = await a.say(EMAILS);
    expect(a.turns[0]).toContain('Halima Said (id halima)');
    expect(a.turns[0]).not.toContain('What the set-up has so far:\n- Nothing yet.');
    expect(back).not.toMatch(/new check-in|What would you like updates/);
    expect(back).toContain('Halima Said (halima@tumaini.test, +254 711 200 002), Joseph Kirui (joseph@tumaini.test, +254 711 200 021), Faith Mwende (faith@tumaini.test, +254 711 200 004) and Zawadi Achieng (zawadi@tumaini.test, +254 711 200 005) will be in it');
    expect(back).toMatch(/Shall I open it\?$/);
    /* The changed say-back is its own new item, waiting for his yes; the one it replaced is closed (B3, D-20-06). */
    expect([...a.kept].reverse().find((r) => r.kind === CHECK_IN_SETUP_KIND).state).toBe('PARKED');
    expect(a.written.opened).toEqual([]);
  });
});

describe('a request about check-ins while a set-up waits for his yes is about that set-up (channels month, run 10, R10-3)', () => {
  it('"Stop asking finance about the December close" is read against the Monday check-in waiting for his yes, never "you have no check-ins"', async () => {
    const a = amani([]);
    a.theMondayOneThenAnEmptyTurn();
    const back = await a.say(DECEMBER);
    expect(a.turns[0]).toContain('Halima Said (id halima)');
    expect(a.turns[0]).not.toContain('What the set-up has so far:\n- Nothing yet.');
    expect(back).toBe(MONDAY_NOT_OPENED);
    expect(back).not.toMatch(/do not have any check-ins|set up a new check-in/);
    /* Still waiting for his yes, the same set-up, and nothing opened. */
    expect(a.kept.find((r) => r.id === 'pr-monday')).toMatchObject({ state: 'PARKED', payload: expect.objectContaining({ asked: 'confirm', newOnes: [THE_MONDAY_ONE] }) });
    expect(a.written.opened).toEqual([]);
  });
});

/*
 * NEWS WITH HIS MONDAY CHECK-IN SET UP BUT NOT OPEN (channels month, run 12, R12-5). On 16 January his December message was read as news, not
 * a request, and he read "Thank you. You have no check-in running yet, so nobody is being asked about this." The set-up waiting on him is read
 * through the one reader, his words are kept with it so the check-in reads them when it opens, and the model writes what he reads from it.
 */
describe('news while the Monday check-in waits to open, as Amani reads it on WhatsApp', () => {
  it('says the Monday check-in will not ask Zawadi about the close, keeps his words with it, and still waits for his yes', async () => {
    const a = amani([], () => 0, true);
    a.theMondayOneThenAnEmptyTurn();
    const back = await a.say(DECEMBER);
    /* Changed 13 December 2026 (R12-17): his news is written by the one writer for somebody in no running check-in, which hands the model "What they wrote". */
    const told = a.turns.find((t) => t.includes('What they wrote: Stop asking finance'))!;
    expect(told).toContain('A check-in they asked you to set up has not opened yet');
    expect(told).toContain('Zawadi Achieng (zawadi@tumaini.test, +254 711 200 005) will be in it');
    expect(back.split('\n')[0]).toBe(DECEMBER_KEPT);
    expect(back).not.toContain('You have no check-in running yet');
    expect(back).toContain('still waits for your yes');
    const monday = a.kept.find((r) => r.id === 'pr-monday');
    expect(monday.payload.said.map((x: any) => x.words)).toContain(DECEMBER);
    expect(monday.payload.newOnes).toEqual([THE_MONDAY_ONE]);
    expect(a.written.opened).toEqual([]);
  });
});

describe('three things in one WhatsApp message, each answered in one reply (channels month, run 9, R9-27)', () => {
  /* The WhatsApp invitation is said as it goes: in the organisation's night it waits for seven in the morning (D-138). These tests read the
     day's wording, so they run at ten in the morning UTC, whatever hour the suite is run at; they failed every night before. */
  beforeAll(() => jest.useFakeTimers({ now: new Date(`${new Date().toISOString().slice(0, 10)}T10:00:00Z`), doNotFake: ['nextTick', 'setImmediate', 'setTimeout', 'setInterval', 'queueMicrotask', 'clearTimeout', 'clearInterval', 'clearImmediate', 'performance'] }));
  afterAll(() => jest.useRealTimers());
  it('the move changes the Monday set-up waiting for his yes, and the waiver and the question are answered in the same reply', async () => {
    const a = amani([]);
    a.theMondayOneThenAnEmptyTurn();
    const back = await a.say(THREE);
    /* Reading the waiver and the question never lets go of the set-up the move is about, and nothing he asked is left out. */
    /* Changed 13 December 2026 (run 12, R12-5): the waiver read the fixed line "You have no check-in running yet", while the Monday check-in
       waited for his yes. It is now written by the model from that set-up, which keeps it. */
    /* Changed 15 December 2026 (round 4, group F, D-094): how each is invited is said by name, as the sender will send it. */
    expect(back).toBe([
      WAIVER_KEPT,
      NOT_ANSWERED,
      `Here is the check-in I will open. It asks for updates on last week's achievements, current work and where they need help.\n\nHalima Said (halima@tumaini.test, +254 711 200 002), Joseph Kirui (+254 711 200 021), Faith Mwende (+254 711 200 004) and Zawadi Achieng (zawadi@tumaini.test, +254 711 200 005) will be in it, and Halima and Zawadi will be invited by email and on WhatsApp, and Joseph and Faith will be invited on WhatsApp.\n\nEach of them will read what it is for in these words, "Each Monday you share what you achieved last week, what you are working on and where you need help."\n\nThey will check in every Tuesday, from 8 in the morning, starting on Tuesday 16 February, and it runs until Wednesday 16 February 2028. Tell me if you want it to end on another day.\n\nGroundwork picks the board that fits what it tracks as soon as it is saved. You can change it on the People page.\n\nYou can tell me more people to add at any time. Shall I open it?`,
    ].join('\n'));
    expect(back).not.toContain('You do not have a Monday check-in');
    expect(back).not.toMatch(/write "back"|goes into your check-in/);
    /* The changed say-back is its own new item, waiting for his yes; the one it replaced is closed (B3, D-20-06). */
    expect([...a.kept].reverse().find((r) => r.kind === CHECK_IN_SETUP_KIND).state).toBe('PARKED');
    expect(a.written.opened).toEqual([]);
  });

  /* R9-29: the asks were answered one after another, so the reply took the sum of their model calls (129 seconds on the bed). With each
     reading taking 0.1 seconds and the set-up turn and the answer from the record a second each, as their share of the bed's time, the
     reply takes about one of them, not both. */
  it('the asks are answered at the same time, so the reply takes about as long as the slowest, not the sum', async () => {
    const slow = new Set([CHECK_IN_SETUP_PROMPT, ANSWER_FROM_THE_DOCUMENTS_PROMPT]);
    const a = amani([], (prompt) => (slow.has(prompt) ? 1000 : 100));
    a.theMondayOneThenAnEmptyTurn();
    const started = Date.now();
    const back = await a.say(THREE);
    const took = Date.now() - started;
    console.log(`THE REPLY TOOK ${took} ms`);
    expect(back).toContain(NOT_ANSWERED);
    expect(back).toMatch(/every Tuesday[\s\S]*Shall I open it\?$/);
    expect(took).toBeLessThan(1900);
  });
});

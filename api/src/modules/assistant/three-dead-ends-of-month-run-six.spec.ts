import { askGroundwork, textOf } from './request-92-harness';
import { CHECK_IN_SETUP_KIND, CHECK_IN_SETUP_PROMPT } from './a-check-in-set-up-by-talking';
import { UNDERSTAND_PROMPT } from './ask-understands-with-the-model';
import { A_STEP_WAITING_PROMPT } from './who-a-message-is-for';
import { READ_THE_REQUEST_PROMPT } from './a-request-read-by-the-model';

/**
 * THREE DEAD ENDS FROM THE CHANNELS MONTH, RUN 6 (R6-18, R6-19, R6-20), AS EACH PERSON READS THEM.
 *
 * - Amani wrote "Approve the 84,000 for the pickup. Zawadi can pay it today." with no request filed, and read only "Nothing is waiting for you to
 *   approve or decline right now." Nothing is approved without a request; he is told so, and the step that exists is started.
 * - Nafula's restart of "Site supervisors, weekly" was said back on 12 January and never answered. On 27 January she asked who is in it and to
 *   take off a supervisor who left, and read the restart say-back again: the draft came back from the database with its keys in another order,
 *   so "nothing changed" never compared equal. She now reads the model's answer: it is still on hold, who is in it, and which one has left.
 * - Hassan said one person joined and the other never got the invitation, and read "This is done in Groundwork on the web". Ask now says who has
 *   joined, offers to send it again, and sends it through the invitation's own sender on his yes.
 *
 * The model is a stand-in that answers as Gemini answered on the bed (probed 11 December 2026 on gemini-4-neon, 2 of 2 each). What is checked is
 * what each person reads, and what is written.
 */

function aPersonAsking(o: { me: any; roster: any[]; live: any[]; engine: (prompt: string, content: string) => any; role?: string; kept?: any[] }) {
  const turns: string[] = [];
  const engine = {
    respond: jest.fn(async () => { throw new Error('no composing here'); }),
    extract: jest.fn(async (prompt: string, h: any[]) => {
      const content = String(h[0].content);
      if (prompt === CHECK_IN_SETUP_PROMPT) turns.push(content);
      return o.engine(prompt, content);
    }),
  };
  const h = askGroundwork({ userId: o.me.linkedUserId, role: o.role ?? 'ADMIN', displayName: o.me.displayName, engine, participants: o.live.map((g) => ({ groundId: g.id, partyType: 'INITIATOR' })), whatsAppIsOn: true });
  const kept: any[] = o.kept ?? [];
  const matches = (r: any, where: any = {}) => Object.entries(where).every(([k, v]) => (v === null || typeof v !== 'object' ? r[k] === v : Array.isArray((v as any).in) ? (v as any).in.includes(r[k]) : true));
  h.prisma.assistantProposal.create = jest.fn(async ({ data }: any) => { const r = { id: `pr${kept.length + 1}`, state: 'PARKED', createdAt: new Date(), ...data }; kept.push(r); return r; });
  h.prisma.assistantProposal.findFirst = jest.fn(async ({ where }: any = {}) => [...kept].reverse().find((r) => matches(r, where)) ?? null);
  h.prisma.assistantProposal.findMany = jest.fn(async ({ where }: any = {}) => kept.filter((r) => matches(r, { state: where?.state })));
  h.prisma.assistantProposal.update = jest.fn(async ({ where, data }: any) => Object.assign(kept.find((r) => r.id === where.id) ?? {}, data));
  h.prisma.assistantProposal.updateMany = jest.fn(async ({ where, data }: any) => { const hit = kept.filter((r) => matches(r, where)); hit.forEach((r) => Object.assign(r, data)); return { count: hit.length }; });
  h.prisma.person.findFirst = jest.fn(async () => o.me);
  h.prisma.person.findMany = jest.fn(async ({ where }: any = {}) => {
    /* A number on record for an address, as the invitation's sender reads it (theNumberOnRecord). */
    if (where?.phone) { const emails = (where.OR ?? []).map((x: any) => String(x.email?.equals ?? '').toLowerCase()); return o.roster.filter((r) => r.phone && emails.includes(String(r.email).toLowerCase())); }
    return where?.active === false ? [] : o.roster.filter((r) => !where?.NOT?.externalId || r.externalId !== where.NOT.externalId);
  });
  h.prisma.groundParticipant.findFirst = jest.fn(async ({ where }: any = {}) => o.live.flatMap((g) => g.participants ?? []).find((x: any) => x.id === where?.id) ?? null);
  h.prisma.ground.findMany = jest.fn(async () => o.live);
  h.prisma.organization.findUnique = jest.fn(async () => ({ name: 'Tumaini Water Services', whatsappAddOnOn: true, whatsappFreeUntil: null }));
  h.prisma.organizationSuite = { findUnique: jest.fn(async () => null) };
  h.prisma.user.findUnique = jest.fn(async () => ({ role: o.role ?? 'ADMIN', organizationId: 'org-a', phoneNumber: o.me.phone ?? null }));
  (h.service as any).truth = { forPerson: async () => ({ person: { externalId: o.me.externalId }, sessions: { value: [] } }) };
  const written = { resumed: [] as string[], off: [] as any[], again: [] as any[] };
  (h.service as any).grounds = {
    resumeGround: jest.fn(async (g: string) => { written.resumed.push(g); return {}; }),
    takeSomebodyOff: jest.fn(async (i: any) => { written.off.push(i); const p = o.live.flatMap((g) => g.participants).find((x: any) => x.id === i.participantId); return { participantId: i.participantId, name: `${p.user.firstName} ${p.user.lastName}` }; }),
    resendParticipantInvite: jest.fn(async (g: string, p: string) => { written.again.push([g, p]); return { message: 'Invite resent', sent: true, onWhatsApp: true }; }),
  };
  const say = async (m: string, on: 'whatsapp' | 'email' = 'whatsapp') => textOf(on === 'whatsapp' ? await h.service.respondOnWhatsApp('org-a', o.me.id, m) : await h.service.respond('org-a', o.me.id, m));
  return { say, turns, kept, written, service: h.service };
}

/* ---------------------------------------------------------------- R6-18 ---------------------------------------------------------------- */

const AMANI = { id: 'p-amani', externalId: 'amani', displayName: 'Amani Otieno', givenName: 'Amani', active: true, linkedUserId: 'amani-u', email: 'amani@tumaini.test', phone: '+254711200001' };
const TUMAINI = [
  { externalId: 'amani', displayName: 'Amani Otieno', givenName: 'Amani' },
  { externalId: 'halima', displayName: 'Halima Said', givenName: 'Halima' },
  { externalId: 'zawadi', displayName: 'Zawadi Achieng', givenName: 'Zawadi' },
];
const APPROVE = 'Approve the 84,000 for the pickup. Zawadi can pay it today.';

function amani(role = 'ADMIN') {
  const a = aPersonAsking({
    me: AMANI, roster: TUMAINI, live: [], role,
    engine: (prompt) => {
      if (prompt === UNDERSTAND_PROMPT) return { kind: 'wants', guide: 'approve_a_request', about: '84,000 for the pickup' };
      if (prompt === READ_THE_REQUEST_PROMPT) return { decision: 'approve', amount: 84000, purpose: 'the pickup' };
      return null;
    },
  });
  /* The Suites' set-up is its own conversation, with its own specs: what is checked here is what Amani reads before it. */
  const started: string[] = [];
  (a.service as any).setUpASuite = jest.fn(async (_o: string, _w: string, _u: string, suite: string) => { started.push(suite); return { lane: 'set_up_a_suite', composedBy: 'rules', blocks: [{ type: 'text', body: "(the spending set-up's first question)" }] }; });
  return { ...a, started };
}

describe('R6-18: Amani approves 84,000 that nobody has asked for', () => {
  it('he reads three short sentences: nothing waits, money goes through a request nobody here approves yet, and shall we set it up', async () => {
    const a = amani();
    const back = await a.say(APPROVE);
    expect(back).toBe('Nothing for 84,000 from Zawadi is waiting for you to approve. Money is approved through a spending request, and Tumaini Water Services has not yet chosen who approves them. Shall I set that up with you now?');
    expect(a.started).toEqual([]);
    expect(back).not.toMatch(/switched off|not switched on|Nothing is waiting for you to approve or decline/);
  });

  it('his yes starts the spending set-up', async () => {
    const a = amani();
    await a.say(APPROVE);
    expect(await a.say('Yes')).toMatch(/the spending set-up's first question/);
    expect(a.started).toEqual(['spend']);
  });

  it('somebody who may not choose the approver is told who can, and nothing is started', async () => {
    const a = amani('MEMBER');
    expect(await a.say(APPROVE)).toBe('Nothing for 84,000 from Zawadi is waiting for you to approve. Money is approved through a spending request, and Tumaini Water Services has not yet chosen who approves them. An admin, or whoever looks after finance, can choose by telling me.');
    expect(a.started).toEqual([]);
  });
});

/* ---------------------------------------------------------------- R6-19 ---------------------------------------------------------------- */

const NAFULA = { id: 'p-nafula', externalId: 'nafula', displayName: 'Nafula Wekesa', active: true, linkedUserId: 'nafula-u', email: 'nafula@dormant.test', phone: null };
const SITE = 'Site supervisors, weekly';
const SITE_LIVE = [{
  id: 'g-site', label: SITE, brief: 'Each week you tell me how your site went.', cadence: 'WEEKLY', status: 'PAUSED', checkIns: [{ createdAt: new Date('2026-11-20') }],
  participants: [
    { id: 'pp-nafula', userId: 'nafula-u', email: 'nafula@dormant.test', user: { firstName: 'Nafula', lastName: 'Wekesa' } },
    { id: 'pp-kiprop', userId: 'kiprop-u', email: 'wekesa-1@dormant.test', user: { firstName: 'Kiprop', lastName: 'Wekesa' } },
    { id: 'pp-barasa', userId: 'barasa-u', email: 'wekesa-2@dormant.test', user: { firstName: 'Barasa', lastName: 'Wekesa' } },
    { id: 'pp-chege', userId: 'chege-u', email: 'wekesa-3@dormant.test', user: { firstName: 'Chege', lastName: 'Wekesa' } },
  ],
}];
const RESTART = `I will start "${SITE}" again, as it was, and the people in it will be asked at its next check-in. Shall I make this change?`;
const WHO_IS_IN_IT = 'Hi,\n\nThe updates have started again, thank you. Who is in it now? One of my supervisors has left and I want him off.\n\nNafula';
/* Gemini's answer on the bed, word for word. */
const STILL_ON_HOLD = `"${SITE}" has not started again yet, as it is still on hold and waits for your yes. The people in it are you, Kiprop Wekesa, Barasa Wekesa and Chege Wekesa. Which of them would you like taken off?`;

function nafula() {
  /* The restart said back on 12 January, as the database hands it back: jsonb keeps its keys in its own order, not the order they were written in. */
  const stale = {
    id: 'pr-restart', kind: CHECK_IN_SETUP_KIND, state: 'PARKED', createdAt: new Date('2027-01-12T08:01:10Z'), personExternalId: 'nafula', organizationId: 'org-a', summary: RESTART,
    payload: { said: [{ asked: null, words: 'Hi,\n\nYes, I would like to restart the weekly updates from my site supervisors, same as before.\n\nNafula' }], asked: 'confirm', changes: [{ add: [], label: SITE, resume: true, checkInId: 'g-site' }], newOnes: [] },
  };
  return aPersonAsking({
    me: NAFULA, roster: [], live: SITE_LIVE, role: 'LEAD', kept: [stale],
    engine: (prompt, content) => {
      if (prompt === UNDERSTAND_PROMPT) return { kind: 'wants', guide: 'change_a_check_in' };
      if (prompt === A_STEP_WAITING_PROMPT) return { for: 'the_check_in' };
      if (prompt !== CHECK_IN_SETUP_PROMPT) return null;
      const m = /Their new message: ([\s\S]*)$/.exec(content)?.[1] ?? '';
      if (m === WHO_IS_IN_IT) return { reply: STILL_ON_HOLD, changes: [{ checkIn: 1, resume: true }] };
      if (/Chege/.test(m)) return { reply: 'Got it.', changes: [{ checkIn: 1, resume: true, removePeople: [4] }] };
      return { reply: 'Go on.' };
    },
  });
}

describe('R6-19: Nafula asks who is in the check-in she asked to restart, and to take off a supervisor who left', () => {
  it('she is told it has not started again, who is in it by name, and asked which one left, never the restart say-back again', async () => {
    const n = nafula();
    const back = await n.say(WHO_IS_IN_IT, 'email');
    expect(back).toBe(STILL_ON_HOLD);
    expect(back).not.toBe(RESTART);
    /* CHANGED (D-240M): a weekly check-in with no day of its own keeps the day its check-ins open, so it is said as every Friday, the day its last one opened. */
    expect(n.turns[0]).toContain(`1. "${SITE}", every Friday, on hold, so nothing is asked until it is started again`);
    expect(n.turns[0]).toContain('People in it: 1. Nafula Wekesa (them), joined; 2. Kiprop Wekesa, joined; 3. Barasa Wekesa, joined; 4. Chege Wekesa, joined');
    expect(n.written.resumed).toEqual([]);
  });

  it('naming him says back the restart and taking him off, and her yes does both', async () => {
    const n = nafula();
    await n.say(WHO_IS_IN_IT, 'email');
    expect(await n.say('Chege has left.', 'email')).toBe(
      `I will start "${SITE}" again, as it was, and the people in it will be asked at its next check-in. `
      + `I will take Chege Wekesa off "${SITE}". They will not be asked anything more in it, and what they said before stays on the record. Shall I make this change?`,
    );
    expect(n.written.off).toEqual([]);
    const done = await n.say('Yes', 'email');
    expect(done).toBe(`I have started "${SITE}" again, as it was. The people in it will be asked at its next check-in. I have taken Chege Wekesa off "${SITE}". They will not be asked anything more in it, and what they said before stays on the record.`);
    expect(n.written.resumed).toEqual(['g-site']);
    expect(n.written.off).toEqual([expect.objectContaining({ groundId: 'g-site', participantId: 'pp-chege' })]);
  });
});

/* ---------------------------------------------------------------- R6-20 ---------------------------------------------------------------- */

const HASSAN = { id: 'p-hassan', externalId: 'hassan', displayName: 'Hassan Omar', active: true, linkedUserId: 'hassan-u', email: 'hassan@dormant.test', phone: '+254711200014' };
const STALLS = 'Market stalls, weekly';
const STALLS_LIVE = [{
  id: 'g-stalls', label: STALLS, brief: null, cadence: 'WEEKLY', status: 'ACTIVE', checkIns: [],
  participants: [
    { id: 'pp-hassan', userId: 'hassan-u', email: 'hassan@dormant.test', user: { firstName: 'Hassan', lastName: 'Omar' }, partyType: 'INITIATOR', cameThroughTheLink: false, acceptedAt: null, checkIns: [] },
    { id: 'pp-wanjiku', userId: null, email: 'wanjiku@dormant.test', nameGiven: 'Wanjiku Mutua', partyType: 'CONTRIBUTOR', cameThroughTheLink: false, acceptedAt: null, checkIns: [] },
    { id: 'pp-ochieng', userId: null, email: 'ochieng@dormant.test', nameGiven: 'Ochieng Odhiambo', partyType: 'CONTRIBUTOR', cameThroughTheLink: false, acceptedAt: null, checkIns: [] },
  ],
}];
const SENT_THEM_AGAIN = 'I sent the invitations again like you said. One person joined. The other one says she never got anything.';
/* Gemini's answer on the bed, with the names of this test. */
const NEITHER_HAS_JOINED = `On ${STALLS}, only you have joined so far. Neither Wanjiku Mutua nor Ochieng Odhiambo has joined yet. Would you like me to send the invitation again by email and on WhatsApp to both of them, or just one?`;

/* Both on the roster with their numbers, so the invitation goes to them by email and on WhatsApp. */
const STALLS_ROSTER = [
  { externalId: 'wanjiku', displayName: 'Wanjiku Mutua', email: 'wanjiku@dormant.test', phone: '+254711200015', active: true },
  { externalId: 'ochieng', displayName: 'Ochieng Odhiambo', email: 'ochieng@dormant.test', phone: '+254711200016', active: true },
];
function hassan() {
  return aPersonAsking({
    me: HASSAN, roster: STALLS_ROSTER, live: STALLS_LIVE, role: 'LEAD',
    engine: (prompt, content) => {
      if (prompt === UNDERSTAND_PROMPT) return /never got anything/.test(content) ? { kind: 'wants', guide: 'send_an_invitation_again' } : { kind: 'other' };
      if (prompt === A_STEP_WAITING_PROMPT) return { for: 'the_check_in' };
      if (prompt !== CHECK_IN_SETUP_PROMPT) return null;
      const m = /Their new message: ([\s\S]*)$/.exec(content)?.[1] ?? '';
      if (m === SENT_THEM_AGAIN) return { reply: NEITHER_HAS_JOINED };
      if (/both/i.test(m)) return { reply: 'Got it.', changes: [{ checkIn: 1, sendAgain: [2, 3] }] };
      return { reply: 'Go on.' };
    },
  });
}

describe('R6-20: Hassan says one person joined and the other never got the invitation', () => {
  /* The WhatsApp invitation is said as it goes: in the organisation's night it waits for seven in the morning (D-138). These tests read the
     day's wording, so they run at ten in the morning UTC, whatever hour the suite is run at; they failed every night before. */
  beforeAll(() => jest.useFakeTimers({ now: new Date(`${new Date().toISOString().slice(0, 10)}T10:00:00Z`), doNotFake: ['nextTick', 'setImmediate', 'setTimeout', 'setInterval', 'queueMicrotask', 'clearTimeout', 'clearInterval', 'clearImmediate', 'performance'] }));
  afterAll(() => jest.useRealTimers());
  it('he is told who has joined, by name, and offered to send it again, never sent to the web', async () => {
    const h = hassan();
    const back = await h.say(SENT_THEM_AGAIN);
    expect(back).toBe(NEITHER_HAS_JOINED);
    expect(back).not.toMatch(/on the web|Open People|Invite a colleague/);
    expect(h.turns[0]).toContain('Groundwork read their new message as asking to send an invitation to a check-in you run again');
    expect(h.turns[0]).toContain('People in it: 1. Hassan Omar (them), joined; 2. Wanjiku Mutua, not joined yet; 3. Ochieng Odhiambo, not joined yet');
  });

  it('"both" is said back, and his yes sends each again through the invitation\'s own sender, by email and on WhatsApp', async () => {
    const h = hassan();
    await h.say(SENT_THEM_AGAIN);
    /* Changed 15 December 2026 (round 4, group F, D-094): how it goes is the sender's decision for each person, read before it is said.
       Changed 21 December 2026 (the 21 December demo run, F4.D1): said in the words the yes reports it in, "I will send Wanjiku Mutua the invitation". */
    expect(await h.say('Send it to both please.')).toBe(`I will send Wanjiku Mutua and Ochieng Odhiambo their invitations to "${STALLS}" again, and each of them will get it by email and on WhatsApp. Shall I make this change?`);
    expect(h.written.again).toEqual([]);
    expect(await h.say('Yes')).toBe(`I have sent Wanjiku Mutua the invitation to "${STALLS}" again, by email and on WhatsApp. I have sent Ochieng Odhiambo the invitation to "${STALLS}" again, by email and on WhatsApp.`);
    expect(h.written.again).toEqual([['g-stalls', 'pp-wanjiku'], ['g-stalls', 'pp-ochieng']]);
  });

  it('somebody who has joined is never sent an invitation again, whatever the model says', async () => {
    const h = aPersonAsking({
      me: HASSAN, roster: STALLS_ROSTER, live: STALLS_LIVE, role: 'LEAD',
      engine: (prompt) => (prompt === UNDERSTAND_PROMPT ? { kind: 'wants', guide: 'send_an_invitation_again' } : prompt === CHECK_IN_SETUP_PROMPT ? { reply: 'Shall I?', changes: [{ checkIn: 1, sendAgain: [1, 2] }] } : prompt === A_STEP_WAITING_PROMPT ? { for: 'the_check_in' } : null),
    });
    expect(await h.say('Send Wanjiku and me the invitation again.')).toBe(`I will send Wanjiku Mutua the invitation to "${STALLS}" again, and Wanjiku will get it by email and on WhatsApp. Shall I make this change?`);
  });
});

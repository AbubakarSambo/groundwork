import { theLinesOf } from '../email/a-mail-as-it-is-read-for-specs';
import { isTheCheck, NOTHING_FOUND } from '../account/the-writers-check.stand-in';
import { askGroundwork, textOf } from './request-92-harness';
import { byEmail, onWhatsApp } from './a-check-in-kept-in-the-app-is-not-read-on-whatsapp';
import { matches } from '../public-api/a-world-for-mail-to-the-assistant';
import { WHAT_YOU_CAN_DO_TOOL } from './what-you-can-ask-here';
import { ANSWER_FROM_THE_DOCUMENTS_PROMPT } from './a-question-is-answered-from-the-documents';

/**
 * SOMEBODY ON THE LIST WHO IS IN NO CHECK-IN THAT IS RUNNING WRITES (channels month, run 9, R9-13, R9-16, R9-17 and R9-18), AS EACH OF THEM
 * AND AMANI READ IT.
 *
 *  - Halima's billing update ended with a promise. She was asked only "Shall I write down ...?", the update reached nobody, and three days later
 *    "what did I say I would do this week?" was answered "You have not said you will do anything". Now the update is passed to Amani and the
 *    promise is written down as she said it, in one reply, and Ask names it.
 *  - Juma's locked gate and his request about it are one message, passed to Amani once.
 *  - Joseph asked whether the meter report he sent on Monday arrived, and read the stock pass-on line. Ask now reads what he sent and who has it.
 *  - The pass-on is one plain line, with no exclamation mark, on every road.
 */
type Row = Record<string, any>;
const PEOPLE_AT_START: Row[] = [
  { id: 'p-amani', organizationId: 'org-t', externalId: 'amani', displayName: 'Amani Otieno', email: 'amani@tumaini.test', active: true, linkedUserId: 'u-amani' },
  { id: 'p-halima', organizationId: 'org-t', externalId: 'halima', displayName: 'Halima Said', email: 'halima@tumaini.test', phone: '+254711200002', active: true, linkedUserId: 'u-halima', managerExternalId: 'amani' },
  { id: 'p-juma', organizationId: 'org-t', externalId: 'juma', displayName: 'Juma Karisa', email: null, phone: '+254711200003', active: true, linkedUserId: null, managerExternalId: 'amani' },
  { id: 'p-joseph', organizationId: 'org-t', externalId: 'joseph', displayName: 'Joseph Kirui', email: 'joseph@tumaini.test', phone: null, active: true, linkedUserId: null, managerExternalId: 'amani' },
  /* Channels month, run 10: Faith, on the list since Amani named her with her number (781d83d36), and Peter, an outside auditor on the list by email. */
  { id: 'p-faith', organizationId: 'org-t', externalId: 'named:faith', displayName: 'Faith Mwende', email: null, phone: '+254711200004', active: true, linkedUserId: null },
  { id: 'p-peter', organizationId: 'org-t', externalId: 'sankale', displayName: 'Peter ole Sankale', email: 'p.sankale@auditfirm.test', phone: null, active: true, linkedUserId: null },
];
let PEOPLE_NOW: Row[] = [];
const HALIMA = "Billing update. Collections at 9.8m now. County offices still not paid, 2.3m. I'll send you the aged debtors list by Wednesday.";
const GATE = 'The gate at Mtwapa estate was locked again today. That is the third time this month.';
const ASK_THE_OFFICE = 'Can someone talk to the estate office so they leave it open on reading days?';
const JUMA = `${GATE} ${ASK_THE_OFFICE}`;
const JOSEPH = 'Did the meter report I sent on Monday reach you? I have not heard anything.';
/* Channels month, run 9 (R9-28): her question on 10 February, and her email of 8 February with the sheet, as the mail door keeps it. */
const FEB = 'are we going to hit 18.5 in feb? be honest';
const JANUARY_CLOSED = 'Hello,\n\nJanuary collections closed at KES 16.4 million against 18 million. Sheet attached. February target is 18.5 million. The county offices paid 1 million of the 2.3 million.\n\nHalima';
const AN_HONEST_READ = 'On what you sent, it will be hard: collections were at 9.8 million on 25 January and January closed at KES 16.4 million against 18 million.';

/* Channels month, run 10 (R10-2, R10-4), word for word. */
const FAITH = 'I want to start using this for my own team. Can I?';
const PETER = 'Dear team,\n\nFor the audit, could you send me the list of grants paid in the last quarter, and the salary sheet for December?\n\nPeter ole Sankale';
/* What the model wrote him in run 10, as he read it after "Hello Peter,". */
const NOTHING_YET = 'Peter, I am Groundwork, a work assistant, and I do not have the list of grants paid in the last quarter or the salary sheet for December. You have nothing in Groundwork yet, so those files will need to come from your team.';

const READINGS: Record<string, any> = {
  'faith@tumaini.test': { is: 'request', checkInId: null, stops: false, means: { kind: 'other', about: null, parts: 1 } },
  [FAITH]: { is: 'request', checkInId: null, stops: false, means: { kind: 'wants', guide: 'set_up_a_check_in', about: null, parts: 1 } },
  [PETER]: { is: 'question', checkInId: null, stops: false, means: { kind: 'question', about: 'audit documents', parts: 1 } },
  [HALIMA]: { is: 'note', checkInId: null, stops: false, means: { kind: 'update', about: null, parts: 1 } },
  [JUMA]: { is: 'note', checkInId: null, stops: false, means: { kind: 'update', about: null, parts: 1, asks: [GATE, ASK_THE_OFFICE] } },
  [GATE]: { is: 'note', checkInId: null, stops: false, means: { kind: 'update', about: null, parts: 1 } },
  [ASK_THE_OFFICE]: { is: 'note', checkInId: null, stops: false, means: { kind: 'update', about: null, parts: 1 } },
  [FEB]: { is: 'question', checkInId: null, stops: false, means: { kind: 'question', about: null, parts: 1 } },
  [JOSEPH]: { is: 'question', checkInId: null, stops: false, means: { kind: 'question', about: null, parts: 1 } },
};

function tumaini() {
  PEOPLE_NOW = PEOPLE_AT_START.map((r) => ({ ...r }));
  const PEOPLE = PEOPLE_NOW;
  const forwards: Row[] = [];
  const commitments: Row[] = [];
  const mails: { to: string; subject: string; text: string }[] = [];
  const toTheModel: string[] = [];
  const extract = jest.fn(async (_system: string, history: any[], tool: any) => {
    if (isTheCheck(tool)) return NOTHING_FOUND;
    if (tool?.name === 'what_it_says') return { says: 'They sent an update about their work.' };
    if (_system === ANSWER_FROM_THE_DOCUMENTS_PROMPT) { toTheModel.push(String(history?.[0]?.content ?? '')); return { found: true, lead: AN_HONEST_READ }; }
    if (tool?.name === WHAT_YOU_CAN_DO_TOOL.name) {
      toTheModel.push(String(history?.[0]?.content ?? ''));
      /* As the model reads Peter's request, told he has no sign-in: for the organisation, not something he sent. */
      if (String(history?.[0]?.content ?? '').includes('For the audit')) return /They have no sign-in to Groundwork yet\./.test(history[0].content) ? { reply: NOTHING_YET, passOn: true } : { reply: NOTHING_YET };
      return { reply: 'Yes, Joseph. Your meter report came on Monday 25 January with routes-week-3.csv, and Amani Otieno has it.' };
    }
    return null;
  });
  const h = askGroundwork({ engine: { extract, respond: jest.fn(async () => '') } });
  const p: any = h.prisma;
  p.person.findFirst = jest.fn(async ({ where }: any) => PEOPLE.find((r) => matches(r, where)) ?? null);
  p.person.findMany = jest.fn(async ({ where }: any) => PEOPLE.filter((r) => matches(r, where)));
  /* Amani, the only admin. */
  p.user.findMany = jest.fn(async ({ where }: any = {}) => (where?.role === 'ADMIN' ? [{ id: 'u-amani', firstName: 'Amani', lastName: 'Otieno', email: 'amani@tumaini.test' }] : []));
  p.user.findFirst = jest.fn(async () => null);
  p.organization.findUnique = jest.fn(async () => ({ id: 'org-t', slug: 'tumaini', name: 'Tumaini Water Services' }));
  p.inboundForward = {
    create: jest.fn(async ({ data }: any) => { forwards.push(data); return data; }),
    findFirst: jest.fn(async ({ where }: any) => forwards.find((r) => matches(r, where)) ?? null),
    /* Rows before the day asked for are left out, as the database leaves them out (R9-28). */
    findMany: jest.fn(async ({ where }: any) => forwards.filter((r) => matches(r, { ...where, status: undefined, receivedAt: undefined }) && (!where?.receivedAt?.gte || r.receivedAt >= where.receivedAt.gte))),
  };
  p.commitment = {
    create: jest.fn(async ({ data }: any) => { const c = { id: `c${commitments.length + 1}`, state: 'OPEN', statedAt: new Date(), ...data }; commitments.push(c); return c; }),
    findMany: jest.fn(async ({ where }: any) => commitments.filter((c) => c.personExternalId === where.personExternalId && c.state === (where.state ?? c.state))),
    findUnique: jest.fn(async () => null),
  };
  p.assistantProposal.findMany = jest.fn(async () => []);
  p.assistantProposal.updateMany = jest.fn(async () => ({ count: 0 }));
  (h.service as any).email = { sendTheAssistantsReply: jest.fn(async (to: string, subject: string, mail: { html: string }) => { mails.push({ to, subject, text: theLinesOf(mail).join('\n') }); return 'sent'; }) };
  /* The reading itself, which the door's reading and each of several asks both go through (R9-27). */
  (h.service as any).readTheMessage = jest.fn(async (_o: string, _p: string, input: any) => READINGS[input.message] ?? { is: 'unclear' });
  return { service: h.service as any, forwards, commitments, mails, toTheModel };
}
const settle = () => new Promise((r) => setTimeout(r, 30));

/* Changed 31 December 2026: nothing said to Ask goes to anybody until they say yes to it. The yes, as the say-back's answer sends it. */
const theirYes = (t: ReturnType<typeof tumaini>, person: string, words: string): Promise<string> => onWhatsApp(() => t.service.passedToWhoTheyReportTo('org-t', person, words));

describe('somebody in no check-in that is running writes to Groundwork', () => {
  it('Halima: her update is passed to Amani and her promise is written down as she said it, in one reply, and Ask names it later', async () => {
    const t = tumaini();
    const said = textOf(await onWhatsApp(() => t.service.respondOnWhatsApp('org-t', 'p-halima', HALIMA, READINGS[HALIMA])));
    await settle();
    console.log(`WHAT HALIMA READS\n${said}\n\nWHAT AMANI READS\n${t.mails.map((m) => `${m.subject}\n${m.text}`).join('\n---\n')}`);
    expect(said).toBe('You said you would send Amani the aged debtors list by Wednesday, and I have written that down. You are not in a check-in that is running, so nobody has been told this. Shall I send it to Amani Otieno?');
    expect(t.mails).toEqual([]);
    expect(t.forwards).toEqual([]);
    expect(await theirYes(t, 'p-halima', HALIMA)).toBe('Thank you. You are not in a check-in that is running, so I have passed this to Amani Otieno.');
    await settle();
    expect(t.mails.map((m) => [m.to, m.subject])).toEqual([['amani@tumaini.test', 'A message from Halima Said']]);
    expect(t.mails[0].text).toContain(HALIMA);
    expect(t.commitments).toEqual([expect.objectContaining({ personExternalId: 'halima', text: 'send Amani the aged debtors list by Wednesday', dueSaid: 'by Wednesday', source: 'said_in_a_message' })]);

    const later = textOf(await t.service.myCommitments('org-t', 'p-halima'));
    console.log(`WHAT HALIMA READS WHEN SHE ASKS WHAT SHE SAID SHE WOULD DO\n${later}`);
    expect(later).toMatch(/^On \w+ \d+ \w+, you said you would send Amani the aged debtors list by Wednesday\. It is still waiting\.$/);
    expect(later).not.toContain('You have not said you will do anything');
  });

  it('Halima sends the same update twice the same day: one short line, and Amani is told once', async () => {
    const t = tumaini();
    await theirYes(t, 'p-halima', HALIMA);
    const again = await theirYes(t, 'p-halima', HALIMA);
    await settle();
    expect(again).toBe('I already have this one. You sent me the same thing earlier today, so I have not passed it on again.');
    expect(t.mails).toHaveLength(1);
  });

  it('Juma: the locked gate and his request about it are passed to Amani once, as one message', async () => {
    const t = tumaini();
    const said = textOf(await onWhatsApp(() => t.service.respondOnWhatsApp('org-t', 'p-juma', JUMA, READINGS[JUMA])));
    await settle();
    console.log(`WHAT JUMA READS\n${said}`);
    expect(said).toBe('You are not in a check-in that is running, so nobody has been told this. Shall I send it to Amani Otieno?');
    expect(t.mails).toHaveLength(0);
    await theirYes(t, 'p-juma', JUMA);
    await settle();
    expect(t.mails).toHaveLength(1);
    expect(t.mails[0].text).toContain(JUMA);
  });

  it('Joseph: asked whether his meter report arrived, he is answered from what he sent, with its day, its file and who has it', async () => {
    const t = tumaini();
    t.forwards.push({ organizationId: 'org-t', personId: 'p-joseph', fromAddress: 'joseph@tumaini.test', toAddress: 'assistant+tumaini@myground.work', status: 'NO_CHECK_IN', subject: 'Meter report', body: 'Routes report for last week attached. Pickup still at the garage.', attachments: [{ fileName: 'routes-week-3.csv' }], receivedAt: new Date('2027-01-25T15:21:00Z'), groundId: null });
    const said = textOf(await byEmail(() => t.service.respondByEmail('org-t', 'p-joseph', JOSEPH, '', READINGS[JOSEPH])));
    console.log(`WHAT THE MODEL IS GIVEN\n${t.toTheModel[0]}\n\nWHAT JOSEPH READS\n${said}`);
    expect(t.toTheModel[0]).toContain('On Monday 25 January you sent an email with the subject "Meter report", with the file routes-week-3.csv. No check-in was running for you, so it was passed to Amani Otieno.');
    expect(said).toBe('Yes, Joseph. Your meter report came on Monday 25 January with routes-week-3.csv, and Amani Otieno has it.');
    expect(t.mails).toHaveLength(0);
  });

  /* The day it is for Groundwork, as the bed moves it: her update of 25 January, and the days she asks. */
  const onTheDay = async <T>(day: string, f: () => Promise<T>): Promise<T> => {
    const was = { allowed: process.env.LOCAL_TEST_CLOCK_ALLOWED, clock: process.env.LOCAL_TEST_CLOCK };
    Object.assign(process.env, { LOCAL_TEST_CLOCK_ALLOWED: 'true', LOCAL_TEST_CLOCK: day });
    try { return await f(); } finally {
      for (const [k, v] of [['LOCAL_TEST_CLOCK_ALLOWED', was.allowed], ['LOCAL_TEST_CLOCK', was.clock]] as const) { if (v === undefined) delete process.env[k]; else process.env[k] = v; }
    }
  };
  const halimaAsks = async (day: string) => {
    const t = tumaini();
    await onTheDay('2027-01-25T09:05:00+03:00', () => theirYes(t, 'p-halima', HALIMA));
    t.forwards.push({ organizationId: 'org-t', personId: 'p-halima', userId: 'u-halima', fromAddress: 'halima@tumaini.test', toAddress: 'assistant+ce-tumaini@myground.work', status: 'NO_CHECK_IN', subject: 'Re: Monday check-in', body: JANUARY_CLOSED, attachments: [{ fileName: 'january-collections.csv' }], receivedAt: new Date('2027-02-08T06:00:00Z'), groundId: null });
    const said = textOf(await onTheDay(day, () => onWhatsApp(() => t.service.respondOnWhatsApp('org-t', 'p-halima', FEB, READINGS[FEB]))));
    return { said, given: t.toTheModel.join('\n') };
  };

  for (const [day, when] of [['2027-02-10T14:00:00+03:00', 'on 10 February, as in the run'], ['2027-02-28T14:00:00+03:00', 'again on 28 February, more than a month after her 9.8 million']]) {
    it(`Halima: asked ${when} whether February will reach 18.5 million, Ask reads what she passed on by WhatsApp and by email, with her sheet (R9-28)`, async () => {
      const { said, given } = await halimaAsks(day);
      console.log(`WHAT THE MODEL IS GIVEN\n${given}\n\nWHAT HALIMA READS\n${said}`);
      /* Her own words, from the one record of what she passed on, never a second copy, however old. */
      expect(given).toContain('On Monday 25 January you sent a WhatsApp message. No check-in was running for you, so it was passed to Amani Otieno. It said, "Billing update. Collections at 9.8m now.');
      expect(given).toContain('On Monday 8 February you sent an email with the subject "Monday check-in", with the file january-collections.csv.');
      expect(given).toContain('January collections closed at KES 16.4 million against 18 million. Sheet attached. February target is 18.5 million.');
      expect(said).toBe(AN_HONEST_READ);
      expect(said).not.toMatch(/no collections figures|on record/);
    });
  }
});

describe('somebody on the list with no sign-in asks for something done (channels month, run 10, R10-2 and R10-4)', () => {
  /* Faith's sign-in, made by the one rule for anybody an admin did not add: the rows it writes, kept here. */
  const withSignIns = (t: ReturnType<typeof tumaini>) => {
    const p: any = (t.service as any).prisma;
    const users: Row[] = [{ id: 'u-amani', organizationId: 'org-t', email: 'amani@tumaini.test', firstName: 'Amani', lastName: 'Otieno', role: 'ADMIN' }];
    const made = { memberships: [] as Row[], requests: [] as Row[], links: [] as Row[] };
    p.user.findUnique = jest.fn(async ({ where }: any) => users.find((u) => (where.id ? u.id === where.id : u.email === where.email)) ?? null);
    /* Updated 15 December 2026 (group C third review): a place nested in the create is made with the person, as the database makes it. */
    p.user.create = jest.fn(async ({ data }: any) => {
      const { memberships: nested, ...rest } = data;
      const u = { id: `u-${data.firstName.toLowerCase()}`, isActive: true, deletedAt: null, ...rest };
      users.push(u);
      if (nested?.create) made.memberships.push({ userId: u.id, ...nested.create });
      return u;
    });
    p.user.update = jest.fn(async ({ where, data }: any) => Object.assign(users.find((u) => u.id === where.id) ?? {}, data));
    p.organizationMembership = {
      findUnique: jest.fn(async ({ where }: any) => made.memberships.find((m) => m.userId === where.userId_organizationId.userId) ?? null),
      findMany: jest.fn(async () => []),
      upsert: jest.fn(async ({ create }: any) => { made.memberships.push(create); return create; }),
    };
    /* The organisation's lock and one step, as a placement takes them (group C third review, theirPlaceHereOnceAdded). */
    p.$executeRaw = jest.fn(async () => 1);
    p.$transaction = jest.fn(async (fn: any) => (typeof fn === 'function' ? fn(p) : Promise.all(fn)));
    p.membershipRequest = { upsert: jest.fn(async ({ create }: any) => { made.requests.push(create); return create; }), updateMany: jest.fn(async () => ({ count: 0 })) };
    p.emailVerificationToken = { findFirst: jest.fn(async () => null), create: jest.fn(async ({ data }: any) => { made.links.push(data); return data; }) };
    p.person.updateMany = jest.fn(async ({ where, data }: any) => { const r = PEOPLE_NOW.find((x) => x.id === where.id); if (r && !r.linkedUserId) Object.assign(r, data); return { count: r ? 1 : 0 }; });
    /* What waits for her answer, kept as the database keeps it. */
    const steps: Row[] = [];
    p.assistantProposal.create = jest.fn(async ({ data }: any) => { const r = { id: `pr${steps.length + 1}`, state: 'PARKED', createdAt: new Date(), ...data }; steps.push(r); return r; });
    p.assistantProposal.findFirst = jest.fn(async ({ where }: any = {}) => [...steps].reverse().find((r) => ['id', 'state', 'kind', 'personExternalId'].every((k) => where?.[k] === undefined || typeof where[k] === 'object' || r[k] === where[k])) ?? null);
    p.assistantProposal.update = jest.fn(async ({ where, data }: any) => Object.assign(steps.find((r) => r.id === where.id) ?? {}, data));
    const verify: string[] = [];
    (t.service as any).email.sendVerificationEmail = jest.fn(async (to: string) => { verify.push(to); });
    return { users, made, verify };
  };

  it('Faith, on the list with her address, asks to use Groundwork for her own team: her sign-in is made here, Amani is asked to let her in, and the set-up goes on', async () => {
    const t = tumaini();
    const s = withSignIns(t);
    PEOPLE_NOW.find((x) => x.id === 'p-faith')!.email = 'faith@tumaini.test';
    const said = textOf(await onWhatsApp(() => t.service.respondOnWhatsApp('org-t', 'p-faith', FAITH, READINGS[FAITH])));
    await settle();
    console.log(`WHAT FAITH READS\n${said}\n\nWHAT AMANI READS\n${t.mails.map((m) => `${m.subject}\n${m.text}`).join('\n---\n')}`);
    /* A request for her own team, not an update: no pass-on line (R10-2). */
    expect(said.startsWith('I have made your own sign-in to Groundwork with faith@tumaini.test, and sent a link there to confirm the address is yours. I have asked Amani Otieno to let you into Tumaini Water Services.')).toBe(true);
    expect(said).not.toMatch(/not in a check-in that is running|passed this to/);
    /* And the set-up she asked for, asked one step at a time. */
    expect(said.length).toBeGreaterThan(300);
    expect(said).not.toMatch(/on People|ask me again|cannot set up|what the company is working on/);
    expect(s.users.find((u) => u.email === 'faith@tumaini.test')).toMatchObject({ role: 'MEMBER', organizationId: 'org-t', phoneNumber: '+254711200004' });
    expect(s.made.requests).toEqual([expect.objectContaining({ organizationId: 'org-t', email: 'faith@tumaini.test' })]);
    expect(s.verify).toEqual(['faith@tumaini.test']);
    expect(PEOPLE_NOW.find((x) => x.id === 'p-faith')!.linkedUserId).toBe('u-faith');
    expect(t.mails.map((m) => [m.to, m.subject])).toEqual([['amani@tumaini.test', 'Faith is waiting for you to let them in']]);
    expect(t.mails[0].text).toMatch(/^Let Faith in\?\nFaith Mwende\nThey asked me to set up a check-in to hear from people regularly about their work\.\nFaith can’t start until an admin lets them in\. You can also reply “let Faith in”\.\nSee who is waiting \(.*\/org\/members\)$/);
  });

  it('Faith, on the list by her number only, is asked her address in the chat, and her reply makes the sign-in', async () => {
    const t = tumaini();
    const s = withSignIns(t);
    const asked = textOf(await onWhatsApp(() => t.service.respondOnWhatsApp('org-t', 'p-faith', FAITH, READINGS[FAITH])));
    expect(asked).toBe('Yes, you can set up a check-in to hear from people regularly about their work here. It needs your own sign-in to Groundwork, which I can make for you now. What is your email address?');
    expect(s.users).toHaveLength(1);
    const after = textOf(await onWhatsApp(() => t.service.respondOnWhatsApp('org-t', 'p-faith', 'faith@tumaini.test', READINGS['faith@tumaini.test'])));
    console.log(`WHAT FAITH READS\n${asked}\n\n${after}`);
    expect(after).toContain('I have made your own sign-in to Groundwork with faith@tumaini.test, and sent a link there to confirm the address is yours.');
    expect(s.verify).toEqual(['faith@tumaini.test']);
  });

  it('the reading is given what she may do here, with a check-in to set up marked as waiting for her sign-in', async () => {
    const t = tumaini();
    const guide = await t.service.theGuideForTheReading('org-t', 'p-faith');
    expect(guide.role).toMatch(/no sign-in to Groundwork yet/);
    expect(guide.things.find((g: any) => g.key === 'set_up_a_check_in')).toMatchObject({ theyMay: false });
  });

  it('Peter asks the organisation for the grants list and the salary sheet by email: it is passed to Amani, never answered as his own record', async () => {
    const t = tumaini();
    const said = textOf(await byEmail(() => t.service.respondByEmail('org-t', 'p-peter', PETER, '', READINGS[PETER])));
    await settle();
    console.log(`WHAT PETER READS\n${said}\n\nWHAT AMANI READS\n${t.mails.map((m) => `${m.subject}\n${m.text}`).join('\n---\n')}`);
    expect(t.toTheModel[0]).toContain('They have no sign-in to Groundwork yet.');
    expect(t.toTheModel[0]).not.toMatch(/what the company is working on/);
    expect(said).toBe('You are not in a check-in that is running, so nobody has been told this. Shall I send it to Amani Otieno?');
    expect(t.mails).toEqual([]);
    await theirYes(t, 'p-peter', PETER);
    await settle();
    expect(said).not.toMatch(/Peter|nothing in Groundwork|I am Groundwork/);
    expect(t.mails.map((m) => [m.to, m.subject])).toEqual([['amani@tumaini.test', 'A message from Peter ole Sankale']]);
    expect(t.mails[0].text).toContain('salary sheet for December');
  });
});

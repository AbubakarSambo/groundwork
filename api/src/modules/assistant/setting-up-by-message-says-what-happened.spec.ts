import { theModelsTurn, theTurnForTheModel, saidBack, NOTHING_YET, type ALiveCheckIn } from './a-check-in-set-up-by-talking';
import { whatWasDone } from './what-was-done';
import { whenIsMyNextCheckIn } from './about-your-check-ins-and-the-company';
import { whenItAsks } from '../participants/when-it-asks';
import { whatTheyWillBeAskedAbout } from '../email/the-direct-words';

/*
 * SETTING UP BY MESSAGE SAYS WHAT HAPPENED (the 21 December demo run, F4.D1, F4.D3, F4.D4, F5.D1, F5.D3). Patience, the office's admin, set up
 * her team on WhatsApp and by email. Her "Hi" was not asked who to invite; every say-back carried two paragraphs about making Hajiya Fatima
 * the lead of check-ins she already ran; the closing reply said "1 person was invited" after naming three; Comfort, invited for the inventory,
 * was welcomed with nothing about the stock list; the officers' welcomes carried a clipped line, "About ten minutes every weekday, Monday to
 * Friday, from 8am, until Fatima ends it, for Federal requests."; and Hajiya Fatima was never asked for the papers she held. Everything a
 * person reads is printed, as they read it.
 */
const fatimaRunsIt = (runsIt: boolean): ALiveCheckIn => ({
  id: 'g1', label: 'Federal requests', brief: 'Federal requests and their replies.', cadence: 'DAILY', opensAt: null,
  people: [
    { participantId: 'p1', name: 'Fatima Bello', email: 'fatima@halden.test', joined: true, isHer: false, runsIt },
    { participantId: 'p2', name: 'Tunde Adeyemi', email: 'tunde@halden.test', joined: false, isHer: false, held: true },
  ],
});

describe('what Patience reads when she says yes is each person by name, never a count', () => {
  const tunde = { kind: 'written' as const, wrote: 'p2', says: 'I have sent Tunde Adeyemi the invitation to "Federal requests", by email and on WhatsApp.' };
  const ngozi = { kind: 'written' as const, wrote: 'p3', says: 'I have sent Ngozi Eze the invitation to "National Assembly", by email and on WhatsApp.' };

  it('on WhatsApp, Comfort is named with how her welcome went', () => {
    const said = whatWasDone([tunde, ngozi, { kind: 'invited here', invited: [{ name: 'Comfort Adaji', byEmail: false, onWhatsApp: true }], notInvited: [] }]);
    console.log(`PATIENCE READS ON WHATSAPP\n${said}`);
    expect(said).toBe('I have sent Tunde Adeyemi the invitation to "Federal requests", by email and on WhatsApp. I have sent Ngozi Eze the invitation to "National Assembly", by email and on WhatsApp. I have invited Comfort Adaji to join, in no check-in for now. Comfort got a welcome from you on WhatsApp.');
    expect(said).not.toMatch(/\d+ (person|people)/);
  });

  it('by email, the same, with each way her welcome went', () => {
    const said = whatWasDone({ kind: 'invited here', invited: [{ name: 'Comfort Adaji', byEmail: true, onWhatsApp: false }, { name: 'Musa Bello', byEmail: true, onWhatsApp: true }], notInvited: ['Amina Yusuf is already here, so no invitation went.'] });
    console.log(`PATIENCE READS BY EMAIL\n${said}`);
    expect(said).toBe('I have invited Comfort Adaji and Musa Bello to join, in no check-in for now. Comfort got a welcome from you by email. Musa got a welcome from you by email and on WhatsApp. Amina Yusuf is already here, so no invitation went.');
  });

  it('nobody invited is never said as done', () => {
    expect(whatWasDone({ kind: 'invited here', invited: [], notInvited: ['Amina Yusuf is already here, so no invitation went.'] })).toBe('Amina Yusuf is already here, so no invitation went. Nothing was changed.');
  });
});

describe('handing a check-in to whoever runs it already is no change, so it is never said back', () => {
  const words = 'Fatima Bello, +2347000000311, Head of Office, lead on both check-ins';

  it('Fatima runs it: nothing about making her the lead', () => {
    const read = theModelsTurn({ reply: 'ok', changes: [{ checkIn: 1, lead: { name: 'Fatima Bello', phone: '+2347000000311' } }] }, NOTHING_YET, [], 'me', words, [fatimaRunsIt(true)]);
    expect(read?.so.changes).toEqual([]);
    expect(theTurnForTheModel(NOTHING_YET, [], 'me', words, { live: [fatimaRunsIt(true)], herNumberIsMissing: false })).toContain('1. Fatima Bello, who runs it; 2. Tunde Adeyemi, not joined yet');
  });

  it('Fatima is only in it: she is made its lead, as before', () => {
    const read = theModelsTurn({ reply: 'ok', changes: [{ checkIn: 1, lead: { name: 'Fatima Bello' } }] }, NOTHING_YET, [], 'me', words, [fatimaRunsIt(false)]);
    expect(read?.so.changes[0]?.handTo).toEqual({ participantId: 'p1', name: 'Fatima Bello' });
    expect(saidBack(read!.so)).toContain('I will make Fatima Bello the person who runs "Federal requests".');
  });
});

describe('somebody invited for the work a list holds keeps that list from their invitation', () => {
  const words = 'Comfort Adaji, +2347000000313, inventory';
  const lists = [{ key: 'stock', name: 'the stock list', keptBy: 'Abubakar Sambo' }];

  it('the set-up is told the lists kept here, and who keeps each', () => {
    expect(theTurnForTheModel(NOTHING_YET, [], 'me', words, { live: [], herNumberIsMissing: false, lists })).toContain('The lists kept here:\n1. the stock list, kept by Abubakar Sambo');
  });

  it('Comfort, for the inventory, is said back as keeping the stock list', () => {
    const read = theModelsTurn({ reply: 'ok', invitePeople: [{ name: 'Comfort Adaji', phone: '+2347000000313', department: 'inventory', keeps: [1] }] }, NOTHING_YET, [], 'me', words, [], lists);
    expect(read?.so.invite?.[0]?.keeps).toEqual([{ key: 'stock', name: 'the stock list' }]);
    const said = saidBack({ ...read!.so, invite: read!.so.invite!.map((p) => ({ ...p, invited: { byEmail: false, onWhatsApp: true } })) });
    console.log(`PATIENCE READS\n${said}`);
    expect(said).toBe('I will invite Comfort Adaji (+234 700 000 0313) to join, in no check-in for now, and Comfort will get a welcome from you on WhatsApp. Comfort will keep the stock list from then on, and will be told so with the welcome. Shall I make this change?');
  });

  it('a list that is not kept here is never given', () => {
    const read = theModelsTurn({ reply: 'ok', invitePeople: [{ name: 'Comfort Adaji', phone: '+2347000000313', keeps: [2, 0] }] }, NOTHING_YET, [], 'me', words, [], lists);
    expect(read?.so.invite?.[0]?.keeps).toBeUndefined();
  });

  it('her keeping it is said as done from the write, and the message she is sent says what she keeps', () => {
    expect(whatWasDone([{ kind: 'invited here', invited: [{ name: 'Comfort Adaji', byEmail: false, onWhatsApp: true }], notInvited: [] }, { kind: 'written', wrote: 'u-comfort', says: 'Comfort Adaji now keeps the stock list and has been told so.' }]))
      .toBe('I have invited Comfort Adaji to join, in no check-in for now. Comfort got a welcome from you on WhatsApp. Comfort Adaji now keeps the stock list and has been told so.');
    expect(whatTheyWillBeAskedAbout({ leads: [], keeps: ['the stock list'] })).toBe('You keep the stock list, so I will ask you about it when something needs you, and you can tell me what changes at any time.');
  });
});

describe('an admin with check-ins nobody has been invited to is asked who to invite', () => {
  const prisma = (role: string) => ({
    organizationMembership: { findUnique: async () => ({ role }) },
    ground: {
      findMany: async (a: any) => (a?.where?.participants?.none ? [{ label: 'Federal requests' }, { label: 'National Assembly' }] : []),
    },
    groundParticipant: { findMany: async () => [] },
    checkIn: { findMany: async () => [] },
    organization: { findUnique: async () => null },
  });

  it('Patience, an admin, reads where both check-ins stand and the one question', async () => {
    const said = await whenIsMyNextCheckIn(prisma('ADMIN'), 'org', 'u-patience');
    console.log(`WHERE PATIENCE STANDS\n${said}`);
    expect(said).toBe('You have no check-in of your own to answer right now.\nNobody has been invited to "Federal requests" and "National Assembly" yet, so nobody is asked anything in them. Who should I invite? Tell me each person\'s name, their email address or WhatsApp number, and the area they work in, for example "Amina Yusuf, amina@example.com, finance".');
  });

  it('somebody who is not an admin is not asked', async () => {
    expect(await whenIsMyNextCheckIn(prisma('MEMBER'), 'org', 'u-tunde')).toBe('You have no check-in waiting for you right now. When one is coming up for you, I will tell you when it opens.');
  });

  /* An admin lists the organisation's check-ins except an evaluation she was not given (groundsAViewerMayList), and this reads that same rule. */
  it('a performance plan she was not given is never named to her, even with nobody in it yet', async () => {
    const GROUNDS = [
      { label: 'Federal requests', scenario: null, initiatorId: 'u-fatima' },
      { label: 'Performance plan, Tunde', scenario: 'PIP', initiatorId: 'u-fatima' },
    ];
    const mayList = (g: any, or: any[]) => or.some((o) => (o.scenario?.notIn && !o.scenario.notIn.includes(g.scenario)) || o.initiatorId === g.initiatorId);
    const p: any = { ...prisma('ADMIN'), ground: { findMany: async (a: any) => (a?.where?.participants?.none ? GROUNDS.filter((g) => !a.where.OR || mayList(g, a.where.OR)) : []) } };
    const said = await whenIsMyNextCheckIn(p, 'org', 'u-patience');
    console.log(`WHERE PATIENCE STANDS, WITH A PLAN SHE WAS NOT GIVEN\n${said}`);
    expect(said).toContain('Nobody has been invited to "Federal requests" yet, so nobody is asked anything in it.');
    expect(said).not.toContain('Performance plan');
  });
});

describe('what each person reads about when a check-in asks is one full sentence', () => {
  it('the officers, Hajiya Fatima and the email invitations', () => {
    const said = whenItAsks({ cadence: 'DAILY', workingDays: [1, 2, 3, 4, 5], label: 'Federal requests', leadFirstName: 'Fatima', until: 'ended' });
    console.log(`TUNDE READS\n${said}`);
    expect(said).toBe('It asks about Federal requests every weekday, Monday to Friday, from 8am, until Fatima ends it, and takes about ten minutes.');
  });

  it('whoever runs a check-in is asked for the papers they already hold', () => {
    expect(whatTheyWillBeAskedAbout({ leads: ['Federal requests', 'National Assembly'], keeps: [] })).toBe('You run the "Federal requests" and "National Assembly" check-ins, so I will tell you what the people in them send, and ask you when something needs you. If you already have papers for them, such as letters, applications or lists, send them to me and I will keep each one with its check-in.');
  });
});

/*
 * WHO STOPS RUNNING IT, AND WHO CAN STILL READ IT, ARE SAID BY NAME (the 21 December demo run, F1.4 and F4.F1.4). Abubakar asked Ask to make Hajiya
 * Fatima the lead of both check-ins, and read "Whoever ran it before is no longer one of the people in it. It reports to them": "them" was himself.
 */
describe('a hand-over says by name who stops running it and who can still read it', () => {
  const runBy = (who: { name: string; isHer: boolean }, setUpBy?: string): ALiveCheckIn => ({
    id: 'g1', label: 'Federal requests', brief: 'Federal requests and their replies.', cadence: 'DAILY', opensAt: null, ...(setUpBy ? { setUpBy } : {}),
    people: [
      { participantId: 'p0', name: who.name, email: 'x@halden.test', joined: true, isHer: who.isHer, runsIt: true },
      { participantId: 'p1', name: 'Fatima Bello', email: 'fatima@halden.test', joined: true, isHer: false },
    ],
  });
  const handOver = (live: ALiveCheckIn) => theModelsTurn({ reply: 'ok', changes: [{ checkIn: 1, lead: { name: 'Fatima Bello' } }] }, NOTHING_YET, [], 'me', 'Make Fatima the lead', [live])!.so;

  it('Abubakar runs it and hands it to Fatima: "you", in the say-back and in what was done', () => {
    const so = handOver(runBy({ name: 'Abubakar Musa', isHer: true }));
    const back = saidBack(so);
    const done = whatWasDone({ kind: 'handed over', groundId: 'g1', label: 'Federal requests', to: 'Fatima Bello', from: so.changes[0].handTo?.from, reportsTo: so.changes[0].handTo?.reportsTo });
    console.log(`ABUBAKAR READS\n${back}\n${done}`);
    expect(back).toContain('I will tell Fatima Bello so. You will no longer be one of the people in it. You can still read all of it.');
    expect(done).toBe('Fatima Bello now runs "Federal requests" and has been told so. You are no longer one of the people in it. You can still read all of it.');
    /* The seventh recording, F1.4: "they" for Fatima, and "They will report to you" read as a reporting line nobody set. */
    expect(`${back} ${done}`).not.toMatch(/Whoever|to them|they still|\bthey\b|report/i);
  });

  it('both check-ins handed to Fatima at once: no "they" for her, and no reporting line nobody set (the seventh recording, F1.4)', () => {
    const two = [runBy({ name: 'Abubakar Musa', isHer: true }), { ...runBy({ name: 'Abubakar Musa', isHer: true }), id: 'g2', label: 'National Assembly' }];
    const so = theModelsTurn({ reply: 'ok', changes: [{ checkIn: 1, lead: { name: 'Fatima Bello' } }, { checkIn: 2, lead: { name: 'Fatima Bello' } }] }, NOTHING_YET, [], 'me', 'Make Fatima the lead on both', two)!.so;
    const back = saidBack(so);
    expect(back).toContain('I will make Fatima Bello the person who runs "Federal requests" and "National Assembly".');
    expect(back).toContain('I will tell Fatima Bello so. You will no longer be one of the people in them. You can still read all of them.');
    expect(back).not.toMatch(/\bthey\b|report/i);
  });

  it('an admin hands over a check-in he set up for Amina: Amina stops, and he can still read it', () => {
    const so = handOver(runBy({ name: 'Amina Yusuf', isHer: false }, 'you'));
    expect(saidBack(so)).toContain('Amina Yusuf will no longer be one of the people in it. You can still read all of it.');
  });

  it('Amina runs one she set up herself, and an admin hands it over: Amina can still read it, by name', () => {
    const so = handOver(runBy({ name: 'Amina Yusuf', isHer: false }));
    expect(saidBack(so)).toContain('Amina Yusuf will no longer be one of the people in it. Amina can still read all of it.');
  });
});

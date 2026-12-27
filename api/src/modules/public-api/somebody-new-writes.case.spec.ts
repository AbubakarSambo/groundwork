import { SomebodyNewWritesService, A_FIRST_CONVERSATION, A_LINK_WAS_SENT_TO, THAT_ADDRESS_HAS_A_SIGN_IN, IT_WAS_PASSED_ON } from './somebody-new-writes.service';
import { aWorkspaceForSomebodyNew } from '../auth/a-workspace-for-somebody-new';
import { whichOrganisationAmongThese, theAssistantItself } from '../email/the-assistants-address';
import { GroundworkEvents } from '../../common/events';

/**
 * SOMEBODY NEW WRITES (sign-up by chat, 11 December 2026). A number or address no account knows is talked with by the model, and gets
 * its own workspace when they say they want to start and have given their name and the other way to reach them (their email address on
 * WhatsApp, their WhatsApp number by email: Hafsah, 11 December 2026). It never acts inside an organisation that exists.
 */
function aBed(answers: any[], already: string[] = []) {
  const rows = new Map<string, any>();
  const orgs: any[] = [];
  const users: any[] = [];
  const tx: any = {
    organization: { create: jest.fn(async ({ data }: any) => { const o = { id: `org-${orgs.length + 1}`, ...data }; orgs.push(o); return o; }), updateMany: jest.fn(async () => ({})) },
    user: { create: jest.fn(async ({ data }: any) => { const u = { id: `user-${users.length + 1}`, ...data }; users.push(u); return u; }) },
  };
  const tokens: any[] = [];
  const prisma: any = {
    ...tx,
    organization: { ...tx.organization, findUnique: jest.fn(async ({ where }: any) => orgs.find((o) => o.slug === where.slug) ?? null) },
    user: { ...tx.user, findUnique: jest.fn(async ({ where }: any) => (already.includes(where.email) || users.some((u) => u.email === where.email) ? { id: 'someone' } : null)) },
    emailVerificationToken: {
      findFirst: jest.fn(async ({ where }: any) => tokens.find((t) => t.userId === where.userId && !t.usedAt && t.expiresAt > new Date()) ?? null),
      create: jest.fn(async ({ data }: any) => { tokens.push(data); return data; }),
    },
    $transaction: jest.fn(async (fn: any) => fn(tx)),
    firstConversation: {
      upsert: jest.fn(async ({ where, create }: any) => {
        const k = `${where.channel_address.channel}:${where.channel_address.address}`;
        if (!rows.has(k)) rows.set(k, { id: k, ...create });
        return rows.get(k);
      }),
      update: jest.fn(async ({ where, data }: any) => {
        const k = where.id ?? `${where.channel_address.channel}:${where.channel_address.address}`;
        Object.assign(rows.get(k), data);
        return rows.get(k);
      }),
      /* Added with R6-28: a number nobody knows is looked for among the conversations not yet started, and the one that named it read. */
      findMany: jest.fn(async ({ where }: any) => [...rows.values()].filter((r) => (r.startedOrganizationId ?? null) === where.startedOrganizationId).reverse()),
      findUnique: jest.fn(async ({ where }: any) => rows.get(where.id) ?? null),
    },
  };
  const queue = [...answers];
  const anthropic: any = { extract: jest.fn(async () => queue.shift() ?? null) };
  const events: any = { emit: jest.fn() };
  const sent: string[] = [];
  const sentTo: { to: string; text: string }[] = [];
  const whatsapp: any = { sendMessage: jest.fn(async (to: string, text: string) => { sent.push(text); sentTo.push({ to, text }); }), setPhoneNumber: jest.fn(async () => undefined) };
  const mailed: { to: string; firstName: string; token: string }[] = [];
  const replies: { to: string; subject: string; text: string }[] = [];
  const email: any = {
    sendVerificationEmail: jest.fn(async (to: string, firstName: string, token: string) => { mailed.push({ to, firstName, token }); }),
    theLinkThatConfirms: (token: string) => `http://app.test/verify-email?token=${token}`,
    sendTheAssistantsReply: jest.fn(async (to: string, subject: string, text: string) => { replies.push({ to, subject, text }); return 'sent'; }),
  };
  const svc = new SomebodyNewWritesService(prisma, anthropic, events, whatsapp, email);
  return { svc, rows, orgs, users, anthropic, events, sent, sentTo, whatsapp, prisma, mailed, tokens, replies };
}

describe('somebody new writes on WhatsApp', () => {
  it('is answered by the model, not by a fixed sentence, and nothing is made', async () => {
    const bed = aBed([{ reply: 'Happy to help. What are you trying to keep on top of?', start: false }]);
    const org = await bed.svc.onWhatsApp('254711000111', 'Hi, what is this?', 'Daudi');
    expect(org).toBeNull();
    expect(bed.sent).toEqual(['Happy to help. What are you trying to keep on top of?']);
    expect(bed.orgs).toHaveLength(0);
    expect(bed.rows.get('whatsapp:+254711000111').turns.map((t: any) => t.role)).toEqual(['user', 'assistant']);
    expect(bed.anthropic.extract.mock.calls[0][0]).toContain('"Daudi"');
  });

  it('carries the whole conversation into the next turn', async () => {
    const bed = aBed([{ reply: 'What does your team do?', start: false }, { reply: 'Got it.', start: false }]);
    await bed.svc.onWhatsApp('254711000111', 'I run a water company', null);
    await bed.svc.onWhatsApp('254711000111', 'Six field engineers', null);
    /* Each earlier message of theirs carries its day, so "what did you do with what I sent yesterday?" can be answered. */
    const given = bed.anthropic.extract.mock.calls[1][1].map((t: any) => t.content);
    expect(given[0]).toMatch(/^\[[A-Z][a-z]+day \d{1,2} [A-Z][a-z]+\] I run a water company$/);
    expect(given.slice(1)).toEqual(['What does your team do?', 'Six field engineers']);
  });

  /*
   * CHANGED 11 December 2026 (Hafsah: "People must have both emails and WhatsApp even if signing up via WhatsApp"). This case started with a
   * name alone and gave Daudi a made-up address that could never be written to. Now it starts only once he has typed his email address, and
   * that address is the one on his sign-in.
   */
  it('when they start with a name and the address they typed, makes their own workspace with both, links the number, and hands the message on', async () => {
    const bed = aBed([{ reply: 'Who are they?', start: false }, { reply: '', start: true, name: 'Daudi Mwangi', organisationName: 'Tumaini Water', email: 'daudi@tumaini.test' }]);
    await bed.svc.onWhatsApp('254711000111', 'I have six engineers, I want to know what got done', null);
    const org = await bed.svc.onWhatsApp('254711000111', 'Yes, set it up. Daudi Mwangi, daudi@tumaini.test', null);
    /* Everything they said goes on, in their words, so nothing said before the account was made is lost. */
    expect(org).toEqual({ organizationId: 'org-1', everythingTheySaid: 'I have six engineers, I want to know what got done\n\nYes, set it up. Daudi Mwangi, daudi@tumaini.test' });
    /* He is told on WhatsApp, in plain words, that the link went to the address he gave. */
    expect(bed.sent).toEqual(['Who are they?', A_LINK_WAS_SENT_TO('daudi@tumaini.test')]);
    expect(bed.sent[1]).toBe('I have sent an email to daudi@tumaini.test with a link to confirm that the address is yours. Open it when you can. Until then I can set everything up here, but I will not send invitations to anybody.');
    expect(bed.orgs[0]).toMatchObject({ name: 'Tumaini Water', slug: 'tumaini-water' });
    expect(bed.users[0]).toMatchObject({ firstName: 'Daudi', lastName: 'Mwangi', role: 'ADMIN', email: 'daudi@tumaini.test', isEmailVerified: false });
    expect(bed.whatsapp.setPhoneNumber).toHaveBeenCalledWith('user-1', '+254711000111');
    /* The verification email goes to the address he gave, carrying the web's own kind of link. */
    expect(bed.mailed).toEqual([expect.objectContaining({ to: 'daudi@tumaini.test', firstName: 'Daudi' })]);
    expect(bed.tokens[0]).toMatchObject({ userId: 'user-1', type: 'EMAIL_VERIFICATION' });
    expect(bed.tokens[0].token).not.toBe(bed.mailed[0].token);
    expect(bed.events.emit).toHaveBeenCalledWith(GroundworkEvents.ORG_SIGNED_UP, expect.objectContaining({ organizationId: 'org-1' }));
    expect(bed.rows.get('whatsapp:+254711000111').startedOrganizationId).toBe('org-1');
  });

  it('never starts without a name, whatever the model says', async () => {
    const bed = aBed([{ reply: 'What should I call you?', start: true, name: '' }]);
    expect(await bed.svc.onWhatsApp('254711000111', 'Yes', null)).toBeNull();
    expect(bed.orgs).toHaveLength(0);
    expect(bed.sent).toEqual(['What should I call you?']);
  });

  it('does not start on WhatsApp without an email address, then starts once they type it', async () => {
    const bed = aBed([
      { reply: 'Great. What is your name, and which email address should I use for you?', start: true, name: 'Daudi', email: '' },
      { reply: '', start: true, name: 'Daudi', email: 'daudi@tumaini.test' },
    ]);
    expect(await bed.svc.onWhatsApp('254711000111', 'Yes, I am Daudi, set it up', null)).toBeNull();
    expect(bed.orgs).toHaveLength(0);
    expect(bed.sent).toEqual(['Great. What is your name, and which email address should I use for you?']);
    expect(await bed.svc.onWhatsApp('254711000111', 'daudi@tumaini.test', null)).toMatchObject({ organizationId: 'org-1' });
    expect(bed.users[0].email).toBe('daudi@tumaini.test');
  });

  it('never takes an address the model made up', async () => {
    const bed = aBed([{ reply: 'Which email address should I use for you?', start: true, name: 'Daudi', email: 'daudi@example.com' }]);
    expect(await bed.svc.onWhatsApp('254711000111', 'Yes, I am Daudi', null)).toBeNull();
    expect(bed.orgs).toHaveLength(0);
    expect(bed.mailed).toEqual([]);
  });

  it('starts nothing with an address that already has a sign-in, and links nothing', async () => {
    const bed = aBed([{ reply: '', start: true, name: 'Daudi', email: 'daudi@tumaini.test' }], ['daudi@tumaini.test']);
    expect(await bed.svc.onWhatsApp('254711000111', 'Daudi, daudi@tumaini.test, go ahead', null)).toBeNull();
    expect(bed.orgs).toHaveLength(0);
    expect(bed.whatsapp.setPhoneNumber).not.toHaveBeenCalled();
    expect(bed.sent).toEqual([THAT_ADDRESS_HAS_A_SIGN_IN]);
  });

  it('tells the model to ask for the email address once, naturally, when they want to start', () => {
    const p = A_FIRST_CONVERSATION('whatsapp', 'Monday 11 January 2027', null);
    /* CHANGED (channels month, run 14, R14-1): only the name and the address are needed, asked once they have given something to keep track of. */
    expect(p).toContain('To start, you need only their name and their email address');
    expect(p).toContain('once, in one natural question, when they have given you something to keep track of or say they want to go ahead, never as a form');
    expect(p).toContain('Each team member is invited by email and on WhatsApp, so you ask for both, but you go ahead with whichever one they have.');
    expect(p).not.toContain('The first message to each team member goes by email');
  });

  /* CHANGED for R8-1: it threw, and the webhook sent the throw's sentence, "I could not answer just now. Please write again in a minute." */
  it('keeps what they said when the model gives nothing, and says nothing made up', async () => {
    const bed = aBed([null]);
    await expect(bed.svc.onWhatsApp('254711000111', 'Hello', null)).resolves.toBeNull();
    expect(bed.rows.get('whatsapp:+254711000111').turns).toHaveLength(1);
    expect(bed.sent).toEqual([]);
  });

  /* Channels month, run 8, R8-1: Kevin's first message met a model call that failed three times, and he was told to write again. */
  it('never asks Kevin to write again when the model was not reached: his words are kept and answered by the sweep, once', async () => {
    const bed = aBed([null, { reply: 'I am Groundwork. Somebody gave you my number because I help people keep track of their work. What are you trying to keep on top of?', start: false }]);
    await bed.svc.onWhatsApp('254711200007', 'Someone gave me your number. What is this?', 'Kevin');
    expect(bed.sent).toEqual([]);
    expect(bed.sent.join(' ')).not.toMatch(/write again|try again|send it again/i);
    const out = await bed.svc.answerTheOnesLeftWithoutAReply(new Date(), new Date(0));
    expect(out).toEqual({ answered: ['whatsapp:+254711200007'], stillWaiting: [] });
    expect(bed.sentTo).toEqual([{ to: '+254711200007', text: 'I am Groundwork. Somebody gave you my number because I help people keep track of their work. What are you trying to keep on top of?' }]);
    const turns = bed.rows.get('whatsapp:+254711200007').turns;
    expect(turns.map((t: any) => [t.role, t.content])).toEqual([
      ['user', 'Someone gave me your number. What is this?'],
      ['assistant', 'I am Groundwork. Somebody gave you my number because I help people keep track of their work. What are you trying to keep on top of?'],
    ]);
    /* Answered now: the next sweep finds nothing left. */
    expect(await bed.svc.answerTheOnesLeftWithoutAReply(new Date(), new Date(0))).toEqual({ answered: [], stillWaiting: [] });
  });

  it('a second failure at the sweep keeps the words again for the next sweep, and still sends nothing', async () => {
    const bed = aBed([null, null]);
    await bed.svc.onWhatsApp('254711200007', 'Someone gave me your number. What is this?', null);
    await bed.svc.answerTheOnesLeftWithoutAReply(new Date(), new Date(0));
    expect(bed.sent).toEqual([]);
    expect(bed.rows.get('whatsapp:+254711200007').turns.map((t: any) => t.content)).toEqual(['Someone gave me your number. What is this?']);
  });

  it('by email, words the model was not reached for are kept, nothing is sent, and the sweep brings them in again as their mail', async () => {
    const bed = aBed([null]);
    expect(await bed.svc.onEmail('neha@example.com', 'Neha', 'Subject: Hello\n\nWhat is this?')).toEqual({ kept: true });
    expect(bed.replies).toEqual([]);
    await bed.svc.answerTheOnesLeftWithoutAReply(new Date(), new Date(0));
    const [name, payload] = bed.events.emit.mock.calls.find((c: any[]) => c[0] === GroundworkEvents.MAIL_FOR_AN_ASSISTANT);
    expect(name).toBe(GroundworkEvents.MAIL_FOR_AN_ASSISTANT);
    expect(payload.event.data).toMatchObject({ from: 'neha@example.com', to: [theAssistantItself()], text: 'Subject: Hello\n\nWhat is this?' });
    expect(whichOrganisationAmongThese(payload.event.data.to)).toBeTruthy();
    expect(bed.rows.get('email:neha@example.com').turns).toEqual([]);
  });

  /* CHANGED for R6-28: they were sent to "their own sign-in or the link they were sent", the web. Now they are told what they can do here; still nothing is linked. */
  it('tells the model to tell somebody who already uses Groundwork what they can do from here, not to link anything', () => {
    const p = A_FIRST_CONVERSATION('whatsapp', 'Monday 11 January 2027', null);
    expect(p).toContain('what they can do from here');
    expect(p).toContain('Do not start anything for them.');
    expect(p).toContain('Never send a menu of options or a tour');
  });
});

describe('somebody new writes by email', () => {
  it('mail to Groundwork itself is recognised, with no organisation in it', () => {
    expect(whichOrganisationAmongThese([`Groundwork <${theAssistantItself()}>`])).toEqual({ slug: null, address: theAssistantItself() });
    expect(whichOrganisationAmongThese(['hello@myground.work'])).toBeNull();
    expect(whichOrganisationAmongThese(['assistant+tumaini@myground.work'])?.slug).toBe('tumaini');
  });

  /* CHANGED (channels month, run 11, R11-23): by email her yes and her name start it, set up by email; her WhatsApp number is asked for
     once and kept when she gives it, and never holds the start. (11 December 2026 had made it wait for the number.) */
  it('starts by email on her yes and her name, and keeps her WhatsApp number when she gives it with them', async () => {
    const bed = aBed([
      { reply: 'Tell me about your team.', start: false },
      { reply: '', start: true, name: 'Neha Shah', organisationName: '' },
    ]);
    expect(await bed.svc.onEmail('Neha@Example.com', 'Neha Shah', 'Subject: Hello\n\nCan you help?')).toEqual({ reply: 'Tell me about your team.' });
    /* CHANGED (channels month, run 12, R12-8): the link is no longer an email of its own by email. It is handed back, so it goes in the one
       reply her own assistant writes (a-forward-from-a-team-member.service.ts); she had read three emails for one yes. */
    const started: any = await bed.svc.onEmail('neha@example.com', 'Neha Shah', 'Go ahead');
    expect(started).toEqual({ organizationId: 'org-1', userId: 'user-1', everythingTheySaid: 'Subject: Hello\n\nCan you help?\n\nGo ahead', theLink: expect.stringMatching(/^http:\/\/app\.test\/verify-email\?token=[0-9a-f]{64}$/) });
    expect(bed.orgs[0].name).toBe("Neha's workspace");
    expect(bed.users[0]).toMatchObject({ email: 'neha@example.com', firstName: 'Neha', role: 'ADMIN' });
    expect(bed.mailed).toEqual([]);
    expect(bed.replies).toEqual([]);
    /* The token kept is the hash of the one in her link, as for the email the web sends. */
    expect(bed.tokens).toHaveLength(1);
    expect(started.theLink).not.toContain(bed.tokens[0].token);
    const withNumber = aBed([{ reply: '', start: true, name: 'Neha Shah', organisationName: '', whatsappNumber: '+254 722 000 333' }]);
    await withNumber.svc.onEmail('neha@example.com', 'Neha Shah', 'Go ahead. My WhatsApp is +254 722 000 333');
    expect(withNumber.whatsapp.setPhoneNumber).toHaveBeenCalledWith('user-1', '+254722000333');
  });

  it('asks for the whole number when they give a local one', async () => {
    const bed = aBed([{ reply: 'Done.', start: true, name: 'Neha Shah', whatsappNumber: '0722 000 333' }]);
    expect(await bed.svc.onEmail('neha@example.com', 'Neha Shah', 'Neha Shah, 0722 000 333, go ahead')).toEqual({ reply: 'Please write the whole number with the country code at the start, for example +234 801 234 5678.' });
    expect(bed.orgs).toHaveLength(0);
  });

  /* CHANGED (R11-23): the number is asked for once by email, and is not needed to start. */
  it('tells the model to ask for the WhatsApp number once by email, and never to wait for it', () => {
    const p = A_FIRST_CONVERSATION('email', 'Monday 11 January 2027', null);
    /* CHANGED (channels month, run 14, R14-1): never "own work or an organisation"; it is their own work unless they speak of a team. */
    expect(p).toContain('To start, you need only their name, and you ask');
    expect(p).toContain('it is not needed to start: ask for it once, in a few words');
    expect(p).toContain('If they do not give it, go ahead without it.');
    expect(A_FIRST_CONVERSATION('whatsapp', 'Monday 11 January 2027', null)).toContain('To start, you need only their name and their email address, and you ask');
  });
});

/*
 * KEPT WHILE THE OTHER WAY TO REACH THEM IS AWAITED (channels month, run 6, R6-23 and R6-24). Daudi, an architect on his own, sent his
 * drawings list on Wednesday 20 January 2027 and "Odera drawings delivered today. He paid half." on Friday 22 January, before he gave his
 * email address, and read "Nothing you sent on Wednesday or today is saved yet, so I cannot remind you". Neha read "Nothing is set up or
 * saved yet" beside her yes and her two deadlines. The prompt itself said nothing is saved until they start, though every message is kept
 * in the first conversation and handed on. Now the model is told it is kept, and what came on an earlier day carries its day when handed on.
 */
describe('what somebody new sends before they start is kept, and handed on with its day', () => {
  afterEach(() => jest.useRealTimers());
  const at = (iso: string) => jest.useFakeTimers({ now: new Date(iso), doNotFake: ['nextTick', 'setImmediate', 'queueMicrotask'] });

  it('Daudi\'s list, his times and his Friday news reach his own assistant, each with its day, once he gives his email address', async () => {
    const bed = aBed([
      { reply: 'I have kept your three drawings. Send me your email address and I will start reminding you, with these already in.', start: false },
      { reply: 'Two days before each one, around 7 in the morning. Send me your email address and I will start.', start: false },
      { reply: 'I have kept that. Send me your email address and I will start reminding you, with this already in.', start: false },
      { reply: '', start: true, name: 'Daudi', email: 'daudi@kisauni-designs.test' },
    ]);
    at('2027-01-20T04:55:00Z');
    await bed.svc.onWhatsApp('254711200008', "Daudi again, sorry I disappeared. Can we do the drawings list now. Mr Odera's plot in Kisauni is due this Friday, the Mwakio family subdivision is due 29th, and Fr Lenjo's school extension is 5 Feb.", null);
    at('2027-01-20T05:00:00Z');
    await bed.svc.onWhatsApp('254711200008', 'Two days before each one, in the morning around 7.', null);
    at('2027-01-22T14:30:00Z');
    await bed.svc.onWhatsApp('254711200008', 'Odera drawings delivered today. He paid half.', null);
    console.log(`WHAT DAUDI READS ON FRIDAY\n${bed.sent[2]}`);
    expect(bed.orgs).toHaveLength(0);
    at('2027-01-23T06:00:00Z');
    const started = await bed.svc.onWhatsApp('254711200008', 'Daudi. daudi@kisauni-designs.test', null);
    console.log(`WHAT HIS OWN ASSISTANT STARTS WITH\n${(started as any).everythingTheySaid}`);
    expect((started as any).everythingTheySaid).toBe([
      "[Wednesday 20 January] Daudi again, sorry I disappeared. Can we do the drawings list now. Mr Odera's plot in Kisauni is due this Friday, the Mwakio family subdivision is due 29th, and Fr Lenjo's school extension is 5 Feb.",
      '[Wednesday 20 January] Two days before each one, in the morning around 7.',
      '[Friday 22 January] Odera drawings delivered today. He paid half.',
      'Daudi. daudi@kisauni-designs.test',
    ].join('\n\n'));
  });

  it('the model is told that what they send is kept, and to ask for the missing address or number in one plain sentence', () => {
    for (const channel of ['whatsapp', 'email'] as const) {
      const p = A_FIRST_CONVERSATION(channel, 'Friday 22 January 2027', null);
      expect(p).toContain('everything they write to you here is kept, with its day, and their own Groundwork starts with all of it the moment they start, so never say that what they sent is not saved, not kept or lost.');
      expect(p).not.toContain('Nothing is set up, sent or saved until they start');
    }
    /* CHANGED (R11-23): by email nothing but a name is awaited, so the line asks for what they still need. */
    /* CHANGED (channels month, run 14, R14-10): only when every figure in it fits them; a figure that does not is asked about first. */
    expect(A_FIRST_CONVERSATION('email', 'Tuesday 26 January 2027', null)).toContain('When they send their work before they have given what you need to start, and every figure in it fits them, take it as you would at any time, say it is kept, and ask for what you still need in one plain sentence');
  });

  /* CHANGED (channels month, run 11, R11-23): her yes, by email, with her name, starts it there and then; she was asked for her WhatsApp
     number a second time and nothing started. Her two deadlines go on to her own assistant. */
  it('Neha\'s yes and her two deadlines, by email, start her Groundwork at once, with both already in', async () => {
    const bed = aBed([
      { reply: 'Neha, I can check in with you on the days you choose. If you want to start, what is your WhatsApp number, so I can write to you there as well?', start: false },
      { reply: '', start: true, name: 'Neha', organisationName: '' },
    ]);
    at('2027-01-11T07:30:00Z');
    await bed.svc.onEmail('neha@varma-consulting.test', 'Neha', 'Subject: Getting started\n\nCan you keep track of my four client projects?');
    at('2027-01-26T07:00:00Z');
    const started = await bed.svc.onEmail('neha@varma-consulting.test', 'Neha', 'Hi,\n\nI never answered you. Yes please. Client 3, the hotel group, moved their deadline to 5 March, and I promised client 1 a revised budget by Friday.\n\nNeha');
    expect(started).toMatchObject({ organizationId: 'org-1' });
    expect((started as any).everythingTheySaid).toContain('[Monday 11 January] Subject: Getting started');
    expect((started as any).everythingTheySaid).toContain('Client 3, the hotel group, moved their deadline to 5 March, and I promised client 1 a revised budget by Friday.');
    expect(bed.users[0]).toMatchObject({ email: 'neha@varma-consulting.test' });
  });
});

describe('a workspace for somebody new', () => {
  it('gives a second organisation of the same name its own slug', async () => {
    const bed = aBed([]);
    await aWorkspaceForSomebodyNew(bed.prisma, null, { name: 'Ada', organisationName: 'Kijani', phone: '+254700000001', email: 'ada@kijani.test' });
    await aWorkspaceForSomebodyNew(bed.prisma, null, { name: 'Obi', organisationName: 'Kijani', phone: '+254700000002', email: 'obi@kijani.test' });
    expect(bed.orgs.map((o) => o.slug)).toEqual(['kijani', 'kijani-2']);
  });
});

/*
 * THE PEOPLE DAUDI NAMED ARE KNOWN WHEN THEY WRITE (channels month, run 6, R6-28). Daudi's own messages, played as he sent them on WhatsApp
 * (a-daudi-1, a-daudi-2, m-daudi-1 to m-daudi-7), then Wanjiru's and Brian's first messages (m-wanjiru-1, m-brian-1). Each was told "I do
 * not recognise this WhatsApp number... Daudi will not see it" and sent to a sign-in. Now what they send is kept, passed to Daudi, and goes
 * on to his own assistant when he gives his email address.
 */
describe('somebody the person setting up named writes before that person has started', () => {
  const DAUDI = '254711200008';
  const DAUDI_SAID = [
    'Hi.',
    'Just me for now.',
    "Daudi again, sorry I disappeared. Can we do the drawings list now. Mr Odera's plot in Kisauni is due this Friday, the Mwakio family subdivision is due 29th, and Fr Lenjo's school extension is 5 Feb.",
    'Two days before each one, in the morning around 7.',
    'Odera drawings delivered today. He paid half.',
    'Mwakio done too, sent them on Friday.',
    'Big news, I have hired two people, Wanjiru and Brian, for the field measurements. Can you check with them every Friday which sites they finished? I want it to come to me.',
    'Wanjiru Kamau +254711200031, wanjiru.kamau@mail.test. Brian Kiprono +254711200032, brian.kiprono@mail.test.',
    'Wanjiru Kamau +254711200031, wanjiru.kamau@mail.test. Brian Kiprono +254711200032, brian.kiprono@mail.test.',
  ];
  const WANJIRU_SAID = 'Hi this is Wanjiru. Daudi said I should send you the sites I finish. Today I finished Mtwapa plot 2 and plot 5.';
  const BRIAN_SAID = 'brian. did kikambala';
  const WANJIRU_READS = 'Thank you, Wanjiru. I have kept Mtwapa plot 2 and plot 5, and Daudi has it now. You will hear from me when your check-ins start.';
  const BRIAN_READS = 'Thanks, Brian. I have kept that you finished Kikambala, and Daudi has it now. You will hear from me when your check-ins start.';

  async function daudiTalksForWeeks() {
    const bed = aBed([
      ...DAUDI_SAID.map((_, i) => ({ reply: `Reply ${i + 1}.`, start: false, ...(i >= 2 ? { name: 'Daudi' } : {}) })),
      { reply: WANJIRU_READS, start: true, name: 'Wanjiru Kamau', email: 'wanjiru.kamau@mail.test' },
      { reply: BRIAN_READS, start: false, name: 'Brian Kiprono' },
    ]);
    for (const said of DAUDI_SAID) expect(await bed.svc.onWhatsApp(DAUDI, said, null)).toBeNull();
    return bed;
  }

  it('keeps what Wanjiru and Brian send, tells them Daudi has it, and passes it to Daudi on WhatsApp, reminding him once', async () => {
    const bed = await daudiTalksForWeeks();
    bed.sentTo.length = 0;

    expect(await bed.svc.onWhatsApp('254711200031', WANJIRU_SAID, null)).toBeNull();
    expect(await bed.svc.onWhatsApp('254711200032', BRIAN_SAID, null)).toBeNull();

    expect(bed.sentTo).toEqual([
      { to: '254711200031', text: WANJIRU_READS },
      { to: '+254711200008', text: `Wanjiru Kamau wrote to me on WhatsApp: "${WANJIRU_SAID}" I have kept it for you. I will start the check-ins with the people you named once you give me your email address and open the link I send to it.` },
      { to: '254711200032', text: BRIAN_READS },
      { to: '+254711200008', text: `Brian Kiprono wrote to me on WhatsApp: "${BRIAN_SAID}" I have kept it for you.` },
    ]);
    /* Nobody is sent to a sign-in or a link, and nothing is started for them, whatever the model said. */
    expect(bed.sentTo.map((m) => m.text).join(' ')).not.toMatch(/recognise|sign-in|link you were sent|will not see|not saved/);
    expect(bed.orgs).toHaveLength(0);

    /* Wanjiru's model knows who named her, in Daudi's own line, and nothing else of his. */
    const herPrompt: string = bed.anthropic.extract.mock.calls[DAUDI_SAID.length][0];
    expect(herPrompt).toContain('You know this person. Daudi is setting Groundwork up');
    expect(herPrompt).toContain('"Wanjiru Kamau +254711200031, wanjiru.kamau@mail.test.');
    expect(herPrompt).not.toContain('Odera');
  });

  it('when Daudi gives his email address, everything kept goes on to his own assistant, theirs with his', async () => {
    const bed = await daudiTalksForWeeks();
    await bed.svc.onWhatsApp('254711200031', WANJIRU_SAID, null);
    await bed.svc.onWhatsApp('254711200032', BRIAN_SAID, null);

    bed.anthropic.extract.mockResolvedValueOnce({ reply: '', start: true, name: 'Daudi Otieno', email: 'daudi@kilifi-survey.test' } as any);
    const started = await bed.svc.onWhatsApp(DAUDI, 'daudi@kilifi-survey.test', null);
    expect(started).toMatchObject({ organizationId: 'org-1' });
    expect(bed.users[0].email).toBe('daudi@kilifi-survey.test');
    for (const said of [...DAUDI_SAID, 'daudi@kilifi-survey.test']) expect(started!.everythingTheySaid).toContain(said);
    expect(started!.everythingTheySaid).toContain(`What Wanjiru Kamau sent to Groundwork, passed on to you: "${WANJIRU_SAID}"`);
    expect(started!.everythingTheySaid).toContain(`What Brian Kiprono sent to Groundwork, passed on to you: "${BRIAN_SAID}"`);
  });

  it('passes it on and tells them so even when the model does not answer', async () => {
    const bed = await daudiTalksForWeeks();
    bed.anthropic.extract.mockReset().mockResolvedValue(null);
    bed.sentTo.length = 0;
    await bed.svc.onWhatsApp('254711200031', WANJIRU_SAID, 'Wanjiru');
    expect(bed.sentTo[0]).toEqual({ to: '254711200031', text: IT_WAS_PASSED_ON('Daudi') });
    expect(bed.sentTo[0].text).toBe('Thank you. I have kept what you sent and passed it to Daudi. You will hear from me when your check-ins start.');
    expect(bed.sentTo[1].text).toContain(`Wanjiru wrote to me on WhatsApp: "${WANJIRU_SAID}"`);
  });

  it('knows somebody named by address when they write by email, and passes it to Daudi on WhatsApp', async () => {
    const bed = await daudiTalksForWeeks();
    bed.anthropic.extract.mockReset().mockResolvedValue({ reply: 'Thank you, Brian. Daudi has it now.', start: false, name: 'Brian Kiprono' });
    bed.sentTo.length = 0;
    expect(await bed.svc.onEmail('Brian.Kiprono@mail.test', null, 'did kikambala')).toEqual({ reply: 'Thank you, Brian. Daudi has it now.' });
    expect(bed.sentTo).toEqual([{ to: '+254711200008', text: expect.stringContaining('Brian Kiprono wrote to me by email: "did kikambala" I have kept it for you. I will start') }]);
  });

  it('a number nobody named is talked with as before', async () => {
    const bed = await daudiTalksForWeeks();
    bed.anthropic.extract.mockReset().mockResolvedValue({ reply: 'Hello, what are you trying to keep on top of?', start: false });
    bed.sentTo.length = 0;
    await bed.svc.onWhatsApp('254722999000', 'hi', null);
    expect(bed.sentTo).toEqual([{ to: '254722999000', text: 'Hello, what are you trying to keep on top of?' }]);
    expect(bed.anthropic.extract.mock.calls[0][0]).not.toContain('You know this person');
  });

  it('never sends somebody who already uses Groundwork to a sign-in or a link', () => {
    const p = A_FIRST_CONVERSATION('whatsapp', 'Friday 5 February 2027', null);
    expect(p).not.toMatch(/own sign-in|link they were sent/);
    expect(p).toContain('ask the person who runs their check-ins to send you this number (they only have to tell their own Groundwork assistant)');
  });
});

import { readFileSync } from 'fs';
import { join } from 'path';
import { anInboundHarness } from './a-whatsapp-inbound-harness';
import { WhatsAppController } from './whatsapp.controller';
import { looksLikeARequest, THE_WORDS } from '../public-api/a-whatsapp-message-is-routed';
import { theCheckInIsOpen } from './what-goes-to-a-phone';

/**
 * SWITCHING BETWEEN A CHECK-IN AND ASK GROUNDWORK ON WHATSAPP (survey items 2, 9 and 12; decision 82,
 * items 2 and 5).
 *
 * Ask Groundwork was blocked while any check-in was open, so "I want leave on 20 October" became an
 * answer in the check-in. There was no word to reach Ask Groundwork, none to go from one check-in to
 * another, and a number in two organisations kept its first pick for good.
 */
const SALES = { id: 'ci-1', label: 'Sales team', status: 'IN_PROGRESS' as const };
const PLANNING = { id: 'ci-2', label: 'Company planning', status: 'IN_PROGRESS' as const };

describe('"ask" and "back"', () => {
  it('"ask" moves the conversation to Ask Groundwork, and the person is told how to come back', async () => {
    const h = anInboundHarness({ open: [SALES], thread: { checkInId: 'ci-1' } });
    await h.service.handle('org-1', h.message('ask'), 'ours');
    expect(h.said).toEqual(['You are now talking to your assistant. Ask me anything about the company, your work or your check-ins. Write "back" to return to your check-in.']);
    expect(h.thread()?.checkInId).toBe('ask:ci-1');
    expect(h.conversation.sendMessage).not.toHaveBeenCalled();
  });

  it('"Ask Groundwork" works the same', async () => {
    const h = anInboundHarness({ open: [SALES], thread: { checkInId: 'ci-1' } });
    await h.service.handle('org-1', h.message('Ask Groundwork'), 'ours');
    expect(h.thread()?.checkInId).toBe('ask:ci-1');
  });

  it('the next message goes to Ask Groundwork through its own entry, not into the check-in', async () => {
    const h = anInboundHarness({ open: [SALES], thread: { checkInId: 'ask:ci-1' } });
    /* Since round 3, group 5, a message in Ask is placed by the one reading like any other; the model reads this one as a question. */
    h.assistant.whatTheMessageIs = jest.fn(async () => ({ is: 'question', checkInId: null, stops: false }));
    await h.service.handle('org-1', h.message('How many leave days do I have left?'), 'ours');
    expect(h.assistant.respond).toHaveBeenCalledWith('org-1', 'person-1', 'How many leave days do I have left?');
    expect(h.conversation.sendMessage).not.toHaveBeenCalled();
    expect(h.said).toEqual(['Ask Groundwork answered.']);
  });

  it('"back" returns to the check-in they were in', async () => {
    const h = anInboundHarness({ open: [SALES, PLANNING], thread: { checkInId: 'ask:ci-1' } });
    await h.service.handle('org-1', h.message('back'), 'ours');
    /* Updated 29 October (a reply belongs to what it answers): leaving Ask clears the thread, and what is said next is about the check-in. */
    expect(h.thread()?.checkInId).toBeNull();
    expect(h.sent[h.sent.length - 1].context).toMatchObject({ checkInId: 'ci-1' });
    /* The header is one plain sentence, not a label (the 21 December demo run, F1.8). */
    expect(h.said).toEqual(['You are back in the first session of your check-in for "Sales team". Carry on where you left off.']);
  });

  it("so does the check-in's name", async () => {
    const h = anInboundHarness({ open: [SALES, PLANNING], thread: { checkInId: 'ask:ci-1' } });
    await h.service.handle('org-1', h.message('Company planning'), 'ours');
    expect(h.thread()?.checkInId).toBeNull();
    expect(h.sent[h.sent.length - 1].context).toMatchObject({ checkInId: 'ci-2' });
  });
});

/* PRODUCTION, 31 DECEMBER 2026: "I am the team assistant" and "I will escalate to our team lead", each the answer to the question just asked, went to Ask. */
describe('the answer to the question a check-in just asked', () => {
  const ASKED = 'What will you do if they still do not reply?';
  const after = (reading: any, answers: boolean) => {
    const h = anInboundHarness({ open: [SALES], thread: { checkInId: 'ci-1' }, sends: [{ checkInId: 'ci-1', kind: 'reply', createdAt: new Date(Date.now() - 1000) }] });
    h.conversation.getTranscript = jest.fn(async () => ({ turns: [{ role: 'AI', content: ASKED }] }));
    h.assistant.whatTheMessageIs = jest.fn(async () => reading);
    h.assistant.itAnswersWhatACheckInAsked = jest.fn(async () => answers);
    return h;
  };
  it.each([['carry', 'follow_up', 'I will escalate to our team lead'], ['request', 'greeting', 'I am the team assistant']])('stays in the check-in when it was read as a %s', async (is, kind, words) => {
    const h = after({ is, checkInId: null, stops: false, means: { kind } }, true);
    await h.service.handle('org-1', h.message(words), 'ours');
    expect(h.assistant.itAnswersWhatACheckInAsked).toHaveBeenCalledWith(words, ASKED);
    expect(h.conversation.sendMessage).toHaveBeenCalledWith('ci-1', 'u-1', words, expect.anything());
    expect(h.assistant.respond).not.toHaveBeenCalled();
  });

  it('where one model hears the check-in, an answer read as a correction stays in it, and a correction is checked as before everywhere else', async () => {
    const read = { is: 'answer', checkInId: 'ci-1', stops: false, means: { kind: 'correction' } };
    const now = after(read, true);
    await now.service.handle('org-1', now.message('Not yet'), 'ours');
    expect(now.conversation.sendMessage).not.toHaveBeenCalled();

    const was = { lean: process.env.GW_LEAN_CONVERSATION, env: process.env.NODE_ENV, db: process.env.DATABASE_URL };
    Object.assign(process.env, { GW_LEAN_CONVERSATION: '1', NODE_ENV: 'development', DATABASE_URL: 'postgresql://x@127.0.0.1/gw_sweep_x' });
    try {
      const h = after(read, true);
      await h.service.handle('org-1', h.message('Not yet'), 'ours');
      expect(h.conversation.sendMessage).toHaveBeenCalledWith('ci-1', 'u-1', 'Not yet', expect.anything());
    } finally {
      for (const [k, v] of [['GW_LEAN_CONVERSATION', was.lean], ['NODE_ENV', was.env], ['DATABASE_URL', was.db]] as const) { if (v === undefined) delete process.env[k]; else process.env[k] = v; }
    }
  });

  it('a question for Ask still goes to Ask', async () => {
    const h = after({ is: 'question', checkInId: null, stops: false, means: { kind: 'question' } }, false);
    await h.service.handle('org-1', h.message('How many leave days do I have left?'), 'ours');
    expect(h.assistant.respond).toHaveBeenCalled();
    expect(h.conversation.sendMessage).not.toHaveBeenCalled();
  });

  it('a private note is never read again as an answer', async () => {
    const h = after({ is: 'request', checkInId: null, stops: false, means: { kind: 'wants', guide: 'a_private_note' } }, true);
    await h.service.handle('org-1', h.message('Something private for my own notes: Aisha was late twice'), 'ours');
    expect(h.assistant.itAnswersWhatACheckInAsked).not.toHaveBeenCalled();
    expect(h.conversation.sendMessage).not.toHaveBeenCalled();
  });
});

describe('"switch"', () => {
  it('with two check-ins open, gives the list again', async () => {
    const h = anInboundHarness({ open: [SALES, PLANNING], thread: { checkInId: 'ci-1' } });
    await h.service.handle('org-1', h.message('switch'), 'ours');
    expect(h.said).toEqual(['You have more than one check-in open. Which is this for? Reply with the number.\n1. Sales team, session 1 (started)\n2. Company planning, session 1 (started)']);
    expect(h.conversation.sendMessage).not.toHaveBeenCalled();
  });

  it('with one open, says so plainly', async () => {
    const h = anInboundHarness({ open: [SALES], thread: { checkInId: 'ci-1' } });
    await h.service.handle('org-1', h.message('switch'), 'ours');
    expect(h.said).toEqual(['You have one check-in open, "Sales team". Carry on here, or write "ask" to talk to your assistant.']);
  });

  it("on Groundwork's number, a number in two organisations chooses again, then sees that organisation's check-ins", async () => {
    const sent: string[] = [];
    const whatsapp: any = {
      isEnabled: jest.fn(async () => true), verifySignature: jest.fn(),
      whichOrganisations: jest.fn(async () => [{ id: 'a', name: 'Acme' }, { id: 'b', name: 'Baridi Appliances' }]),
      sendMessage: jest.fn(async (_to: string, text: string) => { sent.push(text); return { sent: true }; }),
    };
    let kept: any = { phone: '+2348012345678', organizationId: 'a', pickPendingAt: null };
    const prisma: any = { whatsAppOrganisationPick: {
      findUnique: jest.fn(async () => kept),
      update: jest.fn(async (q: any) => { kept = { ...kept, ...q.data }; return kept; }),
      upsert: jest.fn(async (q: any) => { kept = { ...kept, ...q.update }; return kept; }),
    } };
    const inbound: any = { handle: jest.fn(async () => undefined) };
    const c = new WhatsAppController({ get: () => undefined } as any, prisma, whatsapp, inbound);
    const body = (text: string) => ({ rawBody: Buffer.from('{}'), headers: {}, body: { entry: [{ changes: [{ value: { messages: [{ type: 'text', from: '2348012345678', text: { body: text } }] } }] }] } });
    await c.receive(body('switch') as any);
    expect(sent).toEqual(['You are in two organisations on Groundwork. Which one is this message for? Reply with its name or its number.\n1. Acme.\n2. Baridi Appliances.']);
    expect(inbound.handle).not.toHaveBeenCalled();
    await c.receive(body('2') as any);
    expect(kept.organizationId).toBe('b');
    expect(sent[1]).toBe('Thank you. Your messages now go to Baridi Appliances. To change it, write "switch".');
    /* Then answered there as a "Hi" is: the check-in open for them, or their assistant. */
    expect(inbound.handle).toHaveBeenCalledWith('b', expect.objectContaining({ entry: [{ changes: [{ value: { messages: [expect.objectContaining({ text: { body: 'Hi' } })] } }] }] }), 'ours');
  });

  /* PRODUCTION, 31 DECEMBER 2026: Start, tapped under one organisation's opening, was answered with the check-in of the organisation used last. */
  it('a tap or a reply goes to the organisation that sent the message it answers, and so does what they write next', async () => {
    const sent: string[] = [];
    const whatsapp: any = {
      isEnabled: jest.fn(async () => true), verifySignature: jest.fn(),
      whichOrganisations: jest.fn(async () => [{ id: 'a', name: 'Halden' }, { id: 'b', name: 'Kanem' }]),
      sendMessage: jest.fn(async (_to: string, text: string) => { sent.push(text); return { sent: true }; }),
    };
    let kept: any = { phone: '+2348012345678', organizationId: 'a', pickPendingAt: null };
    const prisma: any = {
      whatsAppOrganisationPick: { findUnique: jest.fn(async () => kept), update: jest.fn(async (q: any) => (kept = { ...kept, ...q.data })), upsert: jest.fn(async (q: any) => (kept = { ...kept, ...q.update })) },
      whatsAppSend: { findFirst: jest.fn(async (q: any) => (({ 'from-kanem': { organizationId: 'b' }, 'from-elsewhere': { organizationId: 'z' } } as any)[q.where.providerMessageId] ?? null)) },
    };
    const inbound: any = { handle: jest.fn(async () => undefined) };
    const c = new WhatsAppController({ get: () => undefined } as any, prisma, whatsapp, inbound);
    const send = (m: any) => c.receive({ rawBody: Buffer.from('{}'), headers: {}, body: { entry: [{ changes: [{ value: { messages: [{ from: '2348012345678', ...m }] } }] }] } } as any);
    const start = { type: 'button', button: { text: 'Start', payload: 'Start' } };

    /* An organisation this number is not in is never reached through a message. */
    await send({ ...start, context: { id: 'from-elsewhere' } });
    expect(inbound.handle).toHaveBeenLastCalledWith('a', expect.anything(), 'ours');

    await send({ ...start, context: { id: 'from-kanem' } });
    expect(inbound.handle).toHaveBeenLastCalledWith('b', expect.anything(), 'ours');
    expect(sent).toEqual(['This is about Kanem, so it goes there, and so does what you write next. Write "switch" to choose again.']);
    await send({ type: 'text', text: { body: 'Two letters came in today.' } });
    expect(inbound.handle).toHaveBeenLastCalledWith('b', expect.anything(), 'ours');
  });

  it('is not asked which organisation when only one of them has a check-in open for her, and is asked with each told apart when both do (Ebele, 10 December 2026)', async () => {
    const sent: string[] = [];
    let openIn: Record<string, string[]> = { a: [], b: ['County expansion'] };
    const whatsapp: any = {
      isEnabled: jest.fn(async () => true), verifySignature: jest.fn(),
      whichOrganisations: jest.fn(async () => [{ id: 'a', name: 'Halden' }, { id: 'b', name: 'Halden' }]),
      whoIsOnTheNumber: jest.fn(async () => [{ organization: { id: 'a', name: 'Halden' }, userId: 'u-a', personId: null }, { organization: { id: 'b', name: 'Halden' }, userId: 'u-b', personId: null }]),
      sendMessage: jest.fn(async (_to: string, text: string) => { sent.push(text); return { sent: true }; }),
    };
    const prisma: any = {
      whatsAppOrganisationPick: { findUnique: jest.fn(async () => null), upsert: jest.fn(async () => ({})) },
      organizationMembership: {
        findUnique: jest.fn(async (q: any) => ({ createdAt: q.where.userId_organizationId.organizationId === 'a' ? new Date('2026-11-03T09:00:00Z') : new Date('2026-12-09T09:00:00Z') })),
        count: jest.fn(async (q: any) => (q.where.organizationId === 'a' ? 2 : 14)),
      },
    };
    const inbound: any = { handle: jest.fn(async () => undefined), openCheckInsFor: jest.fn(async (org: string) => openIn[org].map((label) => ({ id: `c-${org}`, label }))) };
    const c = new WhatsAppController({ get: () => undefined } as any, prisma, whatsapp, inbound);
    const body = (text: string) => ({ rawBody: Buffer.from('{}'), headers: {}, body: { entry: [{ changes: [{ value: { messages: [{ type: 'text', from: '254712345678', text: { body: text } }] } }] }] } });
    await c.receive(body('Hi') as any);
    expect(sent).toEqual([]);
    expect(inbound.handle).toHaveBeenCalledWith('b', expect.anything(), 'ours');

    openIn = { a: ['Agent activation'], b: ['County expansion'] };
    await c.receive(body('Hi') as any);
    expect(sent).toEqual([[
      'You are in two organisations on Groundwork. Which one is this message for? Reply with its name or its number.',
      '1. Halden, which you joined on 3 November 2026. It has 2 people, and your check-in for Agent activation is open there.',
      '2. Halden, which you joined on 9 December 2026. It has 14 people, and your check-in for County expansion is open there.',
    ].join('\n')]);
  });
});

describe('the words are said when a check-in starts on WhatsApp', () => {
  it('in one plain sentence, before the first question', async () => {
    const h = anInboundHarness({ open: [{ ...SALES, status: 'NOT_STARTED' }] });
    await h.service.handle('org-1', h.message('hello'), 'ours');
    expect(h.said[0]).toBe(`This is the first session of your check-in for "Sales team". ${THE_WORDS()}\n\nWhat moved since last time?`);
    expect(THE_WORDS()).toBe('You can write "ask" at any time to talk to your assistant, "back" to come back to your check-in, and "switch" to choose another check-in.');
  });
});

describe('a leave, hours or spending request said during a check-in', () => {
  it.each([
    ['I want leave on 20 October', 'leave'],
    ['Can I take Friday off as annual leave?', 'leave'],
    ['log 6 hours on Atlas', 'hours'],
    ['I need to spend 12,000 on fuel', 'spending'],
  ])('"%s" is plainly a %s request', (text, kind) => {
    expect(looksLikeARequest(text)).toBe(kind);
  });

  it.each([
    'I was on leave on Monday, so the visit moved.',
    'I spent 12,000 on fuel this week.',
    'We worked 6 hours on the Atlas demo.',
    'Green Mart wants to wait until after December.',
  ])('"%s" is something said to the check-in, and stays there', (text) => {
    expect(looksLikeARequest(text)).toBeNull();
  });

  /* Changed 30 November 2026 (Halden round 2, change A): what the message is, is the one reading by the model, not "Shall I treat this as ...?" with her
     words held. A request goes to Ask through its own entry, which says it back before anything is sent; something said to the check-in stays there. */
  const reads = (h: any, kind: string) => { h.assistant.whatTheMessageIs = jest.fn(async () => ({ is: kind, checkInId: null, stops: false })); };

  it('a request read as one goes to Ask Groundwork through its own entry, and nothing goes into the check-in', async () => {
    const h = anInboundHarness({ open: [SALES], thread: { checkInId: 'ci-1' } });
    reads(h, 'ask');
    await h.service.handle('org-1', h.message('I need to spend 12,000 on fuel'), 'ours');
    expect(h.assistant.respond).toHaveBeenCalledWith('org-1', 'person-1', 'I need to spend 12,000 on fuel');
    expect(h.conversation.sendMessage).not.toHaveBeenCalled();
    /* Ask answers; that the check-in is still open is said once that day (a-check-in-still-open-is-said-once.spec.ts). */
    expect(h.said).toEqual(['Ask Groundwork answered.\n\nYour check-in for Sales team is still open. Reply here to carry on with it.']);
    expect(h.thread()?.checkInId).toBe('ci-1');
  });

  it('something said to the check-in stays there, and is never asked about', async () => {
    const h = anInboundHarness({ open: [SALES], thread: { checkInId: 'ci-1' } });
    reads(h, 'answer');
    await h.service.handle('org-1', h.message('I was on leave on Monday, so the visit moved.'), 'ours');
    expect(h.conversation.sendMessage).toHaveBeenCalledWith('ci-1', 'u-1', 'I was on leave on Monday, so the visit moved.', { door: 'whatsapp' });
    expect(h.assistant.respond).not.toHaveBeenCalled();
    expect(h.said.join('\n')).not.toMatch(/Shall I treat this as/);
  });
});

describe('the opening notice on a one-to-one check-in (survey item 9, decision 82 item 5)', () => {
  it('never says what is said is "released with everybody else\'s", for a performance plan or a probation', () => {
    for (const label of ['Performance plan for Amina', "Kwame's first 90 days"]) {
      expect(theCheckInIsOpen({ firstName: 'Amina', label }).text).not.toMatch(/released|everybody else/i);
    }
    const listener = readFileSync(join(__dirname, '..', 'webhooks', 'webhooks.listener.ts'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
    expect(listener).not.toMatch(/released with everybody else/);
  });
});

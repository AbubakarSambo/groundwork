import { readFileSync } from 'fs';
import { join } from 'path';
import { BadRequestException, ForbiddenException } from '@nestjs/common';
import { WhatsAppController } from './whatsapp.controller';
import { WhatsAppForAnOrganisationController } from '../public-api/whatsapp-for-an-organisation.controller';

/**
 * A PERSON ON WHATSAPP IS NEVER ANSWERED WITH NOTHING.
 *
 * A spent balance, a paused ground, an already-complete check-in and a failed model call all throw
 * with a sentence written for the person. Both inbound handlers caught every one of them, logged it,
 * and told the person nothing - which on a phone reads as the product being dead. And the platform
 * handler dropped the first thing a person wrote on a NOT_STARTED check-in. Silence is the one
 * outcome this channel cannot produce.
 */
const inbound = (text: string, from = '+2348000000001') => ({
  rawBody: Buffer.from('{}'),
  headers: {},
  body: { entry: [{ changes: [{ value: { messages: [{ type: 'text', from, text: { body: text } }] } }] }] },
});

/*
 * THE PLATFORM ROUTE IS A DOOR INTO THE ORGANISATION HANDLER, NOT A SECOND HANDLER. It works out which
 * organisation the sender means and hands the body over; everything that used to be tested here about
 * opening, answering and refusing is the organisation handler's, tested below and in its own module.
 */
const platform = (orgs: { id: string; name: string }[], handle: any = async () => undefined, kept: any = null, reads?: (text: string) => any) => {
  const sent: string[] = [];
  const whatsapp: any = {
    isEnabled: jest.fn(async () => true),
    verifySignature: jest.fn(),
    whichOrganisations: jest.fn(async () => orgs),
    sendMessage: jest.fn(async (_to: string, text: string) => { sent.push(text); return { sent: true }; }),
  };
  const picks: any = { findUnique: jest.fn(async () => kept), upsert: jest.fn(async () => ({})), update: jest.fn(async () => ({})) };
  const told: any[] = [];
  const prisma: any = {
    whatsAppOrganisationPick: picks,
    whatsAppSend: { findFirst: jest.fn(async ({ where }: any) => told.find((t) => t.phone === where.phone && t.kind.startsWith(where.kind.startsWith)) ?? null), create: jest.fn(async ({ data }: any) => { told.push(data); return data; }) },
  };
  /* The model's reading at the door, where a test gives one (what-a-message-means-at-the-door.ts); with none, the old rules decide. */
  const inboundHandler: any = { handle: jest.fn(handle), ...(reads ? { whatItMeans: jest.fn(async (text: string) => reads(text)) } : {}) };
  const c = new WhatsAppController({ get: () => undefined } as any, prisma, whatsapp, inboundHandler);
  return { c, sent, inboundHandler, whatsapp, picks };
};

describe('the platform handler', () => {
  it('hands a message from a number on one roster to the organisation handler, for that organisation', async () => {
    const { c, inboundHandler, sent } = platform([{ id: 'org-1', name: 'Acme' }]);
    await c.receive(inbound('We signed the supplier on Monday.') as any);
    expect(inboundHandler.handle).toHaveBeenCalledWith('org-1', expect.objectContaining({ entry: expect.any(Array) }), 'ours');
    expect(sent).toEqual([]);
  });

  it('a number on no roster is told how to be added, once, and nothing is handled', async () => {
    const { c, inboundHandler, sent } = platform([]);
    await c.receive(inbound('hello') as any);
    expect(inboundHandler.handle).not.toHaveBeenCalled();
    expect(sent).toHaveLength(1);
    /* Changed 3 November 2026 (Hafsah: one polite reply asking them to link it from the app or the link they were sent, one reply only). */
    expect(sent[0]).toBe('Groundwork does not know this number yet, and it cannot act on what you send from it. To use this number, add it in the Groundwork app under Settings, or through the link you were sent, and then write again.');
    await c.receive(inbound('hello again') as any);
    await c.receive(inbound('are you there?') as any);
    expect(sent).toHaveLength(1);
    expect(inboundHandler.handle).not.toHaveBeenCalled();
  });

  it('a number on two rosters is asked which, as a numbered list, and nothing is guessed', async () => {
    const { c, inboundHandler, sent, picks } = platform([{ id: 'a', name: 'Acme' }, { id: 'b', name: 'Bolt' }]);
    await c.receive(inbound('hello') as any);
    expect(inboundHandler.handle).not.toHaveBeenCalled();
    expect(sent[0]).toMatch(/1\. Acme\.\n2\. Bolt\./);
    expect(picks.upsert).toHaveBeenCalled();
  });

  it('a bare number answers the question while it is fresh, and the pick is kept', async () => {
    const { c, inboundHandler, sent, picks } = platform([{ id: 'a', name: 'Acme' }, { id: 'b', name: 'Bolt' }], undefined, { phone: '+2348000000001', organizationId: null, pickPendingAt: new Date() });
    await c.receive(inbound('2') as any);
    expect(picks.upsert).toHaveBeenCalledWith(expect.objectContaining({ update: expect.objectContaining({ organizationId: 'b', pickPendingAt: null }) }));
    expect(sent[0]).toBe('Thank you. Your messages now go to Bolt. To change it, write "switch".');
    /* The pick itself is not an answer, so with nothing held a "Hi" follows it there (Ebele, 10 December 2026: she is shown what is open for her straight away). */
    expect(inboundHandler.handle).toHaveBeenCalledWith('b', expect.objectContaining({ entry: [{ changes: [{ value: { messages: [expect.objectContaining({ text: { body: 'Hi' } })] } }] }] }), 'ours');
  });

  it('what they wrote before they were asked is answered in the one they choose, never lost (Hafsah, 10 December 2026)', async () => {
    const held = { from: '2348000000001', type: 'text', text: { body: 'Hello. Give me my checkins' } };
    const { c, inboundHandler, sent } = platform([{ id: 'a', name: 'Coamana' }, { id: 'b', name: 'Groundwork' }, { id: 'c', name: 'Kestrel' }], undefined, { phone: '+2348000000001', organizationId: null, pickPendingAt: new Date(), heldMessage: held }, () => ({ means: 'switch_organisation', organisationId: 'b', checkInId: null }));
    await c.receive(inbound('Try 2') as any);
    expect(sent[0]).toBe('Thank you. Your messages now go to Groundwork. To change it, write "switch".');
    expect(inboundHandler.handle).toHaveBeenCalledWith('b', { entry: [{ changes: [{ value: { messages: [held] } }] }] }, 'ours');
  });

  it.each(['Switch kestrel', 'Can you switch to the kestrel org', 'switch to Kestrel please'])('"%s" moves their messages to Kestrel, and says so', async (said) => {
    const { c, inboundHandler, sent } = platform([{ id: 'a', name: 'Coamana' }, { id: 'b', name: 'Groundwork' }, { id: 'c', name: 'Kestrel' }], undefined, { phone: '+2348000000001', organizationId: 'b', pickPendingAt: null }, () => ({ means: 'switch_organisation', organisationId: 'c', checkInId: null }));
    await c.receive(inbound(said) as any);
    expect(sent[0]).toBe('Thank you. Your messages now go to Kestrel. To change it, write "switch".');
    expect(inboundHandler.handle).toHaveBeenCalledWith('c', expect.anything(), 'ours');
  });

  it('naming the one they are already in says so; naming two of the same name asks which, told apart', async () => {
    const one = platform([{ id: 'a', name: 'Coamana' }, { id: 'b', name: 'Groundwork' }], undefined, { phone: '+2348000000001', organizationId: 'b', pickPendingAt: null }, () => ({ means: 'switch_organisation', organisationId: 'b', checkInId: null }));
    await one.c.receive(inbound('switch to groundwork') as any);
    expect(one.sent).toEqual(['Your messages already go to Groundwork.']);
    const same = platform([{ id: 'a', name: 'Halden' }, { id: 'b', name: 'Halden' }], undefined, { phone: '+2348000000001', organizationId: 'b', pickPendingAt: null }, () => ({ means: 'switch_organisation', organisationId: null, checkInId: null }));
    await same.c.receive(inbound('switch to Halden') as any);
    expect(same.inboundHandler.handle).not.toHaveBeenCalled();
    expect(same.sent[0]).toMatch(/^You are in two organisations on Groundwork\. Which one is this message for\?/);
  });

  it('anything else they say goes to the organisation their messages go to, read by the model, not a word list', async () => {
    const { c, inboundHandler, sent } = platform([{ id: 'a', name: 'Coamana' }, { id: 'b', name: 'Groundwork' }], undefined, { phone: '+2348000000001', organizationId: 'b', pickPendingAt: null }, () => ({ means: 'ask', organisationId: null, checkInId: null }));
    await c.receive(inbound('Give me my checkins') as any);
    expect(sent).toEqual([]);
    expect(inboundHandler.handle).toHaveBeenCalledWith('b', expect.anything(), 'ours');
  });

  it('a kept pick routes without asking again', async () => {
    const { c, inboundHandler } = platform([{ id: 'a', name: 'Acme' }, { id: 'b', name: 'Bolt' }], undefined, { phone: '+2348000000001', organizationId: 'b', pickPendingAt: null });
    await c.receive(inbound('More happened.') as any);
    expect(inboundHandler.handle).toHaveBeenCalledWith('b', expect.anything(), 'ours');
  });

  it.each([
    ['a spent balance', () => { throw new ForbiddenException("You've used your free check-ins. Upgrade to carry on."); }, /used your free check-ins/],
    ['a paused ground', () => { throw new BadRequestException('This check-in is on hold. Nothing can be added to it until it is resumed.'); }, /on hold/],
    ['a failed model call', () => { throw new Error('model unreachable'); }, /model unreachable/],
  ])('%s escaping the handler still produces exactly one outbound text carrying the refusal’s own sentence', async (_n, handle, says) => {
    const { c, sent } = platform([{ id: 'org-1', name: 'Acme' }], handle);
    await c.receive(inbound('hello') as any);
    expect(sent).toHaveLength(1);
    expect(sent[0]).toMatch(says);
  });

  it('only when the refusal itself cannot be sent does it become a log line', async () => {
    const { c, whatsapp } = platform([{ id: 'org-1', name: 'Acme' }], () => { throw new BadRequestException('on hold'); });
    whatsapp.sendMessage = jest.fn(async () => ({ sent: false, error: '500' }));
    (c as any).logger = { error: jest.fn(), warn: jest.fn(), log: jest.fn() };
    await c.receive(inbound('hello') as any);
    expect((c as any).logger.error).toHaveBeenCalledWith(expect.stringMatching(/could not be told/));
  });
});

describe('the organisation handler', () => {
  const SRC = readFileSync(join(__dirname, '../public-api/whatsapp-for-an-organisation.service.ts'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');

  it('wraps the open-and-answer path in a try whose catch says the sentence, as the finish branch already did', () => {
    /* Changed 13 December 2026 (channels month, run 12, R12-21): the answer is now given inside the door's one reading, so the check-in does not read the message again. The line moved by its wrapper only. The send inside it is awaited, so the double-brackets guard's one road still finds it (allowed by Hafsah, 13 December). */
    /* Changed for the 21 December demo run (F1.10): the call also says when the words were heard from a voice note. The same one call. */
    const at = SRC.indexOf("const r = await withTheReadingOf(text, reading, async () => await this.conversation.sendMessage(current!.id, userId!, text, { door: 'whatsapp', ...(fromAVoiceNote ? { heard: true } : {}) }));");
    expect(at).toBeGreaterThan(0);
    /* 700, not 600 (engine test, second run): the open path now also follows today's session when the one asked for had a round
       that had closed, which put the try a few characters further back. Still the one try around the open and the answer. */
    /* 1100 (20 October): the words that switch are now said through theWordsOnce, and the direct morning's own opening is read on the same path. Still the one try. */
    /* 2400 (20 November, Batch S round 2): already failing on wip/combined at 32e21c871; the try sits 2,297 characters back since the missed-check-in notice joined the open path. Still the one try. */
    /* 3000 (20 November 2026, WhatsApp test C34, merged): a first message that is an answer now opens the check-in as Add something does, which put the try further back again. Still the one try. */
    const before = SRC.slice(at - 3000, at);
    // Changed 26 October 2026 (Hafsah: item 3): 1500, not 700: an engine close now ends the check-in on the phone inside the same try, which put the catch further on.
    const after = SRC.slice(at, at + 1500);
    expect(before).toMatch(/try \{/);
    expect(after).toMatch(/catch \(e: any\) \{[\s\S]*await say\(/);
  });

  it('retries the report SEND and never re-runs the report', () => {
    const at = SRC.indexOf('private async sendTheReport(');
    const body = SRC.slice(at, SRC.indexOf('private async inTheirLanguage('));
    /* sendOn: the same send, on the number the person last wrote to (survey item 8). */
    /* Changed 18 October (Drop Access run 1, items 22 and 23): a third send, the thank-you when the report has nothing in it yet, which goes inside the 24 hours only. */
    expect(body.match(/this\.whatsapp\.sendOn\(/g)).toHaveLength(3);
    expect(body.match(/this\.reports\.sessionReport\(/g)).toHaveLength(1);
  });

  it('an inbound for an organisation we do not have is acknowledged and SAID, not dropped in silence', async () => {
    const prisma: any = { whatsAppConnection: { findUnique: jest.fn(async () => null) } };
    /* Fourth argument: config, for whether Meta has approved the wording we start with. */
    const c = new WhatsAppForAnOrganisationController(prisma, {} as any, {} as any, { get: () => [] } as any);
    (c as any).logger = { warn: jest.fn(), error: jest.fn(), log: jest.fn() };
    const res = await c.receive('org-nobody', { rawBody: Buffer.from('{}'), headers: {}, body: {} } as any);
    expect(res).toEqual({ received: true });
    expect((c as any).logger.warn).toHaveBeenCalledWith(expect.stringMatching(/unknown organisation org-nobody \(1 since start\)/));
  });
});

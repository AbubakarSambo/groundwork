import { anInboundHarness } from './a-whatsapp-inbound-harness';
import { WhatsAppController } from './whatsapp.controller';
import { anOrganisationSaid } from '../public-api/a-whatsapp-message-is-routed';
import { AssistantService } from '../assistant/assistant.service';
import { onWhatsApp } from '../assistant/a-check-in-kept-in-the-app-is-not-read-on-whatsapp';
import { whatWasSaidJustBefore } from '../assistant/a-persons-own-ask-turns';
import { itIsForACheckIn } from '../assistant/who-a-message-is-for';

/**
 * ONE CONVERSATION ON WHATSAPP (31 December 2026). A real conversation, turn by turn, with the names and the work changed. Amara is in two
 * organisations. Her Start on one was answered in the other; she was told to open Groundwork; her news was "not in the record"; her role was
 * answered with the assistant's own name; one message got two replies; and "Okay session done" ended nothing. Each turn is put through the
 * real door, with the model's reading of it stood in, so what is proved is where each turn goes and that one reply comes back. What the
 * model reads and writes is for a live run.
 */
const FROM = '2348012345678';
const LIAISON = { id: 'ci-liaison', label: 'Port clearance follow-up', status: 'IN_PROGRESS' as const };

/** Two organisations on one number, and what the model reads of each message. */
function twoOrganisations(reading: Record<string, any>, sends: Record<string, string> = {}, heard: string | null = null) {
  const orgs = [{ id: 'org-kestrel', name: 'Kestrel Foods' }, { id: 'org-baridi', name: 'Baridi Appliances' }];
  const open: Record<string, any[]> = { 'org-kestrel': [{ id: 'ci-hire', label: 'New starter' }], 'org-baridi': [{ id: LIAISON.id, label: LIAISON.label }] };
  let kept: any = { phone: FROM, organizationId: 'org-kestrel', pickPendingAt: null, heldMessage: null };
  const sent: string[] = [];
  const handled: { org: string; message: any }[] = [];
  const whatsapp: any = {
    ours: async () => ({}), isEnabled: async () => true, verifySignature: async () => undefined, whichOrganisations: async () => orgs,
    whoIsOnTheNumber: async () => orgs.map((organization) => ({ organization, userId: 'u-amara', personId: null })),
    sendMessage: async (_to: string, text: string) => { sent.push(text); return { sent: true }; },
  };
  const prisma: any = {
    whatsAppOrganisationPick: { findUnique: async () => kept, update: async (q: any) => (kept = { ...kept, ...q.data }), upsert: async (q: any) => (kept = { ...kept, ...q.update }) },
    organizationMembership: { findUnique: async () => null, count: async () => 3 },
  };
  const inbound: any = {
    handle: async (org: string, body: any) => { handled.push({ org, message: body.entry[0].changes[0].value.messages[0] }); },
    whatIsOpenFor: async (org: string) => open[org],
    whatItMeans: jest.fn(async (text: string, _where?: any) => reading[text] ?? { means: 'something_else', organisationId: null, checkInId: null }),
    heardAtTheDoor: async (m: any) => (m.type === 'audio' ? heard : null),
    whatWasLastSaidTo: async (org: string) => (org === 'org-baridi' ? 'What did the port say about Batch 7?' : null),
    whatARepliedMessageWasAbout: async (id: string) => (sends[id] ? { organizationId: sends[id] } : null),
  };
  const c = new WhatsAppController({ get: () => undefined } as any, prisma, whatsapp, inbound);
  const write = async (message: any) => { await c.receive({ rawBody: Buffer.from('{}'), headers: {}, body: { entry: [{ changes: [{ value: { messages: [{ from: FROM, id: `w-${Math.random()}`, ...message }] } }] }] } } as any); };
  return { sent, handled, write, inbound, kept: () => kept, text: (body: string) => write({ type: 'text', text: { body } }), now: () => kept.organizationId };
}

describe('which organisation and check-in a turn is about', () => {
  it('Start on the other organisation\'s message goes there, first time', async () => {
    const t = twoOrganisations({}, { 'wamid.opening': 'org-baridi' });
    await t.write({ type: 'button', button: { text: 'Start' }, context: { id: 'wamid.opening' } });
    expect(t.handled.map((h) => h.org)).toEqual(['org-baridi']);
    expect(t.now()).toBe('org-baridi');
  });

  it('asked what she is checking in to, she is told each organisation and what is open there', async () => {
    const words = 'I have several orgs, can you show me what I am checking in to?';
    const t = twoOrganisations({ [words]: { means: 'which_are_mine', organisationId: null, checkInId: null } });
    await t.text(words);
    expect(t.handled).toHaveLength(0);
    expect(t.sent).toEqual(['Your messages go to Kestrel Foods now. Your check-in "New starter" is open there.\nAt Baridi Appliances, your check-in "Port clearance follow-up" is open.\nTell me the name of the one you want to do, and we will do it here.']);
  });

  it('the check-in she names in the other organisation is opened there, with no list and no "open Groundwork"', async () => {
    const words = 'No I want to do the port clearance one';
    const t = twoOrganisations({ [words]: { means: 'switch_organisation', organisationId: 'org-baridi', checkInId: LIAISON.id } });
    await t.text(words);
    expect(t.handled).toEqual([{ org: 'org-baridi', message: expect.objectContaining({ interactive: { list_reply: { id: LIAISON.id } } }) }]);
    expect(t.sent.join('\n')).not.toMatch(/Which one|open Groundwork/i);
  });
});

/*
 * NOTHING OF ONE ORGANISATION REACHES ANOTHER (31 December 2026). `handled` is the only way anything is written: every write of a turn happens
 * inside the organisation's own handler, so what each test proves is that one handler was called, the right one, and no other before it.
 */
describe('a message lands only in the organisation it is for', () => {
  const photo = (caption?: string) => ({ type: 'image', image: { id: 'm-1', mime_type: 'image/jpeg', ...(caption ? { caption } : {}) } });
  const voice = { type: 'audio', audio: { id: 'm-2', mime_type: 'audio/ogg' } };
  const context = { id: 'wamid.opening' };
  const to = (org: string) => ({ means: 'switch_organisation', organisationId: org, checkInId: null, saysMore: true, namesIt: true });

  it.each([
    ['a Start press', { type: 'button', button: { text: 'Start' } }],
    ['typed words', { type: 'text', text: { body: 'It is with the port.' } }],
    ['a photo with no words', photo()],
    ['a file', { type: 'document', document: { id: 'm-3', filename: 'letter.pdf', mime_type: 'application/pdf' } }],
    ['a voice note', voice],
  ])('%s sent as a reply goes to the organisation of the message it answers', async (_what, message) => {
    const t = twoOrganisations({}, { 'wamid.opening': 'org-baridi' }, 'It is with the port.');
    await t.write({ ...message, context });
    expect(t.handled.map((h) => h.org)).toEqual(['org-baridi']);
  });

  it.each([
    ['typed words', { type: 'text', text: { body: 'the port wrote about Batch 7' } }],
    ['a photo with words', photo('the port wrote about Batch 7')],
    ['a voice note', voice],
  ])('%s about the other organisation goes there, whole, and never through the one she wrote to last', async (_what, message) => {
    const t = twoOrganisations({ 'the port wrote about Batch 7': to('org-baridi') }, {}, 'the port wrote about Batch 7');
    await t.write(message);
    expect(t.handled).toEqual([{ org: 'org-baridi', message: expect.objectContaining(message) }]);
    expect(t.now()).toBe('org-baridi');
  });

  it.each([
    ['typed words', { type: 'text', text: { body: 'the letter came today' } }],
    ['a photo with words', photo('the letter came today')],
    ['a voice note', voice],
  ])('%s that could be for either are held behind one question, and go to the one she names', async (_what, message) => {
    const t = twoOrganisations({
      'the letter came today': { means: 'something_else', organisationId: null, checkInId: null, whichIsUnclear: true },
      'the appliances one': { means: 'switch_organisation', organisationId: 'org-baridi', checkInId: null },
    }, {}, 'the letter came today');
    await t.write(message);
    expect(t.handled).toHaveLength(0);
    expect(t.sent).toHaveLength(1);
    expect(t.kept().heldMessage).toMatchObject(message);
    await t.text('the appliances one');
    expect(t.handled).toEqual([{ org: 'org-baridi', message: expect.objectContaining(message) }]);
    expect(t.kept().organizationId).toBe('org-baridi');
  });

  it('news that only looks like it is for the other organisation is asked about once, and goes there on her yes, whole (31 December 2026)', async () => {
    const news = 'the port wrote about Batch 7';
    const t = twoOrganisations({ [news]: { ...to('org-baridi'), namesIt: undefined }, yes: { means: 'switch_organisation', organisationId: 'org-baridi', checkInId: null, namesIt: true } });
    await t.text(news);
    expect(t.handled).toHaveLength(0);
    expect(t.sent).toEqual(['This looks like it is for Baridi Appliances. Shall I take it there? I have not kept it or told anybody yet.']);
    await t.text('yes');
    expect(t.inbound.whatItMeans.mock.calls[1][1].lastAsked).toContain('This looks like it is for Baridi Appliances');
    expect(t.handled).toEqual([{ org: 'org-baridi', message: expect.objectContaining({ text: { body: news } }) }]);
  });

  it('the reading is told what was last asked in the organisation a reply is about', async () => {
    const t = twoOrganisations({}, { 'wamid.opening': 'org-baridi' });
    await t.write({ type: 'text', text: { body: 'By Friday' }, context });
    expect(t.inbound.whatItMeans.mock.calls[0][1]).toMatchObject({ currentOrganisationId: 'org-baridi', lastAsked: 'What did the port say about Batch 7?' });
  });
});

describe('the list of organisations', () => {
  const one = { id: 'a', name: 'Kestrel Foods', joinedOn: '3 May 2026', people: 12, open: [] };
  const two = { id: 'b', name: 'Baridi Appliances', joinedOn: '4 June 2026', people: 3, open: [{ id: 'c', label: 'Port clearance follow-up' }] };
  it('says the name and what is open, and the date and the people only where two have one name', () => {
    expect(anOrganisationSaid(two, [one, two])).toBe('Baridi Appliances. Your check-in for Port clearance follow-up is open there.');
    expect(anOrganisationSaid(two, [{ ...one, name: 'Baridi Appliances' }, two])).toMatch(/which you joined on 4 June 2026\. It has 3 people/);
  });
});

/** Her turns inside the check-in, each with the reading the model gives it once it hears the whole chat. */
const INSIDE: [string, any][] = [
  ['Two letters came in. The one on Batch 7 asks for a reply by 15 January.', { is: 'answer', checkInId: LIAISON.id, stops: false, means: { kind: 'update' } }],
  ['I am the team assistant', { is: 'answer', checkInId: LIAISON.id, stops: false, means: { kind: 'update' } }],
  ['You missed me', { is: 'answer', checkInId: LIAISON.id, stops: false, means: { kind: 'correction' } }],
  ['*misread', { is: 'answer', checkInId: LIAISON.id, stops: false, means: { kind: 'correction' } }],
  ['Are we ending the session now? How do I know when we are done?', { is: 'answer', checkInId: LIAISON.id, stops: false, means: { kind: 'question' } }],
];

describe('one message, one owner, one reply', () => {
  it.each(INSIDE)('"%s" goes into the check-in once, and one reply comes back', async (words, reading) => {
    const h = anInboundHarness({ open: [LIAISON] });
    h.assistant.whatTheMessageIs = jest.fn(async () => reading);
    await h.service.handle('org-baridi', h.message(words), 'ours');
    expect(h.conversation.sendMessage).toHaveBeenCalledTimes(1);
    expect(h.conversation.sendMessage).toHaveBeenCalledWith(LIAISON.id, 'u-1', words, expect.objectContaining({ door: 'whatsapp' }));
    expect(h.assistant.respond).not.toHaveBeenCalled();
    expect(h.said).toHaveLength(1);
  });

  it('"Okay session done" after Ask spoke last ends the check-in she has started', async () => {
    const h = anInboundHarness({ open: [LIAISON] });
    h.assistant.whatTheMessageIs = jest.fn(async () => ({ is: 'question', checkInId: null, stops: false, means: { kind: 'finished' } }));
    h.conversation.sendMessage = jest.fn(async () => ({ reply: 'Thank you. This is what I have from you today.', sessionComplete: true }));
    await h.service.handle('org-baridi', h.message('Okay session done'), 'ours');
    expect(h.conversation.sendMessage).toHaveBeenCalledTimes(1);
    expect(h.said).toHaveLength(1);
    expect(h.said[0]).toMatch(/^Thank you\. This is what I have from you today\./);
    expect(h.said[0]).not.toMatch(/still open|nothing was ended/);
  });

  it('"END" says back what was understood, and then that it is complete, in one message', async () => {
    const h = anInboundHarness({ open: [LIAISON], thread: { checkInId: LIAISON.id } });
    h.conversation.whatWasUnderstood = jest.fn(async () => 'Batch 7 needs a reply by 15 January.');
    await h.service.handle('org-baridi', h.message('END'), 'ours');
    expect(h.conversation.complete).toHaveBeenCalledTimes(1);
    expect(h.said).toHaveLength(1);
    expect(h.said[0]).toMatch(/^Batch 7 needs a reply by 15 January\.\n\n/);
  });
});

describe('finishing said to Ask finishes it there', () => {
  const ask = (open: any[]) => {
    const a: any = Object.create(AssistantService.prototype);
    a.prisma = { checkIn: { findMany: async () => open }, ground: { findMany: async () => [] } };
    a.conversation = { whatWasUnderstood: jest.fn(async () => 'Batch 7 needs a reply by 15 January.'), complete: jest.fn(async () => ({})) };
    return a;
  };
  const finish = (a: any): Promise<any> => onWhatsApp(() => a.theyAreFinished('org-baridi', 'p-amara', 'amara', 'u-amara'));
  const row = (id: string, status: string, label: string) => ({ id, status, ground: { label } });

  it('the one she has started is completed, with what was understood said back', async () => {
    const a = ask([row('c1', 'IN_PROGRESS', 'Port clearance follow-up'), row('c2', 'NOT_STARTED', 'New starter')]);
    const said = (await finish(a)).blocks[0].body;
    expect(a.conversation.complete).toHaveBeenCalledWith('c1', 'u-amara', { waitForTheCard: false, theyAskedToFinish: true });
    expect(said).toMatch(/^Batch 7 needs a reply by 15 January\.\n\n/);
    expect(said).not.toMatch(/nothing was ended/);
  });

  it('two started: she is asked which, and nothing is ended; none started: she is told so', async () => {
    const two = ask([row('c1', 'IN_PROGRESS', 'Port clearance follow-up'), row('c2', 'IN_PROGRESS', 'New starter')]);
    expect((await finish(two)).blocks[0].body).toBe('You have started more than one check-in. They are “Port clearance follow-up” and “New starter”. Which one are you finished with?');
    expect(two.conversation.complete).not.toHaveBeenCalled();
    const none = ask([row('c2', 'NOT_STARTED', 'New starter')]);
    expect((await finish(none)).blocks[0].body).toBe('You have not started your check-in for “New starter” yet, so there is nothing to finish.');
  });
});

describe('one memory', () => {
  const at = (m: number) => new Date(Date.now() - m * 60_000);
  const prisma = () => ({
    person: { findFirst: async () => ({ externalId: 'amara', linkedUserId: 'u-amara' }) },
    assistantTurn: { findMany: async () => [{ role: 'user', content: 'You missed me', createdAt: at(2) }] },
    ground: { findMany: async () => [] },
    conversationTurn: { findMany: jest.fn(async () => [{ role: 'PERSON', content: 'The letters are with the port.', createdAt: at(5) }, { role: 'AI', content: 'What is your role in this?', createdAt: at(4) }]) },
  }) as any;

  it('on WhatsApp what was said in her check-in is read with what was said to Ask, in the order it was said, and her check-ins only', async () => {
    const p = prisma();
    const said = await onWhatsApp(() => whatWasSaidJustBefore(p, 'org-baridi', { personId: 'p-amara' }));
    expect(said).toEqual(expect.arrayContaining([{ from: 'groundwork', said: 'What is your role in this?' }]));
    expect(said.map((t) => t.said)).toEqual(['The letters are with the port.', 'What is your role in this?', 'You missed me']);
    expect(p.conversationTurn.findMany.mock.calls[0][0].where.checkIn).toMatchObject({ participant: { userId: 'u-amara' }, ground: { organizationId: 'org-baridi' } });
  });

  it('in the app the two stay two pages', async () => {
    const p = prisma();
    await whatWasSaidJustBefore(p, 'org-baridi', { personId: 'p-amara' });
    expect(p.conversationTurn.findMany).not.toHaveBeenCalled();
  });
});

describe('who puts a correction right', () => {
  it('what the check-in just said is answered in it; what the record holds is checked against the record', () => {
    expect(itIsForACheckIn({ is: 'answer', checkInId: 'c', stops: false, means: { kind: 'correction' } } as any)).toBe(true);
    expect(itIsForACheckIn({ is: 'note', checkInId: null, stops: false, means: { kind: 'correction' } } as any)).toBe(false);
  });
});

import { anInboundHarness } from '../whatsapp/a-whatsapp-inbound-harness';

/**
 * NOTHING A PERSON SAID IS KEPT WAITING FOR A YES OR A NO (decision 110, P12).
 *
 * Wanjiku asked on WhatsApp "Can I take Friday off?" in her check-in; Groundwork asked "Shall I treat this as a leave request?" and she did
 * not answer. Her words waited in the database until she next wrote, which may be never, and a nightly job put them away.
 *
 * Changed 30 November 2026 (Halden quarter test, round 2, change A): no words are held any more. The one reading by the model says what each
 * message is (assistant/who-a-message-is-for.ts), so a request goes straight to Ask, which says it back and waits for her yes on its own record,
 * and a voice note's words are read at once instead of waiting behind "I think you said". With nothing held there is nothing for a nightly job to
 * put away, and it is gone. What P12 promises is checked here as Wanjiku reads it: her words go where they belong at once, and nothing of hers
 * is kept on her WhatsApp thread.
 */
const CHECK_IN = { id: 'ci1', label: 'Sales team daily', status: 'IN_PROGRESS' as const };

describe('Wanjiku asks for leave in her check-in', () => {
  it('her request goes to Ask at once, and nothing she wrote is kept waiting on her thread', async () => {
    const h = anInboundHarness({ open: [CHECK_IN], thread: { checkInId: 'ci1' } });
    h.assistant.whatTheMessageIs = jest.fn(async () => ({ is: 'request', checkInId: null, stops: false }));
    await h.service.handle('org-1', h.message('Can I take Friday off?'), 'ours');
    expect(h.assistant.respond).toHaveBeenCalledWith('org-1', 'person-1', 'Can I take Friday off?');
    expect(h.said[0]).toBe('Ask Groundwork answered.\n\nYour check-in for Sales team daily is still open. Reply here to carry on with it.');
    expect(h.said.join('\n')).not.toMatch(/Shall I treat this as/);
    expect(h.conversation.sendMessage).not.toHaveBeenCalled();
    expect(h.thread()?.requestWords ?? null).toBeNull();
  });

  /* The Busara run, B3.1 and B3.4: Ask's question and the check-in's own came in one message, and her answer went into the check-in. */
  it.each([['a question about the check-in she is setting up', 'talking', 'Which days are your session days?'], ['a change waiting for her yes', 'confirm', 'Shall I make this change?']])(
    'while %s waits, her check-in does not open after it; once it is settled, it does', async (_what, asked, question) => {
      const h = anInboundHarness({ open: [{ ...CHECK_IN, status: 'NOT_STARTED' }] });
      h.prisma.person.findUnique = jest.fn(async () => ({ whatsappStoppedAt: null, externalId: 'ext-1' }));
      let waits: any = { id: 'pr-1', kind: 'check_in_setup', state: 'PARKED', summary: question, payload: { asked, channel: 'whatsapp', newOnes: [{ updatesOn: 'the lab study', people: [{ name: 'Mercy Odhiambo', email: 'mercy@demo.test' }], cadence: 'WEEKLY', day: 'Monday' }], changes: [], said: [] }, createdAt: new Date() };
      h.prisma.assistantProposal = { findFirst: jest.fn(async () => null), findMany: jest.fn(async ({ where }: any) => (waits && where.payload?.equals === 'whatsapp' ? [waits] : [])) };
      h.assistant.whatTheMessageIs = jest.fn(async () => ({ is: 'request', checkInId: null, stops: false }));
      h.assistant.respond.mockResolvedValue({ blocks: [{ type: 'text', body: question }] });
      await h.service.handle('org-1', h.message('Open a check-in for our lab study.'), 'ours');
      expect(h.said).toEqual([question]);
      expect(h.conversation.open).not.toHaveBeenCalled();
      waits = null;
      h.assistant.respond.mockResolvedValue({ blocks: [{ type: 'text', body: 'That is done.' }] });
      await h.service.handle('org-1', h.message('Yes, Tuesdays.'), 'ours');
      expect(h.said[1]).toBe('That is done.\n\nYour check-in for Sales team daily is open.\n\nWhat moved since last time?');
    });

  it('a voice note the transcriber was unsure of is read at once, with the doubt given to the reading, and nothing is held', async () => {
    const h = anInboundHarness({ open: [CHECK_IN], thread: { checkInId: 'ci1' } });
    h.whatsapp.fetchMediaOn.mockResolvedValue({ buffer: Buffer.from('ogg'), mimeType: 'audio/ogg' });
    (h.service as any).transcriber = { transcribe: jest.fn(async () => ({ ok: true, text: 'Met Kilele, they want 12 units', unclear: [{ heard: 'Kilele' }] })) };
    h.assistant.whatTheMessageIs = jest.fn(async () => ({ is: 'answer', checkInId: 'ci1', stops: false }));
    const voice = { entry: [{ changes: [{ value: { messages: [{ id: `wamid.${Math.random()}`, from: '2348012345678', type: 'audio', audio: { id: 'm-voice', mime_type: 'audio/ogg' } }] } }] }] };
    await h.service.handle('org-1', voice, 'ours');
    expect(h.assistant.whatTheMessageIs.mock.calls[0][2]).toMatchObject({ message: 'Met Kilele, they want 12 units', fromAVoiceNote: { unsure: ['Kilele'] } });
    /* Changed for the 21 December demo run (F1.10): words heard from a voice note are marked so, and the check-in says back what it heard. */
    expect(h.conversation.sendMessage).toHaveBeenCalledWith('ci1', 'u-1', 'Met Kilele, they want 12 units', expect.objectContaining({ door: 'whatsapp', heard: true }));
    expect(h.said.join('\n')).not.toMatch(/I think you said/);
    expect(h.thread()?.requestWords ?? null).toBeNull();
  });

  it('a message that cannot be read is asked about in one plain line, and is not put in the check-in', async () => {
    const h = anInboundHarness({ open: [CHECK_IN], thread: { checkInId: 'ci1' } });
    h.assistant.whatTheMessageIs = jest.fn(async () => ({ is: 'unclear' }));
    await h.service.handle('org-1', h.message('Kilele 12'), 'ours');
    expect(h.said).toEqual(['I could not tell what this message is for. Is it your answer in your check-in, a question for me, or something for me to pass on to someone? Please send it again and say which.']);
    expect(h.conversation.sendMessage).not.toHaveBeenCalled();
  });
});

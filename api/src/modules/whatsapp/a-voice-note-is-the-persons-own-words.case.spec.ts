import { anInboundHarness } from './a-whatsapp-inbound-harness';

/**
 * A VOICE NOTE ON WHATSAPP IS THE PERSON'S OWN WORDS (Ebele, increment 2).
 * Read as what the person is sent back, word for word, with the transcriber stubbed so nothing leaves the machine.
 */
const FROM = '2348012345678';
const voiceNote = (id = 'wamid.v1') => ({ entry: [{ changes: [{ value: { messages: [{ id, from: FROM, type: 'audio', audio: { id: 'media-1', mime_type: 'audio/ogg; codecs=opus' } }] } }] }] });

function aPersonWith(heard: any, opts: { fetched?: boolean; who?: any } = {}) {
  const h = anInboundHarness({ open: [{ id: 'ci-1', label: 'Weekly check-in' }], ...(opts.who ? { who: opts.who } : {}) });
  const notes: any[] = [];
  h.prisma.voiceNote = { create: jest.fn(async ({ data }: any) => { notes.push(data); return data; }) };
  const transcribe = jest.fn(async () => heard);
  (h.service as any).transcriber = { transcribe };
  const audio = { buffer: Buffer.from('AUDIO'), mimeType: 'audio/ogg; codecs=opus' };
  h.whatsapp.fetchMediaFor = jest.fn(async () => (opts.fetched === false ? null : audio));
  h.whatsapp.fetchMediaOn = jest.fn(async () => (opts.fetched === false ? null : audio));
  return { ...h, notes, transcribe };
}
const sentToTheCheckIn = (h: any) => h.conversation.sendMessage.mock.calls.map((c: any[]) => c[2]);

describe('a clear voice note', () => {
  it('goes into the check-in exactly as typed words would, and the reply is the check-in\'s own', async () => {
    const h = aPersonWith({ ok: true, text: 'We closed the Kilele deal on Monday and sent the proof.', unclear: [] });
    await h.service.handle('org-1', voiceNote(), 'theirs');
    expect(sentToTheCheckIn(h)).toEqual(['We closed the Kilele deal on Monday and sent the proof.']);
    /* The check-in is told it was heard, so its reply is what was heard said back to check, by the file reader (the 21 December demo run, F1.10). */
    expect(h.conversation.sendMessage.mock.calls[0][3]).toMatchObject({ door: 'whatsapp', heard: true });
    expect(h.said.join('\n')).toContain('Thank you. What happens next?');
    expect(h.said.join('\n')).not.toMatch(/I can read text/);
  });

  it('keeps where the original came from and what it was heard as, privately, and nothing else is told to anybody', async () => {
    const h = aPersonWith({ ok: true, text: 'We closed the Kilele deal.', unclear: [] });
    await h.service.handle('org-1', voiceNote(), 'theirs');
    expect(h.notes).toEqual([expect.objectContaining({ organizationId: 'org-1', personId: 'person-1', channel: 'whatsapp', reference: 'media-1', transcript: 'We closed the Kilele deal.', wasUnsure: false })]);
    /* Only the sender is written to; Ask, the lead and documents are not touched by a voice note. */
    expect(new Set(h.sent.map((s) => s.to))).toEqual(new Set([FROM]));
    expect(h.assistant.respond).not.toHaveBeenCalled();
  });
});

/*
 * Changed 30 November 2026 (Halden quarter test, round 2, change A). A voice note with a doubtful phrase was held behind "I think you said ...",
 * and three of Ebele's were dropped when nobody answered. Now its words go to the one reading at once, with the doubt given to it, and the
 * reading says where they go. Nothing is held.
 */
describe('a voice note with a phrase the transcriber was unsure of', () => {
  const heard = { ok: true, text: 'I met Mr Okonkwo on Friday.', unclear: [{ heard: 'Mr Okonkwo' }] };

  it('is read at once, with the doubt given to the reading, and goes where the reading says, never held', async () => {
    const h = aPersonWith(heard);
    await h.service.handle('org-1', voiceNote(), 'theirs');
    expect(h.assistant.whatTheMessageIs.mock.calls[0][2]).toMatchObject({ message: 'I met Mr Okonkwo on Friday.', fromAVoiceNote: { unsure: ['Mr Okonkwo'] } });
    expect(sentToTheCheckIn(h)).toEqual(['I met Mr Okonkwo on Friday.']);
    expect(h.said.join('\n')).not.toMatch(/I think you said/);
    expect(h.notes[0].wasUnsure).toBe(true);
  });

  it('a voice note that is a question goes to Ask, and nothing goes into the check-in', async () => {
    const h = aPersonWith({ ok: true, text: 'Who is off on Friday?', unclear: [{ heard: 'Friday' }] });
    h.assistant.whatTheMessageIs = jest.fn(async () => ({ is: 'request', checkInId: null, stops: false }));
    await h.service.handle('org-1', voiceNote(), 'theirs');
    expect(h.assistant.respond).toHaveBeenCalledWith('org-1', 'person-1', 'Who is off on Friday?');
    expect(h.conversation.sendMessage).not.toHaveBeenCalled();
  });

  it('their next message is read on its own, and the voice note is not waiting for it', async () => {
    const h = aPersonWith(heard);
    await h.service.handle('org-1', voiceNote(), 'theirs');
    await h.service.handle('org-1', h.message('I met Mr Okoro on Friday, not Okonkwo.', FROM, 'wamid.t2'), 'theirs');
    expect(sentToTheCheckIn(h)).toEqual(['I met Mr Okonkwo on Friday.', 'I met Mr Okoro on Friday, not Okonkwo.']);
    /* Typed words are not said back as heard. */
    expect(h.conversation.sendMessage.mock.calls.map((c: any[]) => !!c[3]?.heard)).toEqual([true, false]);
  });
});

describe('a voice note that cannot be read is never dropped silently', () => {
  it('says so when it could not be heard', async () => {
    const h = aPersonWith({ ok: false });
    await h.service.handle('org-1', voiceNote(), 'theirs');
    expect(h.said).toEqual(['I could not make out that voice note. Please send it again, or type what you wanted to say.']);
    expect(h.conversation.sendMessage).not.toHaveBeenCalled();
    /* Changed 25 December: since 21 December a note that was listened to and could not be made out is kept as heard with no words (''), and null is
       kept for a note nobody could listen to yet, which is tried again (theTranscriptKept). They were told, so it is not tried again. */
    expect(h.notes[0].transcript).toBe('');
  });
  it('says so when it could not be fetched from WhatsApp', async () => {
    const h = aPersonWith({ ok: true, text: 'x', unclear: [] }, { fetched: false });
    await h.service.handle('org-1', voiceNote(), 'theirs');
    expect(h.said).toEqual(['I could not fetch that voice note from WhatsApp. Please send it again, or type what you wanted to say.']);
    expect(h.transcribe).not.toHaveBeenCalled();
  });
});

describe('a number nobody knows', () => {
  it('has its voice note neither fetched nor heard', async () => {
    const h = aPersonWith({ ok: true, text: 'x', unclear: [] }, { who: { personId: null, userId: null } });
    await h.service.handle('org-1', voiceNote(), 'theirs');
    expect(h.transcribe).not.toHaveBeenCalled();
    expect(h.notes).toHaveLength(0);
  });
});

/*
 * THE 21 DECEMBER DEMO RUN, F1.10 AND F4.D5. Tunde's voice note about the containers at Apapa was answered with a question about the ministry,
 * never said back. In a check-in, the check-in's reply to a heard note is its read-back (conversation/a-voice-note-is-said-back.spec), and
 * the door sends that reply, once. Where the words are not an answer in a check-in, they go where typed words go, unchanged.
 */
describe('a voice note is answered once, wherever it goes', () => {
  const APAPA = 'The two 40-foot containers arrived at Apapa Port on the 23rd of December, and demurrage starts on the 8th of January.';
  const SAID_BACK = 'From your voice note, I heard that the two containers arrived at Apapa Port on 23 December, and that demurrage starts on 8 January. Is that right?';

  it('in a session, the one reply is the read-back the check-in gives', async () => {
    const h = aPersonWith({ ok: true, text: APAPA, unclear: [] });
    h.conversation.sendMessage = jest.fn(async () => ({ reply: SAID_BACK, sessionComplete: false }));
    await h.service.handle('org-1', voiceNote(), 'theirs');
    expect(h.conversation.sendMessage).toHaveBeenCalledTimes(1);
    expect(h.conversation.sendMessage.mock.calls[0][2]).toBe(APAPA);
    expect(h.said).toEqual([SAID_BACK]);
    expect(h.assistant.respond).not.toHaveBeenCalled();
  });

  it('with no session running, its words go to Ask as typed words would, and nothing goes into a check-in', async () => {
    const h = anInboundHarness({ open: [] });
    h.prisma.voiceNote = { create: jest.fn(async ({ data }: any) => data) };
    (h.service as any).transcriber = { transcribe: jest.fn(async () => ({ ok: true, text: APAPA, unclear: [] })) };
    const audio = { buffer: Buffer.from('AUDIO'), mimeType: 'audio/ogg; codecs=opus' };
    h.whatsapp.fetchMediaFor = jest.fn(async () => audio);
    h.whatsapp.fetchMediaOn = jest.fn(async () => audio);
    await h.service.handle('org-1', voiceNote(), 'theirs');
    expect(h.conversation.sendMessage).not.toHaveBeenCalled();
    expect(h.assistant.respondOnWhatsApp).toHaveBeenCalledTimes(1);
    expect(h.assistant.respondOnWhatsApp.mock.calls[0][2]).toBe(APAPA);
    expect(h.said).toHaveLength(1);
  });
});

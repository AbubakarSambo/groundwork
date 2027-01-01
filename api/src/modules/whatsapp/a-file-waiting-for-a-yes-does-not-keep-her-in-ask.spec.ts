import { anInboundHarness } from './a-whatsapp-inbound-harness';

/**
 * A FILE THAT WAITS FOR A YES DOES NOT KEEP HER IN ASK (Halden quarter test, run 2, R46).
 *
 * Patience, in finance, sent a receipt photo on 4 September that Ask said back for a yes. The reply ended "Write "back" to return to your
 * check-in." and her thread was put in Ask by nothing she typed. She never wrote "back", so twelve weeks of her cash-book answers went to
 * Ask and her board stayed empty. Only "ask", typed by the person, puts the thread in Ask now. Ask's question waits for her answer on its
 * own: her yes while it waits is Ask's, and anything she says after it is over goes to her open check-in.
 */
const RECONCILIATION = { id: 'ci-patience', label: 'Finance and admin reconciliation', status: 'IN_PROGRESS' as const };
const SAID_BACK = 'Shall I attach your photo to your request to spend 360,000 on the Sentinel security invoice?';

function patience() {
  const h = anInboundHarness({ open: [RECONCILIATION], thread: { checkInId: 'ci-patience' }, who: { personId: 'person-patience', userId: 'u-patience' } });
  h.whatsapp.fetchMediaOn.mockResolvedValue({ buffer: Buffer.from('jpeg'), mimeType: 'image/jpeg' });
  (h.service as any).documents = { textOutOf: jest.fn(async () => '') };
  h.assistant.aFileArrived = jest.fn(async () => ({ for: 'receipt', reply: { blocks: [{ type: 'text', body: SAID_BACK }, { type: 'proposal', proposalId: 'pr-receipt', summary: SAID_BACK }] } }));
  /* Ask waits for her answer while the proposal it parked is fresh (the one reading is told of it, whatAskIsWaitingOn); the test says when it is. */
  let askWaits = false;
  h.assistant.whatTheMessageIs = jest.fn(async () => (askWaits ? { is: 'request', checkInId: null, stops: false } : { is: 'answer', checkInId: null, stops: false }));
  const photo = { entry: [{ changes: [{ value: { messages: [{ id: `wamid.${Math.random()}`, from: '2348012345678', type: 'image', image: { id: 'm-receipt', mime_type: 'image/jpeg' } }] } }] }] };
  return { h, sendThePhoto: async () => { await h.service.handle('org-1', photo, 'ours'); askWaits = true; }, timePasses: () => { askWaits = false; } };
}

describe('Patience sends a receipt that waits for a yes, during her check-in', () => {
  it('she reads only what Ask said back, and her thread is not put in Ask', async () => {
    const { h, sendThePhoto } = patience();
    await sendThePhoto();
    expect(h.said).toEqual([SAID_BACK]);
    expect(h.said.join('\n')).not.toMatch(/back/i);
    expect(h.thread()?.checkInId).toBe('ci-patience');
  });

  it('her next plain answer goes to her open check-in, not to Ask', async () => {
    const { h, sendThePhoto, timePasses } = patience();
    await sendThePhoto();
    timePasses();
    await h.service.handle('org-1', h.message('I paid Sentinel 360k from account'), 'ours');
    expect(h.conversation.sendMessage).toHaveBeenCalledWith('ci-patience', 'u-patience', 'I paid Sentinel 360k from account', expect.objectContaining({ door: 'whatsapp' }));
    expect(h.assistant.respond).not.toHaveBeenCalled();
    expect(h.said[1]).toBe('Thank you. What happens next?');
  });

  it('her yes while Ask waits for it is Ask\'s, so the file gets its yes, and the check-in takes what she says after', async () => {
    const { h, sendThePhoto, timePasses } = patience();
    await sendThePhoto();
    await h.service.handle('org-1', h.message('yes'), 'ours');
    expect(h.assistant.respond).toHaveBeenCalledWith('org-1', 'person-patience', 'yes');
    expect(h.conversation.sendMessage).not.toHaveBeenCalled();
    timePasses();
    await h.service.handle('org-1', h.message('I paid Sentinel 360k from account'), 'ours');
    expect(h.conversation.sendMessage).toHaveBeenCalledWith('ci-patience', 'u-patience', 'I paid Sentinel 360k from account', expect.objectContaining({ door: 'whatsapp' }));
  });
});

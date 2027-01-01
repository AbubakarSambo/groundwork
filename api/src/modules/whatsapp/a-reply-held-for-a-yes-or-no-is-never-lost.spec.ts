import { anInboundHarness } from './a-whatsapp-inbound-harness';

/**
 * A REPLY IS NEVER LOST WAITING FOR A YES OR A NO.
 *
 * During a check-in on WhatsApp, Groundwork used to hold a person's words while it asked "Shall I treat this as a leave request?" or "Is this
 * your answer to Wairimu's question about your leave?", and words nobody answered for were put somewhere later, or given back.
 *
 * Changed 30 November 2026 (Halden quarter test, round 2, change A): nothing is held. The one reading by the model says what each message is
 * (assistant/who-a-message-is-for.ts), with what is waiting for her answer, so a request or her answer to Wairimu goes to Ask at once, and Ask
 * says it back and sends only on her yes. Each test reads what Aisha is sent and where her words went, on a fresh copy of the API.
 */
const SALES = { id: 'ci-1', label: 'Sales team', status: 'IN_PROGRESS' as const };
const Q = { id: 'q-1', suite: 'leave' as const, ref: 'r-aisha', askedBy: 'Wairimu', about: 'your leave' };

describe('Aisha asks for leave during her check-in', () => {
  it('the request goes to Ask at once, and her next message goes into the check-in as always', async () => {
    const h = anInboundHarness({ open: [SALES], thread: { checkInId: 'ci-1' } });
    h.assistant.whatTheMessageIs = jest.fn(async (_o: string, _p: string, input: any) => ({ is: /leave/.test(input.message) ? 'ask' : 'answer', checkInId: null, stops: false }));
    await h.service.handle('org-1', h.message('I want leave on 20 October'), 'ours');
    await h.aFreshCopy().handle('org-1', h.message('Sales were slow this week because of the rain.'), 'ours');
    expect(h.assistant.respond).toHaveBeenCalledWith('org-1', 'person-1', 'I want leave on 20 October');
    expect(h.conversation.sendMessage.mock.calls).toEqual([['ci-1', 'u-1', 'Sales were slow this week because of the rain.', expect.objectContaining({ door: 'whatsapp' })]]);
    expect(h.said.join('\n')).not.toMatch(/Shall I treat this as|ten minutes/);
    expect(h.thread()?.requestWords ?? null).toBeNull();
  });
});

describe('Aisha replies while Wairimu\'s question about her leave waits', () => {
  it('her answer goes to Ask, which says it back before anything is sent, and the check-in does not take it', async () => {
    const h = anInboundHarness({ open: [SALES], thread: { checkInId: 'ci-1' }, questionWaiting: Q });
    h.assistant.whatTheMessageIs = jest.fn(async () => ({ is: 'request', checkInId: null, stops: false }));
    await h.service.handle('org-1', h.message('Brian will cover it.'), 'ours');
    expect(h.assistant.respond).toHaveBeenCalledWith('org-1', 'person-1', 'Brian will cover it.');
    expect(h.assistant.answerAQuestionOnWhatsApp).not.toHaveBeenCalled();
    expect(h.conversation.sendMessage).not.toHaveBeenCalled();
    expect(h.said.join('\n')).not.toMatch(/Is this your answer/);
  });
});

describe('words held before this change', () => {
  it('do not decide where her next message goes, and are not said back to her', async () => {
    const h = anInboundHarness({
      open: [SALES],
      thread: { checkInId: 'ci-1', requestKind: 'leave', requestWords: 'I want leave on 20 October', requestAskedAt: new Date(Date.now() - 11 * 60 * 1000) },
    });
    await h.aFreshCopy().handle('org-1', h.message('yes'), 'ours');
    expect(h.conversation.sendMessage.mock.calls.map((c: any[]) => c[2])).toEqual(['yes']);
    expect(h.said.join('\n')).not.toContain('I want leave on 20 October');
  });
});

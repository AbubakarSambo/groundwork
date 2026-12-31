import { anInboundHarness } from './a-whatsapp-inbound-harness';

/**
 * AN ANSWER TO A QUESTION ABOUT YOUR OWN REQUEST, SENT ON WHATSAPP DURING A CHECK-IN (decision 85, build step 7).
 *
 * Wairimu, who decides Aisha's leave, asked her "Who will cover the Project X milestone?". Aisha has a check-in open on WhatsApp. Her reply
 * "Brian will cover it" used to go into the check-in as an answer there.
 *
 * Changed 30 November 2026 (Halden quarter test, round 2, change A): she is no longer asked "Is this your answer to Wairimu's question?" with
 * her words held. The one reading is told that Wairimu's question waits for her (assistant.whatTheMessageIs adds it), and reads her reply: her
 * answer to Wairimu goes to Ask, which holds Wairimu's question, says her answer back and sends it only on her yes; anything else goes where it
 * belongs. The model is stood in for here by what it would read.
 */
const SALES = { id: 'ci-1', label: 'Sales team', status: 'IN_PROGRESS' as const };
const Q = { id: 'q-1', suite: 'leave' as const, ref: 'r-aisha', askedBy: 'Wairimu', about: 'your leave' };
const ANSWER = 'Brian will cover it, and I will brief him on Friday.';
const reads = (h: any, kinds: Record<string, string>) => { h.assistant.whatTheMessageIs = jest.fn(async (_o: string, _p: string, input: any) => ({ is: kinds[input.message] ?? 'answer', checkInId: null, stops: false })); };

describe('Aisha, with a check-in open and a question from Wairimu waiting', () => {
  it('her answer to Wairimu goes to Ask, which says it back, and nothing goes into the check-in', async () => {
    const h = anInboundHarness({ open: [SALES], thread: { checkInId: 'ci-1' }, questionWaiting: Q });
    reads(h, { [ANSWER]: 'ask' });
    await h.service.handle('org-1', h.message(ANSWER), 'ours');
    expect(h.assistant.respond).toHaveBeenCalledWith('org-1', 'person-1', ANSWER);
    expect(h.conversation.sendMessage).not.toHaveBeenCalled();
    expect(h.said.some((s) => s.startsWith('Is this your answer'))).toBe(false);
    expect(h.thread()?.requestWords ?? null).toBeNull();
  });

  it('an update about her work still goes into her check-in while the question waits', async () => {
    const h = anInboundHarness({ open: [SALES], thread: { checkInId: 'ci-1' }, questionWaiting: Q });
    reads(h, { [ANSWER]: 'ask' });
    await h.service.handle('org-1', h.message('We closed two shops this week.'), 'ours');
    expect(h.conversation.sendMessage).toHaveBeenCalledWith('ci-1', 'u-1', 'We closed two shops this week.', expect.objectContaining({ door: 'whatsapp' }));
    expect(h.assistant.respond).not.toHaveBeenCalled();
  });

  it('a greeting or "finish" is never taken for an answer to Wairimu', async () => {
    const h = anInboundHarness({ open: [SALES], thread: { checkInId: 'ci-1' }, questionWaiting: Q });
    reads(h, {});
    await h.service.handle('org-1', h.message('hi'), 'ours');
    expect(h.assistant.respond).not.toHaveBeenCalled();
    expect(h.said.some((s) => s.startsWith('Is this your answer'))).toBe(false);
  });
});

describe('with no question waiting, nothing changes', () => {
  it('her reply is her answer in the check-in, as before', async () => {
    const h = anInboundHarness({ open: [SALES], thread: { checkInId: 'ci-1' } });
    await h.service.handle('org-1', h.message(ANSWER), 'ours');
    expect(h.conversation.sendMessage).toHaveBeenCalledWith('ci-1', 'u-1', ANSWER, expect.objectContaining({ door: 'whatsapp' }));
  });
});

describe('with no check-in open, the question is answered in Ask Groundwork as before', () => {
  it('her reply goes to Ask Groundwork, which says it back as her answer, and nothing asks here', async () => {
    const h = anInboundHarness({ open: [], questionWaiting: Q });
    reads(h, { [ANSWER]: 'ask' });
    await h.service.handle('org-1', h.message(ANSWER), 'ours');
    expect(h.assistant.respond).toHaveBeenCalledWith('org-1', 'person-1', ANSWER);
    expect(h.said.some((s) => s.startsWith('Is this your answer'))).toBe(false);
  });
});

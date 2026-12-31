import { anInboundHarness } from './a-whatsapp-inbound-harness';

/**
 * A REQUEST SAID ON WHATSAPP SURVIVES A RESTART (decision 82, item 2).
 *
 * "Shall I treat this as a leave request?" waited for the yes or no in the memory of the copy of the API that asked, and later on the thread.
 *
 * Changed 30 November 2026 (Halden quarter test, round 2, change A): nothing waits on the thread. The one reading by the model says a request is
 * Ask's, and Ask says it back and keeps what it said back in the database as a proposal, so the yes reaches Ask on any copy, because the reading
 * is told Ask waits for it. Each test says something on one copy and answers on a fresh one, which stands in for a restart or another copy.
 */
const SALES = { id: 'ci-1', label: 'Sales team', status: 'IN_PROGRESS' as const };
const REQUESTS = /leave|spend|hours|approve/i;
/* The model, as it reads these: a request is Ask's while nothing waits; while Ask waits for a yes, the harness says Ask. */
const reads = (h: any) => {
  const before = h.assistant.whatTheMessageIs;
  h.assistant.whatTheMessageIs = jest.fn(async (o: string, p: string, input: any) => (REQUESTS.test(input.message) ? { is: 'request', checkInId: null, stops: false } : before(o, p, input)));
};

describe('a request said during a check-in, on a copy of the API that did not hear it', () => {
  it('goes to Ask Groundwork at once, not to the check-in, and the thread is not put in Ask', async () => {
    const h = anInboundHarness({ open: [SALES], thread: { checkInId: 'ci-1' } });
    reads(h);
    await h.service.handle('org-1', h.message('I want leave on 20 October'), 'ours');
    expect(h.assistant.respond).toHaveBeenCalledWith('org-1', 'person-1', 'I want leave on 20 October');
    expect(h.conversation.sendMessage).not.toHaveBeenCalled();
    expect(h.said).toEqual(['Ask Groundwork answered.\n\nYour check-in for Sales team is still open. Reply here to carry on with it.']);
    expect(h.thread()?.checkInId).toBe('ci-1');
  });

  it('Ask\'s say-back waits for the yes, which reaches Ask on another copy; the answer after it goes to the check-in', async () => {
    const h = anInboundHarness({ open: [SALES], thread: { checkInId: 'ci-1' } });
    reads(h);
    h.assistant.respond.mockResolvedValueOnce({ blocks: [{ type: 'text', body: 'You are asking for leave on Tuesday 20 October. Shall I send it to Wairimu?' }, { type: 'proposal', proposalId: 'pr-1', summary: 'Leave on 20 October' }] });
    await h.service.handle('org-1', h.message('I want leave on 20 October'), 'ours');
    expect(h.said[0]).toMatch(/^You are asking for leave on Tuesday 20 October\. Shall I send it to Wairimu\?/);
    await h.aFreshCopy().handle('org-1', h.message('yes'), 'ours');
    expect(h.assistant.respond).toHaveBeenLastCalledWith('org-1', 'person-1', 'yes');
    expect(h.conversation.sendMessage).not.toHaveBeenCalled();
    await h.aFreshCopy().handle('org-1', h.message('We closed two orders at Green Mart today.'), 'ours');
    expect(h.conversation.sendMessage).toHaveBeenCalledWith('ci-1', 'u-1', 'We closed two orders at Green Mart today.', expect.objectContaining({ door: 'whatsapp' }));
  });

  it('nothing she wrote is kept on the thread', async () => {
    const h = anInboundHarness({ open: [SALES], thread: { checkInId: 'ci-1' } });
    reads(h);
    await h.service.handle('org-1', h.message('I need to spend 12,000 on fuel'), 'ours');
    expect(h.thread()?.requestWords ?? null).toBeNull();
    expect(h.said.join('\n')).not.toMatch(/Shall I treat this as/);
  });
});

describe('an approver\'s said-back decision is already kept in the database', () => {
  it('her "yes" on another copy still goes to Ask Groundwork, where the decision is parked as a proposal', async () => {
    const h = anInboundHarness({ open: [SALES], decisionWaiting: true });
    reads(h);
    h.assistant.respond.mockResolvedValue({ blocks: [{ type: 'text', body: "You are approving Amina's leave from Monday 5 October to Friday 9 October. Is that right?" }, { type: 'proposal', proposalId: 'pr-1', summary: "Approve Amina's leave" }] });
    await h.service.handle('org-1', h.message('approve'), 'ours');
    await h.aFreshCopy().handle('org-1', h.message('yes'), 'ours');
    expect(h.assistant.respond).toHaveBeenLastCalledWith('org-1', 'person-1', 'yes');
    expect(h.conversation.sendMessage).not.toHaveBeenCalled();
    expect(h.said[0]).toMatch(/^You are approving Amina's leave from Monday 5 October to Friday 9 October\. Is that right\?/);
    expect(String(h.thread()?.checkInId ?? '')).not.toMatch(/^ask:/);
  });
});

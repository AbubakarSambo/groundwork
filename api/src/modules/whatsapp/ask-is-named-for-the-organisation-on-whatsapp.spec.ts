import { anInboundHarness } from './a-whatsapp-inbound-harness';

/**
 * ASK IS NAMED FOR THE ORGANISATION ON WHATSAPP (decision 100, 5 October), AND SINCE 26 NOVEMBER IT IS "YOUR ASSISTANT".
 *
 * Changed 2 December 2026: Hafsah's standards of 2 November replace decision 100's "Ask Coamana" with "[first name]'s assistant"; in a
 * sentence to the reader it is "your assistant", with or without an organisation name. So every message here says "your assistant", and
 * the name the person reads is a word that reaches it, as "ask" and "Ask Groundwork" are.
 */
const SALES = { id: 'ci-1', label: 'Sales team', status: 'IN_PROGRESS' as const };

describe('on WhatsApp, a person at Coamana reads "your assistant"', () => {
  it('"ask" moves them to their assistant and says how to come back', async () => {
    const h = anInboundHarness({ open: [SALES], thread: { checkInId: 'ci-1' }, organisationName: 'Coamana' });
    await h.service.handle('org-1', h.message('ask'), 'ours');
    expect(h.said).toEqual(['You are now talking to your assistant. Ask me anything about the company, your work or your check-ins. Write "back" to return to your check-in.']);
  });

  it('"your assistant", the name they read, works as the word to reach it', async () => {
    const h = anInboundHarness({ open: [SALES], thread: { checkInId: 'ci-1' }, organisationName: 'Coamana' });
    await h.service.handle('org-1', h.message('Your assistant'), 'ours');
    expect(h.thread()?.checkInId).toBe('ask:ci-1');
  });

  it('"switch" with one check-in open names it', async () => {
    const h = anInboundHarness({ open: [SALES], thread: { checkInId: 'ci-1' }, organisationName: 'Coamana' });
    await h.service.handle('org-1', h.message('switch'), 'ours');
    expect(h.said).toEqual(['You have one check-in open, "Sales team". Carry on here, or write "ask" to talk to your assistant.']);
  });

  it('"back" with nothing open says their assistant is still there', async () => {
    const h = anInboundHarness({ open: [], organisationName: 'Coamana' });
    await h.service.handle('org-1', h.message('back'), 'ours');
    /* Changed 1 December 2026 (Halden round 3, group 4): said only to somebody in no running check-in, so it says that (grounds/the-session-for-a-day.ts). */
    expect(h.said).toEqual(['You are not in a check-in that is running, so there is nothing to go back to. Your assistant is still here.']);
  });
});

describe('with no organisation name yet, the person reads "your assistant" too', () => {
  it('"ask" moves them to their assistant', async () => {
    const h = anInboundHarness({ open: [SALES], thread: { checkInId: 'ci-1' } });
    await h.service.handle('org-1', h.message('ask'), 'ours');
    expect(h.said).toEqual(['You are now talking to your assistant. Ask me anything about the company, your work or your check-ins. Write "back" to return to your check-in.']);
  });
});

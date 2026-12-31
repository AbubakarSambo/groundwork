import { ExecutiveOnboardingService } from './executive-onboarding.service';

/**
 * AN OFFER WAITING HEARS THE NEXT REPLY FIRST (fix plan 15, U6: D-12-R15-01).
 *
 * Mercy Jeptoo was asked by email "Mercy, I will send Lilian this today, in my words. ... Shall I send it?". Her "Yes please." came three seconds
 * after her check-in closed, was read by her check-in and kept there as an answer, and she read "Your check-in is finished, and your answers are
 * in." Nothing went to Lilian. The offer is the one owner of what the next reply answers: the model reads the reply against it first, on the door
 * it was offered on, whatever state the check-in is in.
 */
const OFFER = 'Mercy, I will send Lilian this today, in your words. The treasurer wants 45,000 for the float and the transfer form must be changed before Lilian takes it to the finance officer on Tuesday. Shall I send it?';

function theOwner(does: string, channel = 'email') {
  const job = { id: 'j1', organizationId: 'org', principalUserId: 'u-mercy', kind: 'carry:1', state: 'proposed', createdAt: new Date(), title: 'The treasurer wants 45,000', details: { channel, question: OFFER, toFirst: 'Lilian' } };
  const updates: any[] = [];
  const read: string[] = [];
  const db = { persistentJob: { findMany: async () => (job.state === 'proposed' ? [job] : []), update: async (a: any) => { updates.push(a); Object.assign(job, a.data); return job; } } };
  const doors = { prisma: db, engine: { extract: async (_p: string, h: any[]) => { read.push(h[0].content); return { does }; } }, prompts: null, send: {} };
  const self: any = { db, theCarrysDoors: async () => doors, aCarry: jest.fn(async () => 'carried again'), theAssistant: async () => null /* nothing else was offered with it (VM-01, 29 December 2026) */ };
  const hear = (a: any) => (ExecutiveOnboardingService.prototype as any).theReplyToTheOfferWaiting.call(self, a);
  return { hear, job, updates, read, self };
}

describe('the offer waiting is read before the check-in', () => {
  it('reads her email reply against the offer said back by email, beside the mail she replied to', async () => {
    const o = theOwner('no');
    const said = await o.hear({ organizationId: 'org', userId: 'u-mercy', message: 'No, leave it.', door: 'email', thread: OFFER });
    expect(said).toBe('All right. I have not sent that message to Lilian.');
    expect(o.job.state).toBe('stopped');
    expect(o.read[0]).toContain('Shall I send it?');
    expect(o.read[0]).toContain('This came by email. They are replying to this email');
  });

  /* Changed in fix round 29 (D-12-R29-01): an offer belongs to the turn it was made in, so a reply about something else lets it go, where it used
     to keep waiting until a later "Okay" sent it days after. The reply is still left to the door. */
  it('a reply about something else is left to the door, and the offer waits through it (it lapsed at once before 31 December 2026)', async () => {
    const o = theOwner('something_else');
    expect(await o.hear({ organizationId: 'org', userId: 'u-mercy', message: 'Chemka 4 is open again.', door: 'email' })).toBeNull();
    expect(o.job.state).toBe('proposed');
  });

  it('a change to what was said back is read with the message waiting', async () => {
    const o = theOwner('changes');
    expect(await o.hear({ organizationId: 'org', userId: 'u-mercy', message: 'Say 45,000, not 40,000.', door: 'email' })).toBe('carried again');
    expect(o.self.aCarry).toHaveBeenCalledWith({ organizationId: 'org', userId: 'u-mercy', message: 'Say 45,000, not 40,000.', checkInId: null });
  });

  it('a WhatsApp reply never answers an offer said back by email, so a yes to a check-in question there sends nothing', async () => {
    const o = theOwner('yes');
    expect(await o.hear({ organizationId: 'org', userId: 'u-mercy', message: 'Yes.', door: 'whatsapp' })).toBeNull();
    expect(o.read).toEqual([]);
    expect(o.job.state).toBe('proposed');
  });
});

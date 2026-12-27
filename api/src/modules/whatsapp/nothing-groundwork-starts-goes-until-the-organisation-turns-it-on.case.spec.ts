import { WhatsAppService } from './whatsapp.service';
import { theCheckInIsOpen, aRequestIsWaiting, aReviewWasStarted } from './what-goes-to-a-phone';

/**
 * AN ORGANISATION THAT NEVER TURNED WHATSAPP ON IS NOT WRITTEN TO FIRST (decisions 78 and 88).
 *
 * The morning reminders, the reminder before a session and the lead's summary asked first; the
 * opening notice, the approvals, the questions and the reviews did not, and while the paid-add-on switch
 * is off the add-on gate lets everything go. Driving the journeys through the signed webhook, Otto and
 * Nia at Plain Goods, which never turned WhatsApp on, were each told "your check-in ... is open".
 *
 * Rewritten 24 December 2026 (Hafsah, 10 December 2026): WhatsApp is part of every plan, so there is nothing to turn on, and
 * an organisation that never touched a switch is written to like everyone. The sender's other rules still hold.
 */
const MIRIAM = { firstName: 'Miriam', label: 'the sales team' };

function aSender(opts: { addOn: boolean; own?: boolean }) {
  const rows: any[] = [];
  const prisma: any = {
    platformSetting: { findUnique: jest.fn(async () => ({ value: true })) },
    organization: { findUnique: jest.fn(async () => ({ whatsappAddOnOn: opts.addOn })) },
    whatsAppConnection: { findUnique: jest.fn(async () => (opts.own ? { enabled: true, phoneNumberId: '222222', accessToken: 't', appSecret: 's', verifyToken: 'v', webhookVerifiedAt: new Date('2026-10-01'), approvedTemplates: [], id: 'c-1' } : null)), update: jest.fn(async () => ({})) },
    person: { findFirst: jest.fn(async () => ({ whatsappStoppedAt: null, whatsappLastInboundAt: new Date() })), findMany: jest.fn(async () => []) },
    user: { findMany: jest.fn(async () => []) },
    whatsAppInboundMessage: { findFirst: jest.fn(async () => null) },
    /* Groundwork has written to this number before: their own stamp is about this number (a-connection-that-works.ts, 21 October). */
    whatsAppSend: { create: jest.fn(async (q: any) => { rows.push(q.data); return {}; }), findMany: jest.fn(async () => []), findFirst: jest.fn(async (q: any) => (q?.where?.sentAt ? { id: 'sent-before' } : null)) },
    notification: { create: jest.fn(async () => ({})) },
  };
  const config: any = { get: (k: string) => ({ 'whatsapp.enabled': true, 'whatsapp.accessToken': 'test-token', 'whatsapp.phoneNumberId': '111', 'whatsapp.approvedTemplates': [] } as any)[k] };
  return { wa: new WhatsAppService(config, prisma), rows };
}

/* Hafsah, 10 December 2026: WhatsApp is part of every plan; the add-on, its switch, the $4 per person and the 20-person cap are gone. */
describe('what Groundwork starts, for an organisation that never turned WhatsApp on', () => {
  const realFetch = (global as any).fetch;
  let fetchSpy: jest.Mock;
  beforeEach(() => { fetchSpy = jest.fn(async () => ({ ok: true, status: 200 })); (global as any).fetch = fetchSpy; });
  afterEach(() => { (global as any).fetch = realFetch; });
  const opening = theCheckInIsOpen(MIRIAM);

  it('the opening notice goes like everyone\'s', async () => {
    const { wa } = aSender({ addOn: false });
    expect((await wa.sendFor('org-1', '+254712345678', opening.text, { checkInId: 'ci-1', kind: opening.kind, params: opening.params })).sent).toBe(true);
    expect(fetchSpy).toHaveBeenCalledTimes(1);
  });
  it('so does an approval waiting, and a review started', async () => {
    const { wa } = aSender({ addOn: false });
    const w = aRequestIsWaiting('Wairimu', 'Amani', 'leave from Tuesday 20 October to Thursday 22 October');
    expect((await wa.sendFor('org-1', '+254712345678', w.text, { kind: w.kind, params: w.params })).sent).toBe(true);
    const r = aReviewWasStarted('Amani', 'Wairimu');
    expect(String((await wa.sendFor('org-1', '+254712345678', r.text, { kind: r.kind, params: r.params })).error ?? '')).not.toMatch(/turned on/);
  });
  it('an old add-on flag set to on changes nothing: the opening notice goes', async () => {
    const { wa } = aSender({ addOn: true });
    expect((await wa.sendFor('org-1', '+254712345678', opening.text, { checkInId: 'ci-1', kind: opening.kind, params: opening.params })).sent).toBe(true);
    expect(fetchSpy).toHaveBeenCalledTimes(1);
  });
  it('an organisation with a number of its own connected is never told it has not turned WhatsApp on', async () => {
    const { wa } = aSender({ addOn: false, own: true });
    const r = await wa.sendFor('org-1', '+254712345678', opening.text, { checkInId: 'ci-1', kind: opening.kind, params: opening.params });
    expect(String(r.error ?? '')).not.toMatch(/turned on WhatsApp/);
  });
  it('the report after a session closes still goes', async () => {
    const { wa } = aSender({ addOn: false });
    expect((await wa.sendFor('org-1', '+254712345678', 'Your report for the sales team is ready.', { checkInId: 'ci-1', kind: 'report' })).sent).toBe(true);
  });
  it('a reply to something the person wrote always goes', async () => {
    const { wa } = aSender({ addOn: false });
    expect((await wa.sendFor('org-1', '+254712345678', 'Your check-in is finished. Your answers are in. Your record is being written.')).sent).toBe(true);
  });
});

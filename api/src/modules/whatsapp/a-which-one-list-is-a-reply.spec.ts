import { WhatsAppService } from './whatsapp.service';

/**
 * THE "WHICH CHECK-IN?" LIST IS A REPLY TO WHAT THEY JUST SENT (20-day run, day 01, D-242).
 *
 * Mercy wrote "Yes please send it. Also, Tomas still has not paid my December commission, he is always slow." The spend went, her complaint
 * was kept for her to say which check-in it is for, and the list asking her never went: it was sent once a day in the same words, and she had
 * been asked once already that day. A list that answers a message goes like any reply to it; only the very same reply twice is held.
 */
function service() {
  const claimed = new Set<string>();
  const prisma: any = {
    checkIn: { findUnique: jest.fn(async () => null) },
    person: { findFirst: jest.fn(async () => ({ whatsappStoppedAt: null, whatsappLastInboundAt: new Date() })), findMany: jest.fn(async () => []) },
    user: { findMany: jest.fn(async () => []) },
    platformSetting: { findUnique: jest.fn(async () => ({ value: true })) },
    whatsAppConnection: { findUnique: jest.fn(async () => null) },
    whatsAppSend: { create: jest.fn(async () => ({})), findFirst: jest.fn(async () => null) },
    notification: { create: jest.fn(async () => ({})) },
    outboxClaim: {
      findUnique: jest.fn(async () => null),
      createMany: jest.fn(async (q: any) => { const k = q.data[0].key; if (claimed.has(k)) return { count: 0 }; claimed.add(k); return { count: 1 }; }),
    },
  };
  const addOn: any = { mayWeSend: jest.fn(async () => ({ send: true })), countSent: jest.fn(async () => undefined), countHeld: jest.fn(async () => undefined) };
  const config: any = { get: (k: string) => ({ 'whatsapp.enabled': true, 'whatsapp.accessToken': 'test-token', 'whatsapp.phoneNumberId': '123456' } as any)[k] };
  return new WhatsAppService(config, prisma, addOn);
}

const realFetch = (global as any).fetch;
let fetchSpy: jest.Mock;
beforeEach(() => { fetchSpy = jest.fn(async () => ({ ok: true, status: 200, json: async () => ({}), text: async () => '' })); (global as any).fetch = fetchSpy; });
afterEach(() => { (global as any).fetch = realFetch; });

const LIST = 'You have more than one check-in open. Which is this for? Reply with the number.\n1. Kodi weekly delivery check, session 1 (started)\n2. R4 Kodi release check, session 1';
const said = () => fetchSpy.mock.calls.map((c: any[]) => JSON.parse(c[1].body)?.text?.body).filter(Boolean);

describe('the list of open check-ins, asked about two messages on one day', () => {
  it('goes each time, so the second message is never kept without a word to her', async () => {
    const wa = service();
    expect(await wa.sendListOn('ours', 'org-kodi', '+254711300007', 'Which is it for?', [], LIST, { answering: 'wamid.first' })).toBe(true);
    expect(await wa.sendListOn('ours', 'org-kodi', '+254711300007', 'Which is it for?', [], LIST, { answering: 'wamid.second' })).toBe(true);
    expect(said()).toEqual([LIST, LIST]);
  });

  it('the same list in reply to the same message is still sent once', async () => {
    const wa = service();
    await wa.sendListOn('ours', 'org-kodi', '+254711300007', 'Which is it for?', [], LIST, { answering: 'wamid.first' });
    expect(await wa.sendListOn('ours', 'org-kodi', '+254711300007', 'Which is it for?', [], LIST, { answering: 'wamid.first' })).toBe(false);
    expect(said()).toEqual([LIST]);
  });
});

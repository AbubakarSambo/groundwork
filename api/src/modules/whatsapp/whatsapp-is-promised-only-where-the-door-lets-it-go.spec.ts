import { WhatsAppService } from './whatsapp.service';
import { whatsAppReachesThem } from './whatsapp-reaches-them';
import { WhatsAppAddOnService, whatThePersonReads } from '../billing/whatsapp-add-on.service';
import { EmailService } from '../email/email.service';
import { theyAreConnectedOnWhatsApp } from './connect-whatsapp';

/**
 * WHATSAPP IS PROMISED ONLY WHERE THE DOOR WOULD LET IT GO (D-03-R3-01, 20-day run, day 03). Patrick was told Grace "will be invited by
 * email and on WhatsApp", her invitation said "You can also check in on WhatsApp", her Hi was turned away, and her answer, kept and
 * answered, reached her nowhere. One rule answers "can she be reached on WhatsApp here", read by the door and by everything that promises
 * it, and an answer to somebody it turned away goes by email.
 *
 * Changed 24 December 2026: the free month's 20 places are gone (Hafsah, 10 December 2026: WhatsApp is in every plan and in the free month,
 * for a team of any size). The plan's monthly limit is the one thing that holds a message, so these cases are held by it instead.
 */
const GRACE = '+254711111111';
const THE_LIMIT = { plan: 'SMALL_TEAM', limit: 2000, month: '2026-12', sent: 2000, sending: false, heldBecause: 'at the limit' } as any;
const ROOM = { ...THE_LIMIT, sent: 40, sending: true, heldBecause: null } as any;

function theDoor(standing: any) {
  const svc = new WhatsAppAddOnService({} as any, {} as any);
  jest.spyOn(svc, 'standing').mockResolvedValue(standing);
  return svc;
}

describe('can Grace be reached on WhatsApp at Mwangaza', () => {
  it('not once the month\'s messages are used, and yes while there is room, however many people use it', async () => {
    expect(await whatsAppReachesThem({}, 'org-m', theDoor(THE_LIMIT))).toBe(false);
    expect(await whatsAppReachesThem({}, 'org-m', theDoor(ROOM))).toBe(true);
  });
  it('the door holds by the same rule', async () => {
    expect(await theDoor(THE_LIMIT).mayWeSend('org-m', new Date('2026-12-05T10:00:00Z'))).toEqual({ send: false, why: 'at the limit', saying: whatThePersonReads(new Date('2026-12-05T10:00:00Z')) });
    expect(await theDoor(ROOM).mayWeSend('org-m')).toEqual({ send: true });
  });
});

describe('what Grace reads once the month\'s messages are used', () => {
  afterEach(() => jest.restoreAllMocks());
  function aWorld() {
    jest.spyOn(WhatsAppAddOnService.prototype, 'standing').mockResolvedValue(THE_LIMIT);
    const prisma: any = {
      platformSetting: { findUnique: jest.fn(async () => ({ value: true })) },
      whatsAppConnection: { findUnique: jest.fn(async () => null) },
      whatsAppSend: { findMany: jest.fn(async () => []), findFirst: jest.fn(async () => ({ id: 'went' })) },
      person: { findFirst: jest.fn(async () => ({ phone: GRACE, whatsappLastInboundAt: new Date() })), findMany: jest.fn(async () => [{ phone: GRACE }]) },
      user: { findUnique: jest.fn(async () => ({ phoneNumber: null })) },
      whatsAppInboundMessage: { findFirst: jest.fn(async () => ({ messageId: `ours:${GRACE}:wamid.1` })) },
      ground: { findUnique: jest.fn(async () => ({ organizationId: 'org-m', overWhatsApp: null })) },
    };
    const config: any = { get: (k: string) => ({ 'whatsapp.enabled': true, 'whatsapp.accessToken': 't', 'whatsapp.phoneNumberId': '1', 'whatsapp.displayNumber': '+44 7700 900123' } as any)[k] };
    return { prisma, config };
  }
  it('her invitation does not say she can check in on WhatsApp', async () => {
    const { prisma, config } = aWorld();
    const line = await new EmailService(config, {} as any, prisma).theWhatsAppLine('grace@mwangaza.test', { kind: 'PARTICIPANT_INVITE', groundId: 'g-1' });
    expect(line).toBeNull();
  });
  it('having written Hi does not make her connected on WhatsApp, so her openings go by email', async () => {
    const { prisma } = aWorld();
    expect(await theyAreConnectedOnWhatsApp(prisma, { organizationId: 'org-m', email: 'grace@mwangaza.test' })).toBe(false);
  });
});

describe('an answer to Grace, held by the limit', () => {
  it('goes to her by email, with a link to her check-in', async () => {
    const mails: any[] = [];
    const prisma: any = {
      checkIn: { findUnique: jest.fn(async () => ({ id: 'ci-g', createdAt: new Date(), participantId: 'p-g', participant: { email: 'grace@mwangaza.test', user: null }, ground: { organizationId: 'org-m' } })) },
      person: { findFirst: jest.fn(async () => ({ whatsappStoppedAt: null, whatsappLastInboundAt: new Date() })), findMany: jest.fn(async () => []) },
      user: { findMany: jest.fn(async () => []) },
      platformSetting: { findUnique: jest.fn(async ({ where }: any) => (where.key === 'whatsapp_enabled' ? { value: true } : null)), create: jest.fn(async () => ({})), findMany: jest.fn(async () => []) },
      whatsAppConnection: { findUnique: jest.fn(async () => null) },
      whatsAppSend: { create: jest.fn(async () => ({})), findFirst: jest.fn(async () => ({ id: 'told' })) },
      notification: { create: jest.fn(async () => ({})), findFirst: jest.fn(async () => null) },
      notificationSent: { findUnique: jest.fn(async () => null), create: jest.fn(async () => ({})), upsert: jest.fn(async () => ({})) },
    };
    const addOn: any = { mayWeSend: jest.fn(async () => ({ send: false, why: 'at the limit', saying: whatThePersonReads(new Date()) })), countHeld: jest.fn(async () => undefined), countSent: jest.fn() };
    const email: any = { sendTheAnswerByEmail: jest.fn(async (...a: any[]) => { mails.push(a); return 'sent'; }) };
    const config: any = { get: (k: string) => ({ 'whatsapp.enabled': true, 'whatsapp.accessToken': 't', 'whatsapp.phoneNumberId': '1', 'resend.frontendUrl': 'http://localhost:5173' } as any)[k] };
    const wa = new WhatsAppService(config, prisma, addOn, email);
    const got = await wa.sendOn('ours', 'org-m', GRACE, 'Thank you, Grace. Which supplier was late on Tuesday?', { checkInId: 'ci-g', answering: 'wamid.2' });
    expect(got).toEqual(expect.objectContaining({ sent: false, byEmail: 'sent' }));
    expect(mails).toHaveLength(1);
    expect(mails[0][0]).toBe('grace@mwangaza.test');
    expect(mails[0][2]).toBe('Thank you, Grace. Which supplier was late on Tuesday?');
    expect(mails[0][4]).toBe('http://localhost:5173/checkin/ci-g');
  });
});

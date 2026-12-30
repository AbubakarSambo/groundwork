import { theyAreConnectedOnWhatsApp } from './connect-whatsapp';
import { anotherOpeningWentToday } from '../grounds/one-conversation-a-week';

/**
 * HAFSAH, 14 OCTOBER: EACH OPENING MESSAGE GOES ON ONE CHANNEL ONLY. WhatsApp if the person has joined there (written to
 * Groundwork from their number, with WhatsApp on for the organisation), otherwise email. A number saved is not joining.
 */
function prismaFor(o: { written: boolean; whatsappOn: boolean; phone?: string | null }) {
  return {
    organization: { findUnique: jest.fn(async () => ({ whatsappAddOnOn: o.whatsappOn, whatsappFreeUntil: null })) },
    person: {
      findFirst: jest.fn(async () => ({ phone: o.phone === undefined ? '+254722000203' : o.phone, whatsappLastInboundAt: null })),
      /* Every roster entry that is her (one-number-for-a-person.ts, theNumberOnRecord). */
      findMany: jest.fn(async () => (o.phone === null ? [] : [{ phone: o.phone === undefined ? '+254722000203' : o.phone }])),
    },
    user: { findUnique: jest.fn(async () => ({ phoneNumber: null })) },
    whatsAppInboundMessage: { findFirst: jest.fn(async () => (o.written ? { messageId: 'in:theirs:254722000203:1' } : null)) },
  };
}
const MERCY = { organizationId: 'org-kilima', userId: 'u-mercy', email: 'mercy@kilima.test' };

describe('one channel for an opening', () => {
  it('Mercy, who writes to Groundwork on WhatsApp, is told there', async () => {
    expect(await theyAreConnectedOnWhatsApp(prismaFor({ written: true, whatsappOn: true }), MERCY)).toBe(true);
  });
  /* Hafsah, 10 December 2026: WhatsApp is part of every plan; the add-on, its switch, the $4 per person and the 20-person cap are gone. */
  it('a number saved but never used means email; an organisation that never turned WhatsApp on is connected like everyone', async () => {
    expect(await theyAreConnectedOnWhatsApp(prismaFor({ written: false, whatsappOn: true }), MERCY)).toBe(false);
    expect(await theyAreConnectedOnWhatsApp(prismaFor({ written: true, whatsappOn: false }), MERCY)).toBe(true);
    expect(await theyAreConnectedOnWhatsApp(prismaFor({ written: false, whatsappOn: true, phone: null }), MERCY)).toBe(false);
  });
});

/** ONE OPENING A DAY (Hafsah, the Busara brief): two check-ins that open on one morning are one message, and one conversation covers both. */
describe('one opening a day to a person', () => {
  const at = new Date('2027-01-11T07:00:00Z');
  const world = (o: { whatsapp?: any[]; email?: boolean }) => ({
    person: { findMany: async () => [{ email: 'mercy@kilima.test', phone: '+254722000203' }] },
    user: { findMany: async () => [] },
    whatsAppSend: { findMany: async ({ where }: any) => (o.whatsapp ?? []).filter((s) => s.createdAt >= where.createdAt.gte && s.checkInId !== where.checkInId.not) },
    notification: { findFirst: async () => (o.email ? { id: 'n1' } : null) },
  });
  const ask = (w: any) => anotherOpeningWentToday(w, { email: 'mercy@kilima.test', phone: null, checkInId: 'ci-2' }, at);
  const sent = (checkInId: string, more: any = {}) => ({ checkInId, kind: 'checkin-open:template', sentAt: at, createdAt: at, ...more });

  it('the second waits when the first went on WhatsApp, or by email, or is held for the night', async () => {
    expect(await ask(world({ whatsapp: [sent('ci-1')] }))).toBe(true);
    expect(await ask(world({ email: true }))).toBe(true);
    expect(await ask(world({ whatsapp: [sent('ci-1', { sentAt: null, kind: 'checkin-open:quiet-hours' })] }))).toBe(true);
  });
  it('it goes when nothing went today: its own row, one that was refused, and yesterday\'s do not count', async () => {
    expect(await ask(world({}))).toBe(false);
    expect(await ask(world({ whatsapp: [sent('ci-2')] }))).toBe(false);
    expect(await ask(world({ whatsapp: [sent('ci-1', { sentAt: null })] }))).toBe(false);
    expect(await ask(world({ whatsapp: [sent('ci-1', { createdAt: new Date('2027-01-10T07:00:00Z') })] }))).toBe(false);
  });
});

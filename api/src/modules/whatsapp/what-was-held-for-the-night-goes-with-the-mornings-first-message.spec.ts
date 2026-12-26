import { WhatsAppService } from './whatsapp.service';
import { HeldForTheNightCron } from './held-for-the-night.cron';

/**
 * WHAT WAS HELD FOR THE NIGHT GOES WITH THE MORNING'S FIRST MESSAGE (recording 18, F4.E4 and F4.E1; for Hafsah to confirm).
 *
 * Thursday's two "Everyone has checked in" messages to Hajiya Fatima were held overnight and went at six as messages of their own, one
 * second before her morning summary. The first message that goes to her once the morning has come now carries them, written first, and
 * the cron, a pass later, has nothing left to send.
 */
const ORG = 'org-halden';
const FATIMA = '+2347000000311';
const MORNING = new Date('2027-01-08T05:00:00Z');
const CLOSED_NA = "Everyone has checked in for check-in 1 of National Assembly.\n1 person took part.\nRead it on the check-in's board.";
const CLOSED_FED = "Everyone has checked in for check-in 1 of Federal requests.\n1 person took part.\nRead it on the check-in's board.";

function aWorld() {
  const held: any[] = [
    { id: 'h-1', organizationId: ORG, phone: FATIMA, text: CLOSED_NA, context: { kind: 'round-closed' }, notBefore: new Date('2027-01-08T05:00:00Z'), sentAt: null },
    { id: 'h-2', organizationId: ORG, phone: FATIMA, text: CLOSED_FED, context: { kind: 'round-closed' }, notBefore: new Date('2027-01-08T05:00:00Z'), sentAt: null },
  ];
  const posted: any[] = [];
  (global as any).fetch = jest.fn(async (_url: string, init: any) => { posted.push(JSON.parse(init.body)); return { ok: true, status: 200, text: async () => '{"messages":[{"id":"wamid.1"}]}', json: async () => ({ messages: [{ id: 'wamid.1' }] }) }; });
  const matches = (r: any, where: any) => !r.sentAt && r.notBefore <= where.notBefore.lte && (!where.phone || r.phone === where.phone) && (!where.organizationId || r.organizationId === where.organizationId);
  const prisma: any = {
    organization: { findUnique: jest.fn(async () => ({ id: ORG, name: 'Halden Abuja', timeZone: 'Africa/Nairobi', whatsappAddOnOn: true, country: null })) },
    user: { findMany: jest.fn(async () => []), findFirst: jest.fn(async () => null), findUnique: jest.fn(async () => null) },
    person: { findMany: jest.fn(async () => []), findFirst: jest.fn(async () => ({ whatsappStoppedAt: null, whatsappLastInboundAt: new Date('2027-01-07T08:29:00Z') })) },
    platformSetting: { findUnique: jest.fn(async () => null) },
    whatsAppConnection: { findUnique: jest.fn(async () => null) },
    whatsAppInboundMessage: { findFirst: jest.fn(async () => null) },
    whatsAppSend: { findFirst: jest.fn(async ({ where }: any) => (where?.kind?.in ? null : { id: 'an-earlier-message' })), findMany: jest.fn(async () => []), create: jest.fn(async ({ data }: any) => data) },
    notification: { create: jest.fn(async () => ({})), findMany: jest.fn(async () => []) },
    scheduledWhatsApp: {
      create: jest.fn(async ({ data }: any) => data),
      findMany: jest.fn(async ({ where }: any) => held.filter((r) => matches(r, where))),
      updateMany: jest.fn(async ({ where, data }: any) => {
        const rows = held.filter((r) => (where.id?.in ? where.id.in.includes(r.id) : r.id === where.id) && (where.sentAt === undefined || r.sentAt === where.sentAt));
        rows.forEach((r) => Object.assign(r, data));
        return { count: rows.length };
      }),
    },
    withAdvisoryLock: jest.fn(async (_k: number, fn: () => Promise<void>) => { await fn(); return true; }),
  };
  const config: any = { get: (k: string) => ({ 'whatsapp.enabled': true, 'whatsapp.accessToken': 'test-token', 'whatsapp.phoneNumberId': '111111', 'whatsapp.approvedTemplates': [] } as any)[k] };
  const wa = new WhatsAppService(config, prisma);
  return { wa, held, posted, cron: new HeldForTheNightCron(prisma, wa) };
}

afterEach(() => jest.useRealTimers());

describe("what was held for the night goes with the morning's first message", () => {
  it("Hajiya Fatima's morning summary carries Thursday's two close messages, first, as one message", async () => {
    jest.useFakeTimers({ doNotFake: ['nextTick', 'setImmediate', 'queueMicrotask'] }).setSystemTime(MORNING);
    const w = aWorld();
    expect(await w.cron.sendWhatIsDue(new Date())).toBe(0);
    await w.wa.sendFor(ORG, FATIMA, 'Good morning Fatima. Here is today\'s summary of your check-ins.', { kind: 'lead-summary' });
    expect(w.posted).toHaveLength(1);
    expect(w.posted[0].text.body).toBe(`${CLOSED_NA}\n\n${CLOSED_FED}\n\nGood morning Fatima. Here is today's summary of your check-ins.`);
    jest.setSystemTime(new Date(MORNING.getTime() + 15 * 60 * 1000));
    expect(await w.cron.sendWhatIsDue(new Date())).toBe(0);
    expect(w.posted).toHaveLength(1);
  });

  it('with no message going to her that morning, they go a pass later, as one message', async () => {
    jest.useFakeTimers({ doNotFake: ['nextTick', 'setImmediate', 'queueMicrotask'] }).setSystemTime(new Date(MORNING.getTime() + 15 * 60 * 1000));
    const w = aWorld();
    await w.cron.sendWhatIsDue(new Date());
    expect(w.posted.map((p) => p.text.body)).toEqual([`${CLOSED_NA}\n\n${CLOSED_FED}`]);
  });
});

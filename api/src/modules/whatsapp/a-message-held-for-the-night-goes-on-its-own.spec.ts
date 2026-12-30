import { WhatsAppService } from './whatsapp.service';
import { HeldForTheNightCron } from './held-for-the-night.cron';

/**
 * A MESSAGE HELD FOR THE NIGHT GOES ON ITS OWN WHEN THE NIGHT ENDS (recording 24, F4.E1; replaces recording 18's joining).
 *
 * Recording 18 joined what was held onto the morning's first message. In recording 24, Thursday's "Everyone has checked in ... The next one
 * opens on Friday" was carried that way next to Friday's question, as if the two were one moment. A held message now goes on its own, as
 * soon as its morning has come, and the morning's own messages go as written.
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

describe('a message held for the night goes on its own when the night ends', () => {
  it("at seven, each of Thursday's two close messages goes to Hajiya Fatima as its own message", async () => {
    jest.useFakeTimers({ doNotFake: ['nextTick', 'setImmediate', 'queueMicrotask'] }).setSystemTime(MORNING);
    const w = aWorld();
    expect(await w.cron.sendWhatIsDue(new Date())).toBe(2);
    expect(w.posted.map((p) => p.text.body)).toEqual([CLOSED_NA, CLOSED_FED]);
    /* Tried once: the next pass sends nothing more. */
    expect(await w.cron.sendWhatIsDue(new Date(MORNING.getTime() + 15 * 60 * 1000))).toBe(0);
  });

  it('a morning message that goes before the sweep goes as written, with nothing joined to it, and the held ones still go alone', async () => {
    jest.useFakeTimers({ doNotFake: ['nextTick', 'setImmediate', 'queueMicrotask'] }).setSystemTime(MORNING);
    const w = aWorld();
    const summary = "Good morning Fatima. Here is today's summary of your check-ins.";
    await w.wa.sendFor(ORG, FATIMA, summary, { kind: 'lead-summary' });
    expect(w.posted.map((p) => p.text.body)).toEqual([summary]);
    await w.cron.sendWhatIsDue(new Date());
    expect(w.posted.map((p) => p.text.body)).toEqual([summary, CLOSED_NA, CLOSED_FED]);
  });
});

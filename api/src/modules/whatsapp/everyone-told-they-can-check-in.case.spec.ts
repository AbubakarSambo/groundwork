import { EveryoneToldTheyCanCheckIn, EVERYONE_TOLD_KEY } from './everyone-told-they-can-check-in';
import { WhatsAppService } from './whatsapp.service';

/**
 * EVERYBODY ON A RUNNING CHECK-IN IS TOLD, ONCE, THAT THEY CAN CHECK IN ON WHATSAPP (Kestrel, 2 December 2026).
 * The database here keeps the settings row the way the real one does: an insert that finds the key does nothing.
 */
const NOW = new Date('2026-12-02T10:00:00Z');
const ON = { whatsappAddOnOn: false, whatsappFreeUntil: new Date('2027-01-02T00:00:00Z') };
const OFF = { whatsappAddOnOn: false, whatsappFreeUntil: null };

function aCheckIn(id: string, who: { userId: string; firstName: string; email: string }, org: { id: string; whatsapp: any }, label = 'Weekly sales') {
  return {
    id, groundId: `g-${id}`,
    participant: {
      id: `p-${id}`, email: who.email, userId: who.userId,
      user: { firstName: who.firstName, email: who.email },
      ground: { organizationId: org.id, label, overWhatsApp: null, simplerWords: false, organization: org.whatsapp },
    },
  };
}

function aDatabase(running: any[], numbers: Record<string, string>) {
  const settings = new Map<string, any>();
  const tx = {
    $executeRaw: jest.fn(async (_strings: TemplateStringsArray, key: string, value: string) => {
      if (settings.has(key)) return 0;
      settings.set(key, JSON.parse(value));
      return 1;
    }),
    checkIn: { findMany: jest.fn(async () => running) },
  };
  const prisma: any = {
    settings,
    $transaction: jest.fn(async (fn: any) => fn(tx)),
    platformSetting: { update: jest.fn(async ({ where, data }: any) => settings.set(where.key, data.value)) },
    person: { findMany: jest.fn(async () => []) },
    user: { findUnique: jest.fn(async ({ where }: any) => ({ phoneNumber: numbers[where.id] ?? null })), findFirst: jest.fn(async () => null) },
    organizationMembership: { findMany: jest.fn(async () => []) },
  };
  return prisma;
}

function aSender(opts: { approved?: boolean; optedOut?: Record<string, 'said STOP' | 'said "Not now" today'> } = {}) {
  const sent: { org: string; to: string; text: string; context: any }[] = [];
  const whatsapp: any = {
    isEnabled: jest.fn(async () => true),
    aCheckInOpenTemplateIsApproved: jest.fn(async () => opts.approved !== false),
    hasOptedOut: jest.fn(async (to: string) => opts.optedOut?.[to] ?? null),
    sendFor: jest.fn(async (org: string, to: string, text: string, context: any) => { sent.push({ org, to, text, context }); return { sent: true }; }),
  };
  return { whatsapp, sent };
}

const AMINA = { userId: 'u-amina', firstName: 'Amina', email: 'amina@kestrel.example' };
const TUNDE = { userId: 'u-tunde', firstName: 'Tunde', email: 'tunde@kestrel.example' };
const JOY = { userId: 'u-joy', firstName: 'Joy', email: 'joy@kestrel.example' };
const KESTREL = { id: 'org-kestrel', whatsapp: ON };
const QUIET = { id: 'org-quiet', whatsapp: OFF };

describe('everybody told they can check in on WhatsApp', () => {
  it('sends each person one message, naming one running check-in, in the words of an opening', async () => {
    const prisma = aDatabase(
      [aCheckIn('c1', AMINA, KESTREL, 'Weekly sales'), aCheckIn('c2', AMINA, KESTREL, 'Field visits'), aCheckIn('c3', TUNDE, KESTREL, 'Weekly sales')],
      { 'u-amina': '+254711000001', 'u-tunde': '+2348031234567' },
    );
    const { whatsapp, sent } = aSender();
    const did = await new EveryoneToldTheyCanCheckIn(prisma, whatsapp).tellEveryoneOnce(NOW);

    expect(sent.map((s) => [s.to, s.text])).toEqual([
      ['+254711000001', 'Hi Amina, your check-in for Weekly sales is open. It takes about ten minutes, and you can answer right here. Just reply when you are ready.'],
      ['+2348031234567', 'Hi Tunde, your check-in for Weekly sales is open. It takes about ten minutes, and you can answer right here. Just reply when you are ready.'],
    ]);
    /* The opening's own kind and blanks, so outside the 24 hours the sender picks groundwork_checkin_open_v2 or checkin_open. */
    expect(sent[0].context).toEqual({ checkInId: 'c1', kind: 'checkin-open', params: ['Amina', 'Weekly sales'] });
    expect(did).toEqual({ sent: 2, heldUntilMorning: 0, skipped: {} });
    expect(prisma.settings.get(EVERYONE_TOLD_KEY)).toEqual(expect.objectContaining({ sent: 2 }));
  });

  /* Hafsah, 10 December 2026: WhatsApp is part of every plan; the add-on, its switch, the $4 per person and the 20-person cap are gone. */
  it('skips anybody who said STOP or "Not now", and tells somebody in an organisation that never turned WhatsApp on like everyone', async () => {
    const prisma = aDatabase(
      [aCheckIn('c1', AMINA, KESTREL), aCheckIn('c2', TUNDE, KESTREL), aCheckIn('c3', JOY, QUIET)],
      { 'u-amina': '+254711000001', 'u-tunde': '+2348031234567', 'u-joy': '+254711000003' },
    );
    const { whatsapp, sent } = aSender({ optedOut: { '+254711000001': 'said STOP', '+2348031234567': 'said "Not now" today' } });
    const did = await new EveryoneToldTheyCanCheckIn(prisma, whatsapp).tellEveryoneOnce(NOW);
    expect(sent.length).toBe(1);
    expect(did?.skipped).toEqual({ 'said STOP': 1, 'said "Not now" today': 1 });
  });

  it('counts a message held for quiet hours as going in the morning', async () => {
    const prisma = aDatabase([aCheckIn('c1', AMINA, KESTREL)], { 'u-amina': '+254711000001' });
    const { whatsapp } = aSender();
    whatsapp.sendFor.mockResolvedValueOnce({ sent: false, error: 'Quiet hours where the organisation is; held until 2026-12-03T04:00:00.000Z' });
    expect(await new EveryoneToldTheyCanCheckIn(prisma, whatsapp).tellEveryoneOnce(NOW)).toEqual({ sent: 0, heldUntilMorning: 1, skipped: {} });
  });

  it('never runs twice, even when two copies of the server start at once', async () => {
    const prisma = aDatabase([aCheckIn('c1', AMINA, KESTREL)], { 'u-amina': '+254711000001' });
    const { whatsapp, sent } = aSender();
    const [a, b] = await Promise.all([
      new EveryoneToldTheyCanCheckIn(prisma, whatsapp).tellEveryoneOnce(NOW),
      new EveryoneToldTheyCanCheckIn(prisma, whatsapp).tellEveryoneOnce(NOW),
    ]);
    expect([a, b].filter(Boolean)).toHaveLength(1);
    expect(await new EveryoneToldTheyCanCheckIn(prisma, whatsapp).tellEveryoneOnce(NOW)).toBeNull();
    expect(sent).toHaveLength(1);
  });

  it('sends nothing, and keeps it for the next start, when no "check-in is open" template is approved', async () => {
    const prisma = aDatabase([aCheckIn('c1', AMINA, KESTREL)], { 'u-amina': '+254711000001' });
    const { whatsapp, sent } = aSender({ approved: false });
    expect(await new EveryoneToldTheyCanCheckIn(prisma, whatsapp).tellEveryoneOnce(NOW)).toBeNull();
    expect(sent).toEqual([]);
    expect(prisma.settings.has(EVERYONE_TOLD_KEY)).toBe(false);
  });
});

describe('the template it goes as outside the 24 hours', () => {
  const wa = (approved: string[]) => new WhatsAppService({ get: (k: string) => (k === 'whatsapp.approvedTemplates' ? approved : undefined) } as any, { whatsAppConnection: { findUnique: async () => null } } as any);
  it('is either check-in-open template, and nothing else will do', async () => {
    expect(await wa(['groundwork_checkin_open_v2']).aCheckInOpenTemplateIsApproved(null)).toBe(true);
    expect(await wa(['checkin_open']).aCheckInOpenTemplateIsApproved(null)).toBe(true);
    expect(await wa(['groundwork_first_contact', 'checkin_overdue']).aCheckInOpenTemplateIsApproved(null)).toBe(false);
  });
});

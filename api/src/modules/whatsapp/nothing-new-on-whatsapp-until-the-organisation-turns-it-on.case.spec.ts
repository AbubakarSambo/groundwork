import { GroundsCron } from '../grounds/grounds.cron';
import { organisationsWhereWhatsAppIsOn } from './only-where-whatsapp-is-turned-on';

/* A WORKING DAY, WHATEVER DAY THE TESTS RUN (CI after batch 1, 7 November 2026). The morning sweep skips a day the team does not work
   (isAWorkingDay), so on a Saturday or a Sunday it rightly sent nothing and these failed. Only the date is fixed: Wednesday 4 November,
   21:30 UTC, when CI last ran them; timers stay real. */
const ALL_BUT_THE_DATE = ['hrtime', 'nextTick', 'performance', 'queueMicrotask', 'requestAnimationFrame', 'cancelAnimationFrame', 'requestIdleCallback', 'cancelIdleCallback', 'setImmediate', 'clearImmediate', 'setInterval', 'clearInterval', 'setTimeout', 'clearTimeout'] as const;
beforeAll(() => { jest.useFakeTimers({ now: new Date('2026-11-04T21:30:00Z'), doNotFake: [...ALL_BUT_THE_DATE] }); });
afterAll(() => { jest.useRealTimers(); });


/*
 * Decision 88: nothing new on WhatsApp reaches an existing client until that organisation turns
 * WhatsApp on. The 08:30 reminder, the reminder before a check-in opens and the lead's daily summary
 * are new, so each reads the organisation's switch first and sends, records and counts nothing without it.
 *
 * Rewritten 24 December 2026 (Hafsah, 10 December 2026): WhatsApp is part of every plan, so there is no organisation switch;
 * only the platform's switch decides.
 */
const DAY = 86_400_000;

function aCron(turnedOn: string[], platformOn = true) {
  const sendFor = jest.fn(async (..._a: any[]) => ({ sent: true }));
  const row = {
    id: 'ci-1', groundId: 'g-1', sessionNumber: 1, createdAt: new Date(Date.now() - 2 * DAY), availableFrom: null, participantId: 'p-1',
    ground: { label: 'the sales team', scenario: 'PULSE_CHECK', organizationId: 'org-old', overWhatsApp: null, cadence: 'DAILY', chaseAfterDays: [3], chasingStopped: false, tellTheLead: true, initiator: { firstName: 'Wairimu' } },
    participant: { id: 'p-1', email: 'm@x.test', userId: 'u-1', user: { firstName: 'Miriam', email: 'm@x.test', phoneNumber: '+254712345678', isActive: true, deletedAt: null } },
  };
  const prisma: any = {
    checkIn: { findMany: jest.fn(async () => [row]) },
    organization: { findMany: jest.fn(async ({ where }: any) => turnedOn.filter((id) => where.id.in.includes(id)).map((id) => ({ id }))) },
    groundParticipant: { findMany: jest.fn(async () => []) },
    leaveRequest: { findMany: jest.fn(async () => []) },
    whatsAppSend: { findMany: jest.fn(async () => []), findFirst: jest.fn(async () => null) },
    person: { findFirst: jest.fn(async () => ({ phone: '+254712345678' })) },
  };
  const cron = new GroundsCron(prisma, {} as any, { get: () => undefined } as any, {} as any, {} as any, { sendFor, isEnabled: async () => platformOn } as any, {} as any);
  (cron as any).logger = { log: jest.fn(), warn: jest.fn(), error: jest.fn() };
  return { cron, sendFor };
}

/* Hafsah, 10 December 2026: WhatsApp is part of every plan; the add-on, its switch, the $4 per person and the 20-person cap are gone. */
describe('the morning reminder reaches every organisation while the platform has WhatsApp on', () => {
  it('sends the morning reminder to a person in an organisation that never turned WhatsApp on', async () => {
    const { cron, sendFor } = aCron([]);
    await cron.sendWhatsAppRemindersInner();
    expect(sendFor).toHaveBeenCalledTimes(1);
  });
  it('sends it the same way where an old add-on flag is on', async () => {
    const { cron, sendFor } = aCron(['org-old']);
    await cron.sendWhatsAppRemindersInner();
    expect(sendFor).toHaveBeenCalledTimes(1);
  });
  it('sends nothing to anybody while the platform switch is off', async () => {
    const { cron, sendFor } = aCron(['org-old'], false);
    await cron.sendWhatsAppRemindersInner();
    expect(sendFor).not.toHaveBeenCalled();
  });
  it('every organisation asked about has WhatsApp on, and none while the platform switch is off', async () => {
    expect([...(await organisationsWhereWhatsAppIsOn({ isEnabled: async () => true }, ['a', 'b']))]).toEqual(['a', 'b']);
    expect((await organisationsWhereWhatsAppIsOn({ isEnabled: async () => false }, ['a'])).size).toBe(0);
  });
});

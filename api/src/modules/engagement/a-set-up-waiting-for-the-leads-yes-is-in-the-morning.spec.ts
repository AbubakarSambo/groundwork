import { sendTheLeadsDailyNudges } from './the-leads-daily-nudge';

/**
 * R9-26 (channels month, run 9). Amani, the lead and admin of Tumaini, set up his Monday check-in for his four heads by talking on 12 January.
 * It was said back and waited for his yes all month. He ran no other check-in, so no morning went to him, and nothing told him it waited.
 * The morning now reads the one set-up record Ask reads (aSayBackWaitingFor) and says it under "Needs you today", once a day, as ever.
 */
const ORG = 'org-tumaini';
const NOW = new Date('2027-01-13T06:00:00Z'); /* Wednesday 13 January, nine in the morning in Nairobi. */
const MONDAY = {
  id: 'su-monday', kind: 'check_in_setup', state: 'DROPPED', organizationId: ORG, personExternalId: 'amani', createdAt: new Date('2027-01-12T05:00:00Z'),
  summary: 'I will open "Monday check-in for the four heads". Shall I open it?',
  payload: { asked: 'confirm', said: [], changes: [], newOnes: [{ name: 'Monday check-in for the four heads', updatesOn: 'what they achieved, what they are working on and where they need help', people: ['Joseph', 'Faith', 'Zawadi', 'Halima'].map((name) => ({ name, email: `${name.toLowerCase()}@tumaini.test` })), cadence: 'WEEKLY', day: 1 }] },
};

function amanisMorning(setUp: any) {
  const whats: any[] = [];
  const mails: any[] = [];
  const base: any = {
    ground: { findMany: jest.fn(async () => []) },
    organization: { findMany: jest.fn(async () => [{ id: ORG }]), findUnique: jest.fn(async () => ({ timezone: 'Africa/Nairobi' })) },
    user: { findUnique: jest.fn(async () => ({ firstName: 'Amani', email: 'amani@tumaini.test', phoneNumber: null, deletedAt: null, isActive: true })), findMany: jest.fn(async () => []) },
    person: { findFirst: jest.fn(async () => ({ phone: '+254711200001', externalId: 'amani', linkedUserId: 'u-amani' })), findMany: jest.fn(async () => []) },
    assistantProposal: {
      findMany: jest.fn(async ({ where, distinct }: any = {}) => {
        if (!setUp) return [];
        if (distinct) return [{ organizationId: ORG, personExternalId: 'amani' }];
        return where?.personExternalId === 'amani' ? [setUp] : [];
      }),
    },
  };
  const prisma: any = new Proxy(base, { get: (t: any, k: string) => t[k] ?? new Proxy({}, { get: (_x: any, m: string) => jest.fn(async () => (m === 'findMany' ? [] : m === 'count' ? 0 : null)) }) });
  const whatsapp: any = { isEnabled: jest.fn(async () => true), hasSaidStop: jest.fn(async () => false), sendFor: jest.fn(async (_o: string, _t: string, text: string, context: any) => { whats.push({ text, context }); return { sent: true }; }) };
  const email: any = { sendTheLeadsDailyNudge: jest.fn(async (...a: any[]) => { mails.push(a); return 'sent'; }) };
  const run = () => sendTheLeadsDailyNudges({ prisma, whatsapp, email, boards: {}, frontendUrl: 'http://localhost:5206' } as any, NOW);
  return { run, whats, mails };
}

describe("Amani's morning while his Monday check-in waits for his yes (R9-26)", () => {
  it('says under "Needs you today" that it waits for his yes, though he runs no check-in yet', async () => {
    const m = amanisMorning(MONDAY);
    await m.run();
    const said = [...m.whats.map((w) => w.text), ...m.mails.map((a) => JSON.stringify(a))].join('\n');
    console.log(`AMANI'S MORNING READS\n${said}`);
    expect(said).toContain('Needs you today:');
    expect(said).toContain('The check-in "Monday check-in for the four heads" you asked me to open still waits for your yes. Reply yes and I will do it, or tell me to leave it.');
  });

  it('with nothing waiting for his yes, and nothing else, no morning goes', async () => {
    const asking = amanisMorning({ ...MONDAY, payload: { ...MONDAY.payload, asked: 'talking' } });
    await asking.run();
    expect(asking.whats).toEqual([]);
    expect(asking.mails).toEqual([]);
    const none = amanisMorning(null);
    await none.run();
    expect(none.whats).toEqual([]);
    expect(none.mails).toEqual([]);
  });
});

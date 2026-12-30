import { whatTheModelSaid } from './ask-understands-with-the-model';
import { whatTheModelReads } from './who-a-message-is-for';
import { hearACarry, theCarriesWaiting, whatTheyWereAsked, type TheCarryDoors } from './a-message-is-carried';

/*
 * EVERY INSTRUCTION IN A LONG MESSAGE IS KEPT, WHOLE (VM-01, 29 December 2026). Kevin spoke for four minutes while driving. His request for Mercy
 * was cut at 600 characters and reached Mercy as "Please redo the broc.", requests after the fifth were let go, what came after the first 3,000
 * characters was never read, and the most important one, the launch pack, was kept nowhere. A message is read whole and split in one place, with
 * no limit, and all that waits for a yes waits together.
 */
const ORG = 'org-kodi';
const NOW = new Date('2027-01-26T09:00:00Z');
const PEOPLE = [['u-faith', 'Faith', 'Chepkoech'], ['u-mercy', 'Mercy', 'Wanjala'], ['u-aisha', 'Aisha', 'Noor']];

function kodi() {
  const jobs: any[] = [];
  const sent: { to: string; text: string }[] = [];
  const row = (id: string) => jobs.find((j) => j.id === id);
  const users = [['u-juma', 'Juma', 'Otieno'], ...PEOPLE].map(([id, firstName, lastName]) => ({ id, firstName, lastName, email: `${firstName.toLowerCase()}@kodi.test`, phoneNumber: null, isActive: true, deletedAt: null }));
  const prisma: any = {
    user: { findUnique: async ({ where }: any) => users.find((u) => u.id === where.id) ?? null, findMany: async () => users },
    ground: { findMany: async () => [{ id: 'g1', label: 'App release', status: 'ACTIVE', initiatorId: 'u-lead', initiator: { id: 'u-lead', firstName: 'Kevin', lastName: 'Mutua', email: 'kevin@kodi.test' }, participants: users.map((u) => ({ id: `pp-${u.id}`, userId: u.id, leftAt: null, user: u, email: u.email })) }], findFirst: async () => null },
    person: { findFirst: async () => null, findMany: async () => users.map((u) => ({ id: `p-${u.id}`, linkedUserId: u.id, externalId: u.id, displayName: `${u.firstName} ${u.lastName}`, email: u.email, phone: null, active: true })) },
    organization: { findUnique: async () => ({ id: ORG, name: 'Kodi Labs', timezone: 'Africa/Nairobi', peersSeeEachOther: true }) },
    persistentJob: {
      findMany: async ({ where }: any) => jobs.filter((j) => !where?.state || j.state === where.state),
      findUnique: async ({ where }: any) => row(where.id) ?? null,
      create: async ({ data }: any) => { const j = { id: `j${jobs.length + 1}`, createdAt: new Date(NOW.getTime() + jobs.length), ...data }; jobs.push(j); return j; },
      update: async ({ where, data }: any) => Object.assign(row(where.id), data),
    },
  };
  const reply: { is: any } = { is: { does: 'yes' } };
  const engine = {
    extract: async (_p: string, h: any[], schema: any) => {
      const content = String(h[0].content);
      if (schema.name === 'what_they_do') return reply.is;
      const theirs = content.split('Their message: ')[1] ?? '';
      const who = PEOPLE.find(([, first]) => theirs.includes(first))![1];
      return { to: Number(new RegExp(`^(\\d+)\\. ${who} `, 'm').exec(content)?.[1]), words: theirs, lines: [], share: false };
    },
  };
  const doors = {
    prisma, engine, prompts: { getActive: async () => null },
    send: { prisma, whatsapp: { isEnabled: async () => false }, email: { sendTheMessageByEmail: async (to: string, _s: string, text: string) => { sent.push({ to, text }); return 'sent'; } }, frontendUrl: '' },
  } as unknown as TheCarryDoors;
  const hear = (message: string, oneOfSeveral = false) => hearACarry(doors, { organizationId: ORG, userId: 'u-juma', message, now: NOW, oneOfSeveral });
  return { prisma, jobs, sent, reply, hear };
}

const LAUNCH_PACK = `Faith should put the launch pack together for Mercy. ${'It has to hold the price list and the one page summary. '.repeat(40)}It must be in Mercy's hands before Monday.`;
const threeAsked = async () => {
  const k = kodi();
  const said = await Promise.all(['Ask Mercy to redo the brochure for schools.', 'Aisha should agree the tablet dates.', LAUNCH_PACK.replace('for Mercy', 'whole').replace("Mercy's", 'our')].map((m) => k.hear(m, true)));
  return { ...k, said };
};

describe('every instruction in a long message is kept, whole', () => {
  it('the reading is given the message to its last word, however long it is', () => {
    const message = `${'I am still driving. '.repeat(400)}The launch pack must reach Mercy by Monday.`;
    expect(whatTheModelReads({ message, channel: 'whatsapp', open: [] } as any, [])).toContain(message);
  });

  it('every separate thing asked is kept, past the fifth, and none is shortened', () => {
    const asks = Array.from({ length: 14 }, (_, i) => `${i + 1}. ${'the reason for it, '.repeat(50)}by Friday`);
    expect(whatTheModelSaid({ kind: 'wants', asks })?.asks).toEqual(asks);
  });

  it('several messages said back in one reply all wait, and one yes sends every one of them whole', async () => {
    const k = await threeAsked();
    expect(k.said.every((s) => /Shall I send it\?$/.test(String(s)))).toBe(true);
    expect(await theCarriesWaiting(k.prisma, ORG, 'u-juma')).toHaveLength(3);
    await k.hear('Yes');
    expect(k.sent.map((m) => m.to).sort()).toEqual(['aisha@kodi.test', 'faith@kodi.test', 'mercy@kodi.test']);
    expect(k.sent.find((m) => m.to === 'faith@kodi.test')!.text).toContain('It must be in our hands before Monday.');
    expect(await theCarriesWaiting(k.prisma, ORG, 'u-juma')).toHaveLength(0);
  });

  it('a yes to one of them sends that one, and asks again about the others', async () => {
    const k = await threeAsked();
    const waiting = await theCarriesWaiting(k.prisma, ORG, 'u-juma');
    k.reply.is = { does: 'yes', which: [waiting.findIndex((j) => j.details.toFirst === 'Mercy') + 1] };
    const said = await k.hear("Yes to Mercy's.");
    expect(k.sent.map((m) => m.to)).toEqual(['mercy@kodi.test']);
    const still = await theCarriesWaiting(k.prisma, ORG, 'u-juma');
    expect(still.map((j) => j.details.toFirst).sort()).toEqual(['Aisha', 'Faith']);
    for (const j of still) expect(said).toContain(j.details.question);
  });

  it('a no lets all of them go and sends nothing', async () => {
    const k = await threeAsked();
    k.reply.is = { does: 'no' };
    expect(await k.hear('No')).toMatch(/^All right\. I have not sent those messages to .*Mercy/);
    expect(k.sent).toEqual([]);
    expect(await theCarriesWaiting(k.prisma, ORG, 'u-juma')).toEqual([]);
  });

  it('what they were asked is numbered only when there are several', () => {
    expect(whatTheyWereAsked([{ details: { question: 'Shall I?' } }])).toBe('Shall I?');
    expect(whatTheyWereAsked([{ details: { question: 'A?' } }, { details: { question: 'B?' } }])).toBe('1. A?\n2. B?');
  });
});

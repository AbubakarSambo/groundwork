import { theWelcomeHereGoesToTheirNumber, whatTheyHoldHere } from './the-lead-adds-a-whatsapp-number';

/*
 * THE LEAD AND THE KEEPER OF A LIST ARE WELCOMED ON WHATSAPP, SAYING WHAT THEY HOLD (the 19 December demo run, F4.D2, F4.D3). The lead, named
 * to run two check-ins, got nothing on WhatsApp before she wrote, because anybody with a row on a check-in was left to that check-in's
 * invitation, and a lead gets none. The stock keeper's welcome went before she was given the stock list and never said it was hers. Read as
 * each of them reads the message that reaches their phone.
 */
function anOffice(o: { rows?: any[]; suites?: any[]; grounds?: any[]; sentBefore?: boolean } = {}) {
  const sent: { phone: string; text: string; ctx: any }[] = [];
  const users: Record<string, any> = { 'u-fatima': { id: 'u-fatima', firstName: 'Fatima', email: 'fatima@office.test' }, 'u-comfort': { id: 'u-comfort', firstName: 'Comfort', email: 'comfort@office.test' }, 'u-patience': { id: 'u-patience', firstName: 'Patience' } };
  const prisma: any = {
    organization: { findMany: jest.fn(async () => [{ id: 'org-1' }]), findUnique: jest.fn(async () => ({ name: 'Halden' })) },
    groundParticipant: { findFirst: jest.fn(async ({ where }: any) => (o.rows ?? []).find((r) => r.email === where.OR[0].email && (!where.partyType || r.partyType !== where.partyType.not)) ?? null) },
    whatsAppSend: { findFirst: jest.fn(async () => (o.sentBefore ? { id: 's-1' } : null)) },
    user: {
      findFirst: jest.fn(async ({ where }: any) => Object.values(users).find((u) => u.email === where.email) ?? null),
      findUnique: jest.fn(async ({ where }: any) => users[where.id] ?? null),
    },
    ground: { findMany: jest.fn(async ({ where }: any) => (o.grounds ?? []).filter((g) => g.initiatorId === where.initiatorId)) },
    organizationSuite: { findMany: jest.fn(async () => o.suites ?? []) },
  };
  const send = { isEnabled: async () => true, sendFor: jest.fn(async (_org: string, phone: string, text: string, ctx: any) => { sent.push({ phone, text, ctx }); return { sent: true }; }) };
  return { prisma, send, sent };
}

describe('the lead and the keeper are welcomed on WhatsApp, saying what they hold', () => {
  it('the lead of two check-ins is welcomed, though she has a row on each, and reads which check-ins she runs', async () => {
    const o = anOffice({
      rows: [{ email: 'fatima@office.test', partyType: 'INITIATOR' }],
      grounds: [{ initiatorId: 'u-fatima', label: 'Federal requests' }, { initiatorId: 'u-fatima', label: 'National Assembly' }],
    });
    expect(await theWelcomeHereGoesToTheirNumber(o.prisma, o.send, { organizationId: 'org-1', email: 'fatima@office.test', phone: '+2347000000111', by: 'u-patience' })).toBe(true);
    expect(o.sent.map((s) => s.text)).toEqual(['Hi Fatima. Patience has invited you to Halden. You run the "Federal requests" and "National Assembly" check-ins, so I will tell you what the people in them send, and ask you when something needs you. If you already have papers for them, such as letters, applications or lists, send them to me and I will keep each one with its check-in. You can answer here with a message, a photo, a voice note or a document, and you can forward me a letter or a message too.']);
    expect(o.sent[0].ctx.kind).toBe('welcome');
  });

  it('somebody who answers a check-in is still left to its own invitation, and a second welcome never goes', async () => {
    const answering = anOffice({ rows: [{ email: 'fatima@office.test', partyType: 'PARTICIPANT' }] });
    expect(await theWelcomeHereGoesToTheirNumber(answering.prisma, answering.send, { organizationId: 'org-1', email: 'fatima@office.test', phone: '+2347000000111', by: 'u-patience' })).toBe(false);
    const again = anOffice({ sentBefore: true });
    expect(await theWelcomeHereGoesToTheirNumber(again.prisma, again.send, { organizationId: 'org-1', email: 'fatima@office.test', phone: '+2347000000111', by: 'u-patience' })).toBe(false);
    expect([...answering.sent, ...again.sent]).toEqual([]);
  });

  /* The 20 December demo run, F4.D2: Hajiya Fatima, handed both check-ins, was sent two welcomes 70 milliseconds apart. The sender writes a welcome
     on the template down as "welcome:template", and "went before" looked only for "welcome", so it never found the first. Read with a send log
     kept as the real sender keeps it. */
  it('a welcome written down as sent on the template stops a second one to the same number', async () => {
    const o = anOffice({ rows: [{ email: 'fatima@office.test', partyType: 'INITIATOR' }], grounds: [{ initiatorId: 'u-fatima', label: 'Federal requests' }, { initiatorId: 'u-fatima', label: 'National Assembly' }] });
    const log: { phone: string; kind: string }[] = [];
    o.send.sendFor = jest.fn(async (_org: string, phone: string, text: string, ctx: any) => { o.sent.push({ phone, text, ctx }); log.push({ phone, kind: `${ctx.kind}:template` }); return { sent: true }; });
    const startsWith = (k: any, v: string) => (typeof k === 'string' ? v === k : v.startsWith(k.startsWith));
    o.prisma.whatsAppSend.findFirst = jest.fn(async ({ where }: any) => log.find((r) => where.phone.in.includes(r.phone) && startsWith(where.kind, r.kind)) ?? null);
    const welcome = () => theWelcomeHereGoesToTheirNumber(o.prisma, o.send, { organizationId: 'org-1', email: 'fatima@office.test', phone: '+2347000000311', by: 'u-patience' });
    expect(await welcome()).toBe(true);
    expect(await welcome()).toBe(false);
    expect(o.sent.map((s) => s.text)).toEqual(['Hi Fatima. Patience has invited you to Halden. You run the "Federal requests" and "National Assembly" check-ins, so I will tell you what the people in them send, and ask you when something needs you. If you already have papers for them, such as letters, applications or lists, send them to me and I will keep each one with its check-in. You can answer here with a message, a photo, a voice note or a document, and you can forward me a letter or a message too.']);
  });

  it('the keeper handed the stock list after her welcome is sent the words her email opens with, and how to answer here', async () => {
    const o = anOffice({ sentBefore: true, suites: [{ suite: 'stock', answers: { keeper: 'u-comfort' } }, { suite: 'equipment', answers: { keeper: 'u-patience' } }] });
    expect(await whatTheyHoldHere(o.prisma, 'org-1', 'u-comfort')).toEqual({ leads: [], keeps: ['the stock list'] });
    expect(await theWelcomeHereGoesToTheirNumber(o.prisma, o.send, { organizationId: 'org-1', email: 'comfort@office.test', phone: '+2347000000313', by: 'u-patience', list: { duty: 'the stock list', asked: 'What should I record for each item?' } })).toBe(true);
    expect(o.sent.map((s) => s.text)).toEqual(['Hi Comfort. Patience has asked you to keep the stock list at Halden. What should I record for each item? You can answer here with a message, a photo, a voice note or a document, and you can forward me a letter or a message too.']);
  });

  /* The 21 December demo run, F4.D3: Comfort, invited to keep the stock list, was sent the welcome to the office and then the stock list's welcome,
     one after the other. Given the list as she is invited, nothing went before, so the list's welcome is her one welcome and says both. */
  it('the keeper given the stock list as she is invited gets one welcome, saying both', async () => {
    const o = anOffice({ suites: [{ suite: 'stock', answers: { keeper: 'u-comfort' } }] });
    expect(await theWelcomeHereGoesToTheirNumber(o.prisma, o.send, { organizationId: 'org-1', email: 'comfort@office.test', phone: '+2347000000313', by: 'u-patience', list: { duty: 'the stock list', asked: 'What should I record for each item?' } })).toBe(true);
    expect(o.sent.map((s) => s.text)).toEqual(['Hi Comfort. Patience has invited you to Halden and asked you to keep the stock list there. What should I record for each item? You can answer here with a message, a photo, a voice note or a document, and you can forward me a letter or a message too.']);
  });

  /* The 21 December demo run, F3.3: Comfort, asked in her welcome for her stock list, said "Hi" two minutes later and was told only that no
     check-in was waiting. The welcome is kept as what Ask said to her, so her next words are read against it. */
  it('what the welcome asked is kept as what Ask said to her, hers alone', async () => {
    const o = anOffice({ sentBefore: true, suites: [{ suite: 'stock', answers: { keeper: 'u-comfort' } }] });
    const turns: any[] = [];
    o.prisma.person = { findFirst: jest.fn(async ({ where }: any) => (where.OR.some((w: any) => w.linkedUserId === 'u-comfort') ? { externalId: 'x-comfort' } : null)) };
    o.prisma.assistantTurn = { create: jest.fn(async ({ data }: any) => { turns.push(data); return data; }) };
    await theWelcomeHereGoesToTheirNumber(o.prisma, o.send, { organizationId: 'org-1', email: 'comfort@office.test', phone: '+2347000000313', by: 'u-patience', list: { duty: 'the stock list', asked: 'Please send me your current stock list.' } });
    expect(turns).toEqual([expect.objectContaining({ organizationId: 'org-1', personExternalId: 'x-comfort', role: 'assistant', content: o.sent[0].text })]);
    expect(turns[0].content).toContain('Please send me your current stock list.');
  });

  it('a welcome that did not go is not kept as said', async () => {
    const o = anOffice({ rows: [{ email: 'fatima@office.test', partyType: 'INITIATOR' }] });
    const turns: any[] = [];
    o.prisma.person = { findFirst: jest.fn(async () => ({ externalId: 'x-fatima' })) };
    o.prisma.assistantTurn = { create: jest.fn(async ({ data }: any) => { turns.push(data); return data; }) };
    o.send.sendFor = jest.fn(async () => ({ sent: false, error: 'Meta refused it' })) as any;
    expect(await theWelcomeHereGoesToTheirNumber(o.prisma, o.send, { organizationId: 'org-1', email: 'fatima@office.test', phone: '+2347000000111', by: 'u-patience' })).toBe(false);
    expect(turns).toEqual([]);
  });
});

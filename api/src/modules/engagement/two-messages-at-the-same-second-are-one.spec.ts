import { EmailService } from '../email/email.service';
import { WhatsAppService } from '../whatsapp/whatsapp.service';
import { NOT_TODAY } from '../whatsapp/a-message-outside-the-window';
import { THEY_HAD_ONE_TODAY, inTheirTurn, whatBecomesOfIt } from './one-routine-message-a-day';

/**
 * TWO MESSAGES AT THE SAME SECOND ARE STILL ONE (the Busara sweep: Neema, 20 October 08:30, "who has gone quiet" and "who has not started";
 * Rafiki, 25 December 04:00, a stalled check-in and the weekly letter). Both asked "has this person had one today" before either was written
 * down. Read through the two real doors, over one record whose writes take a moment, as a database's do.
 */
const later = (ms = 5) => new Promise((r) => setTimeout(r, ms));
const today = () => new Date();

function world(opts: { checkIns?: any[] } = {}) {
  const notifications: any[] = [];
  const sends: any[] = [];
  const held: any[] = [];
  const claims = new Map<string, Date>();
  const neema = { email: 'neema@x.test', phone: '+254700000001', organizationId: 'o1', externalId: 'neema', timezone: null };
  const same = (a: string, c: any) => (typeof c === 'string' ? a === c : c?.in ? c.in.includes(a) : c?.equals ? a === String(c.equals).toLowerCase() : false);
  const prisma: any = {
    outboxClaim: {
      createMany: jest.fn(async ({ data }: any) => { await later(1); let count = 0; for (const d of data) if (!claims.has(d.key)) { claims.set(d.key, d.createdAt ?? new Date()); count += 1; } return { count }; }),
      deleteMany: jest.fn(async ({ where }: any) => {
        let count = 0;
        for (const key of where.key?.in ?? [where.key]) {
          const at = claims.get(key);
          if (!at || (where.OR && !where.OR.some((o: any) => (o.createdAt.lt && at < o.createdAt.lt) || (o.createdAt.gt && at > o.createdAt.gt)))) continue;
          claims.delete(key); count += 1;
        }
        return { count };
      }),
      findUnique: jest.fn(async () => null),
    },
    notification: {
      create: jest.fn(async ({ data }: any) => { await later(); notifications.push({ ...data, createdAt: new Date() }); return data; }),
      findMany: jest.fn(async ({ where }: any) => { await later(); return notifications.filter((n) => n.channel === 'email' && n.outcome === where.outcome && where.toAddress.in.includes(n.toAddress) && where.sender.in.includes(n.sender)); }),
    },
    whatsAppSend: {
      findMany: jest.fn(async ({ where }: any) => { await later(); return sends.filter((s) => where.phone.in.includes(s.phone) && s.sentAt); }),
      findFirst: jest.fn(async () => null),
      create: jest.fn(async ({ data }: any) => { await later(); sends.push(data); return data; }),
    },
    whatsAppConnection: { findUnique: jest.fn(async () => null) },
    whatsAppInboundMessage: { findFirst: jest.fn(async () => ({ handledAt: new Date(), messageId: 'x' })) },
    person: {
      findMany: jest.fn(async ({ where }: any) => ([neema].filter((p) => where.OR.some((c: any) => (c.email ? same(p.email, c.email) : same(p.phone, c.phone)))))),
      findFirst: jest.fn(async () => ({ ...neema, whatsappStoppedAt: null, whatsappLastInboundAt: new Date() })),
    },
    user: { findUnique: jest.fn(async () => null), findFirst: jest.fn(async () => null), findMany: jest.fn(async () => []) },
    checkIn: {
      findFirst: jest.fn(async ({ where }: any) => (opts.checkIns ?? []).find((c) => c.openedAnnouncedAt === null
        && (!where.availableFrom.gt || c.availableFrom > where.availableFrom.gt) && (!where.availableFrom.gte || c.availableFrom >= where.availableFrom.gte) && c.availableFrom < where.availableFrom.lt) ?? null),
    },
    emailPreference: { findMany: jest.fn(async () => []), findUnique: jest.fn(async () => null) },
    emailDelivery: { findFirst: jest.fn(async () => null) },
    groundParticipant: { findUnique: jest.fn(async () => null) },
    scheduledEmail: { create: jest.fn(async ({ data }: any) => { held.push(data); return data; }), findFirst: jest.fn(async () => null), findMany: jest.fn(async () => []), updateMany: jest.fn(async () => ({ count: 1 })) },
  };
  const email: any = new EmailService({ get: () => undefined } as any, {} as any, prisma);
  const refused = new Set<string>();
  email.deliverNow = jest.fn(async (o: any, _c: any, sender: string) => {
    await later(15);
    if (refused.has(sender)) { refused.delete(sender); throw new Error('refused'); }
    await email.writeItDown(o, sender, 'sent', null);
    return 'sent';
  });
  email.holdForTheMorning = jest.fn(async () => false);
  const wa: any = new WhatsAppService({ get: () => undefined } as any, prisma);
  Object.assign(wa, {
    heldFor: jest.fn(async () => null), heldForTheNight: jest.fn(async () => null), isEnabled: jest.fn(async () => true), ours: jest.fn(async () => ({ phoneNumberId: '1', accessToken: 't' })),
    withWhatWasHeldForTheNight: jest.fn(async (_o: any, _t: any, text: string) => ({ text, putBack: async () => undefined })), namedForSomebodyInTwoOrganisations: jest.fn(async (_o: any, _t: any, text: string) => text), counted: jest.fn(async (_o: any, r: any) => r),
    post: jest.fn(async () => { await later(15); return { sent: true, status: 200 }; }),
  });
  const mail = (sender: string) => email.sendEmail({ to: 'neema@x.test', subject: sender, html: '<p>Hello</p>' }, undefined, sender);
  const text = (kind: string) => wa.sendFor('o1', '+254700000001', kind, { kind });
  const went = () => [...notifications.filter((n) => n.channel === 'email' && n.outcome === 'sent').map((n) => n.sender), ...sends.filter((s) => s.sentAt).map((s) => s.kind)];
  return { mail, text, went, notifications, held, claims, refused, prisma, wa, email };
}

describe('two at the same second', () => {
  it('two routine emails: one goes, and the other is written down as held back', async () => {
    const w = world();
    await Promise.all([w.mail('sendWhoHasGoneQuiet'), w.mail('sendWhoHasNotStarted')]);
    expect(w.went()).toHaveLength(1);
    await later(20); /* that line is written down without being waited for */
    expect(w.notifications.find((n) => n.outcome === 'suppressed')?.because).toBe(THEY_HAD_ONE_TODAY);
  });

  it('two digests: one goes, and the other is kept for tomorrow, not dropped', async () => {
    const w = world();
    await Promise.all([w.mail('sendStalledNotification'), w.mail('sendTheLeadsWeeklyLetter')]);
    expect(w.went()).toHaveLength(1);
    expect(w.held).toHaveLength(1);
  });

  it('one by email and one on WhatsApp are the same person\'s', async () => {
    const w = world();
    await Promise.all([w.mail('sendWhoHasGoneQuiet'), w.text('overdue')]);
    expect(w.went()).toHaveLength(1);
  });

  it('two on WhatsApp: the second is told not today', async () => {
    const w = world();
    const said = await Promise.all([w.text('overdue'), w.text('team-almost-in')]);
    expect(w.went()).toHaveLength(1);
    expect(said.filter((s: any) => s.error === NOT_TODAY)).toHaveLength(1);
  });
});

describe('the day is given back', () => {
  it('when the first is refused by the mail service, the other goes', async () => {
    const w = world();
    w.refused.add('sendWhoHasGoneQuiet');
    const [first] = await Promise.allSettled([w.mail('sendWhoHasGoneQuiet'), w.mail('sendWhoHasNotStarted')]);
    expect(first.status).toBe('rejected');
    expect(w.went()).toEqual(['sendWhoHasNotStarted']);
  });

  it('when the first is held for the night, and nothing is left behind afterwards', async () => {
    const w = world();
    w.email.holdForTheMorning.mockImplementationOnce(async () => { await later(); return true; });
    await Promise.all([w.mail('sendWhoHasGoneQuiet'), w.mail('sendWhoHasNotStarted')]);
    expect(w.went()).toHaveLength(1);
    expect([...w.claims.keys()].filter((k) => k.startsWith('the-days-turn|'))).toEqual([]);
  });

  it('when a server stopped in the middle of a send, after two minutes', async () => {
    const w = world();
    w.claims.set('the-days-turn|neema@x.test', new Date(Date.now() - 3 * 60_000));
    await w.mail('sendWhoHasGoneQuiet');
    expect(w.went()).toEqual(['sendWhoHasGoneQuiet']);
  });
});

describe('what never waits', () => {
  it('a message WhatsApp could not take goes by email inside its own turn', async () => {
    const w = world();
    const started = Date.now();
    await inTheirTurn(w.prisma, 'overdue', { phone: '+254700000001' }, () => w.mail('sendTheRoutineMessageByEmail'));
    expect(w.went()).toEqual(['sendTheRoutineMessageByEmail']);
    expect(Date.now() - started).toBeLessThan(2000);
  });

  it('an approval, a reply and a sign-in link go while something else is on its way', async () => {
    const w = world();
    w.claims.set('the-days-turn|neema@x.test', new Date());
    w.claims.set('the-days-turn|254700000001', new Date());
    await Promise.all([w.text('request-waiting'), w.mail('sendMagicLinkEmail'), w.mail('sendTheAssistantsReply')]);
    expect(w.went().sort()).toEqual(['request-waiting', 'sendMagicLinkEmail', 'sendTheAssistantsReply']);
  });
});

describe('a check-in opening and the close of the last one, in the same minute (Amani, 9 November 05:00)', () => {
  const session = () => ({ availableFrom: new Date(Math.max(Date.now() - 1000, new Date(today().toISOString().slice(0, 10)).getTime())), openedAnnouncedAt: null });

  it('an opening due now and not told yet is the day\'s message, so the close waits', async () => {
    const w = world({ checkIns: [session()] });
    expect(await whatBecomesOfIt(w.prisma, 'round-closed', { phone: '+254700000001' })).toBe('had one');
    expect(await whatBecomesOfIt(w.prisma, 'checkin-open', { phone: '+254700000001' })).toBe('goes');
  });

  it('whichever is asked first, only the opening goes', async () => {
    const w = world({ checkIns: [session()] });
    await Promise.all([w.text('round-closed'), w.text('checkin-open')]);
    expect(w.went()).toEqual(['checkin-open']);
  });
});

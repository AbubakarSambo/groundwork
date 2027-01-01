import { anEmailAsRead } from './an-email-as-it-is-read-for-specs';
import {
  sendTheNewYearMessages, theFirstWorkingDayOfJanuary, THE_FIRST_WORKING_DAY, theOffersKey, theWelcomeBacksKey, NEW_YEAR_KIND, NEW_YEAR_SENDER,
} from './the-new-year';
import { ROUTINE_EMAILS, aRoutineWhatsApp } from './one-routine-message-a-day';
import { KEY } from './a-message-sent-once';
import { NOT_TODAY, OUTSIDE_THE_WINDOW } from '../whatsapp/a-message-outside-the-window';
import { ALREADY_GO_BY_EMAIL } from '../whatsapp/by-email-instead';

/**
 * THE YEAR-END OFFER IN DECEMBER AND THE WELCOME BACK ON 5 JANUARY, AS EACH READER IS SENT THEM (Hafsah's year-end plan, 11 December 2026,
 * Y.3, Y.4 and Y.5). Made-up people at a made-up organisation, Halden. What is checked is what each person reads, word for word, and who
 * reads nothing: each message goes once, only to leads and admins of an organisation that is not paused, and never on top of the day's
 * routine message, which it waits behind until the next day.
 */

/* Monday 14 December 2026, a quarter past nine in Lagos: the morning job's hour. */
const MON_14_DEC = new Date('2026-12-14T08:15:00Z');
const TUE_15_DEC = new Date('2026-12-15T08:15:00Z');
const FRI_25_DEC = new Date('2026-12-25T08:15:00Z');
const SAT_19_DEC = new Date('2026-12-19T08:15:00Z');
const TUE_5_JAN = new Date('2027-01-05T08:15:00Z');

type AUser = { id: string; organizationId: string; email: string; firstName: string; lastName?: string; phoneNumber?: string | null; role: string; groundsInitiated?: any[]; createdAt?: Date };

const AMINA: AUser = { id: 'u-amina', organizationId: 'org-h', email: 'amina@halden.test', firstName: 'Amina', lastName: 'Otieno', role: 'MEMBER', groundsInitiated: [{ id: 'g-sales', label: 'Sales team', createdAt: new Date('2026-09-01'), startsAt: null, organizationId: 'org-h' }] };
const BARAKA: AUser = { id: 'u-baraka', organizationId: 'org-h', email: 'baraka@halden.test', firstName: 'Baraka', lastName: 'Mrisho', role: 'ADMIN', groundsInitiated: [] };
const CHIKU: AUser = { id: 'u-chiku', organizationId: 'org-h', email: 'chiku@halden.test', firstName: 'Chiku', role: 'MEMBER', groundsInitiated: [] };
const DEJI: AUser = { id: 'u-deji', organizationId: 'org-p', email: 'deji@paused.test', firstName: 'Deji', role: 'ADMIN', groundsInitiated: [{ id: 'g-p', label: 'Ops', createdAt: new Date('2026-09-01'), startsAt: null, organizationId: 'org-p' }] };

/** One answer in each check-in this year, before the break. */
const A_YEARS_ANSWER = [AMINA.id, DEJI.id].map((lead) => ({ lead, participantId: 'p1', said: [new Date('2026-10-05T09:00:00Z')], ground: { id: 'g-sales', label: 'Sales team' } }));

function aWorld(o: { users?: AUser[]; routineToday?: string[]; whatsappOn?: boolean; whatsapp?: (to: string) => any; checkIns?: any[]; phones?: Record<string, string> } = {}) {
  const users = o.users ?? [AMINA, BARAKA, CHIKU, DEJI];
  const settings = new Map<string, any>();
  const emails: { to: string; subject: string; words: string; links: { words: string; url: string }[]; replyTo?: string }[] = [];
  const whatsapps: { to: string; text: string; kind: string }[] = [];
  let routineToday = new Set(o.routineToday ?? []);
  const prisma: any = {
    user: {
      findMany: jest.fn(async ({ where }: any = {}) => {
        if (where?.OR) {
          const emails = where.OR.map((x: any) => x.email?.equals?.toLowerCase()).filter(Boolean);
          return users.filter((u) => emails.includes(u.email)).map((u) => ({ email: u.email, phoneNumber: u.phoneNumber ?? null }));
        }
        if (where?.phoneNumber) return [];
        return users.map((u) => ({ ...u, phoneNumber: u.phoneNumber ?? null, organization: { name: u.organizationId === 'org-h' ? 'Halden' : 'Paused' } }));
      }),
      findUnique: jest.fn(async ({ where }: any) => users.find((u) => u.id === where.id) ?? null),
    },
    organization: {
      findUnique: jest.fn(async ({ where }: any) => ({
        id: where.id, slug: where.id === 'org-h' ? 'halden' : 'paused', timeZone: 'Africa/Lagos',
        subscriptionStatus: where.id === 'org-p' ? 'paused' : null, subscriptionPlan: null, careFeeStatus: 'NONE',
        whatsappAddOnOn: !!o.whatsappOn, whatsappFreeUntil: null,
      })),
    },
    person: {
      findFirst: jest.fn(async ({ where }: any) => (o.phones?.[where.linkedUserId] ? { phone: o.phones[where.linkedUserId] } : null)),
      findMany: jest.fn(async () => []),
    },
    platformSetting: {
      findUnique: jest.fn(async ({ where }: any) => (settings.has(where.key) ? { key: where.key, value: settings.get(where.key) } : null)),
      create: jest.fn(async ({ data }: any) => { if (settings.has(data.key)) throw new Error('exists'); settings.set(data.key, data.value); return data; }),
      update: jest.fn(async ({ where, data }: any) => { settings.set(where.key, data.value); return data; }),
    },
    notification: { findMany: jest.fn(async ({ where }: any) => [...routineToday].filter((to) => where.toAddress.in.includes(to)).map(() => ({ sender: 'sendTheLeadsDailyNudge' }))), findFirst: jest.fn(async () => null) },
    whatsAppSend: { findMany: jest.fn(async () => []) },
    scheduledEmail: { findFirst: jest.fn(async () => null) },
    /* A check-in counts as answered over the break by what was said in it, as the record holds its turns: `said`, each a person's message. */
    checkIn: { findMany: jest.fn(async ({ where }: any) => (o.checkIns ?? A_YEARS_ANSWER).filter((c) => (where.ground.initiatorId ? c.lead === where.ground.initiatorId : true))
      .filter((c) => { const r = where.turns?.some?.createdAt; return !!r && where.turns.some.role === 'PERSON' && (c.said ?? [new Date('2026-12-28T09:00:00Z')]).some((d: Date) => d >= r.gte && d <= r.lte); })) },
  };
  const deps = {
    prisma,
    email: { sendTheNewYearMessage: jest.fn(async (to: string, mail: { subject: string; html: string }, replyTo?: string) => { const { subject, words, links } = anEmailAsRead(mail); emails.push({ to, subject, words, links, replyTo }); return 'sent' as const; }) },
    whatsapp: {
      isEnabled: async () => true,
      hasSaidStop: async () => false,
      sendFor: jest.fn(async (_org: string, to: string, text: string, ctx: any) => { const r = o.whatsapp?.(to) ?? { sent: true }; if (r.sent) whatsapps.push({ to, text, kind: ctx.kind }); return r; }),
    },
  };
  return { deps, emails, whatsapps, settings, prisma, nothingRoutineToday: () => { routineToday = new Set(); } };
}

const THE_OFFER_TO_AMINA = [
  'Hello Amina. As you close the year, I can write your year-end report from what your team at Halden said in their check-ins this year. Reply "year-end report" and I will send it to you as a Word, PDF or PowerPoint file.',
  'I can also set up the new year for you. Reply with your three priorities for the first quarter, or send me your 2027 plan, and I will set up check-ins that start on Monday 4 January.',
].join('\n\n');

/** The same offer as its email (changed 30 December 2026, every email looks right): the report with a button for each kind of file, then the priorities. */
function theOfferByEmail(e: { subject: string; words: string; links: { words: string; url: string }[] }) {
  expect(e.subject).toBe('Your team’s 2026 at Halden, in one report');
  expect(e.words).toContain('Made from what they told me in their check-ins. Which one shall I send?');
  expect(e.links.map((l) => l.words)).toEqual(['Word', 'PDF', 'PowerPoint']);
  for (const l of e.links) expect(decodeURIComponent(l.url)).toMatch(new RegExp(`^mailto:[^?]*\\+halden@[^?]*\\?subject=Year-end report&body=Year-end report, as a ${l.words} file please\\.$`));
  expect(e.words).toMatch(/Reply with your three priorities\. Check-ins on them will start on Monday 4 January\./);
}

describe('The year-end offer, as each reader is sent it in December', () => {
  it('the first working day of January 2027 is Monday 4 January: the 1st is New Year\'s Day and the 2nd and 3rd are a weekend', () => {
    expect(theFirstWorkingDayOfJanuary(2027)).toBe('2027-01-04');
    expect(THE_FIRST_WORKING_DAY).toBe('2027-01-04');
  });

  it('Amina, who runs a check-in, reads the offer by email, with the assistant\'s address to reply to', async () => {
    const w = aWorld();
    await sendTheNewYearMessages(w.deps as any, MON_14_DEC);
    const hers = w.emails.filter((e) => e.to === AMINA.email);
    expect(hers).toHaveLength(1);
    theOfferByEmail(hers[0]);
    expect(hers[0].words.startsWith('Hello Amina\n')).toBe(true);
    expect(hers[0].replyTo).toMatch(/\+halden@/);
    for (const line of hers[0].words.split('\n')) expect(line).not.toMatch(/account|:\s|privacy/i);
  });

  it('it goes to leads and admins only: Baraka the admin reads it, Chiku who runs nothing reads nothing, and nobody in a paused organisation is sent it', async () => {
    const w = aWorld();
    await sendTheNewYearMessages(w.deps as any, MON_14_DEC);
    expect(w.emails.map((e) => e.to).sort()).toEqual([AMINA.email, BARAKA.email]);
    expect(w.emails.find((e) => e.to === BARAKA.email)?.words.startsWith('Hello Baraka\n')).toBe(true);
  });

  it('it goes once: the next morning, and the one after, nobody is sent it again', async () => {
    const w = aWorld();
    await sendTheNewYearMessages(w.deps as any, MON_14_DEC);
    await sendTheNewYearMessages(w.deps as any, TUE_15_DEC);
    await sendTheNewYearMessages(w.deps as any, new Date('2026-12-16T08:15:00Z'));
    expect(w.emails).toHaveLength(2);
    expect(w.settings.has(KEY(theOffersKey(AMINA.id)))).toBe(true);
  });

  it('never on top of the day\'s routine message: when Amina\'s morning summary went, the offer waits, and goes the next working day', async () => {
    const w = aWorld({ routineToday: [AMINA.email] });
    await sendTheNewYearMessages(w.deps as any, MON_14_DEC);
    expect(w.emails.map((e) => e.to)).toEqual([BARAKA.email]);
    expect(w.settings.has(KEY(theOffersKey(AMINA.id)))).toBe(false);
    w.nothingRoutineToday();
    await sendTheNewYearMessages(w.deps as any, TUE_15_DEC);
    expect(w.emails.map((e) => e.to)).toEqual([BARAKA.email, AMINA.email]);
  });

  it('on a weekend, on Christmas Day, and outside December, nothing goes', async () => {
    const w = aWorld();
    await sendTheNewYearMessages(w.deps as any, SAT_19_DEC);
    await sendTheNewYearMessages(w.deps as any, FRI_25_DEC);
    await sendTheNewYearMessages(w.deps as any, new Date('2026-11-30T08:15:00Z'));
    expect(w.emails).toEqual([]);
  });

  /* Hafsah, 11 December 2026: "both is fine". It was one door; now WhatsApp and email both carry it, as one message that counts once. */
  it('with a WhatsApp number, it goes on WhatsApp and by email as well, the email marked as the same message', async () => {
    const w = aWorld({ users: [AMINA], whatsappOn: true, phones: { [AMINA.id]: '+254700000001' } });
    await sendTheNewYearMessages(w.deps as any, MON_14_DEC);
    expect(w.whatsapps).toEqual([{ to: '+254700000001', text: THE_OFFER_TO_AMINA, kind: NEW_YEAR_KIND }]);
    expect(w.emails).toHaveLength(1);
    theOfferByEmail(w.emails[0]);
    expect((w.deps as any).email.sendTheNewYearMessage.mock.calls[0][3]).toBe(true);
    await sendTheNewYearMessages(w.deps as any, new Date(MON_14_DEC.getTime() + 86_400_000));
    expect(w.whatsapps).toHaveLength(1);
    expect(w.emails).toHaveLength(1);
  });

  it('when WhatsApp says she has had her one today, it waits, and nothing goes by email in its place', async () => {
    const w = aWorld({ users: [AMINA], whatsappOn: true, phones: { [AMINA.id]: '+254700000001' }, whatsapp: () => ({ sent: false, error: NOT_TODAY }) });
    await sendTheNewYearMessages(w.deps as any, MON_14_DEC);
    expect(w.emails).toEqual([]);
    expect(w.settings.has(KEY(theOffersKey(AMINA.id)))).toBe(false);
  });

  it('when WhatsApp cannot write to her outside the 24 hours, the same offer goes by email instead, once', async () => {
    const w = aWorld({ users: [AMINA], whatsappOn: true, phones: { [AMINA.id]: '+254700000001' }, whatsapp: () => ({ sent: false, error: OUTSIDE_THE_WINDOW }) });
    await sendTheNewYearMessages(w.deps as any, MON_14_DEC);
    expect(w.emails).toHaveLength(1);
    theOfferByEmail(w.emails[0]);
  });

  it('it is the day\'s routine message on either door, so nothing routine goes on top of it, and WhatsApp never emails a second copy', () => {
    expect(ROUTINE_EMAILS.has(NEW_YEAR_SENDER)).toBe(true);
    expect(aRoutineWhatsApp(NEW_YEAR_KIND)).toBe(true);
    expect(ALREADY_GO_BY_EMAIL.has(NEW_YEAR_KIND)).toBe(true);
  });
});

describe('The welcome back on 5 January, as each reader is sent it', () => {
  const ANSWERED = [
    ...[1, 2, 3, 4, 5, 6].map((i) => ({ lead: AMINA.id, participantId: `p${i % 4}`, ground: { id: 'g-sales', label: 'Sales team' } })),
    ...[1, 2, 3].map((i) => ({ lead: 'u-other', participantId: `q${i}`, ground: { id: 'g-field', label: 'Field visits' } })),
  ];

  it('Amina reads what came in over the break from her own check-ins, and the step to set up her first quarter', async () => {
    const w = aWorld({ users: [AMINA], checkIns: ANSWERED });
    await sendTheNewYearMessages(w.deps as any, TUE_5_JAN);
    expect(w.emails).toHaveLength(1);
    expect(w.emails[0].subject).toBe('Welcome back. 6 check-ins came in at Halden over the break');
    expect(w.emails[0].words.split('\n')).toEqual([
      'Welcome back, Amina', '6 check-ins came in', 'From 4 people, since 20 December.', 'What they said is on your board.',
      'What matters most from January to March? Reply with your three priorities, or send me your 2027 plan, and I’ll set up the check-ins.',
      'Open your board',
    ]);
    /* Only her own check-in had any, so the button is its board. */
    expect(w.emails[0].links[0].url).toMatch(/\/grounds\/g-sales\/board$/);
  });

  it('Baraka the admin reads what came in across the organisation', async () => {
    const w = aWorld({ users: [BARAKA], checkIns: ANSWERED });
    await sendTheNewYearMessages(w.deps as any, TUE_5_JAN);
    expect(w.emails[0].words.split('\n').slice(0, 4)).toEqual(['Welcome back, Baraka', '9 check-ins came in', 'From 7 people, since 20 December.', 'What they said is on your board.']);
  });

  /* Changed 31 December 2026: Hafsah was sent one for each organisation she is in, most with nothing to report. Nothing came in, so nothing goes. */
  it('when nothing came in, nothing is sent; nor is the offer where nobody answered this year', async () => {
    const w = aWorld({ users: [AMINA], checkIns: [] });
    await sendTheNewYearMessages(w.deps as any, MON_14_DEC);
    await sendTheNewYearMessages(w.deps as any, TUE_5_JAN);
    expect(w.emails).toEqual([]);
  });

  it('a first name that is only a piece of the address is not said', async () => {
    const w = aWorld({ users: [{ ...AMINA, email: 'aotieno@halden.test', firstName: 'Aotieno', lastName: '' }] });
    await sendTheNewYearMessages(w.deps as any, MON_14_DEC);
    expect(w.emails[0].words.startsWith('Hello\n')).toBe(true);
  });

  /* The 21 December demo run: Tunde and Ngozi had sent their letters that morning into check-ins still open, and Patience read "Nothing came in
     from your team over the break". What came in is what people said, not only the check-ins that have closed. */
  it('a check-in still open, with what somebody sent this morning, is something that came in', async () => {
    const w = aWorld({ users: [BARAKA], checkIns: [
      { lead: 'u-fatima', participantId: 'tunde', said: [new Date('2027-01-05T07:20:00Z')], completedAt: null, ground: { id: 'g-federal', label: 'Federal requests' } },
      { lead: 'u-fatima', participantId: 'ngozi', said: [new Date('2027-01-05T07:40:00Z')], completedAt: null, ground: { id: 'g-assembly', label: 'National Assembly' } },
      { lead: 'u-fatima', participantId: 'old', said: [new Date('2026-12-10T09:00:00Z')], completedAt: new Date('2026-12-10T10:00:00Z'), ground: { id: 'g-assembly', label: 'National Assembly' } },
    ] });
    await sendTheNewYearMessages(w.deps as any, TUE_5_JAN);
    console.log(`WHAT BARAKA READS\n${w.emails[0].words}`);
    expect(w.emails[0].words.split('\n').slice(0, 4)).toEqual(['Welcome back, Baraka', '2 check-ins came in', 'From 2 people, since 20 December.', 'What they said is on your board.']);
  });

  /* The 21 December demo run: Patience was added to an office set up on 7 January, and read "Welcome back, Patience. Since 20 December, two
     check-ins were answered" with the step for the first quarter, unasked, about a break the office was never in. */
  it('somebody who joined after the break began is not welcomed back, and somebody here before it is', async () => {
    const patience: AUser = { id: 'u-patience', organizationId: 'org-h', email: 'patience@halden.test', firstName: 'Patience', lastName: 'Eze', role: 'ADMIN', groundsInitiated: [], createdAt: new Date('2027-01-07T08:12:00Z') };
    const before: AUser = { ...BARAKA, createdAt: new Date('2026-10-01T09:00:00Z') };
    const w = aWorld({ users: [patience, before], checkIns: ANSWERED });
    await sendTheNewYearMessages(w.deps as any, new Date('2027-01-07T08:15:00Z'));
    expect(w.emails.map((e) => e.to)).toEqual([before.email]);
    expect(w.emails[0].words.split('\n').slice(0, 4)).toEqual(['Welcome back, Baraka', '9 check-ins came in', 'From 7 people, since 20 December.', 'What they said is on your board.']);
  });

  it('a lead who set up her first quarter in December is not given the step again', async () => {
    const set = { ...AMINA, groundsInitiated: [...AMINA.groundsInitiated!, { id: 'g-q1', label: 'First quarter', createdAt: new Date('2026-12-15'), startsAt: new Date('2027-01-04'), organizationId: 'org-h' }] };
    const w = aWorld({ users: [set], checkIns: ANSWERED });
    await sendTheNewYearMessages(w.deps as any, TUE_5_JAN);
    expect(w.emails[0].words.split('\n').slice(0, 2)).toEqual(['Welcome back, Amina', '6 check-ins came in']);
    expect(w.emails[0].words).not.toMatch(/priorities|2027 plan/);
  });

  it('it goes once, only from 5 January, and waits a day behind the day\'s routine message', async () => {
    const w = aWorld({ users: [AMINA], routineToday: [AMINA.email], checkIns: ANSWERED });
    await sendTheNewYearMessages(w.deps as any, new Date('2027-01-04T08:15:00Z'));
    await sendTheNewYearMessages(w.deps as any, TUE_5_JAN);
    expect(w.emails).toEqual([]);
    w.nothingRoutineToday();
    await sendTheNewYearMessages(w.deps as any, new Date('2027-01-06T08:15:00Z'));
    await sendTheNewYearMessages(w.deps as any, new Date('2027-01-07T08:15:00Z'));
    expect(w.emails).toHaveLength(1);
    expect(w.settings.has(KEY(theWelcomeBacksKey(AMINA.id)))).toBe(true);
  });
});

import { anEmailAsRead } from './an-email-as-it-is-read-for-specs';
import { sendTheDirectMorningTo } from './the-leads-daily-nudge';
import * as theMorning from './the-direct-morning';
import { withTheOpeningLine } from '../conversation/the-opening-line';
import * as theOpening from '../conversation/the-one-thing-today';
import { anotherOpeningWentToday, theSummaryCarried, theirSummaryIsStillToCome } from '../grounds/one-conversation-a-week';
import { EmailService } from '../email/email.service';
import { WhatsAppService } from '../whatsapp/whatsapp.service';
import { NOT_TODAY } from '../whatsapp/a-message-outside-the-window';
import { THEY_HAD_ONE_TODAY, ROUTINE_EMAILS, aRoutineWhatsApp } from './one-routine-message-a-day';

/**
 * ONE ROUTINE MESSAGE A PERSON A DAY, ACROSS EMAIL AND WHATSAPP TOGETHER (decision 109, item 6), AS EACH PERSON READS IT.
 *
 * Vera has a roster row with an address and a number. Read through the real email door and the real WhatsApp door over one shared record:
 * after one routine message by either, the next routine one by either is held back and said so; a check-in opening or closing, an approval,
 * and everything she asked for still go; somebody else is never held for Vera's day, and yesterday does not count.
 */
const NOW = new Date();
const YESTERDAY = new Date(NOW.getTime() - 36 * 3600_000);

function world() {
  const notifications: any[] = [];
  const sends: any[] = [];
  const people = [
    { email: 'vera@x.test', phone: '+254700000001', organizationId: 'o1', externalId: 'vera', timezone: null },
    { email: 'omar@x.test', phone: '+254700000002', organizationId: 'o1', externalId: 'omar', timezone: null },
  ];
  /* Kai has an account and a number on it, and is on no roster. */
  const users: any[] = [{ email: 'kai@x.test', phoneNumber: '+254700000009' }];
  const prisma: any = {
    notification: {
      create: jest.fn(async ({ data }: any) => { notifications.push({ ...data, createdAt: new Date() }); return data; }),
      findMany: jest.fn(async ({ where }: any) => notifications.filter((n) => n.channel === 'email' && n.outcome === where.outcome && where.toAddress.in.includes(n.toAddress) && where.sender.in.includes(n.sender) && n.createdAt >= where.createdAt.gte)),
    },
    whatsAppSend: {
      findMany: jest.fn(async ({ where }: any) => sends.filter((s) => where.phone.in.includes(s.phone) && s.createdAt >= where.createdAt.gte && (!where.OR || where.OR.some((c: any) => (c.sentAt?.not === null ? s.sentAt != null : s.kind === 'not-now'))) && (where.sentAt?.not === null ? s.sentAt != null : true))),
      create: jest.fn(async () => ({})),
    },
    person: {
      findMany: jest.fn(async ({ where }: any) => people.filter((p) => where.OR.some((c: any) => (c.email ? p.email === c.email.equals : c.phone ? c.phone.in.includes(p.phone) : false)))),
      findFirst: jest.fn(async () => ({ organizationId: 'o1', externalId: 'vera', timezone: null })),
    },
    user: { findUnique: jest.fn(async () => null), findMany: jest.fn(async ({ where }: any) => users.filter((u) => where.OR.some((c: any) => (c.email ? u.email === c.email.equals.toLowerCase() : c.phoneNumber ? c.phoneNumber.in.includes(u.phoneNumber) : false)))) },
    emailPreference: { findMany: jest.fn(async () => []), findUnique: jest.fn(async () => null) },
    emailDelivery: { findFirst: jest.fn(async () => null) },
    groundParticipant: { findUnique: jest.fn(async () => null) },
    scheduledEmail: { create: jest.fn(async () => ({})) },
  };
  const email: any = new EmailService({ get: () => undefined } as any, {} as any, prisma);
  /* The door is real; only the post is a fake, and it writes the record the way the real one does. */
  email.deliverNow = jest.fn(async (o: any, _c: any, sender: string) => { await email.writeItDown(o, sender, 'sent', null); return 'sent'; });
  email.holdForTheMorning = jest.fn(async () => false);
  const wa: any = new WhatsAppService({ get: () => undefined } as any, prisma);
  const emailed = (to: string, sender: string) => email.sendEmail({ to, subject: `${sender} for ${to}`, html: '<p>Hello</p>' }, undefined, sender);
  const wentOn = (phone: string, kind: string, when = NOW) => sends.push({ phone, kind, sentAt: when, createdAt: when });
  const ask = (phone: string, kind: string) => wa.howOftenToday(phone, kind);
  return { emailed, wentOn, ask, notifications, sends, email, prisma, people };
}

describe('after one routine email, to Vera', () => {
  it('a second routine email is not sent, and the record says why', async () => {
    const w = world();
    await w.emailed('vera@x.test', 'sendNudge');
    await w.emailed('vera@x.test', 'sendRoundDigest');
    expect(w.notifications.map((n) => [n.sender, n.outcome])).toEqual([['sendNudge', 'sent'], ['sendRoundDigest', 'suppressed']]);
    expect(w.notifications[1].because).toBe(THEY_HAD_ONE_TODAY);
    expect(THEY_HAD_ONE_TODAY).toBe('They have already been sent one routine message today, by email or on WhatsApp, and one a day is the most Groundwork sends.');
  });

  it('a routine WhatsApp message is not sent either, on the same day', async () => {
    const w = world();
    await w.emailed('vera@x.test', 'sendNudge');
    expect(await w.ask('+254700000001', 'overdue')).toBe(NOT_TODAY);
    /* Changed 18 October (standing decision, Drop Access run 1 item 16): the lead's daily summary is her one routine message and it wins; the morning's routine email waits for it instead. */
    expect(await w.ask('+254700000001', 'lead-summary')).toBeNull();
  });

  /* Changed 27 December 2026 (the burden test): the notices about an opening or a closing are the day's reminders, so they no longer go beside the day's one. */
  it('but a check-in opening, and an approval, still reach her on WhatsApp', async () => {
    const w = world();
    await w.emailed('vera@x.test', 'sendNudge');
    for (const kind of ['checkin-open', 'request-waiting', 'requests-waiting']) {
      expect({ kind, held: await w.ask('+254700000001', kind) }).toEqual({ kind, held: null });
    }
    for (const kind of ['opens-soon', 'closes-soon', 'closes-in-half-an-hour', 'closed-by-the-clock', 'round-closed']) {
      expect({ kind, held: await w.ask('+254700000001', kind) }).toEqual({ kind, held: NOT_TODAY });
    }
  });

  /* Changed on 26 December 2026 (Hafsah, the Busara brief: "One message a day at most ... combined into a single daily message"): news about a
     check-in used to go beside the day's message, and is now kept for tomorrow's. The opening, the last warning and approvals still go. */
  it('an opening, the last warning before a check-in stops, and an approval still go; news about a check-in is kept for tomorrow', async () => {
    const w = world();
    await w.emailed('vera@x.test', 'sendNudge');
    for (const sender of ['sendSessionReady', 'sendTimeRunningOut', 'sendApprovalsSummary']) await w.emailed('vera@x.test', sender);
    expect(w.notifications.slice(1).map((n) => n.outcome)).toEqual(Array(3).fill('sent'));
    const news = ['sendStalledNotification', 'sendReopenedNotification', 'sendReportReady', 'sendTeamUpdateAllIn', 'sendParticipantCheckedIn', 'sendGroundClosed', 'sendTheLeadsWeeklyLetter'];
    for (const sender of news) await w.emailed('vera@x.test', sender);
    expect(w.notifications.slice(4).map((n) => [n.sender, n.outcome])).toEqual(news.map((s) => [s, 'held']));
    const kept = (w.prisma.scheduledEmail.create as jest.Mock).mock.calls.map(([q]: any) => q.data);
    expect(kept.map((k: any) => k.sender)).toEqual(news);
    expect(kept.every((k: any) => k.notBefore.getTime() > Date.now() && k.notBefore.getTime() - Date.now() < 48 * 3600_000)).toBe(true);
  });

  it('on a day with no message yet, the news is the day\'s one, and a nudge does not follow it', async () => {
    const w = world();
    await w.emailed('vera@x.test', 'sendReportReady');
    await w.emailed('vera@x.test', 'sendNudge');
    expect(w.notifications.map((n) => [n.sender, n.outcome])).toEqual([['sendReportReady', 'sent'], ['sendNudge', 'suppressed']]);
  });
});

describe('after one routine WhatsApp message, to Vera', () => {
  it('a routine email is not sent, her report waits for tomorrow, and an email she asked for still goes', async () => {
    const w = world();
    w.wentOn('+254700000001', 'overdue');
    await w.emailed('vera@x.test', 'sendNudge');
    await w.emailed('vera@x.test', 'sendReportReady');
    await w.emailed('vera@x.test', 'sendMeThat');
    expect(w.notifications.map((n) => [n.sender, n.outcome])).toEqual([['sendNudge', 'suppressed'], ['sendReportReady', 'held'], ['sendMeThat', 'sent']]);
  });

  it('a second routine WhatsApp message is held as it always was, and an opening still makes two', async () => {
    const w = world();
    w.wentOn('+254700000001', 'overdue');
    expect(await w.ask('+254700000001', 'due-tomorrow')).toBe(NOT_TODAY);
    expect(await w.ask('+254700000001', 'checkin-open')).toBeNull();
  });
});

describe('nobody else, and no other day', () => {
  it('Omar is not held for Vera\'s day', async () => {
    const w = world();
    await w.emailed('vera@x.test', 'sendNudge');
    w.wentOn('+254700000001', 'overdue');
    expect(await w.ask('+254700000002', 'overdue')).toBeNull();
    await w.emailed('omar@x.test', 'sendNudge');
    expect(w.notifications.filter((n) => n.toAddress === 'omar@x.test').map((n) => n.outcome)).toEqual(['sent']);
  });

  it('yesterday\'s routine message does not count', async () => {
    const w = world();
    w.wentOn('+254700000001', 'overdue', YESTERDAY);
    w.notifications.push({ channel: 'email', toAddress: 'vera@x.test', sender: 'sendNudge', outcome: 'sent', createdAt: YESTERDAY });
    expect(await w.ask('+254700000001', 'due-tomorrow')).toBeNull();
    await w.emailed('vera@x.test', 'sendRoundDigest');
    expect(w.notifications[w.notifications.length - 1].outcome).toBe('sent');
  });

  it('a message that was suppressed is not a message that was sent: it does not use up the day', async () => {
    const w = world();
    await w.emailed('vera@x.test', 'sendNudge');
    await w.emailed('vera@x.test', 'sendRoundDigest');
    await w.emailed('vera@x.test', 'sendAbsenceReminder');
    expect(w.notifications.filter((n) => n.outcome === 'sent')).toHaveLength(1);
  });
});

describe('what counts as routine', () => {
  it('is the mail Groundwork decided to send, without the openings, closings and approvals', () => {
    /* "Runs out in 7 days" stays an email of its own, the only warning before a check-in is stalled (Release 1, pull request 5). */
    for (const s of ['sendSessionReady', 'sendTimeRunningOut', 'sendStalledNotification', 'sendReopenedNotification', 'sendApprovalsSummary', 'sendWebhookEndpointDying']) expect(ROUTINE_EMAILS.has(s)).toBe(false);
    for (const s of ['sendNudge', 'sendAbsenceReminder', 'sendRoundDigest', 'sendFeedbackRequest']) expect(ROUTINE_EMAILS.has(s)).toBe(true);
    /* Not routine, and never held for the day's one: what was asked for by a press or a request, what is billing, a participant being blocked, and the lead's Friday letter (it outranks the morning's WhatsApp summary). */
    for (const s of ['sendNudgeFromAPress', 'sendMeThat', 'sendCodeExpiryReminder', 'sendParticipantBlockedNudge', 'sendTheLeadsWeeklyLetter']) expect(ROUTINE_EMAILS.has(s)).toBe(false);
    expect(['overdue', 'due-tomorrow', 'lead-summary', 'carry-on', 'anchor-follow-up', 'opens-soon', 'closes-soon', 'closes-in-half-an-hour'].every(aRoutineWhatsApp)).toBe(true);
    expect(['checkin-open', 'request-waiting', 'not-now'].some(aRoutineWhatsApp)).toBe(false);
  });
});

describe('what a person asked for is never routine (review of the one-a-day rule)', () => {
  it('the lead pressing Remind still goes after a routine email, and does not use up the day', async () => {
    const w = world();
    await w.emailed('vera@x.test', 'sendNudge');
    await w.emailed('vera@x.test', 'sendNudgeFromAPress');
    expect(w.notifications.map((n) => [n.sender, n.outcome])).toEqual([['sendNudge', 'sent'], ['sendNudgeFromAPress', 'sent']]);
    const fresh = world();
    await fresh.emailed('vera@x.test', 'sendNudgeFromAPress');
    await fresh.emailed('vera@x.test', 'sendNudge');
    expect(fresh.notifications.map((n) => [n.sender, n.outcome])).toEqual([['sendNudgeFromAPress', 'sent'], ['sendNudge', 'sent']]);
  });

  it('"send me that" from the assistant is never counted or held', async () => {
    const w = world();
    await w.emailed('vera@x.test', 'sendNudge');
    await w.emailed('vera@x.test', 'sendMeThat');
    expect(w.notifications.map((n) => [n.sender, n.outcome])).toEqual([['sendNudge', 'sent'], ['sendMeThat', 'sent']]);
  });

  /* Changed 27 December 2026 (the burden test): an invitation about to lapse is the day's reminder about that check-in, so it and a nudge are one message. */
  it('a code about to expire and somebody blocked still go', async () => {
    const w = world();
    await w.emailed('vera@x.test', 'sendNudge');
    for (const s of ['sendCodeExpiryReminder', 'sendParticipantBlockedNudge']) await w.emailed('vera@x.test', s);
    expect(w.notifications.slice(1).map((n) => n.outcome)).toEqual(['sent', 'sent']);
  });
});

describe('one person, found by the number on their sign-in too', () => {
  it('Kai has no roster row; an email to him then uses the day for his WhatsApp, and the other way round', async () => {
    const w = world();
    await w.emailed('kai@x.test', 'sendNudge');
    expect(await w.ask('+254700000009', 'overdue')).toBe(NOT_TODAY);
    const v = world();
    v.wentOn('+254700000009', 'overdue');
    await v.emailed('kai@x.test', 'sendNudge');
    expect(v.notifications[0].outcome).toBe('suppressed');
  });
});

describe('a mail held for the morning is asked again before it goes', () => {
  it('and is put away if they were sent their one in the meantime, or stopped these emails', async () => {
    const w = world();
    const held = { toAddress: 'vera@x.test', subject: 'Your check-in is waiting', html: '<p>Hi</p>', sender: 'sendNudge', context: null };
    await w.emailed('vera@x.test', 'sendRoundDigest');
    await (w.email as any).deliverHeld(held);
    expect(w.notifications.map((n) => [n.sender, n.outcome])).toEqual([['sendRoundDigest', 'sent'], ['sendNudge', 'suppressed']]);
    expect(w.email.deliverNow).toHaveBeenCalledTimes(1);

    const v = world();
    await (v.email as any).deliverHeld(held);
    expect(v.notifications).toEqual([expect.objectContaining({ sender: 'sendNudge', outcome: 'sent' })]);
  });
});

describe('the invitation about to lapse says what became of it', () => {
  it('sent, or refused, so the sweep stamps only what is on its way', async () => {
    const w = world();
    expect(await (w.email as any).sendInviteAboutToLapse('vera@x.test', 'Sales team, Q4', 'https://app.test/invite?token=t', 'p1')).toBe('sent');
  });
});

/**
 * REVIEWER, 14 OCTOBER: MERCY'S 17 OCTOBER. She got the WhatsApp opening, the "Your next check-in is open" email and the "You've missed
 * your last two check-ins" email. The two openings are the exception (WhatsApp is in addition to email, never instead of it); the missed
 * notice is routine (decision 136 tells the person first, once by email) and was her one routine message that day. Anything routine after
 * it, by either door, is held.
 */
/* Changed on 26 December 2026 (the burden test: one message a day at most): an opening is now her one, so the missed notice, which rides inside the opening mail, does not follow it alone. */
describe('Mercy\'s day: the opening is her one message, and nothing routine follows it', () => {
  it('the opening is never held, and the next routine ones by either door are', async () => {
    const w = world();
    w.wentOn('+254700000001', 'checkin-open:template');
    await w.emailed('vera@x.test', 'sendSessionReady');
    await w.emailed('vera@x.test', 'sendMissedCheckIns');
    await w.emailed('vera@x.test', 'sendYourWeek');
    expect(w.notifications.map((n) => [n.sender, n.outcome])).toEqual([['sendSessionReady', 'sent'], ['sendMissedCheckIns', 'suppressed'], ['sendYourWeek', 'suppressed']]);
    expect(await w.ask('+254700000001', 'overdue')).toBe(NOT_TODAY);
  });
});

describe('the missed notice rides inside the opening email (reviewer, 14 October)', () => {
  it('one email: "Your next check-in is open" with the missed lines in it, and no nudge after it that day', async () => {
    const w = world();
    let html = '';
    w.email.deliverNow = jest.fn(async (o: any, _c: any, sender: string) => { html = o.html; await w.email.writeItDown(o, sender, 'sent', null); return 'sent'; });
    await w.email.sendSessionReady('vera@x.test', 'Sales daily', 'https://app.test/checkin/c1', false, ["You've missed your last two check-ins.", 'If something is in the way, you can tell Grace why on your Today page.']);
    const { lines } = anEmailAsRead({ subject: '', html });
    expect(lines).toContain("You've missed your last two check-ins.");
    expect(lines).toContain('If something is in the way, you can tell Grace why on your Today page.');
    await w.emailed('vera@x.test', 'sendNudge');
    expect(w.notifications.map((n) => [n.sender, n.outcome])).toEqual([['sendSessionReady', 'sent'], ['sendNudge', 'suppressed']]);
  });
});

/**
 * SOMEBODY WHO RUNS ONE CHECK-IN AND ANSWERS IN ANOTHER GETS ONE MESSAGE (Hafsah, the Busara brief, "The burden test"). Amani runs "Savings study"
 * and answers in "Kisumu water study", which opens at eight. His summary at seven asks its question, and it is not sent again on its own.
 */
describe('the opening of a check-in goes inside its person\'s own daily summary', () => {
  const SEVEN = new Date('2027-02-08T06:00:00Z');
  const QUESTION = 'Last week 40 households were left to visit. How many are left now?';
  function amani(o: { phone?: string; opens?: boolean; partyType?: string; written?: boolean } = {}) {
    const settings = new Map<string, any>();
    const session: any = { id: 'ci-water', groundId: 'g-water', participantId: 'p-1', sessionNumber: 3, sessionReadyNotifiedAt: null, participant: { userId: 'u-amani', partyType: o.partyType ?? 'PARTICIPANT', managingOnly: false }, ground: { label: 'Kisumu water study', scenario: 'PROJECT_DELIVERY', overWhatsApp: null } };
    const anyTable = new Proxy({}, { get: () => async () => null });
    const prisma: any = new Proxy({
      platformSetting: {
        findUnique: async ({ where }: any) => (settings.has(where.key) ? { key: where.key, value: settings.get(where.key) } : null),
        create: async ({ data }: any) => { if (settings.has(data.key)) throw new Error('exists'); settings.set(data.key, data.value); return data; },
        update: async ({ where, data }: any) => { settings.set(where.key, data.value); return data; },
      },
      organization: { findUnique: async () => ({ timeZone: 'Africa/Lagos' }) },
      ground: { findFirst: async () => ({ id: 'g-1' }) },
      checkIn: { findMany: async () => (o.opens === false ? [] : [session]), update: async ({ data }: any) => Object.assign(session, data) },
    }, { get: (t: any, k) => (k in t ? t[k] : anyTable) });
    const sent: { text: string; params: string[] }[] = [];
    const mails: any[][] = [];
    const doors: any = {
      prisma, frontendUrl: 'https://app.test', board: { get: async () => ({}) }, prepareTheOpening: jest.fn(async () => null),
      whatsapp: { isEnabled: async () => true, hasSaidStop: async () => false, sendFor: async (_org: string, _to: string, text: string, ctx: any) => { sent.push({ text, params: ctx.params }); return { sent: true }; } },
      email: { sendTheLeadsDailyNudge: async (...a: any[]) => { mails.push(a); return 'sent'; } },
    };
    const go = () => sendTheDirectMorningTo(doors, { userId: 'u-amani', organizationId: 'org-1', grounds: [{ id: 'g-1', scenario: 'ACCOUNTABILITY_LOOP' }] }, { firstName: 'Amani', email: 'amani@example.test', phoneNumber: o.phone ?? null }, SEVEN, { onlyAt7: true });
    return { prisma, session, sent, mails, doors, go };
  }
  let morning: jest.SpyInstance; let opening: jest.SpyInstance;
  beforeEach(() => {
    morning = jest.spyOn(theMorning, 'theDirectMorningFor').mockImplementation(async () => ({ groundId: 'g-1', label: 'Savings study', parts: [{ key: 'needsYou', heading: 'What needs you today', lead: 'Needs you today:', lines: [{ text: 'Grace needs your yes on the survey budget.', rank: 2 }] }], keptInTheApp: false }) as any);
    opening = jest.spyOn(theOpening, 'aTeamMembersOpeningFor').mockImplementation(async () => ({ text: withTheOpeningLine(QUESTION) }) as any);
  });
  afterEach(() => { morning.mockRestore(); opening.mockRestore(); });

  it('on WhatsApp the summary asks it, and the opening is not sent on its own', async () => {
    const a = amani({ phone: '+254722000203' });
    expect(await a.go()).toBe('sent');
    expect(a.sent).toHaveLength(1);
    expect(a.sent[0].text.replace(/\n/g, ' ')).toContain(`Needs you today: Your own check-in “Kisumu water study” is open today. ${QUESTION} Reply here to answer it. 1. Grace needs your yes on the survey budget.`);
    /* Outside the 24 hours the template carries the same words. */
    expect(a.sent[0].params[1]).toContain(QUESTION);
    expect(a.doors.prepareTheOpening).toHaveBeenCalledWith('ci-water');
    expect(a.session.sessionReadyNotifiedAt).toEqual(SEVEN);
    const eight = new Date('2027-02-08T07:00:00Z');
    expect(await anotherOpeningWentToday(a.prisma, { email: 'amani@example.test', phone: null, checkInId: 'ci-water' }, eight)).toBe(true);
    expect(await theSummaryCarried(a.prisma, 'amani@example.test', 'ci-water', eight)).toBe(true);
    /* Tomorrow is another day. */
    expect(await anotherOpeningWentToday(a.prisma, { email: 'amani@example.test', phone: null, checkInId: 'ci-other' }, new Date('2027-02-09T07:00:00Z'))).toBe(false);
  });

  it('by email it says where to answer', async () => {
    const a = amani();
    expect(await a.go()).toBe('sent');
    const { words, links } = anEmailAsRead(a.mails[0][1]);
    expect(words).toContain('Your own check-in');
    expect(words).toContain('Kisumu water study');
    expect(words).toContain(QUESTION);
    expect(links).toContainEqual({ words: 'Answer it', url: 'https://app.test/checkin/ci-water' });
    expect(a.session.sessionReadyNotifiedAt).toEqual(SEVEN);
  });

  it('a check-in he runs asks him nothing, and with none opening the summary is as it was', async () => {
    for (const o of [{ partyType: 'INITIATOR' }, { opens: false }]) {
      const a = amani({ phone: '+254722000203', ...o });
      await a.go();
      expect(a.sent[0].text).not.toMatch(/Your own check-in/);
      expect(a.session.sessionReadyNotifiedAt).toBeNull();
    }
  });

  it('until his summary has had its time the opening waits for it, and never for a check-in he runs', async () => {
    const { prisma } = amani();
    const him = { organizationId: 'org-1', email: 'amani@example.test', partyType: 'PARTICIPANT' };
    expect(await theirSummaryIsStillToCome(prisma, him, new Date('2027-02-08T07:00:00Z'))).toBe(true);
    expect(await theirSummaryIsStillToCome(prisma, him, new Date('2027-02-08T08:15:00Z'))).toBe(false);
    expect(await theirSummaryIsStillToCome(prisma, { ...him, partyType: 'INITIATOR' }, new Date('2027-02-08T07:00:00Z'))).toBe(false);
  });
});

/**
 * ONE OWNER FOR BOTH DOORS (the Busara brief, the burden test: "one message a day at most, none when nothing needs them"). Omar answers in two
 * check-ins and Vera runs one and answers in another. Everything that tries to go out over a week is put through the real email door and the
 * real WhatsApp door, over one record, and what reached each of them is read back, day by day.
 */
describe('one normal week, by email and on WhatsApp together', () => {
  const at = (day: number, hour: number) => new Date(Date.UTC(2027, 9, day, hour));
  const OMAR = { email: 'omar@x.test', phone: '+254700000002' };
  const VERA = { email: 'vera@x.test', phone: '+254700000001' };
  function aWeek(o: { runs?: string; opens?: { email: string; at: Date }[] } = {}) {
    const w = world();
    const got: string[] = [];
    const kept: any[] = [];
    const theMail = w.email.deliverNow;
    w.email.deliverNow = jest.fn(async (m: any, c: any, sender: string, together: any[] = []) => { got.push(`${new Date().toISOString().slice(8, 10)} email ${[sender, ...together.map((t) => t.sender)].join(' + ')}`); return theMail(m, c, sender); });
    w.prisma.organization = { findUnique: async () => ({ timeZone: 'Africa/Nairobi' }) };
    w.prisma.ground = { findFirst: async ({ where }: any) => (where.initiator.email.equals === o.runs ? { id: 'g', organizationId: 'org-week' } : null) };
    w.prisma.checkIn = { findFirst: async ({ where }: any) => (o.opens ?? []).find((s) => where.participant.user.email.in.includes(s.email) && s.at > where.availableFrom.gt && s.at < where.availableFrom.lt) ?? null };
    w.prisma.scheduledEmail = {
      create: async ({ data }: any) => { kept.push({ id: `k${kept.length}`, sentAt: null, createdAt: new Date(), ...data }); return data; },
      findFirst: async () => null,
      findMany: async ({ where }: any) => kept.filter((k) => !k.sentAt && where.sender.in.includes(k.sender) && where.toAddress.in.includes(k.toAddress)),
      updateMany: async ({ where, data }: any) => { const rows = kept.filter((k) => (where.id.in ?? [where.id]).includes(k.id) && (!('sentAt' in where) || k.sentAt === where.sentAt)); rows.forEach((k) => Object.assign(k, data)); return { count: rows.length }; },
    };
    const phone = async (day: number, hour: number, who: typeof OMAR, kind: string) => {
      jest.setSystemTime(at(day, hour));
      if (await w.ask(who.phone, kind)) return;
      w.sends.push({ phone: who.phone, kind, sentAt: new Date(), createdAt: new Date() });
      got.push(`${String(day).padStart(2, '0')} WhatsApp ${kind}`);
    };
    const mail = async (day: number, hour: number, who: typeof OMAR, sender: string) => { jest.setSystemTime(at(day, hour)); await w.emailed(who.email, sender); };
    /* What the held-mail sweep does with what is due. */
    const sweep = async (day: number, hour: number) => {
      jest.setSystemTime(at(day, hour));
      const due = kept.filter((k) => !k.sentAt && k.notBefore <= new Date());
      due.forEach((k) => { k.sentAt = new Date(); });
      if (due.length) await w.email.deliverHeld(due);
    };
    return { ...w, got, kept, phone, mail, sweep };
  }
  beforeEach(() => jest.useFakeTimers({ doNotFake: ['nextTick', 'setImmediate', 'setTimeout', 'setInterval', 'clearTimeout', 'clearInterval', 'queueMicrotask'] }));
  afterEach(() => jest.useRealTimers());

  it('Omar, in two check-ins, reads one message a day, and none on a day nothing needs him', async () => {
    const w = aWeek({ opens: [{ email: OMAR.email, at: at(7, 12) }] });
    /* Monday: one opens; its reminder, what the last one found and a report all try after it. */
    await w.phone(4, 6, OMAR, 'checkin-open');
    await w.phone(4, 7, OMAR, 'your-view-matters');
    await w.phone(4, 8, OMAR, 'round-closed');
    await w.mail(4, 9, OMAR, 'sendReportReady');
    /* Tuesday: the report that waited goes, as the day's one. */
    await w.sweep(5, 9);
    await w.phone(5, 10, OMAR, 'due-tomorrow');
    /* Wednesday: nothing that asks something of him. */
    await w.mail(6, 9, OMAR, 'sendLeadFirstCheckIn');
    await w.mail(6, 9, OMAR, 'sendTestCheckInMovesOn');
    await w.mail(6, 9, OMAR, 'sendTheLeadConfirmedIt');
    /* Thursday: the other opens at noon, so the morning's reminder about the first is not a second message. */
    await w.phone(7, 6, OMAR, 'overdue');
    await w.phone(7, 12, OMAR, 'checkin-open');
    await w.phone(7, 13, OMAR, 'closed-by-the-clock');
    /* Friday: the reminder goes, and one by email does not follow it. */
    await w.phone(8, 6, OMAR, 'overdue');
    await w.mail(8, 7, OMAR, 'sendNudge');
    expect(w.got).toEqual(['04 WhatsApp checkin-open', '05 email sendReportReady', '07 WhatsApp checkin-open', '08 WhatsApp overdue']);
  });

  it('Vera, who runs one and answers in another, has her summary as her one message, and an approval still goes', async () => {
    const w = aWeek({ runs: VERA.email });
    /* A report held for the night comes due before her summary, and waits for it instead of going first. */
    await w.mail(4, 1, VERA, 'sendReportReady');
    await w.sweep(4, 4);
    await w.phone(4, 5, VERA, 'round-closed');
    await w.phone(4, 6, VERA, 'lead-summary');
    await w.sweep(4, 9);
    await w.mail(4, 10, VERA, 'sendGroundApproved');
    await w.phone(4, 12, VERA, 'request-waiting');
    /* The next day has no summary: both go as one mail. */
    await w.sweep(5, 9);
    await w.mail(5, 10, VERA, 'sendTheReportFollowUp');
    expect(w.got).toEqual(['04 WhatsApp lead-summary', '04 WhatsApp request-waiting', '05 email sendReportReady + sendGroundApproved']);
  });

  it('the summary is not told by email after WhatsApp, nor on WhatsApp after email', async () => {
    const w = aWeek({ runs: VERA.email });
    await w.phone(4, 6, VERA, 'lead-summary');
    await w.mail(4, 7, VERA, 'sendTheLeadsDailyNudge');
    await w.mail(5, 6, VERA, 'sendTheLeadsDailyNudge');
    await w.phone(5, 7, VERA, 'lead-summary');
    expect(w.got).toEqual(['04 WhatsApp lead-summary', '05 email sendTheLeadsDailyNudge']);
  });

  it('an invitation about to lapse and the reminder about the same check-in are one message', async () => {
    const w = aWeek();
    await w.mail(4, 5, OMAR, 'sendInviteAboutToLapse');
    await w.mail(4, 6, OMAR, 'sendNudge');
    expect(w.got).toEqual(['04 email sendInviteAboutToLapse']);
  });
});

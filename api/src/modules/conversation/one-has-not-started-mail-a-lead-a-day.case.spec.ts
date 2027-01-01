import { theLinesOf, theWordsOf } from '../email/a-mail-as-it-is-read-for-specs';
import { RemindService } from './remind.service';
import { theOneEmailForTheLead, theEmailForTheLead } from './chasing-belongs-to-the-lead';
import { ROUTINE_EMAILS } from '../engagement/one-routine-message-a-day';
import { whatThisMailIs } from '../email/nothing-goes-out-that-was-turned-off';

/**
 * ONE "HAS NOT STARTED" MAIL A LEAD A DAY (after-piece check, 8 October). Mira, who leads three check-ins, was sent the what-is-new letter and three
 * "has not started" mails on one morning, because that mail was marked "asked for" and gathered per check-in. It is a chase Groundwork decided to send:
 * one mail to the lead, every check-in in it, counted as her one routine message of the day.
 */
const NOW = new Date('2026-10-25T08:00:00.000Z');
const lead = { email: 'mira@x.test', firstName: 'Mira' };
/* Since one calendar for each check-in (29 October), no days given is Monday to Friday, and this test's clock is a Sunday: the team says it works every day, so the test stays about what it was written for. */
const ground = (id: string, label: string) => ({ label, organizationId: 'org', initiatorId: 'u-mira', createdAt: new Date('2026-10-02T00:00:00Z'), brief: null, workingDays: [0, 1, 2, 3, 4, 5, 6], chaseAfterDays: [3, 7, 14], chasingStopped: false, tellTheLead: true, initiator: lead, id });
const row = (n: string, groundId: string, label: string, first: string) => ({
  id: `c${n}`, createdAt: new Date('2026-10-05T08:00:00.000Z'), sessionNumber: 1, availableFrom: null, participantId: `p${n}`, groundId, leadToldAt: null,
  ground: ground(groundId, label),
  participant: { id: `p${n}`, email: `${first}@x.test`, userId: `u${n}`, lastNudgedAt: new Date('2026-10-19T08:00:00.000Z'), user: { firstName: first, lastName: '', emailNotifications: true, isActive: true, deletedAt: null } },
});

async function sweep(outcome: 'sent' | 'suppressed') {
  const rows = [row('1', 'g1', 'Sales plan', 'Grace'), row('2', 'g1', 'Sales plan', 'Alan'), row('3', 'g2', 'Hiring', 'Ines'), row('4', 'g3', 'Launch', 'Omar')];
  const told: { to: string; subject: string; text: string }[] = [];
  const stamped: string[][] = [];
  const prisma: any = {
    checkIn: {
      findMany: jest.fn(async (a: any) => (a.where?.status === 'NOT_STARTED' && a.select?.leadToldAt ? rows : [])),
      updateMany: jest.fn(async (a: any) => { stamped.push(a.where.id.in); return {}; }),
    },
    groundParticipant: { findMany: jest.fn(async () => []), update: jest.fn(async () => ({})), findUnique: jest.fn(async () => null) },
    leaveRequest: { findMany: jest.fn(async () => []) },
  };
  const email: any = { sendNudge: jest.fn(), sendWhoHasNotStarted: jest.fn(async (to: string, mail: { subject: string; html: string }) => { told.push({ to, subject: mail.subject, text: theLinesOf(mail).join('\n') }); return outcome; }), buildCheckInUrl: (i: string) => i, frontendUrl: 'https://app.test' };
  await new RemindService(prisma, email, { tell: async () => [] } as any).sendScheduledNudges();
  return { told, stamped };
}

describe('one has-not-started mail a lead a day', () => {
  beforeEach(() => jest.useFakeTimers({ doNotFake: ['nextTick', 'setImmediate', 'clearImmediate', 'setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'queueMicrotask'] }).setSystemTime(NOW));
  afterEach(() => jest.useRealTimers());

  it('a lead with three check-ins is sent one mail with all three in it, and every check-in is marked told', async () => {
    const { told, stamped } = await sweep('sent');
    expect(told).toHaveLength(1);
    expect(told[0].to).toBe('mira@x.test');
    for (const w of ['Sales plan', 'Hiring', 'Launch', 'Grace and Alan', 'Ines', 'Omar']) expect(told[0].text).toContain(w);
    expect(stamped).toHaveLength(1);
    expect(stamped[0].sort()).toEqual(['c1', 'c2', 'c3', 'c4']);
  });

  it('it is the lead\'s one routine message of the day, not something she asked for', () => {
    expect(ROUTINE_EMAILS.has('sendWhoHasNotStarted')).toBe(true);
    expect(whatThisMailIs('sendWhoHasNotStarted')).toBe('we decided to send it');
  });

  it('when her one message of the day had gone, nothing is marked told, so she is told tomorrow', async () => {
    const { told, stamped } = await sweep('suppressed');
    expect(told).toHaveLength(1);
    expect(stamped).toHaveLength(0);
  });
});

describe('what the lead reads', () => {
  const g = (over: any = {}) => ({ groundLabel: 'Sales plan', whoHasNotStarted: ['Ines'], chasedOn: [3, 7, 14], remindedNames: ['Ines'], lastRemindedOn: '19 October', ...over });

  /* Changed 30 December 2026 (every email looks right): there is no greeting, so who has not started opens the subject and the headline, as a sentence does. */
  it('says who has not started as a sentence, with one capital letter at its start', () => {
    for (const who of [['Someone'], ['Someone', 'Someone'], ['Ines'], ['Grace', 'Alan']]) {
      const m = theOneEmailForTheLead({ leadName: 'Mira', grounds: [g({ whoHasNotStarted: who, remindedNames: who })], link: 'https://app.test' })!;
      expect(theLinesOf(m)[0]).toMatch(/^[A-Z]/);
      expect(theLinesOf(m)[0]).not.toMatch(/(, | and )[A-Z](?!lan)/);
    }
    expect(theLinesOf(theOneEmailForTheLead({ leadName: 'Mira', grounds: [g({ whoHasNotStarted: ['Someone', 'Someone'], remindedNames: ['Someone', 'Someone'] })], link: 'x' })!)[0])
      .toBe('Two people haven’t started');
  });

  it('says the reminders have stopped once, not twice', () => {
    const text = theWordsOf(theOneEmailForTheLead({ leadName: 'Mira', grounds: [g()], link: 'x' })!);
    expect(text).toContain('I’ve sent reminders, the last one on 19 October, and I won’t send more.');
    expect((text.match(/reminders|won’t send/g) ?? []).length).toBe(2);
    const none = theWordsOf(theOneEmailForTheLead({ leadName: 'Mira', grounds: [g({ remindedNames: [] })], link: 'x' })!);
    expect(none).toContain('I won’t send any reminders.');
    expect(none).not.toContain('I’ve sent');
    expect((none.match(/remind/g) ?? []).length).toBe(1);
  });

  it('after one named person it does not say "their"', () => {
    const m = theEmailForTheLead({ leadName: 'Mira', ...g(), link: 'x' })!;
    expect(m.subject).toBe('Ines hasn’t started: Sales plan');
    expect(theLinesOf(m)[0]).toBe('Ines hasn’t started');
    expect(theWordsOf(m)).toContain('The check-in is Sales plan.');
    expect(theWordsOf(m)).not.toMatch(/\btheir check-in\b|\bthem\b/);
  });

  it('with three check-ins, reads as one mail, check-in by check-in, and never a count of people', () => {
    const m = theOneEmailForTheLead({ leadName: 'Mira', grounds: [g(), g({ groundLabel: 'Hiring', whoHasNotStarted: ['Grace', 'Alan'], remindedNames: ['Grace', 'Alan'] }), g({ groundLabel: 'Launch', leadIsOpenToo: true })], link: 'https://app.test/grounds' })!;
    expect(m.subject).toBe('Some people haven’t started their check-ins');
    const text = theLinesOf(m).join('\n');
    expect(text).toContain('Sales plan\nInes hasn’t started.');
    expect(text).toContain('Hiring\nGrace and Alan haven’t started.');
    expect(text).toMatch(/^Launch\nInes hasn’t started\..* Your own is still open too\.?$/m);
    expect(`${m.subject} ${text}`).not.toMatch(/\d+\s+(people|of them|outstanding)/i);
  });
});

import { EmailService } from './email.service';
import { HeldMailCron } from './held-mail.cron';
import { aRichTable } from '../year-end/a-world-for-the-year-end';

const sendMail = jest.fn(async (_m: any) => ({}));
jest.mock('nodemailer', () => ({ createTransport: () => ({ sendMail: (m: any) => (sendMail as any)(m) }) }));

/**
 * WHAT IS HELD FOR ONE PERSON GOES AS ONE MAIL (recording 18, F5.E5). Both of Hajiya Fatima's check-ins closed in the evening, and the two
 * close mails were held for the night and went at the same moment, as two mails. The door is the real one, with a
 * small in-memory database; what she reads is the mail the catcher gets.
 */
const FATIMA = 'fatima.mail@dil-demo.test';

function aMailService() {
  const outbox = aRichTable([['key']], 'ob');
  const scheduled = aRichTable([], 'se');
  const ledger: any[] = [];
  const prisma: any = new Proxy({
    outboxClaim: outbox, scheduledEmail: scheduled,
    notification: { create: async ({ data }: any) => { ledger.push({ ...data, createdAt: new Date() }); return data; }, findMany: async ({ where }: any) => ledger.filter((n) => n.outcome === where.outcome && where.toAddress.in.includes(n.toAddress) && where.sender.in.includes(n.sender) && n.createdAt >= where.createdAt.gte) },
    person: { findMany: async () => [], findFirst: async () => ({ organizationId: 'org-dil', externalId: 'p-fatima', timezone: 'Africa/Lagos' }) },
    emailPreference: { findUnique: async () => null },
    withAdvisoryLock: async (_k: number, fn: () => Promise<void>) => { await fn(); return true; },
  }, { get: (t: any, k: string) => t[k] ?? new Proxy({}, { get: () => async () => null }) });
  const mail = new EmailService({ get: () => undefined } as any, { recordSend: async () => undefined } as any, prisma);
  return { mail, prisma, scheduled };
}

beforeEach(() => { sendMail.mockClear(); jest.useRealTimers(); });

describe('what is held for one person goes as one mail', () => {
  it("Hajiya Fatima's two closes, held for the night, reach her in the morning as one mail with both in it", async () => {
    jest.useFakeTimers({ now: new Date('2027-01-08T21:30:00Z'), doNotFake: ['nextTick', 'setImmediate', 'setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'queueMicrotask'] });
    const { mail, prisma, scheduled } = aMailService();
    await mail.sendTeamUpdateAllIn(FATIMA, 'Is the spare parts approval with the Ministry, or with us?', ['Tunde Adeyemi'], 'http://localhost/grounds/g-fed/session/1', undefined, true, 'Federal requests');
    await mail.sendTeamUpdateAllIn(FATIMA, 'Is the memo on the Sugar bill on its way?', ['Ngozi Eze'], 'http://localhost/grounds/g-na/session/1', undefined, true, 'National Assembly');
    expect(sendMail).not.toHaveBeenCalled();
    expect(scheduled.rows).toHaveLength(2);

    jest.setSystemTime(new Date('2027-01-09T07:00:00Z'));
    await new HeldMailCron(prisma, mail).sendWhatIsDue();
    expect(sendMail).toHaveBeenCalledTimes(1);
    const sent = sendMail.mock.calls[0][0];
    console.log(`WHAT HAJIYA FATIMA READS\nSubject: ${sent.subject}\n\n${sent.text}`);
    expect(sent.subject).toBe('Everybody answered your question: Federal requests, and one more message');
    expect(sent.text).toContain('Is the spare parts approval with the Ministry, or with us?');
    expect(sent.text).toContain('Is the memo on the Sugar bill on its way?');
    /* Changed 30 December 2026 (every email looks right): each says how many answered, and has a link to its own report. */
    expect(sent.text.match(/1\s+of 1 answered/g)).toHaveLength(2);
    expect(sent.text).toContain('http://localhost/grounds/g-fed/session/1');
    expect(sent.text).toContain('http://localhost/grounds/g-na/session/1');
    expect(scheduled.rows.every((r: any) => r.sentAt)).toBe(true);

    /* Each went once: the next pass has nothing left to send. */
    await new HeldMailCron(prisma, mail).sendWhatIsDue();
    expect(sendMail).toHaveBeenCalledTimes(1);
  });

  /* Hafsah's Gmail, 31 December 2026: mails with one subject were folded into one thread, so a later one was never seen. A reply still threads. */
  it('a mail that is not a reply carries its own mark, so Gmail never folds two into one thread, and a reply carries none', async () => {
    const { mail } = aMailService();
    const send = (subject: string) => (mail as any).deliverNow({ to: FATIMA, subject, html: `<p>${subject}</p>` }, undefined, 'sendSessionReady');
    await send('Your report is waiting for you: Sales team');
    await send('Your report is waiting for you: Stock room');
    await send('Re: the Harbour Road letter');
    const marks = sendMail.mock.calls.map((c) => c[0].headers?.['X-Entity-Ref-ID']);
    expect(marks[0]).toBeTruthy();
    expect(marks[1]).toBeTruthy();
    expect(marks[0]).not.toBe(marks[1]);
    expect(marks[2]).toBeUndefined();
  });

  it('one held mail still goes as it always did, with its own subject', async () => {
    jest.useFakeTimers({ now: new Date('2027-01-08T21:30:00Z'), doNotFake: ['nextTick', 'setImmediate', 'setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'queueMicrotask'] });
    const { mail, prisma } = aMailService();
    await mail.sendTeamUpdateAllIn(FATIMA, 'Is the memo on the Sugar bill on its way?', ['Ngozi Eze'], 'http://localhost/grounds/g-na/session/1', undefined, true, 'National Assembly');
    jest.setSystemTime(new Date('2027-01-09T07:00:00Z'));
    await new HeldMailCron(prisma, mail).sendWhatIsDue();
    expect(sendMail.mock.calls.map((c) => c[0].subject)).toEqual(['Everybody answered your question: National Assembly']);
  });
});

/** ONE MESSAGE A DAY AT MOST (Hafsah, the Busara brief, "The burden test"): news after the day's message goes inside tomorrow's, as one mail. */
describe('news after the day\'s message goes inside the next day\'s', () => {
  const fake = (at: string) => jest.useFakeTimers({ now: new Date(at), doNotFake: ['nextTick', 'setImmediate', 'setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'queueMicrotask'] });

  it('her check-in opened this morning and the team finished in the afternoon: one mail today, and one tomorrow with both in it', async () => {
    fake('2027-01-12T09:00:00Z');
    const { mail, prisma, scheduled } = aMailService();
    await mail.sendSessionReady(FATIMA, 'Federal requests', 'http://localhost/checkin/c-1');
    await mail.sendTeamUpdateAllIn(FATIMA, 'Is the memo on the Sugar bill on its way?', ['Ngozi Eze'], 'http://localhost/grounds/g-na/session/1', undefined, true, 'National Assembly');
    await new HeldMailCron(prisma, mail).sendWhatIsDue();
    expect(sendMail).toHaveBeenCalledTimes(1);
    expect(scheduled.rows).toHaveLength(1);

    jest.setSystemTime(new Date('2027-01-13T07:15:00Z'));
    await mail.sendSessionReady(FATIMA, 'National Assembly', 'http://localhost/checkin/c-2');
    await new HeldMailCron(prisma, mail).sendWhatIsDue();
    jest.setSystemTime(new Date('2027-01-13T09:00:00Z'));
    await new HeldMailCron(prisma, mail).sendWhatIsDue();
    expect(sendMail).toHaveBeenCalledTimes(2);
    const second = sendMail.mock.calls[1][0];
    expect(second.subject).toMatch(/, and one more message$/);
    expect(second.text).toContain('Is the memo on the Sugar bill on its way?');
  });

  it('with nothing else tomorrow, it is tomorrow\'s one mail', async () => {
    fake('2027-01-12T09:00:00Z');
    const { mail, prisma } = aMailService();
    await mail.sendSessionReady(FATIMA, 'Federal requests', 'http://localhost/checkin/c-1');
    await mail.sendTeamUpdateAllIn(FATIMA, 'Is the memo on the Sugar bill on its way?', ['Ngozi Eze'], 'http://localhost/grounds/g-na/session/1', undefined, true, 'National Assembly');
    jest.setSystemTime(new Date('2027-01-13T09:00:00Z'));
    await new HeldMailCron(prisma, mail).sendWhatIsDue();
    expect(sendMail.mock.calls.map((c) => c[0].subject).slice(1)).toEqual(['Everybody answered your question: National Assembly']);
  });
});

import { readFileSync } from 'fs';
import { join } from 'path';
import { inQuietHours, nextAllowedMoment, DEFAULT_QUIET_BEFORE } from './nothing-lands-at-3am';

/**
 * NOTHING LANDS AT 3AM, AND NOTHING IS LOST EITHER. The file was always called nothing-lands-at-3am
 * and one sender of many asked it - and that sender dropped the mail. A held message is SENT, not
 * merely not sent at 3am: that is the assertion this whole batch turns on.
 */
const strip = (s: string) => s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
const service = strip(readFileSync(join(__dirname, 'email.service.ts'), 'utf8'));
const cron = strip(readFileSync(join(__dirname, 'held-mail.cron.ts'), 'utf8'));
const digest = strip(readFileSync(join(__dirname, 'round-digest.service.ts'), 'utf8'));

describe('the next allowed moment', () => {
  it('is the start of the next hour inside the window, in the recipient\'s own zone', () => {
    const at3amLagos = new Date('2026-09-11T02:30:00Z'); // 03:30 in Africa/Lagos (UTC+1)
    const next = nextAllowedMoment(at3amLagos, 'Africa/Lagos', null);
    expect(next.toISOString()).toBe(`2026-09-11T${String(DEFAULT_QUIET_BEFORE - 1).padStart(2, '0')}:00:00.000Z`);
    expect(inQuietHours(next, 'Africa/Lagos', null)).toBe(false);
  });
  it('and inside the window nothing is held', () => {
    expect(inQuietHours(new Date('2026-09-11T12:00:00Z'), 'Europe/London', null)).toBe(false);
    expect(inQuietHours(new Date('2026-09-11T22:30:00Z'), 'Europe/London', null)).toBe(true);
  });
});

describe('every sender', () => {
  it('asks the one rule, and a refused mail is written down with its moment rather than dropped', () => {
    /* Changed 18 October (Drop Access run 1, item 12): a mail somebody asked for is held in the night too ("Joseph Kariuki has checked in" went at 2:30am in Nairobi). Only the way back in and the running of the product go at any hour. */
    /* Changed 2 November (the four weeks after a free trial): the mail about paying, split out of "asked for" so a pause never stops it, is held in the night exactly as it was. */
    /* Changed 26 November: a mail that answers what somebody asked this very moment (answeringNow: a report they just asked for, the year-end files they just asked for) goes at once, as staging already does. */
    expect(service).toMatch(/if \(!context\?\.answeringNow && sender && \(whatThisMailIs\(sender\) === 'we decided to send it' \|\| whatThisMailIs\(sender\) === 'asked for' \|\| whatThisMailIs\(sender\) === 'about paying'\)\) \{\s*const held = await this\.holdForTheMorning\(/);
    expect(service).toMatch(/scheduledEmail\.create\(\{\s*data: \{ toAddress: options\.to, subject: options\.subject, html: options\.html, sender, context: [^,]+, notBefore(?:, \.\.\.this\.heldCopyOfTheFiles\(options\))? \}/);
  });
  it('and the sweep sends what is due, once, under its own lock', () => {
    expect(cron).toMatch(/@Cron\('\*\/15 \* \* \* \*', \{ timeZone: 'UTC' \}\)/);
    expect(cron).toContain('CronLock.HELD_MAIL');
    /* Changed 11 November (held introduction never went after the person's quiet hours were widened): the sweep also takes a mail held for quiet hours and asks the person's hours again (email.mayGoNow), and reads "now" from the one clock that a local test run may move (common/the-clock.ts). */
    expect(cron).toMatch(/where: \{ sentAt: null, OR: \[\{ notBefore: \{ lte: theQuietHoursNow\(\) \} \}, \{ context: \{ path: \['heldFor'\], equals: 'quiet-hours' \} \}\] \}/);
    expect(cron).toContain('this.email.mayGoNow(row.toAddress)');
    /* Changed 19 October (point 7, finding 3): the row is taken first, only where nobody has taken it, and then sent, so two runs never both decide it. a-held-email-is-one-decision.spec.ts reads it run. */
    /* Changed for recording 18, F5.E5: each row is still taken first, alone; the rows taken for one person then go together (what-is-held-for-one-person-goes-as-one-mail.spec.ts). */
    expect(cron).toMatch(/const claimed = await this\.prisma\.scheduledEmail\.updateMany\(\{ where: \{ id: row\.id, sentAt: null \}, data: \{ sentAt: new Date\(\) \} \}\)[\s\S]*?if \(!claimed\?\.count\) continue;[\s\S]*?taken\.push\(row\);[\s\S]*?await this\.email\.deliverHeld\(taken\);/);
  });
  it('the digest no longer drops a mail for the hour', () => {
    expect(digest).toMatch(/if \(refuse && refuse !== 'quiet_hours'\)/);
  });
  it('and the session-ready sweep holds its own lock, not the daily reminders\'', () => {
    const grounds = strip(readFileSync(join(__dirname, '..', 'grounds', 'grounds.cron.ts'), 'utf8'));
    expect(grounds).toMatch(/withAdvisoryLock\(CronLock\.SESSION_READY, async \(\) => this\.sendSessionReadyNotificationsInner\(\)\)/);
    expect(grounds.match(/CronLock\.SEND_REMINDERS/g)?.length).toBe(1);
  });
});

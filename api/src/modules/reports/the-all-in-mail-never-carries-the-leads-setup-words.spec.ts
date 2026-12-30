import { ReportsService } from './reports.service';
import { EmailService } from '../email/email.service';

/**
 * THE ALL-IN MAIL NEVER CARRIES THE LEAD'S SETUP WORDS (Msingi round 7, mails 25 and 26; the final review, item 1).
 *
 * Fatuma, the one person asked in Baraka's weekly spend check-in, read in "Your team has all checked in": "Fatuma Bello sending the
 * depots' weekly spend every Friday. When asked who is part of this, the answer was taken to mean this. Fatuma Bello, finance officer..."
 * The mail printed the raw brief, the lead's setup answers included. Each reader now reads the line the invitation reads
 * (theLineAboutItFor): the person asked reads what was written for the people in it, and Baraka reads his own brief's line, without
 * the setup answers. Rendered here through the real mail, for each of them.
 */
const BRIEF = 'Fatuma Bello sending the depots\' weekly spend every Friday. When asked who is part of this, the answer was taken to mean this. Fatuma Bello, finance officer. When asked what this is aiming at, the answer was taken to mean this. Keep the month\'s spend and what is left of the budget in one place.';
const TOLD = 'Each Friday you send the weekly spend for the branches. This check-in is for keeping the month\'s spend and what is left of the budget in one place.';

const people = [
  { id: 'baraka', email: 'baraka@x.test', userId: 'u-baraka', partyType: 'INITIATOR', inviteToken: null, user: { passwordHash: 'h', firstName: 'Baraka', lastName: 'Mutua' } },
  { id: 'fatuma', email: 'fatuma@x.test', userId: 'u-fatuma', partyType: 'PARTICIPANT', inviteToken: null, user: { passwordHash: 'h', firstName: 'Fatuma', lastName: 'Bello' } },
];

async function theAllInMails(told: string | null) {
  const mails: { to: string; text: string }[] = [];
  const mailer: any = { sendEmail: async (m: any) => { mails.push({ to: m.to, text: m.html.replace(/<[^>]+>/g, ' ').replace(/&#39;/g, '\'').replace(/\s+/g, ' ').trim() }); }, layout: (h: string) => h };
  const answered = [{ participantId: 'fatuma', status: 'COMPLETED' }];
  const service: any = Object.create(ReportsService.prototype);
  service.prisma = {
    /* With its check-ins where they are asked for, as the database gives them to the round's one count (theRoundOn). */
    ground: { findUnique: jest.fn(async (a: any) => ({ id: 'g', label: 'Weekly spend', initiatorId: 'u-baraka', scenario: 'TEAM_UPDATES', brief: BRIEF, toldToParticipants: told, participants: people,
      ...(a?.select?.checkIns ? { checkIns: answered.map((c: any, i: number) => ({ id: `c-${i}`, ...c, sessionNumber: 1, turns: [{ id: `t-${i}` }] })) } : {}) })) },
    reportNotice: { findMany: jest.fn(async () => []), create: jest.fn(async () => ({})), deleteMany: jest.fn() },
    groundParticipant: {
      findMany: jest.fn(async ({ where }: any) => (where?.groundId ? people.map((p) => ({ ...p, checkIns: answered.filter((c) => c.participantId === p.id).map((c) => ({ ...c, sessionNumber: 1, turns: [{ id: 't' }] })) })) : [])),
    },
    checkIn: { findMany: jest.fn(async ({ where }: any) => (where.closedReason ? [] : answered)) },
  };
  service.config = { get: () => 'http://localhost:5196' };
  service.email = {
    sendReportReady: async () => undefined,
    sendTeamUpdateAllIn: (...a: any[]) => (EmailService.prototype as any).sendTeamUpdateAllIn.apply(mailer, a),
  };
  service.logger = { log: jest.fn(), error: jest.fn() };
  service.theInsightFor = jest.fn(async () => null);
  service.theReportReadySubject = jest.fn(async () => undefined);
  await service.tellThemTheReportIsReady('g', 1);
  return (to: string) => mails.find((m) => m.to === to)?.text ?? '';
}

describe('"Your team has all checked in", as each reader reads it', () => {
  it('Fatuma, who was asked, reads that her answers are in it, never the lead\'s card line or setup answers', async () => {
    const fatuma = (await theAllInMails(TOLD))('fatuma@x.test');
    console.log(`WHAT FATUMA READS: ${fatuma}`);
    /* Changed 30 December 2026 (every email looks right): the mail says the report is ready and her answers are in it; what the check-in is for is on the report it opens. */
    expect(fatuma).toContain('The report is ready');
    expect(fatuma).toContain('Your answers are in it.');
    expect(fatuma).not.toMatch(/When asked|Fatuma Bello sending|finance officer|taken to mean/);
  });

  it('Baraka, who runs it, reads his own line without his setup answers', async () => {
    const baraka = (await theAllInMails(TOLD))('baraka@x.test');
    console.log(`WHAT BARAKA READS: ${baraka}`);
    expect(baraka).toContain('Fatuma Bello sending the depots\' weekly spend every Friday.');
    expect(baraka).not.toMatch(/When asked|taken to mean/);
  });

  it('with nothing written for the team yet, Fatuma still never reads the setup answers', async () => {
    const fatuma = (await theAllInMails(null))('fatuma@x.test');
    expect(fatuma).toContain('Your answers are in it.');
    expect(fatuma).not.toMatch(/When asked|Fatuma Bello sending|finance officer|taken to mean/);
  });
});

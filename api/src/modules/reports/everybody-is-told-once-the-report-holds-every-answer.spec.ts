import { ReportsService } from './reports.service';
import { ReportsListener } from './reports.listener';
import { EmailService } from '../email/email.service';
import { THE_ASSESSMENT_KIND } from '../conversation/the-assessment';
import { whenWhatItReadCameIn, theAnswersItHasNotRead } from './a-report-is-rebuilt-when-something-new-comes-in';

/**
 * EVERYBODY IS TOLD ONCE THE REPORT HOLDS EVERY ANSWER, AND EVERYBODY IS TOLD THE SAME THING (Msingi round 9, R9-11).
 *
 * In a real run Kito and Tobi were emailed at 08:51 that session 2's report "found nothing that people see differently"; 38 minutes later
 * Baraka, Imani and Lerato were told the same report "found one difference still open". A close writes its lines only once its assessment
 * is ready, and the guard before sharing counted only new lines, so the report was shared before the last answers were read into it.
 * Now a session's report is told to nobody until it was written from every answer of the session, read from the report's own stamp.
 */
const at = (hhmm: string) => new Date(`2026-12-03T${hhmm}:00Z`);
const assessedAt = (hhmm: string) => ({ kind: THE_ASSESSMENT_KIND, version: 1, measure: { modelCalls: 1, msFromCloseToReady: 60_000, readyAt: at(hhmm).toISOString(), modelFailed: false } });

const PEOPLE = [
  { id: 'p-baraka', userId: 'u-baraka', email: 'baraka@msingi.test', firstName: 'Baraka' },
  { id: 'p-imani', userId: 'u-imani', email: 'imani@msingi.test', firstName: 'Imani' },
  { id: 'p-lerato', userId: 'u-lerato', email: 'lerato@msingi.test', firstName: 'Lerato' },
  { id: 'p-kito', userId: 'u-kito', email: 'kito@msingi.test', firstName: 'Kito' },
  { id: 'p-tobi', userId: 'u-tobi', email: 'tobi@msingi.test', firstName: 'Tobi' },
];

/* What the report says, before and after Kito's and Tobi's answers are read into it. */
const NOTHING_DIFFERENT = { state: 'final', whereThingsStand: { agreed: 2, stillOpen: 0, settled: ['The depot counts are in.'], open: [], openWithReasons: [] }, theConversationWorthHaving: null };
const ONE_DIFFERENCE = {
  state: 'final',
  whereThingsStand: {
    agreed: 2, stillOpen: 1, settled: ['The depot counts are in.'], open: ['Whether the Thika depot spend was sent on Monday.'],
    openWithReasons: [{ topic: 'Whether the Thika depot spend was sent on Monday.', settledBy: 'Ask Lerato for the Monday email.', positions: [], restsOn: [], atStake: null }],
  },
  theConversationWorthHaving: 'Was the Thika depot spend sent on Monday, and who has the email?',
};

function aRound() {
  const sent: { to: string; html: string; subject: string }[] = [];
  const prismaForMail: any = {
    notification: { create: jest.fn(async () => ({})), findMany: jest.fn(async () => []) }, whatsAppSend: { findMany: jest.fn(async () => []) },
    person: { findMany: jest.fn(async () => []), findFirst: jest.fn(async () => null) }, user: { findUnique: jest.fn(async () => null), findMany: jest.fn(async () => []) },
    emailPreference: { findMany: jest.fn(async () => []) }, emailAddressPreference: { findUnique: jest.fn(async () => null), upsert: jest.fn(async () => ({ unsubscribeToken: 't' })) },
    emailDelivery: { findFirst: jest.fn(async () => null) }, groundParticipant: { findUnique: jest.fn(async () => null) }, scheduledEmail: { create: jest.fn() },
  };
  const email: any = new EmailService({ get: (k: string) => (k === 'resend.frontendUrl' ? 'https://app.test' : undefined) } as any, {} as any, prismaForMail);
  email.isDev = () => false;
  email.theResendClient = () => ({ emails: { send: jest.fn(async (m: any) => { sent.push({ to: Array.isArray(m.to) ? m.to[0] : m.to, html: m.html, subject: m.subject }); return { data: { id: 'x' }, error: null }; }) } });
  email.delivery = { recordSend: jest.fn(async () => undefined) };
  email.holdForTheMorning = jest.fn(async () => false);
  email.writeItDown = jest.fn(async () => undefined);

  const ground = {
    id: 'g-spend', label: 'Depot spend', organizationId: 'org-msingi', initiatorId: 'u-baraka', scenario: 'ALIGNMENT', brief: '', simplerWords: false,
    participants: PEOPLE.map((p) => ({ id: p.id, userId: p.userId, email: p.email, inviteToken: null, wantsTheReport: null, user: { passwordHash: 'h', firstName: p.firstName, lastName: null } })),
  };
  /* The finished check-ins of session 2, each with its assessment, or none while it is being read. */
  const closes: Record<string, unknown> = { 'p-baraka': assessedAt('08:20'), 'p-imani': assessedAt('08:25'), 'p-lerato': assessedAt('08:30'), 'p-kito': null, 'p-tobi': null };
  const stored = { builtAt: at('08:30'), says: NOTHING_DIFFERENT as any };
  const prisma: any = {
    ground: { findUnique: jest.fn(async () => ground) },
    report: { findUnique: jest.fn(async () => ({ builtAt: stored.builtAt })) },
    reportNotice: { findMany: jest.fn(async () => []), create: jest.fn(async () => ({})), deleteMany: jest.fn(async () => ({})) },
    checkIn: {
      findMany: jest.fn(async ({ where }: any) => {
        if (where?.status?.in) return PEOPLE.map((p) => ({ participantId: p.id }));
        if (where?.isSetup === false && where?.sessionNumber === 2) return Object.entries(closes).map(([participantId, sessionReport]) => ({ participantId, sessionReport }));
        return [];
      }),
    },
  };
  const service: any = new ReportsService(prisma, {} as any, {} as any, email, { get: () => 'https://app.test' } as any, { emit: () => Promise.resolve() } as any, {} as any, { tell: async () => [] } as any);
  service.sessionReport = jest.fn(async () => stored.says);
  /* A rewrite reads every finished check-in whose assessment is ready, and is stamped with when what it read came in. */
  const rewrite = (readAt: Date) => {
    stored.builtAt = whenWhatItReadCameIn([], [], readAt, Object.values(closes).map((sessionReport) => ({ sessionReport })));
    stored.says = Object.values(closes).every(Boolean) ? ONE_DIFFERENCE : NOTHING_DIFFERENT;
  };
  return { service, sent, closes, stored, rewrite, prisma };
}
const text = (html: string) => html.replace(/<style[\s\S]*?<\/style>/gi, ' ').replace(/<[^>]+>/g, ' ').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&').replace(/\s+/g, ' ');

describe("two people's closes arrive after the report was written", () => {
  it('nobody is told while their answers are still being read', async () => {
    const r = aRound();
    expect(await theAnswersItHasNotRead(r.prisma, { groundId: 'g-spend', builtAt: r.stored.builtAt }, 2)).toEqual({ beingRead: 2, cameInAfter: 0 });
    expect(await r.service.tellThemTheReportIsReady('g-spend', 2)).toEqual({ attempted: 0, failed: 0 });
    expect(r.sent).toHaveLength(0);
  });

  it('nobody is told once their answers are ready but the report was written before them', async () => {
    const r = aRound();
    r.closes['p-kito'] = assessedAt('08:49');
    r.closes['p-tobi'] = assessedAt('08:50');
    expect(await theAnswersItHasNotRead(r.prisma, { groundId: 'g-spend', builtAt: r.stored.builtAt }, 2)).toEqual({ beingRead: 0, cameInAfter: 2 });
    expect(await r.service.tellThemTheReportIsReady('g-spend', 2)).toEqual({ attempted: 0, failed: 0 });
    expect(r.sent).toHaveLength(0);
  });

  it('a rewrite that ran before their answers were ready still holds the share; the one after it shares it', async () => {
    const r = aRound();
    r.closes['p-kito'] = assessedAt('08:49');
    r.rewrite(at('08:48'));
    r.closes['p-tobi'] = assessedAt('08:50');
    expect(await r.service.tellThemTheReportIsReady('g-spend', 2)).toEqual({ attempted: 0, failed: 0 });
    r.rewrite(at('08:51'));
    expect(r.stored.builtAt).toEqual(at('08:50'));
    expect((await r.service.tellThemTheReportIsReady('g-spend', 2)).attempted).toBe(5);
  });

  it('after the rewrite all five are told at once, and every one of them reads the same first insight', async () => {
    const r = aRound();
    r.closes['p-kito'] = assessedAt('08:49');
    r.closes['p-tobi'] = assessedAt('08:50');
    r.rewrite(at('08:52'));
    await r.service.tellThemTheReportIsReady('g-spend', 2);
    expect(r.sent.map((m) => m.to).sort()).toEqual(PEOPLE.map((p) => p.email).sort());
    for (const m of r.sent) {
      const read = text(m.html);
      console.log(`${m.to.toUpperCase()} READS\n${m.subject}\n${read.slice(0, 400)}`);
      expect(read).toContain('The people in "Depot spend" differ on "Whether the Thika depot spend was sent on Monday".');
      expect(read).not.toMatch(/nothing that people see differently/i);
    }
  });

  it('release writes the report again first when answers came in after it, then shares it', async () => {
    const r = aRound();
    r.closes['p-kito'] = assessedAt('08:49');
    r.closes['p-tobi'] = assessedAt('08:50');
    const report = { id: 'r1', groundId: 'g-spend', releasedAt: new Date('2026-11-26T09:00:00Z'), releasedSessions: [1], builtAt: r.stored.builtAt };
    r.prisma.ground.findFirst = jest.fn(async () => ({ ...(await r.prisma.ground.findUnique()), report }));
    r.prisma.recordEntry = { findFirst: jest.fn(async () => null) };
    r.prisma.groundDocument = { findFirst: jest.fn(async () => null) };
    r.prisma.checkIn.aggregate = jest.fn(async () => ({ _max: { sessionNumber: 2 } }));
    r.prisma.report.update = jest.fn(async ({ data }: any) => ({ ...report, ...data }));
    r.service.synthesize = jest.fn(async () => r.rewrite(at('08:52')));
    r.service.wordTheReadsFor = jest.fn(async () => []);
    await r.service.release('g-spend', 'org-msingi');
    expect(r.service.synthesize).toHaveBeenCalledTimes(1);
    expect(r.sent).toHaveLength(5);
    expect(r.prisma.report.update).toHaveBeenCalledWith(expect.objectContaining({ data: expect.objectContaining({ releasedSessions: [1, 2] }) }));
  });

  it('release holds the share, and writes nothing again, while an answer is still being read', async () => {
    const r = aRound();
    const report = { id: 'r1', groundId: 'g-spend', releasedAt: new Date('2026-11-26T09:00:00Z'), releasedSessions: [1], builtAt: r.stored.builtAt };
    r.prisma.ground.findFirst = jest.fn(async () => ({ ...(await r.prisma.ground.findUnique()), report }));
    r.prisma.recordEntry = { findFirst: jest.fn(async () => null) };
    r.prisma.groundDocument = { findFirst: jest.fn(async () => null) };
    r.prisma.checkIn.aggregate = jest.fn(async () => ({ _max: { sessionNumber: 2 } }));
    r.prisma.report.update = jest.fn();
    r.service.synthesize = jest.fn();
    await r.service.release('g-spend', 'org-msingi');
    expect(r.service.synthesize).not.toHaveBeenCalled();
    expect(r.sent).toHaveLength(0);
    expect(r.prisma.report.update).not.toHaveBeenCalled();
  });
});

describe('somebody who finishes a session that has not been shared yet is not told it is ready', () => {
  function aListener(report: any) {
    const tell = jest.fn(async () => ({ attempted: 1, failed: 0 }));
    const prisma: any = {
      report: { findUnique: jest.fn(async () => report) },
      recordEntry: { count: jest.fn(async () => 3) },
      checkIn: { count: jest.fn(async () => 3), findMany: jest.fn(async () => []) },
    };
    const listener: any = new ReportsListener(prisma, { isSessionReadyForReport: jest.fn(async () => false) } as any, { synthesize: jest.fn(async () => ({})), tellThemTheReportIsReady: tell } as any, {} as any, { get: () => 'http://x' } as any);
    listener.warmTheReads = jest.fn(async () => undefined);
    listener.thereIsNothingToWriteAReportFrom = jest.fn(async () => false);
    return { listener, tell };
  }

  it('Kito finishes session 2 while the others are still in it: session 1 was shared, session 2 was not, so he is told nothing yet', async () => {
    const { listener, tell } = aListener({ releasedAt: new Date('2026-11-26T09:00:00Z'), releasedSessions: [1] });
    await listener.onTheAssessmentReady({ checkInId: 'ci-kito-2', groundId: 'g-spend', participantId: 'p-kito', sessionNumber: 2, howItEnded: 'finished by the person' });
    expect(tell).not.toHaveBeenCalled();
  });

  it('somebody who finishes after session 2 was shared is still told', async () => {
    const { listener, tell } = aListener({ releasedAt: new Date('2026-11-26T09:00:00Z'), releasedSessions: [1, 2] });
    await listener.onTheAssessmentReady({ checkInId: 'ci-kito-2', groundId: 'g-spend', participantId: 'p-kito', sessionNumber: 2, howItEnded: 'finished by the person' });
    expect(tell).toHaveBeenCalledWith('g-spend', 2, 'p-kito');
  });
});

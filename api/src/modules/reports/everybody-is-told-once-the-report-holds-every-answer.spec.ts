import { ReportsService } from './reports.service';
import { ReportsListener } from './reports.listener';
import { EmailService } from '../email/email.service';
import { THE_ASSESSMENT_KIND } from '../conversation/the-assessment';
import { theAnswersItHasNotRead } from './a-report-is-rebuilt-when-something-new-comes-in';

/**
 * EVERYBODY IS TOLD ONCE THE REPORT HOLDS EVERY ANSWER, AND EVERYBODY IS TOLD THE SAME THING (Msingi round 9, R9-11).
 *
 * In a real run Kito and Tobi were emailed at 08:51 that session 2's report "found nothing that people see differently"; 38 minutes later
 * Baraka, Imani and Lerato were told the same report "found one difference still open". A close writes its lines only once its assessment
 * is ready, and the guard before sharing counted only new lines, so the report was shared before the last answers were read into it.
 * Now a session's report is told to nobody until it was written from every answer of the session, read from the report's own stamp.
 */
const at = (hhmm: string) => new Date(`2026-12-03T${hhmm}:00Z`);
/* An assessment as the read writes it: what they said in it, and when it was said ready. */
const assessedAt = (hhmm: string) => ({ kind: THE_ASSESSMENT_KIND, version: 1, messages: [{ n: 1, where: 'check-in', words: 'Their answer.' }], measure: { modelCalls: 1, msFromCloseToReady: 60_000, readyAt: at(hhmm).toISOString(), modelFailed: false } });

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
  /* What a close owes, when the model could not read it. */
  const owed: Record<string, unknown> = {};
  const prisma: any = {
    /* With everybody's check-ins 1 and 2, finished, where they are asked for, as the database returns them (the round's one count reads them so). */
    ground: { findUnique: jest.fn(async (args?: any) => ({ ...ground, ...(args?.select?.checkIns ? { checkIns: PEOPLE.flatMap((p) => [1, 2].map((n) => ({
      id: `ci-${p.id.slice(2)}-${n}`, participantId: p.id, sessionNumber: n, status: 'COMPLETED', createdAt: new Date(`2026-11-${n === 1 ? 19 : 26}T08:00:00Z`), availableFrom: new Date(`2026-11-${n === 1 ? 19 : 26}T08:00:00Z`), completedAt: n === 1 ? new Date('2026-11-19T09:00:00Z') : at('08:10'), turns: [{ id: `t-${p.id}-${n}` }],
    }))) } : {}) })) },
    report: { findUnique: jest.fn(async () => ({ builtAt: stored.builtAt })) },
    reportNotice: { findMany: jest.fn(async () => []), create: jest.fn(async () => ({})), deleteMany: jest.fn(async () => ({})) },
    checkIn: {
      findMany: jest.fn(async ({ where }: any) => {
        if (where?.status?.in) return PEOPLE.map((p) => ({ participantId: p.id }));
        /* Changed 12 December 2026: the test of something new (somethingNewCameIn) now reads every session's answers by their ready
           time, so the mock answers a read without a session too. */
        /* Changed 20 December 2026 (one-source audit, R5): whether an answer is still being read is the read's one owner's (theAnswersStillBeingRead),
           which reads each close with its id and their words, so the rows carry them, as the database gives them. */
        if (where?.isSetup === false && (where?.sessionNumber === 2 || where?.sessionNumber === undefined)) return Object.entries(closes).map(([participantId, sessionReport]) => ({
          id: `ci-${participantId.slice(2)}-2`, participantId, sessionReport, writesOwed: owed[participantId] ?? null, status: 'COMPLETED', completedAt: at('08:10'),
          turns: [{ id: `t-${participantId}-2`, content: 'Their answer.' }], participant: { nameGiven: null, user: { firstName: PEOPLE.find((p) => p.id === participantId)?.firstName ?? null } },
        }));
        return [];
      }),
    },
  };
  const service: any = new ReportsService(prisma, {} as any, {} as any, email, { get: () => 'https://app.test' } as any, { emit: () => Promise.resolve() } as any, {} as any, { tell: async () => [] } as any);
  service.sessionReport = jest.fn(async () => stored.says);
  /* A rewrite reads every finished check-in whose assessment is ready, and is stamped with when it read the record.
     Changed 24 December (one-source plan, step 3): stamped with when it read, not with when the newest thing it read came in; that stamp went
     with the hourly catch-up that compared it. An answer ready after the read is still one it has not read. */
  const rewrite = (readAt: Date) => {
    stored.builtAt = readAt;
    stored.says = Object.values(closes).every(Boolean) ? ONE_DIFFERENCE : NOTHING_DIFFERENT;
  };
  return { service, sent, closes, stored, rewrite, prisma, owed };
}
const text = (html: string) => html.replace(/<style[\s\S]*?<\/style>/gi, ' ').replace(/<[^>]+>/g, ' ').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&').replace(/\s+/g, ' ');

describe("two people's closes arrive after the report was written", () => {
  it('nobody is told while their answers are still being read', async () => {
    const r = aRound();
    expect(await theAnswersItHasNotRead(r.prisma, { groundId: 'g-spend', builtAt: r.stored.builtAt }, 2)).toEqual({ beingRead: 2, cameInAfter: 0, owed: 0 });
    expect(await r.service.tellThemTheReportIsReady('g-spend', 2)).toEqual({ attempted: 0, failed: 0 });
    expect(r.sent).toHaveLength(0);
  });

  it('nobody is told once their answers are ready but the report was written before them', async () => {
    const r = aRound();
    r.closes['p-kito'] = assessedAt('08:49');
    r.closes['p-tobi'] = assessedAt('08:50');
    expect(await theAnswersItHasNotRead(r.prisma, { groundId: 'g-spend', builtAt: r.stored.builtAt }, 2)).toEqual({ beingRead: 0, cameInAfter: 2, owed: 0 });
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
    expect(r.stored.builtAt).toEqual(at('08:51'));
    expect((await r.service.tellThemTheReportIsReady('g-spend', 2)).attempted).toBe(5);
  });

  it('an answer given before ready times were kept is read once the report is written after it closed (25 December 2026)', async () => {
    const answers = (completedAt: Date | null) => ({ checkIn: { findMany: async () => [{ id: 'ci-1', participantId: 'p-1', completedAt, sessionReport: null, writesOwed: null }] } });
    const read = (completedAt: Date | null) => theAnswersItHasNotRead(answers(completedAt), { groundId: 'g-spend', builtAt: at('09:00') }, 1, new Date('2026-12-25T09:00:00Z'));
    expect((await read(at('08:10'))).cameInAfter).toBe(0);
    expect((await read(at('09:10'))).cameInAfter).toBe(1);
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
      expect(read).toContain('People see “Whether the Thika depot spend was sent on Monday” differently. The main thing in Depot spend');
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
    r.prisma.report.findUnique = jest.fn(async () => ({ ...report, builtAt: r.stored.builtAt }));
    r.prisma.report.update = jest.fn(async ({ data }: any) => ({ ...report, ...data }));
    r.service.synthesize = jest.fn(async () => r.rewrite(at('08:52')));
    r.service.wordTheReadsFor = jest.fn(async () => []);
    await r.service.release('g-spend', 'org-msingi');
    expect(r.service.synthesize).toHaveBeenCalledTimes(1);
    expect(r.sent).toHaveLength(5);
    expect(r.prisma.report.update).toHaveBeenCalledWith(expect.objectContaining({ data: expect.objectContaining({ releasedSessions: [1, 2] }) }));
  });

  /* Recording 13, F2.6: "Your team has all checked in on Federal requests" for check-in 1 waited behind a rewrite of the report and reached
     Hajiya Fatima two days after the check-in closed. A share whose report already holds every answer waits no longer than a model call. */
  it('release waits for a rewrite no longer than a model call may take, and shares the report that holds every answer', async () => {
    const r = aRound();
    r.closes['p-kito'] = assessedAt('08:49');
    r.closes['p-tobi'] = assessedAt('08:50');
    r.rewrite(at('08:52'));
    const report = { id: 'r1', groundId: 'g-spend', releasedAt: new Date('2026-11-26T09:00:00Z'), releasedSessions: [1], builtAt: r.stored.builtAt };
    r.prisma.ground.findFirst = jest.fn(async () => ({ ...(await r.prisma.ground.findUnique()), report }));
    r.prisma.recordEntry = { findFirst: jest.fn(async () => null) };
    r.prisma.groundDocument = { findFirst: jest.fn(async () => null) };
    r.prisma.report.update = jest.fn(async ({ data }: any) => ({ ...report, ...data }));
    r.service.wordTheReadsFor = jest.fn(async () => []);
    (r.service as any).anthropic = { ...((r.service as any).anthropic ?? {}), theLongestCall: 30 };
    let finish: () => void = () => undefined;
    r.service.synthesize = jest.fn(() => new Promise<any>((go) => { finish = () => go(undefined); }));
    await r.service.release('g-spend', 'org-msingi');
    expect(r.service.synthesize).toHaveBeenCalledTimes(1);
    expect(r.sent).toHaveLength(5);
    finish();
    await new Promise((go) => setTimeout(go, 20));
    expect(r.sent).toHaveLength(5);
  });

  it('release holds the share, and writes nothing again, while an answer is still being read', async () => {
    const r = aRound();
    const report = { id: 'r1', groundId: 'g-spend', releasedAt: new Date('2026-11-26T09:00:00Z'), releasedSessions: [1], builtAt: r.stored.builtAt };
    r.prisma.ground.findFirst = jest.fn(async () => ({ ...(await r.prisma.ground.findUnique()), report }));
    r.prisma.recordEntry = { findFirst: jest.fn(async () => null) };
    r.prisma.groundDocument = { findFirst: jest.fn(async () => null) };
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
    await listener.onceItIsReadOntoTheBoard({ checkInId: 'ci-kito-2', groundId: 'g-spend', participantId: 'p-kito', sessionNumber: 2, howItEnded: 'finished by the person' });
    expect(tell).not.toHaveBeenCalled();
  });

  it('somebody who finishes after session 2 was shared is still told', async () => {
    const { listener, tell } = aListener({ releasedAt: new Date('2026-11-26T09:00:00Z'), releasedSessions: [1, 2] });
    await listener.onceItIsReadOntoTheBoard({ checkInId: 'ci-kito-2', groundId: 'g-spend', participantId: 'p-kito', sessionNumber: 2, howItEnded: 'finished by the person' });
    expect(tell).toHaveBeenCalledWith('g-spend', 2, 'p-kito');
  });
});

describe('an answer the model could not read holds nobody (11 December 2026)', () => {
  it('a close whose assessment is owed is not counted as being read, so the others are not held for it', async () => {
    const r = aRound();
    r.owed['p-tobi'] = [{ step: 'the assessment', tries: 3, firstFailedAt: '2026-12-08T08:40:00Z', lastError: 'the model could not read the conversation', nextTryAt: '2026-12-08T11:40:00Z' }];
    expect(await theAnswersItHasNotRead(r.prisma, { groundId: 'g-spend', builtAt: r.stored.builtAt }, 2)).toEqual({ beingRead: 1, cameInAfter: 0, owed: 1 });
    r.owed['p-kito'] = r.owed['p-tobi'];
    expect(await theAnswersItHasNotRead(r.prisma, { groundId: 'g-spend', builtAt: r.stored.builtAt }, 2)).toEqual({ beingRead: 0, cameInAfter: 0, owed: 2 });
  });

  it('when the owed assessment lands, its ready time is newer than the report, which is read again', async () => {
    const r = aRound();
    r.closes['p-kito'] = assessedAt('08:28');
    r.closes['p-tobi'] = assessedAt('09:10');
    expect(await theAnswersItHasNotRead(r.prisma, { groundId: 'g-spend', builtAt: r.stored.builtAt }, 2)).toEqual({ beingRead: 0, cameInAfter: 1, owed: 0 });
  });
});

describe('the record changing does not write a report for an answer its own event is about to write it for (month run 11, 12 December 2026)', () => {
  /* Changed 24 December (one-source plan, step 3): the hourly catch-up and its test of ready times are gone. The record-changed event writes the
     story again when the record moved, and never while an answer is still being read, whose own finish writes it (writeTheStoryAgain). */
  it('a close whose lines are written but whose ready is not said yet does not write the report; once ready is said, it does', async () => {
    const r = aRound();
    r.service.synthesize = jest.fn(async () => undefined);
    /* Kito's close: its lines are on the record, its assessment built and not yet said ready; Tobi's is still being read. */
    r.closes['p-kito'] = { kind: THE_ASSESSMENT_KIND, version: 1, measure: { modelCalls: 1, msFromCloseToReady: 60_000, modelFailed: false } };
    await r.service.writeTheStoryAgain('g-spend');
    expect(r.service.synthesize).not.toHaveBeenCalled();
    r.closes['p-kito'] = assessedAt('08:45');
    r.closes['p-tobi'] = assessedAt('08:46');
    await r.service.writeTheStoryAgain('g-spend');
    /* Changed 26 December (fix round 30, DA): a write the record changing asks for stops if the record changes again before it is stored.
       Changed 27 December: and it asks, when its turn comes, whether the report is still behind. */
    expect(r.service.synthesize).toHaveBeenCalledWith('g-spend', undefined, { stopsWhenTheRecordMovesOn: true, onlyIf: expect.any(Function) });
  });
});

describe('an assessment is ready when ready is said, after its lines are written (11 December 2026)', () => {
  /* Changed 12 December 2026 (month run 11): an assessment is no longer stamped ready when it is built, only here, so the close-to-ready
     time starts from when the conversation ended (about.endedAt) rather than from a build stamp. */
  it('the stored ready time is the moment ready is said, and the close-to-ready time starts when the conversation ended', async () => {
    const { theAssessmentIsReady } = require('../conversation/assess-the-conversation');
    let column: any = { kind: THE_ASSESSMENT_KIND, version: 1, about: { endedAt: at('08:19').toISOString() }, measure: { modelCalls: 1, msFromCloseToReady: 60_000, modelFailed: false } };
    const prisma: any = { checkIn: { findUnique: jest.fn(async () => ({ sessionReport: column })), update: jest.fn(async ({ data }: any) => { column = data.sessionReport; }) } };
    const heard: any[] = [];
    jest.useFakeTimers({ now: at('08:21'), doNotFake: ['setTimeout', 'setInterval', 'setImmediate', 'nextTick', 'queueMicrotask'] });
    try {
      await theAssessmentIsReady({ prisma, events: { emit: (_: string, e: any) => heard.push(e) } }, { checkInId: 'c-1', groundId: 'g-spend', participantId: 'p-tobi', sessionNumber: 2, howItEnded: 'finished by the person' });
    } finally {
      jest.useRealTimers();
    }
    expect(column.measure.readyAt).toBe(at('08:21').toISOString());
    expect(column.measure.msFromCloseToReady).toBe(120_000);
    expect(heard).toHaveLength(1);
  });
});

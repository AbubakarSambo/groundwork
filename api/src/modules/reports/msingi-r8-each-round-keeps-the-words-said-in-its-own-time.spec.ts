import { ReportsService } from './reports.service';
import { howThisHasMoved } from './how-this-has-moved';
import { theFingerprintsOf } from '../account/the-record-changed';

/**
 * EACH ROUND KEEPS THE WORDS SAID IN ITS OWN TIME, AND "OVER TIME" READS THEM SO (Msingi round 8, U-B and N-E).
 *
 * "Ledgerline stock system move", weekly on Wednesdays. Check-in 1 was finished on 5 November, check-in 2 opened on 11 November, check-in
 * 3 on 18 November. Lerato said on 9 November that the Kisumu count was done; Imani said on 11 November she was still waiting for the count
 * file. Every report write was kept on the highest round everybody had finished, so the writes with Imani's words amended round 1, and
 * Baraka's "Over time" read "At the end of check-in 1, on 5 November, people saw one thing differently", then put the 18 November words in
 * check-in 2. A round is now amended only by words said before the next check-in opened.
 *
 * Driven through ReportsService.keepThisRound with the rounds as the database keeps them, then read back as the board's "Over time" reads
 * them (howThisHasMoved; the page says "people saw one thing differently" for 1 and "everybody saw it the same way" for 0).
 */
const at = (s: string) => new Date(s);
const OPENS: Record<number, Date> = { 1: at('2026-11-04T06:00:00Z'), 2: at('2026-11-11T06:00:00Z'), 3: at('2026-11-18T06:00:00Z') };

const NOBODY_DIFFERS = {
  sharedPicture: 'Nairobi and Nakuru are live on Ledgerline, and the Kisumu count is planned for Saturday 7 November.',
  agreements: ['Nakuru is live.'], divergences: [], centralQuestion: 'Who signs off the Kisumu count?',
};
const KISUMU_DIFFERS = {
  sharedPicture: 'Participant B said the Kisumu count was done, while Participant C said she was still waiting for the count file.',
  agreements: ['Nakuru is live.'],
  divergences: [{ topic: 'Whether the Kisumu count is finished.', perspectives: [{ participantLabel: 'Participant B', view: 'It is done.' }, { participantLabel: 'Participant C', view: 'The count file has not come.' }] }],
  centralQuestion: 'Has the Kisumu count file reached the analyst?',
};

/*
 * The round as its one count reads it (theRoundOn): which rounds are over is what this harness sets. keepThisRound used to ask
 * isSessionReadyForReport with each person's own stored numbers and read the rows itself; it now reads the team's round (D-08-R20-01), so
 * the harness gives it the round, not the queries.
 */
const theRound = { current: null as any };
jest.mock('../grounds/this-sessions-count', () => ({ ...jest.requireActual('../grounds/this-sessions-count'), theRoundOn: jest.fn(async () => theRound.current) }));

function harness(ready: number[]) {
  const rounds = new Map<number, any>();
  const roundOf = () => ({
    clock: { currentSession: 1 },
    /* Changed 26 December: who is on the check-in, as the real round has it (theRoundOn); the account (theAccountOf) reads it to tell whether the record moved. */
    bySession: Object.fromEntries([1, 2, 3].map((n) => [n, { sessionNumber: n, onTheCheckIn: ['p-lerato', 'p-imani'], answered: ['p-lerato'], declined: [], notYet: ready.includes(n) ? [] : ['p-imani'] }])),
    /* The round's last answer, which dates it: a round is never dated by the clock (round 4 review). */
    rows: [1, 2, 3].flatMap((n) => [
      { id: `c-${n}`, participantId: 'p-lerato', sessionNumber: n, status: 'COMPLETED', availableFrom: OPENS[n], createdAt: at('2026-11-01T00:00:00Z'), completedAt: at('2026-11-05T09:00:00Z') },
      /* Imani's, which the round waits on until it is ready: the round's rows say whether it is over, as the board's line does (isTheRoundOver). */
      { id: `c-${n}-imani`, participantId: 'p-imani', sessionNumber: n, status: ready.includes(n) ? 'COMPLETED' : 'IN_PROGRESS', availableFrom: OPENS[n], createdAt: at('2026-11-01T00:00:00Z'), completedAt: ready.includes(n) ? at('2026-11-05T08:00:00Z') : null },
    ]),
  });
  const prisma: any = {
    reportRound: {
      findUnique: jest.fn(async (args: any) => rounds.get(args.where.groundId_sessionNumber.sessionNumber) ?? null),
      create: jest.fn(async ({ data }: any) => { rounds.set(data.sessionNumber, { ...data, round: data.sessionNumber, amendedAt: null }); }),
      update: jest.fn(async ({ where, data }: any) => { const n = where.groundId_sessionNumber.sessionNumber; rounds.set(n, { ...rounds.get(n), ...data }); }),
    },
  };
  const service = Object.create(ReportsService.prototype) as any;
  service.prisma = prisma;
  const keep = (picture: any, newestSaid: string) => { theRound.current = roundOf(); return service.keepThisRound('g-stock', picture, at(newestSaid)); };
  const overTime = () => howThisHasMoved([...rounds.values()].map((r) => ({ ...r, round: r.sessionNumber, takenAt: r.takenAt ?? at('2026-11-05T09:00:00Z') })))
    .map((m) => `At the end of check-in ${m.sessionNumber}, ${m.differences === 1 ? 'people saw one thing differently' : m.differences ? `people saw ${m.differences} things differently` : 'everybody saw it the same way'}.`);
  return { keep, rounds, overTime, ready };
}

describe('Msingi U-B: each round keeps the words said in its own time', () => {
  it('Imani\'s 11 November words, said after check-in 2 opened, never amend check-in 1, and check-in 2 holds them', async () => {
    const h = harness([1]);
    await h.keep(NOBODY_DIFFERS, '2026-11-04T13:10:00Z');
    /* Lerato's 9 November line, before check-in 2 opened, may still amend round 1: it holds no difference on its own. */
    await h.keep({ ...NOBODY_DIFFERS, sharedPicture: 'Lerato said on 9 November the Kisumu count was done and loaded.' }, '2026-11-09T05:30:10Z');
    /* Imani's 11 November words: round 2 is not finished yet, and round 1 is not amended with them. */
    await h.keep(KISUMU_DIFFERS, '2026-11-11T12:10:06Z');
    expect(h.rounds.get(1).divergences).toEqual([]);
    expect(h.rounds.has(2)).toBe(false);
    /* Everybody finishes check-in 2: the round is kept with the difference. */
    h.ready.push(2);
    await h.keep(KISUMU_DIFFERS, '2026-11-11T14:00:00Z');
    expect(h.rounds.get(2).divergences).toHaveLength(1);
    /* The 18 November words, after check-in 3 opened, do not rewrite check-in 2. */
    await h.keep(NOBODY_DIFFERS, '2026-11-18T14:05:00Z');
    expect(h.rounds.get(2).divergences).toHaveLength(1);
    expect(h.overTime()).toEqual([
      'At the end of check-in 1, everybody saw it the same way.',
      'At the end of check-in 2, people saw one thing differently.',
    ]);
  });

  it('D-147: a round kept for the first time after the next check-in had words in it does not take those words', async () => {
    /* Check-in 1 is only finished once check-in 3 is under way (a re-read, or a late last answer): nothing is kept on check-in 1 from it. */
    const h = harness([1]);
    await h.keep(KISUMU_DIFFERS, '2026-11-18T14:05:00Z');
    expect(h.rounds.has(1)).toBe(false);
    expect(h.overTime()).toEqual([]);
  });

  it('a late answer in check-in 2, said before check-in 3 opened, still amends check-in 2', async () => {
    const h = harness([1, 2]);
    await h.keep(NOBODY_DIFFERS, '2026-11-11T10:00:00Z');
    await h.keep(KISUMU_DIFFERS, '2026-11-13T09:00:00Z');
    expect(h.rounds.get(2).divergences).toHaveLength(1);
    expect(h.rounds.get(2).amendedNote).toMatch(/^Updated after this check-in closed\. The part/);
  });
});

/**
 * AND CHECK-IN 2'S REPORT IS SHARED AS THE RECORD STANDS WHEN IT IS SHARED (Msingi round 8, U-A). At its set time on 13 November the
 * report of check-in 2 was shared from the report as last written, and everybody read "found nothing that people see differently";
 * thirteen minutes later the weekly letter, from the report written again, said "To settle it". A report behind its record is written
 * again before anybody is told.
 */
describe('Msingi U-A: a report behind its record is written again before it is shared', () => {
  /* Changed 25 December: since 24 December whether the record moved is told by the fingerprint the report keeps of the record it was written
     from, not by the time of the newest line; and the release reads when the report was first shared beside the sessions released. */
  async function sharing(somethingCameIn: boolean) {
    const order: string[] = [];
    let writtenFrom = 'the record before the late line';
    const service = Object.create(ReportsService.prototype) as any;
    service.logger = { warn: jest.fn(), log: jest.fn() };
    service.prisma = {
      ground: {
        findFirst: jest.fn(async () => ({ id: 'g-stock', scenario: 'OKR_ALIGNMENT', participants: [], report: { builtAt: at('2026-11-12T10:00:00Z'), releasedAt: at('2026-11-06T05:00:00Z'), releasedSessions: [1] } })),
        /* Imani has answered check-ins 1 and 2, as the round's one count reads them from the check-in. */
        findUnique: jest.fn(async () => ({
          organizationId: 'org-msingi', scenario: 'OKR_ALIGNMENT', cadence: 'WEEKLY',
          participants: [{ id: 'p-imani', userId: 'u-imani', partyType: 'PARTICIPANT' }],
          checkIns: [1, 2].map((n) => ({ id: `c-${n}`, participantId: 'p-imani', sessionNumber: n, status: 'COMPLETED', createdAt: at(`2026-11-0${n === 1 ? 2 : 9}T05:00:00Z`), availableFrom: at(`2026-11-0${n === 1 ? 2 : 9}T05:00:00Z`), completedAt: at(`2026-11-${n === 1 ? '04' : '11'}T13:00:00Z`), turns: [{ id: `t-${n}` }] })),
        })),
      },
      recordEntry: { findFirst: jest.fn(async () => (somethingCameIn ? { id: 'e-late' } : null)) },
      groundDocument: { findFirst: jest.fn(async () => null) },
      checkIn: { findMany: jest.fn(async () => []), findFirst: jest.fn(async () => ({ sessionNumber: 2 })) },
      report: { findUnique: jest.fn(async () => ({ releasedAt: at('2026-11-06T05:00:00Z'), releasedSessions: [1], engagement: { readFrom: { story: writtenFrom } } })), update: jest.fn(async () => ({})) },
    };
    if (!somethingCameIn) writtenFrom = (await theFingerprintsOf(service.prisma, 'g-stock')).story;
    service.theRecordsChanges = new Map();
    service.synthesize = jest.fn(async () => { order.push('written again'); });
    service.tellThemTheReportIsReady = jest.fn(async () => { order.push('people told'); return { attempted: 5, failed: 0 }; });
    service.wordTheReadsFor = jest.fn(async () => undefined);
    /* The guides are written at every share of the newest report since 25 December, not only at the first. */
    service.generatePostReportGuides = jest.fn(async () => undefined);
    return { service, order };
  }

  it('writes it again, then tells people, when a line came in after it was written', async () => {
    const s = await sharing(true);
    await s.service.release('g-stock', 'org-msingi');
    expect(s.order).toEqual(['written again', 'people told']);
  });

  it('and does not write it again when nothing came in', async () => {
    const s = await sharing(false);
    await s.service.release('g-stock', 'org-msingi');
    expect(s.order).toEqual(['people told']);
  });
});

/**
 * AND A ROUND IS KEPT IN THE TEAM'S NUMBERING (20-day run, retest 20, D-08-R20-01). On R9-08 the six who answered first held their own
 * "session 1" alone, so check-in 1 was kept at Neema's answer on 17 January at 08:50Z and never taken again once the other six answers were
 * numbered into check-in 1 by the schedule: the check-in 1 report read "6 of 13 people checked in" beside the board's 12 of 13. The next
 * write takes check-in 1 again, dated by its last answer in the team's numbering.
 */
describe('D-08-R20-01: R9-08\'s check-in 1 is kept with all twelve answers', () => {
  it('the round kept at 08:50Z on 17 January is written again, dated 18 January 19:35Z', async () => {
    const answeredAt = ['01-16T05:30', '01-16T08:59', '01-16T13:29', '01-16T16:42', '01-17T00:23', '01-17T08:50', '01-17T09:00', '01-17T14:02', '01-17T14:17', '01-17T20:13', '01-18T02:22', '01-18T09:33', '01-18T14:51', '01-18T19:35'];
    theRound.current = {
      clock: { currentSession: 1 },
      /* Saida is counted in check-in 1 and has not answered: her own first check-in opens on Thursday 21 January (retest 21, D-08-R21-01). */
      bySession: { 1: { sessionNumber: 1, answered: ['twelve people'], declined: [], notYet: ['p-saida'] }, 2: { sessionNumber: 2, answered: [], declined: [], notYet: ['everyone'] } },
      rows: [
        ...answeredAt.map((t, i) => ({ id: `c-${i}`, participantId: `p-${i}`, sessionNumber: 1, status: 'COMPLETED', availableFrom: at('2027-01-21T05:00:00Z'), completedAt: at(`2027-${t}:00Z`) })),
        { id: 'c-saida', participantId: 'p-saida', sessionNumber: 1, status: 'NOT_STARTED', availableFrom: at('2027-01-21T05:00:00Z'), completedAt: null },
        { id: 'c-next', participantId: 'p-0', sessionNumber: 2, status: 'NOT_STARTED', availableFrom: at('2027-01-28T05:00:00Z'), completedAt: null },
      ],
    };
    /* Read on the evening of Monday 18 January, as the refresh did, before Saida's check-in opens. */
    jest.useFakeTimers({ now: at('2027-01-18T22:00:00Z'), doNotFake: ['nextTick', 'setImmediate', 'setTimeout', 'setInterval', 'queueMicrotask'] });
    const rounds = new Map<number, any>([[1, { ...NOBODY_DIFFERS, sessionNumber: 1, takenAt: at('2027-01-17T08:50:37Z'), amendedAt: null }]]);
    const service = Object.create(ReportsService.prototype) as any;
    service.prisma = { reportRound: {
      findUnique: jest.fn(async (a: any) => rounds.get(a.where.groundId_sessionNumber.sessionNumber) ?? null),
      create: jest.fn(async ({ data }: any) => { rounds.set(data.sessionNumber, data); }),
      update: jest.fn(async ({ where, data }: any) => { const n = where.groundId_sessionNumber.sessionNumber; rounds.set(n, { ...rounds.get(n), ...data }); }),
    } };
    await service.keepThisRound('r9-08', KISUMU_DIFFERS, at('2027-01-18T19:35:00Z'));
    jest.useRealTimers();
    expect(rounds.get(1).takenAt).toEqual(at('2027-01-18T19:35:00Z'));
    expect(rounds.get(1).divergences).toHaveLength(1);
    expect(rounds.has(2)).toBe(false);
  });
  it('and a round whose picture did not change is still taken again when more answers came into it', async () => {
    theRound.current = {
      clock: { currentSession: 2 },
      bySession: { 1: { sessionNumber: 1, answered: ['p-0', 'p-1'], declined: [], notYet: [] } },
      rows: [
        { id: 'c-0', participantId: 'p-0', sessionNumber: 1, status: 'COMPLETED', completedAt: at('2027-01-17T08:50:37Z') },
        { id: 'c-1', participantId: 'p-1', sessionNumber: 1, status: 'COMPLETED', completedAt: at('2027-01-18T19:35:00Z') },
      ],
    };
    const rounds = new Map<number, any>([[1, { ...NOBODY_DIFFERS, sessionNumber: 1, takenAt: at('2027-01-17T08:50:37Z'), amendedAt: null }]]);
    const service = Object.create(ReportsService.prototype) as any;
    service.prisma = { reportRound: {
      findUnique: jest.fn(async (a: any) => rounds.get(a.where.groundId_sessionNumber.sessionNumber) ?? null),
      create: jest.fn(async ({ data }: any) => { rounds.set(data.sessionNumber, data); }),
      update: jest.fn(async ({ where, data }: any) => { const n = where.groundId_sessionNumber.sessionNumber; rounds.set(n, { ...rounds.get(n), ...data }); }),
    } };
    await service.keepThisRound('r9-08', NOBODY_DIFFERS, at('2027-01-18T19:35:00Z'));
    expect(rounds.get(1).takenAt).toEqual(at('2027-01-18T19:35:00Z'));
    expect(rounds.get(1).amendedNote).toBe('Updated after this check-in closed.');
  });
});

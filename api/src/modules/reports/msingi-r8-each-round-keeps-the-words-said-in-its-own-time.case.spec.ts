import { ReportsService } from './reports.service';
import { howThisHasMoved } from './how-this-has-moved';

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

function harness(ready: number[]) {
  const rounds = new Map<number, any>();
  const prisma: any = {
    checkIn: {
      findMany: jest.fn(async (args: any) => {
        if (args?.distinct) return [3, 2, 1].map((sessionNumber) => ({ sessionNumber }));
        const n = args?.where?.sessionNumber;
        return OPENS[n] ? [{ availableFrom: OPENS[n], createdAt: at('2026-11-01T00:00:00Z') }] : [];
      }),
    },
    reportRound: {
      findUnique: jest.fn(async (args: any) => rounds.get(args.where.groundId_sessionNumber.sessionNumber) ?? null),
      create: jest.fn(async ({ data }: any) => { rounds.set(data.sessionNumber, { ...data, round: data.sessionNumber, amendedAt: null }); }),
      update: jest.fn(async ({ where, data }: any) => { const n = where.groundId_sessionNumber.sessionNumber; rounds.set(n, { ...rounds.get(n), ...data }); }),
    },
  };
  const service = Object.create(ReportsService.prototype) as any;
  service.prisma = prisma;
  service.grounds = { isSessionReadyForReport: jest.fn(async (_g: string, n: number) => ready.includes(n)) };
  const keep = (picture: any, newestSaid: string) => service.keepThisRound('g-stock', picture, at(newestSaid));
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

  it('a late answer in check-in 2, said before check-in 3 opened, still amends check-in 2', async () => {
    const h = harness([1, 2]);
    await h.keep(NOBODY_DIFFERS, '2026-11-11T10:00:00Z');
    await h.keep(KISUMU_DIFFERS, '2026-11-13T09:00:00Z');
    expect(h.rounds.get(2).divergences).toHaveLength(1);
    expect(h.rounds.get(2).amendedNote).toMatch(/^Updated after somebody added to or corrected their own check-in\./);
  });
});

/**
 * AND CHECK-IN 2'S REPORT IS SHARED AS THE RECORD STANDS WHEN IT IS SHARED (Msingi round 8, U-A). At its set time on 13 November the
 * report of check-in 2 was shared from the report as last written, and everybody read "found nothing that people see differently";
 * thirteen minutes later the weekly letter, from the report written again, said "To settle it". A report behind its record is written
 * again before anybody is told.
 */
describe('Msingi U-A: a report behind its record is written again before it is shared', () => {
  function sharing(somethingCameIn: boolean) {
    const order: string[] = [];
    const service = Object.create(ReportsService.prototype) as any;
    service.logger = { warn: jest.fn(), log: jest.fn() };
    service.prisma = {
      ground: { findFirst: jest.fn(async () => ({ id: 'g-stock', scenario: 'OKR_ALIGNMENT', participants: [], report: { builtAt: at('2026-11-12T10:00:00Z'), releasedAt: at('2026-11-06T05:00:00Z'), releasedSessions: [1] } })) },
      recordEntry: { findFirst: jest.fn(async () => (somethingCameIn ? { id: 'e-late' } : null)) },
      groundDocument: { findFirst: jest.fn(async () => null) },
      checkIn: { aggregate: jest.fn(async () => ({ _max: { sessionNumber: 2 } })), findMany: jest.fn(async () => []), findFirst: jest.fn(async () => ({ sessionNumber: 2 })) },
      report: { findUnique: jest.fn(async () => ({ releasedSessions: [1] })), update: jest.fn(async () => ({})) },
    };
    service.synthesize = jest.fn(async () => { order.push('written again'); });
    service.tellThemTheReportIsReady = jest.fn(async () => { order.push('people told'); return { attempted: 5, failed: 0 }; });
    service.wordTheReadsFor = jest.fn(async () => undefined);
    return { service, order };
  }

  it('writes it again, then tells people, when a line came in after it was written', async () => {
    const s = sharing(true);
    await s.service.release('g-stock', 'org-msingi');
    expect(s.order).toEqual(['written again', 'people told']);
  });

  it('and does not write it again when nothing came in', async () => {
    const s = sharing(false);
    await s.service.release('g-stock', 'org-msingi');
    expect(s.order).toEqual(['people told']);
  });
});

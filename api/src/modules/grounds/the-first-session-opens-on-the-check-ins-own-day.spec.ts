import { Cadence } from '@prisma/client';
import { whenTheRoundCloses, whenTheNextSessionOpens, howManyRoundsUpTo } from './the-check-ins-own-schedule';
import { whenTheirFirstSessionOpens, thePeriodOf } from './the-session-for-a-day';
import { thePersonsRecord } from '../board/the-persons-record';
import { theRecordInWords } from '../board/the-persons-record-in-words';
import { everyoneElseHasAnswered } from '../conversation/the-last-one-we-are-waiting-for';

/**
 * THE FIRST SESSION OPENS ON THE CHECK-IN'S OWN DAY (Msingi round 5, R5-1; Africa/Nairobi, times in UTC).
 *
 * Baraka set up "Depots' spend" (weekly, every Friday, Fatuma its only person) and "Ledgerline stock system move" (weekly, every
 * Wednesday, four people) on the web on Sunday 1 November, with "Now" as the start. Session 1 was made that Sunday with no opening day
 * of its own, so its round was Sunday to Friday morning. Nobody answered it, it closed, and then:
 *   - Fatuma read "Everyone else has checked in. Yours is the last one." before her first Friday (the lead's set-up counted as an answer),
 *     her first Friday answer went into session 2, and her board said "Fatuma did one of two check-ins" and "On Sunday 1 November, the
 *     check-in was not done";
 *   - all four Ledgerline people answered on Wednesday 4 November and were each read as "done after the day it opened".
 *
 * Now the first round is the first set day on or after the start, every first session is written with that day, and the round reads it.
 */
const ZONE = 'Africa/Nairobi';
const d = (iso: string) => new Date(iso);
const SUNDAY_SETUP = d('2026-11-01T06:04:27Z');
const FRIDAY_8AM = d('2026-11-06T05:00:00Z');
const NEXT_FRIDAY_8AM = d('2026-11-13T05:00:00Z');

const depotsSpend = { cadence: Cadence.WEEKLY, cadenceAnchorDay: 5, cadenceDays: [], workingDays: [1, 2, 3, 4, 5], startsAt: null, createdAt: SUNDAY_SETUP, organizationId: 'org-msingi' };
const ledgerline = { ...depotsSpend, cadenceAnchorDay: 3, createdAt: d('2026-11-01T06:02:53Z') };
const schedule = (g: typeof depotsSpend) => ({ cadence: g.cadence, anchorDay: g.cadenceAnchorDay, days: g.cadenceDays, workingDays: g.workingDays, startedAt: g.createdAt, zone: ZONE });

/* The database as the setup reads it: the check-in, and the organisation's own zone. */
const aDatabaseWith = (g: typeof depotsSpend) => ({
  ground: { findUnique: jest.fn(async () => g) },
  organization: { findUnique: jest.fn(async () => ({ timeZone: ZONE })) },
});

/* What the lead and Fatuma read about her check-ins, from the rows as they would now be kept. */
const theCheckInsPartFor = (rows: any[], now: Date, first: string, label: string) => {
  const record = thePersonsRecord({ beingRead: new Set<string>(),
    participantId: 'p', now, zone: ZONE, sales: false,
    checkIns: rows.map((r) => ({ ...r, specificityLevel: r.answeredAt ? 'specific' : null, _count: { turns: r.answeredAt ? 6 : 0 } })),
    theirTurns: rows.filter((r) => r.answeredAt).map((r) => ({ content: 'An answer.', at: d(r.answeredAt), checkInId: r.id })),
    lines: [], items: [], commitments: [], blockers: [], codes: [], ourTurns: [],
  } as any);
  return theRecordInWords(record, [], { self: false, firstName: first }, label).parts.find((p: any) => /check-ins$/.test(p.heading)) as any;
};

describe('a weekly Friday check-in set up on Sunday 1 November', () => {
  it("writes Fatuma's first session to open on Friday 6 November at 8 in the morning, not on the Sunday it was set up", async () => {
    expect(await whenTheirFirstSessionOpens(aDatabaseWith(depotsSpend), 'g-depots', SUNDAY_SETUP)).toEqual(FRIDAY_8AM);
  });

  it('once Friday has come, a newcomer joins the round that is running, open at once', async () => {
    expect(await whenTheirFirstSessionOpens(aDatabaseWith(depotsSpend), 'g-depots', d('2026-11-06T09:00:00Z'))).toBeNull();
  });

  it('keeps the Sunday it was set up and her first Friday in one round, and closes it only when the next Friday opens', () => {
    const g = { ...depotsSpend, runsUntilEnded: true };
    expect(thePeriodOf(g, ZONE, SUNDAY_SETUP)?.index).toBe(0);
    expect(thePeriodOf(g, ZONE, d('2026-11-06T12:30:05Z'))?.index).toBe(0);
    expect(thePeriodOf(g, ZONE, d('2026-11-13T12:30:00Z'))?.index).toBe(1);
    /* Session 1 closes at 8 on Friday 13 November, whether it was written with its Friday or (on an older row) with no day at all. */
    expect(whenTheRoundCloses(schedule(depotsSpend), FRIDAY_8AM)).toEqual(NEXT_FRIDAY_8AM);
    expect(whenTheRoundCloses(schedule(depotsSpend), SUNDAY_SETUP)).toEqual(NEXT_FRIDAY_8AM);
    expect(whenTheNextSessionOpens(schedule(depotsSpend), FRIDAY_8AM, d('2026-11-06T13:00:00Z'))).toEqual(NEXT_FRIDAY_8AM);
  });

  it('counts the Fridays to the end of November as four check-ins, one a Friday, and no Sunday', () => {
    const start = Date.UTC(2026, 10, 1);
    expect(howManyRoundsUpTo({ cadence: Cadence.WEEKLY, anchorDay: 5, workingDays: [1, 2, 3, 4, 5] }, start, Date.UTC(2026, 10, 27))).toBe(4);
  });

  it('reads her Friday 6 November answer as session 1, done on time, with nothing missed', () => {
    const rows = [
      { id: 'f1', sessionNumber: 1, status: 'COMPLETED', availableFrom: FRIDAY_8AM, createdAt: SUNDAY_SETUP, completedAt: d('2026-11-07T01:00:42Z'), answeredAt: '2026-11-06T12:30:05Z' },
      { id: 'f2', sessionNumber: 2, status: 'NOT_STARTED', availableFrom: NEXT_FRIDAY_8AM, createdAt: d('2026-11-07T01:00:42Z'), completedAt: null },
    ];
    const part = theCheckInsPartFor(rows, d('2026-11-09T07:00:00Z'), 'Fatuma', "Depots' spend");
    expect(part.says).toBe('Fatuma did one of one check-in, and it was on time. It named the item, what changed and the day.');
    expect(part.evidence).toEqual([]);
    expect(JSON.stringify(part)).not.toMatch(/Sunday 1 November|one of two|not done|after the day it opened/);
  });

  it('never tells Fatuma hers is the last one because the lead set the check-in up', () => {
    /* The reminder reads the session's own rows, never the lead's set-up (remind.service asks with isSetup: false), so Baraka has none. */
    const theRound = [
      { id: 'p-fatuma', partyType: 'PARTICIPANT', managingOnly: false, checkIns: [{ status: 'NOT_STARTED' }] },
      { id: 'p-baraka', partyType: 'INITIATOR', managingOnly: true, checkIns: [] },
    ];
    expect(everyoneElseHasAnswered('p-fatuma', theRound as any)).toBe(false);
  });
});

describe('a weekly Wednesday check-in set up on Sunday 1 November', () => {
  it('opens everybody\'s first session on Wednesday 4 November, and their Wednesday answers are on time', async () => {
    const WEDNESDAY_8AM = d('2026-11-04T05:00:00Z');
    expect(await whenTheirFirstSessionOpens(aDatabaseWith(ledgerline), 'g-ledgerline', d('2026-11-01T06:03:04Z'))).toEqual(WEDNESDAY_8AM);
    const answered: Record<string, string> = { Kito: '2026-11-04T07:05:12Z', Lerato: '2026-11-04T07:40:16Z', Tobi: '2026-11-04T11:20:24Z', Imani: '2026-11-04T13:00:19Z' };
    for (const [first, at] of Object.entries(answered)) {
      const rows = [{ id: `${first}-1`, sessionNumber: 1, status: 'COMPLETED', availableFrom: WEDNESDAY_8AM, createdAt: d('2026-11-01T06:03:05Z'), completedAt: d('2026-11-04T20:00:00Z'), answeredAt: at }];
      const part = theCheckInsPartFor(rows, d('2026-11-05T07:00:00Z'), first, 'Ledgerline stock system move');
      expect(part.says).toBe(`${first} did one of one check-in, and it was on time. It named the item, what changed and the day.`);
      expect(part.evidence).toEqual([]);
    }
  });
});

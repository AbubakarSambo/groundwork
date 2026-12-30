import { Cadence } from '@prisma/client';
import { ConversationService } from './conversation.service';

/**
 * A GROUND THAT HAS RUN ITS PLAN MUST STOP ASKING.
 *
 * Every completed check-in schedules the next one. The only stop conditions were
 * a ONE_TIME cadence and an `endsAt` date that is usually null, so a ground with
 * a perfectly well-defined plan never reached the end of it: completing the
 * final session created another, and completing that created another.
 *
 * Observed live on a ninety-day weekly ground, which plans twelve check-ins:
 *
 *     session 12  COMPLETED    isFinal   <- the plan ends here
 *     session 13  COMPLETED    isFinal
 *     session 14  COMPLETED    isFinal
 *     session 15  IN_PROGRESS  isFinal
 *
 * `isFinal` was computed correctly the whole time and used only to reword the
 * closing session's opening message. Nothing consulted it before creating the
 * next one.
 *
 * This is not tidiness. Each phantom session is a real ask of two real people,
 * with an email, about work that is finished - and the ground can never report
 * itself done, because there is always one more waiting. The journey found it
 * only because it carried a runaway guard; a person would have found it by being
 * asked to check in on a closed project every week forever.
 *
 * THESE TESTS DRIVE THE REAL SCHEDULER. An earlier version of this file
 * reimplemented the rule locally and asserted against its own copy - it passed
 * with the fix deleted, which makes it decoration rather than a guard.
 */

/**
 * The scheduler with a fake database, watching what it decides to create.
 *
 * createNextIfAbsent is private, which is the correct shape for it - so it is
 * reached the way the product reaches it, through ensureNextSession.
 */
/*
 * Changed 1 December 2026 (Halden round 3, group 4): the end is the period that holds it, read from the schedule, not a count of the sessions
 * made (grounds/the-session-for-a-day.ts). So the fake database keeps each session's day, as the real one does, and a session completed is
 * read back with the day it opened. The check-in starts a month from now, so every round is still to come and each next session opens on
 * its own round.
 */
function makeScheduler(cadence: Cadence, timelineDays: number, cadenceDays: number[] | null = null) {
  const created: number[] = [];
  const finals: number[] = [];
  const start = new Date(Math.floor(Date.now() / 86_400_000 + 30) * 86_400_000);
  const rows = new Map<number, { availableFrom: Date | null; createdAt: Date; isFinal: boolean }>([[1, { availableFrom: start, createdAt: start, isFinal: false }]]);
  const prisma: any = {
    ground: {
      findUnique: jest.fn(async () => ({ cadence, timelineDays, cadenceDays, cadenceAnchorDay: null, endsAt: null, runsUntilEnded: false, startsAt: start, createdAt: start, workingDays: [], organizationId: null, status: 'ACTIVE' })),
    },
    checkIn: {
      findUnique: jest.fn(async (q: any) => rows.get(q.where.participantId_sessionNumber.sessionNumber) ?? null),
      create: jest.fn(async (args: any) => {
        created.push(args.data.sessionNumber);
        if (args.data.isFinal) finals.push(args.data.sessionNumber);
        rows.set(args.data.sessionNumber, { availableFrom: args.data.availableFrom, createdAt: start, isFinal: !!args.data.isFinal });
        return args.data;
      }),
      findFirst: jest.fn(async () => null),
      findMany: jest.fn(async () => []),
    },
    groundParticipant: { findUnique: jest.fn(async () => ({ partyType: 'PARTICIPANT' })), findMany: jest.fn(async () => []) },
  };
  const service = new ConversationService(
    prisma, {} as any, {} as any, {} as any,
    {} as any, {} as any, {} as any, {} as any, {} as any, {} as any,
  );
  const schedule = (justCompleted: number) =>
    (service as any).ensureNextSession('g1', 'p1', justCompleted);
  return { schedule, created, finals };
}

describe('the last planned session is the last session', () => {
  it('stops a ninety-day weekly ground at twelve, which is where it ran away', async () => {
    const { schedule, created } = makeScheduler(Cadence.WEEKLY, 90);

    for (let n = 1; n <= 11; n++) await schedule(n);   // finishing 11 schedules 12, the final one
    expect(created[created.length - 1]).toBe(12);

    // THE REGRESSION: finishing the final session created 13, then 14, then 15.
    /* Changed 1 December 2026 (Halden round 3, group 4): sessions 13 and 14 are no longer finished here, since they are never made; a
       session is finished only once it exists. Finishing the final one, however often, makes nothing. */
    await schedule(12);
    await schedule(12);
    expect(created[created.length - 1]).toBe(12);
  });

  it('never blocks a session inside the plan', async () => {
    const { schedule, created } = makeScheduler(Cadence.WEEKLY, 90);
    for (let n = 1; n <= 11; n++) await schedule(n);
    expect(created).toEqual([2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]);
  });

  it('holds for the other cadences a ground can be set up with', async () => {
    const fortnightly = makeScheduler(Cadence.FORTNIGHTLY, 90);   // plans 6
    for (let n = 1; n <= 6; n++) await fortnightly.schedule(n);
    expect(fortnightly.created).toEqual([2, 3, 4, 5, 6]);
    expect(fortnightly.finals).toEqual([6]);

    const monthly = makeScheduler(Cadence.MONTHLY, 90);           // plans 3
    for (let n = 1; n <= 3; n++) await monthly.schedule(n);
    expect(monthly.created).toEqual([2, 3]);
    expect(monthly.finals).toEqual([3]);
  });

  it('leaves a cadence with no computable plan alone', async () => {
    /**
     * SEQUENTIAL has no clock - the next round fires when the lead checks in,
     * not on a timer - so there is no planned count to stop at, and this guard
     * must not invent one. Unknown is not zero, and treating it as zero would
     * stop a ground before it started.
     */
    const { schedule, created } = makeScheduler(Cadence.SEQUENTIAL, 90);
    await schedule(40);
    expect(created).toEqual([41]);
  });

  it('still gives a one-off ground exactly one session', async () => {
    const { schedule, created } = makeScheduler(Cadence.ONE_TIME, 90);
    await schedule(1);
    expect(created).toEqual([]);
  });

  it('counts a twice-a-week check-in on its days, so the closing session is the last of the twelve, not the sixth', async () => {
    /* Assessment test, 2 November: the field check-in ran Monday and Thursday for 46 days. The scheduler
       counted seven days a step and made session 6 the closing one, so after it closed unanswered nobody
       had a session left to open, and the lead was told the programme had ended. */
    const { schedule, created, finals } = makeScheduler(Cadence.WEEKLY, 46, [1, 4]);
    /* Changed 1 December 2026: finished up to the last session made (13); a session that was never made is never finished. */
    for (let n = 1; n <= 13; n++) await schedule(n);
    expect(created).toEqual([2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13]);
    expect(finals).toEqual([13]);
  });

  it('marks the closing session of a weekly check-in where its plan ends', async () => {
    const { schedule, finals } = makeScheduler(Cadence.WEEKLY, 90);
    for (let n = 1; n <= 11; n++) await schedule(n);
    expect(finals).toEqual([12]);
  });
});

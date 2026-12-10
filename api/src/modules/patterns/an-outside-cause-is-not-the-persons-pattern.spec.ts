import { PatternsService } from './patterns.service';
import { BAD_FAITH_CODES, PATTERN_DETECTION_PROMPT, PATTERN_DETECTION_SCHEMA, READ_FROM_ONE_CHECK_IN } from './pattern-library';
import { plainNameOf } from './plain-pattern-names';
import { periodOf } from './period-of';
import { theBottleneckIn, aBottleneckLine, aBottleneckIsShown } from './what-waits-on-them';

/**
 * HALDEN ROUND 3, GROUP 13: THE PATTERN LIBRARY, READ FROM WHAT PEOPLE DO.
 *
 * R101. Ibrahim was held for blame-shifting because a hearing was adjourned for lack of quorum, and Musa for raising the same problem
 * again and again when it was a bank's delay. Both causes were outside their control. The read now says, for each pattern, whether its
 * cause was outside the person's control, and a pattern whose cause was is not stored against them.
 *
 * Late escalation (a known date passing before the problem reached somebody who could act) was not in the library. It is now.
 *
 * R1. Several people waiting on the same person was never detected, because the detector reads one person's own check-in. It is now
 * read from what the others said, across every check-in the person is in, and a lead's officers waiting on her in all four check-ins
 * is one pattern on her, never their words.
 *
 * B11 after one period. Several sessions in one week were several periods. The period is now the schedule's period.
 */

function aCheckIn() {
  return {
    id: 'ci-ibrahim-5', groundId: 'g-nass', participantId: 'p-ibrahim', sessionNumber: 5,
    patternsAnalyzedAt: null, specificityDimensions: null, sessionReport: null,
    completedAt: new Date('2026-10-14T15:00:00Z'), startedAt: null, createdAt: new Date('2026-10-14T08:00:00Z'), availableFrom: new Date('2026-10-14T08:00:00Z'),
    ground: { cadence: 'WEEKLY' },
  };
}

function aPrisma(observed: any[]) {
  return {
    ground: { findUnique: jest.fn(async () => ({ organizationId: 'org-halden' })) },
    organization: { findUnique: jest.fn(async () => ({ personJudgementsOn: true })) },
    checkIn: { findUnique: jest.fn(async () => aCheckIn()), update: jest.fn(async () => ({})), findMany: jest.fn(async () => []) },
    conversationTurn: { findMany: jest.fn(async () => [{ role: 'PERSON', content: 'The hearing was adjourned again because there was no quorum.', createdAt: new Date() }]) },
    recordEntry: { findMany: jest.fn(async () => []) },
    patternDetection: { findMany: jest.fn(async () => []), findUnique: jest.fn(async () => null), findFirst: jest.fn(async () => null), create: jest.fn(async ({ data }: any) => { observed.push(data); return data; }) },
    workMention: { findMany: jest.fn(async () => []) },
  };
}

function aReadThatSays(detections: any[]) {
  return { extract: jest.fn(async () => ({ detections })), respond: jest.fn(async () => 'YES') };
}

async function whatIsObserved(detections: any[]) {
  const observed: any[] = [];
  const svc: any = new PatternsService(aPrisma(observed) as any, aReadThatSays(detections) as any);
  svc.buildDetectionInputForParticipant = jest.fn(async () => ({ submissions: [] }));
  const kept: string[] = [];
  svc.observe = jest.fn(async (_g: string, _p: string, code: string) => { kept.push(code); });
  svc.observePositive = jest.fn(async (_g: string, _p: string, code: string) => { kept.push(code); });
  await svc.analyzeCheckIn('ci-ibrahim-5');
  return kept;
}

describe('a pattern whose cause was outside the person is not theirs', () => {
  it('an adjournment for lack of quorum is not stored as blame-shifting against Ibrahim', async () => {
    const kept = await whatIsObserved([{ code: 'B11', quote: 'The hearing was adjourned again because there was no quorum.', observation: 'The adjournment was put down to the committee not forming a quorum.', causeOutsideTheirControl: true }]);
    expect(kept).not.toContain('B11');
  });

  it('a bank that has not answered is not stored as reporting without intervention against Musa', async () => {
    const kept = await whatIsObserved([{ code: 'K3', observation: 'The same transfer delay was raised again and is still open.', causeOutsideTheirControl: true }]);
    expect(kept).not.toContain('K3');
  });

  it('a cause within their reach is still stored, by the same rule as before', async () => {
    const kept = await whatIsObserved([{ code: 'K6', observation: 'The vessel\'s arrival date was known three weeks before and the clearance problem was raised two days before it.', causeOutsideTheirControl: false }]);
    expect(kept).toContain('K6');
  });

  it('the read is asked for the cause in the schema, which is code, so a prompt kept in the database cannot leave it out', () => {
    const item = (PATTERN_DETECTION_SCHEMA.input_schema.properties.detections.items as any).properties;
    expect(item.causeOutsideTheirControl.type).toBe('boolean');
    expect(item.statedCause.type).toBe('string');
  });
});

describe('late escalation is in the library', () => {
  it('has a code, a signal, a question and a plain name a person can read', () => {
    const k6 = BAD_FAITH_CODES.find((c) => c.code === 'K6')!;
    expect(k6.name).toBe('Late Escalation');
    expect(k6.probe).toMatch(/When did you first know that date was coming/);
    expect(plainNameOf('K6')).toEqual({ kind: 'attention', name: 'A problem is raised only once its date is close or has passed' });
  });

  it('the detector is told what it is and may emit it', () => {
    expect(PATTERN_DETECTION_PROMPT).toContain('K6 (Late Escalation)');
    expect((PATTERN_DETECTION_SCHEMA.input_schema.properties.detections.items as any).properties.code.enum).toContain('K6');
  });
});

describe('several people waiting on the same person is read from what they said', () => {
  it('the detector reading one person\'s own check-in is never asked for it', () => {
    expect(READ_FROM_ONE_CHECK_IN.map((c) => c.code)).not.toContain('R1');
    expect((PATTERN_DETECTION_SCHEMA.input_schema.properties.detections.items as any).properties.code.enum).not.toContain('R1');
  });

  const wait = (who: string, groundId: string, on: string) => ({ sourceUserId: who, sourceParticipantId: `p-${who}`, groundId, on });

  it('one person waiting is not the pattern, however often', () => {
    expect(theBottleneckIn([wait('musa', 'g-idec', '2026-09-02'), wait('musa', 'g-idec', '2026-09-09'), wait('musa', 'g-idec', '2026-09-16')])).toBeNull();
  });

  it('Ebele\'s officers waiting on her across her check-ins is one pattern, in plain words, with no name and none of their words', () => {
    const b = theBottleneckIn([
      wait('musa', 'g-idec', '2026-09-02'), wait('chinedu', 'g-nass', '2026-09-09'),
      wait('zainab', 'g-ports', '2026-09-23'), wait('musa', 'g-idec', '2026-09-24'),
    ])!;
    expect(b).toEqual({ people: 3, checkIns: 3, weeks: expect.any(Array) });
    expect(b.weeks).toHaveLength(3);
    expect(aBottleneckIsShown(b)).toBe(true);
    expect(aBottleneckLine(b)).toBe('Three people said they were waiting on this person, in three separate weeks, across three check-ins, and it was still waiting when they said it.');
  });

  it('two weeks is not yet enough to show it', () => {
    const b = theBottleneckIn([wait('musa', 'g-idec', '2026-09-02'), wait('chinedu', 'g-nass', '2026-09-03')])!;
    expect(aBottleneckIsShown(b)).toBe(false);
    expect(aBottleneckLine(b)).toBe('Two people said they were waiting on this person, in one week, across two check-ins, and it was still waiting when they said it.');
  });

  it('is written once for the person, on the row already kept, whichever check-in it was read from', async () => {
    const updated: any[] = [];
    const prisma: any = {
      workMention: {
        findMany: jest.fn(async ({ where, distinct }: any) => distinct ? [{ aboutParticipantId: 'p-ebele-nass' }] : [
          { groundId: 'g-idec', sourceParticipantId: 'p-musa', createdAt: new Date('2026-09-02'), sourceParticipant: { userId: 'u-musa' } },
          { groundId: 'g-nass', sourceParticipantId: 'p-chinedu', createdAt: new Date('2026-09-09'), sourceParticipant: { userId: 'u-chinedu' } },
          { groundId: 'g-ports', sourceParticipantId: 'p-zainab', createdAt: new Date('2026-09-23'), sourceParticipant: { userId: 'u-zainab' } },
          { groundId: 'g-nass', sourceParticipantId: 'p-ebele-nass', createdAt: new Date('2026-09-23'), sourceParticipant: { userId: 'u-ebele' } },
        ]),
      },
      groundParticipant: {
        findUnique: jest.fn(async () => ({ id: 'p-ebele-nass', userId: 'u-ebele', groundId: 'g-nass', ground: { organizationId: 'org-halden' } })),
        findMany: jest.fn(async () => [{ id: 'p-ebele-idec' }, { id: 'p-ebele-nass' }, { id: 'p-ebele-ports' }]),
      },
      patternDetection: {
        findFirst: jest.fn(async () => ({ id: 'pd-r1', participantId: 'p-ebele-idec', readyAt: null })),
        update: jest.fn(async ({ data }: any) => { updated.push(data); return data; }),
        create: jest.fn(),
      },
    };
    const svc = new PatternsService(prisma, {} as any);
    await svc.readWhoIsWaitedOn('g-nass');
    expect(prisma.patternDetection.findFirst).toHaveBeenCalledWith({ where: { participantId: { in: ['p-ebele-idec', 'p-ebele-nass', 'p-ebele-ports'] }, code: 'R1' } });
    expect(prisma.patternDetection.create).not.toHaveBeenCalled();
    expect(updated[0].observationText).toBe('Three people said they were waiting on this person, in three separate weeks, across three check-ins, and it was still waiting when they said it.');
    expect(updated[0].observationText).not.toMatch(/u-|p-|[0-9a-f]{8}-/);
    expect(updated[0].status).toBe('SURFACED');
    expect(updated[0].readyAt).toBeInstanceOf(Date);
  });
});

describe('a period is the schedule\'s period, not a session', () => {
  const ground = { cadence: 'WEEKLY', startsAt: new Date('2026-09-01T08:00:00Z'), cadenceAnchorDay: 2, workingDays: [1, 2, 3, 4, 5] };

  it('three sessions opened in one week are one period', () => {
    const periods = [3, 4, 5].map((n, i) => periodOf({ sessionNumber: n, when: new Date(Date.UTC(2026, 8, 15 + i, 9)) }, ground));
    expect(new Set(periods).size).toBe(1);
  });

  it('the next week is the next period', () => {
    const a = periodOf({ sessionNumber: 3, when: new Date('2026-09-15T09:00:00Z') }, ground);
    const b = periodOf({ sessionNumber: 9, when: new Date('2026-09-22T09:00:00Z') }, ground);
    expect(b).toBe(a + 1);
  });

  it('without the schedule, the session number stands in, as before', () => {
    expect(periodOf({ sessionNumber: 4, when: '2026-09-30T09:00:00Z' }, { cadence: 'WEEKLY' })).toBe(4);
  });
});

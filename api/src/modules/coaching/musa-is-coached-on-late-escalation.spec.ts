/**
 * MUSA IS COACHED ON LATE ESCALATION (Halden round 3, group 14; Hafsah's D4, 1 December 2026).
 *
 * Musa raised each shipment's paperwork only once the ship was close. The library surfaced it (K6, group 13), and no step ever reached
 * him. Now the step comes from that surfaced pattern and is named to him, in his own check-in only, with its days, after he has answered
 * first, never as a label, once, and followed up. This spec reads what each reader actually gets: the block Musa's check-in is given,
 * the step his own page says, the row everybody else's readers take the step from, and the lead's own check-in.
 */
import { ConversationService } from '../conversation/conversation.service';
import { RoleFunction } from '../board/role-maps';
import { aStepSaidToYou } from '../grounds/a-step-said-to-you';
import {
  thePatternToName, thePatternToNameTo, whenItCameUp, saidAs, theMondayOf, THE_STEP_AGREED,
} from './a-pattern-named-to-the-person';
import { calendarWeekNumber } from '../patterns/period-of';
import { theOneThingToCoach, theSummaryOf, type ThePersonsRecord } from '../board/the-persons-record';

const K6_NAME = 'A problem is raised only once its date is close or has passed';
const K6_ASK = 'When did you first know that date was coming, and who could have acted on it if they had heard then?';

const aRow = (o: Record<string, any> = {}) => ({
  id: 'pd-k6', groundId: 'g1', participantId: 'musa', code: 'K6', seenInSessions: [2, 4, 6], periodsObserved: 1,
  observationText: 'The bank asked for the form on 1 October and the ship was due on 4 October.', readyAt: new Date('2026-10-01'),
  shownToPersonAt: null, personAnswer: null, personAnsweredAt: null, leadMark: null, talkedAboutAt: null, talkedAboutAtPeriod: null, evidenceSource: 'model', ...o,
});

/* Musa's check-ins: one a week, the period is the session number. */
const MUSA_CHECK_INS = [1, 2, 3, 4, 5, 6, 7].map((n) => ({
  participantId: 'musa', groundId: 'g1', sessionNumber: n, completedAt: new Date(Date.UTC(2026, 8, 3 + (n - 1) * 14, 10)), startedAt: null, createdAt: null, availableFrom: null,
  ground: { cadence: 'WEEKLY' },
}));

function aWorld(o: { rows?: any[]; judgementsOn?: boolean } = {}) {
  const coaching = new Map<string, any>();
  let rows = o.rows ?? [aRow(), aRow({ id: 'pd-zainab', participantId: 'zainab', code: 'B8', seenInSessions: [1, 2, 3] })];
  const people: Record<string, { userId: string }> = { musa: { userId: 'u-musa' }, zainab: { userId: 'u-zainab' }, ebele: { userId: 'u-ebele' }, ebele2: { userId: 'u-ebele' } };
  const prisma: any = {
    checkIn: {
      findUnique: jest.fn(async (a: any) => {
        if (a?.select?.sessionReport) return { sessionReport: { kind: 'assessment', version: 1, interventions: [] } };
        return { groundId: 'g1', isSetup: false };
      }),
      findMany: jest.fn(async (a: any) => MUSA_CHECK_INS.filter((c) => (a?.where?.participantId?.in ?? []).includes(c.participantId))),
    },
    ground: { findUnique: jest.fn(async () => ({ organizationId: 'org' })) },
    organization: { findUnique: jest.fn(async () => ({ personJudgementsOn: o.judgementsOn !== false })) },
    groundParticipant: {
      findUnique: jest.fn(async (a: any) => (a?.select?.joinedAt
        ? { userId: null, joinedAt: null, leftAt: null, leavePeriods: null, ground: { organizationId: 'org' }, detectedFunction: RoleFunction.SALES, detectedFunctionConfidence: 0.9 }
        : { id: a.where.id, userId: people[a.where.id]?.userId ?? null, ground: { organizationId: 'org' } })),
      findMany: jest.fn(async (a: any) => Object.entries(people).filter(([, p]) => p.userId === a.where.userId).map(([id]) => ({ id }))),
    },
    patternDetection: {
      findMany: jest.fn(async (a: any) => rows.filter((r) => (a?.where?.participantId?.in ?? []).includes(r.participantId) && (!a?.where?.code || a.where.code === r.code))),
    },
    coachingState: {
      findUnique: jest.fn(async (a: any) => coaching.get(a.where.participantId) ?? null),
      findMany: jest.fn(async (a: any) => [...coaching.entries()].filter(([id]) => (a?.where?.participantId?.in ?? []).includes(id)).map(([, r]) => r)),
      upsert: jest.fn(async (a: any) => {
        const had = coaching.get(a.where.participantId);
        const row = had ? { ...had, ...a.update } : { participantId: a.where.participantId, ...a.create };
        coaching.set(a.where.participantId, row);
        return row;
      }),
    },
    platformSetting: { findUnique: jest.fn(async () => null) },
  };
  const service = new ConversationService(
    prisma, {} as any, { extract: jest.fn(async () => null) } as any, {} as any,
    { emit: () => Promise.resolve() } as any, {} as any, {} as any, {} as any, {} as any,
    { get: jest.fn(() => true) } as any,
  );
  return { service: service as any, prisma, coaching, setRows: (r: any[]) => { rows = r; } };
}

describe('the pattern named to Musa', () => {
  const whenFor = (row: any) => whenItCameUp(row, MUSA_CHECK_INS.map((c) => ({ period: c.sessionNumber, on: c.completedAt.toISOString().slice(0, 10) })), false);

  it('is the library\'s surfaced pattern, with its plain name, its days and the question asked first', () => {
    const p = thePatternToName([aRow()] as any, 'musa', new Set(), whenFor);
    expect(p).toEqual({
      code: 'K6', seen: 3,
      named: {
        name: K6_NAME,
        days: ['on 17 September', 'on 15 October', 'on 12 November'],
        whatHappened: 'The bank asked for the form on 1 October and the ship was due on 4 October.',
        askFirst: K6_ASK,
      },
    });
  });

  it('is never named before three periods, on one day, as good news, once the lead marked it wrong, or twice', () => {
    expect(thePatternToName([aRow({ seenInSessions: [2, 4] })] as any, 'musa', new Set(), whenFor)).toBeNull();
    expect(thePatternToName([aRow({ seenInSessions: [2, 40, 41] })] as any, 'musa', new Set(), whenFor)).toBeNull();
    expect(thePatternToName([aRow({ code: 'M1' })] as any, 'musa', new Set(), whenFor)).toBeNull();
    expect(thePatternToName([aRow({ leadMark: 'WRONG' })] as any, 'musa', new Set(), whenFor)).toBeNull();
    expect(thePatternToName([aRow()] as any, 'musa', new Set(['K6']), whenFor)).toBeNull();
  });

  it('reads only Musa\'s own rows: Zainab\'s pattern is never named to him, and his never to her', async () => {
    const w = aWorld();
    expect((await thePatternToNameTo(w.prisma, 'musa'))?.code).toBe('K6');
    const hers = await thePatternToNameTo(w.prisma, 'zainab');
    expect(hers?.code ?? null).not.toBe('K6');
    expect(JSON.stringify(hers ?? {})).not.toContain(K6_NAME);
  });

  it('is chosen after his check-in, named in the next one after he has answered, and asked about in the one after that', async () => {
    const w = aWorld();
    await w.service.observeForCoaching('ci7', 'musa', 7);
    expect(w.coaching.get('musa')).toMatchObject({ currentStep: THE_STEP_AGREED, stepGivenAt: 7 });
    expect(w.coaching.get('musa').history).toEqual([{ step: THE_STEP_AGREED, givenAtSession: 7, outcome: null, pattern: 'K6' }]);

    const block = await w.service.coachingBlock('musa', 8);
    /* What Musa's check-in is given, word for word. */
    expect(block).toBe([
      '# One thing that keeps coming up, to raise with them once',
      '',
      `Their own record shows one thing that has come up more than once: "${K6_NAME}". It came up on 17 September, on 15 October and on 12 November. The latest time, this is what happened. The bank asked for the form on 1 October and the ship was due on 4 October.`,
      '',
      'This is for them alone, in this check-in. Raise it once, when a natural moment comes after they have told you about their week.',
      `First ask them "${K6_ASK}" Let them answer fully before you say anything about it.`,
      'Then tell them plainly what you have noticed, with the days above, as something that happened in the work. Never say what kind of person they are, and never use a label for them.',
      'Then agree ONE small step with them, with a day, that fits their own work and what they told you, and say it back in one sentence. The next check-in asks how it went.',
      'If they show the record is wrong, accept it, say it will be put right, and do not press. Never raise a second pattern.',
    ].join('\n'));
    /* The prompt is built more than once in a check-in: the same check-in keeps raising it, never asks about it yet. */
    expect(await w.service.coachingBlock('musa', 8)).toBe(block);
    expect(w.coaching.get('musa').history[0]).toMatchObject({ raisedAtSession: 8, seenWhenRaised: 3 });

    const next = await w.service.coachingBlock('musa', 9);
    expect(next).toContain('# Last session\'s step');
    expect(next).not.toContain(K6_NAME);
  });

  it('what Musa reads on his own page is the step, never the pattern; and the row other readers take the step from holds no name or day', async () => {
    const w = aWorld();
    await w.service.observeForCoaching('ci7', 'musa', 7);
    await w.service.coachingBlock('musa', 8);
    expect(aStepSaidToYou(w.coaching.get('musa').currentStep)).toBe('One thing to try this week is to do the one step you agreed in your check-in, by the day you agreed.');
    const stored = JSON.stringify(w.coaching.get('musa'));
    for (const never of [K6_NAME, 'September', 'October', 'November', 'bank', K6_ASK]) expect(stored).not.toContain(never);
  });

  it('is followed up: back in a later period is not done, not back is done, and it is never raised again', async () => {
    const back = aWorld();
    await back.service.observeForCoaching('ci7', 'musa', 7);
    await back.service.coachingBlock('musa', 8);
    back.setRows([aRow({ seenInSessions: [2, 4, 6, 9] })]);
    await back.service.observeForCoaching('ci9', 'musa', 9);
    expect(back.coaching.get('musa').history[0].outcome).toBe('not done');

    const gone = aWorld();
    await gone.service.observeForCoaching('ci7', 'musa', 7);
    await gone.service.coachingBlock('musa', 8);
    /* Said in check-in 8: nothing is read of it until a later check-in. */
    await gone.service.observeForCoaching('ci8', 'musa', 8);
    expect(gone.coaching.get('musa').history[0].outcome).toBeNull();
    await gone.service.observeForCoaching('ci9', 'musa', 9);
    expect(gone.coaching.get('musa').history[0].outcome).toBe('done');
    expect(gone.coaching.get('musa').currentStep ?? null).toBeNull();
    expect(await thePatternToNameTo(gone.prisma, 'musa')).toBeNull();
  });

  it('is not chosen where judgements of a person are off for the organisation', async () => {
    const w = aWorld({ judgementsOn: false });
    await w.service.observeForCoaching('ci7', 'musa', 7);
    expect(w.coaching.get('musa')).toBeUndefined();
  });
});

describe('the lead\'s own pattern', () => {
  it('several people waiting on Ebele, kept on her row in one check-in, is raised with her in her own check-in, by week, once', async () => {
    const weeks = ['2026-09-07', '2026-09-21', '2026-10-05'].map((d) => calendarWeekNumber(new Date(`${d}T12:00:00Z`)));
    expect(weeks.map(theMondayOf)).toEqual(['2026-09-07', '2026-09-21', '2026-10-05']);
    const w = aWorld({ rows: [aRow({ id: 'pd-r1', participantId: 'ebele', code: 'R1', seenInSessions: weeks, observationText: null })] });
    const hers = await thePatternToNameTo(w.prisma, 'ebele2');
    expect(hers?.named).toEqual({
      name: 'Several people are waiting on the same person',
      days: ['in the week of 7 September', 'in the week of 21 September', 'in the week of 5 October'],
      whatHappened: null,
      askFirst: 'More than one person says they are waiting on you. Which of those do you know about, and what would let you clear them?',
    });
    await w.service.observeForCoaching('ci-e', 'ebele2', 3);
    expect(await w.service.coachingBlock('ebele2', 4)).toContain('in the week of 7 September, in the week of 21 September and in the week of 5 October');
    /* Not Musa's: his check-in is never given her pattern. */
    expect(await thePatternToNameTo(w.prisma, 'musa')).toBeNull();
    /* Once: never again, in any check-in of hers. */
    expect(await thePatternToNameTo(w.prisma, 'ebele')).toBeNull();
  });
});

describe('a line from the seven behaviours', () => {
  /* Shown with claims nothing shows, not blockers: a blocker is no longer coached at all (Msingi round 8, R8-6), since layer 2 never counts
     silence about what was tried against anybody. */
  const aRecord = (claims: { session: number }[]): ThePersonsRecord => {
    const part = {
      promises: [], changes: [], focus: [], blockers: [],
      claims: claims.map((c, i) => ({ lineId: `l${i}`, sessionNumber: c.session, at: '2026-10-01T09:00:00Z', on: '2026-10-01', said: 'Ruiru paid.', about: 'Ruiru', kind: 'payment', proven: false, proof: 'nothing', proofSays: null, proofIds: [], takenBack: null, askedForProof: false })),
      checkIns: [3, 5].map((n) => ({ checkInId: `c${n}`, sessionNumber: n, on: '2026-10-01', done: true, onTime: true, specific: true })),
    };
    return { ...part, summary: theSummaryOf(part as any) } as unknown as ThePersonsRecord;
  };

  it('is offered on a pattern, never on one check-in', () => {
    expect(theOneThingToCoach(aRecord([{ session: 3 }]))).toBeNull();
    expect(theOneThingToCoach(aRecord([{ session: 3 }, { session: 3 }]))).toBeNull();
    expect(theOneThingToCoach(aRecord([{ session: 3 }, { session: 5 }]))).toBe('proof');
  });
});

describe('the days, said', () => {
  it('read as a day of a check-in, or the week a count was made in', () => {
    expect(saidAs({ period: 1, on: '2026-09-03', aWeek: false })).toBe('on 3 September');
    expect(saidAs({ period: 202637, on: '2026-09-07', aWeek: true })).toBe('in the week of 7 September');
  });
});

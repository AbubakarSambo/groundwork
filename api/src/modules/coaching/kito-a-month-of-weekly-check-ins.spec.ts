/**
 * KITO, A MONTH OF WEEKLY CHECK-INS, AND THE COACHING STEP (Msingi Foods test month, live baseline and round 3: "No one got a coaching
 * step").
 *
 * Kito answers the stock check-in once a week, on Wednesdays 4, 11, 18 and 25 November, by WhatsApp. On 11 November he called a cold room
 * at 9 to 11 degrees "normal". This drives his month through the real close (finishTheSession), the real event wiring (every @OnEvent
 * handler of the real PatternsListener and ConversationService, wired the way Nest wires them), the real coach (observeForCoaching,
 * thePatternToNameTo, recordCoachingStep, nextMove) and the real block his next check-in is given (coachingBlock). Only Prisma, the
 * conversation's assessment and the pattern detector's model reads are stand-ins.
 *
 * Two things are read here.
 *   1. THE RULE (not changed here): one remark, in one week, is not a pattern. Nothing coaches a person on one thing said once: a stored
 *      pattern is read by the person only after three periods (decision 8, who-reads-a-pattern.ts), and the assessment's own patterns need
 *      two distinct items from two check-ins (patterns-across-the-assessments.ts). So the warm cold room, said once, gives Kito no step.
 *   2. THE BUG (fixed): even when something does come back every week, the coach read the library before the library had counted the
 *      check-in just finished. The detector runs on ASSESSMENT_READY, and the coach ran right after the assessment, beside the detector's
 *      model reads, so it always saw one period less than there was. A weekly person whose pattern reached three periods in week 3 was
 *      not chosen until week 4, and raised in week 5: never inside a four-week month.
 */
import { EventEmitter2 } from '@nestjs/event-emitter';
import { EVENT_LISTENER_METADATA } from '@nestjs/event-emitter/dist/constants';
import { ConversationService } from '../conversation/conversation.service';
import { PatternsListener } from '../patterns/patterns.listener';
import { theAssessmentIsReady } from '../conversation/assess-the-conversation';
import { thePatternToNameTo, THE_STEP_AGREED } from './a-pattern-named-to-the-person';
import { aStepSaidToYou } from '../grounds/a-step-said-to-you';
import { theInterventionsAfter } from '../patterns/the-next-step-for-each-pattern';

const K3_NAME = 'The same problem is raised again and never fixed';
const WEDNESDAYS = ['2026-11-04', '2026-11-11', '2026-11-18', '2026-11-25'];
const WHAT_HE_SAID = 'The cold room is a bit warm, 9 to 11, but that is normal for this time of year.';

/** Every @OnEvent handler on an instance, put on the emitter the way Nest's event-emitter module does it. */
function wireLikeNest(events: EventEmitter2, instance: any) {
  let proto = Object.getPrototypeOf(instance);
  const seen = new Set<string>();
  while (proto && proto !== Object.prototype) {
    for (const name of Object.getOwnPropertyNames(proto)) {
      if (seen.has(name) || name === 'constructor') continue;
      seen.add(name);
      const fn = Object.getOwnPropertyDescriptor(proto, name)?.value;
      if (typeof fn !== 'function') continue;
      for (const { event } of (Reflect.getMetadata(EVENT_LISTENER_METADATA, fn) ?? []) as { event: string }[]) {
        events.on(event, (...args: any[]) => instance[name](...args));
      }
    }
    proto = Object.getPrototypeOf(proto);
  }
}

/** Kito's month. `seenIn` says in which weeks the detector's model reads K3 in what he said. */
function kitosMonth(seenIn: number[]) {
  const coaching = new Map<string, any>();
  const k3 = {
    id: 'pd-k3', groundId: 'g-stock', participantId: 'kito', code: 'K3', seenInSessions: [] as number[], periodsObserved: 0,
    observationText: WHAT_HE_SAID, readyAt: null, shownToPersonAt: null, personAnswer: null, personAnsweredAt: null,
    leadMark: null, talkedAboutAt: null, talkedAboutAtPeriod: null, evidenceSource: 'model',
  };
  const closed = new Set<number>();
  const completedAt = new Map<string, Date>();
  const anyModel = (overrides: Record<string, any> = {}) => new Proxy(overrides, {
    get: (target, key) => (key in target ? target[key as string] : key === 'then' ? undefined
      : jest.fn(async () => (String(key) === 'findMany' ? [] : String(key) === 'count' ? 0 : String(key).endsWith('Many') ? { count: 0 } : null))),
  });
  const models: Record<string, any> = {
    checkIn: anyModel({
      findUnique: jest.fn(async (a: any) => {
        /* The conversation's assessment: the warm room fits none of its eight kinds of pattern, so it holds no step for Kito. */
        if (a?.select?.sessionReport) return { sessionReport: { kind: 'assessment', version: 1, interventions: [] } };
        return { groundId: 'g-stock', isSetup: false };
      }),
      findMany: jest.fn(async (a: any) => ((a?.where?.participantId?.in ?? []).includes('kito')
        ? [...closed].map((n) => ({
          participantId: 'kito', groundId: 'g-stock', sessionNumber: n, completedAt: new Date(`${WEDNESDAYS[n - 1]}T10:00:00Z`),
          startedAt: null, createdAt: null, availableFrom: null, ground: { cadence: 'WEEKLY' },
        }))
        : [])),
      updateMany: jest.fn(async (q: any) => {
        if (q.where?.completedAt !== null) return { count: 1 };
        if (completedAt.has(q.where.id)) return { count: 0 };
        completedAt.set(q.where.id, new Date());
        return { count: 1 };
      }),
    }),
    ground: anyModel({ findUnique: jest.fn(async () => ({ organizationId: 'org-msingi' })) }),
    organization: anyModel({ findUnique: jest.fn(async () => ({ personJudgementsOn: true })) }),
    groundParticipant: anyModel({
      findUnique: jest.fn(async (a: any) => (a?.select?.joinedAt
        ? { userId: null, joinedAt: null, leftAt: null, leavePeriods: null, ground: { organizationId: 'org-msingi' } }
        : { id: a.where.id, userId: null, ground: { organizationId: 'org-msingi' } })),
      findMany: jest.fn(async () => []),
    }),
    patternDetection: anyModel({
      findMany: jest.fn(async (a: any) => (k3.seenInSessions.length && (a?.where?.participantId?.in ?? []).includes('kito') && (!a?.where?.code || a.where.code === 'K3')
        ? [{ ...k3, seenInSessions: [...k3.seenInSessions] }] : [])),
    }),
    coachingState: anyModel({
      findUnique: jest.fn(async (a: any) => coaching.get(a.where.participantId) ?? null),
      findMany: jest.fn(async (a: any) => [...coaching.entries()].filter(([id]) => (a?.where?.participantId?.in ?? []).includes(id)).map(([, r]) => r)),
      upsert: jest.fn(async (a: any) => {
        const had = coaching.get(a.where.participantId);
        const row = had ? { ...had, ...a.update } : { participantId: a.where.participantId, ...a.create };
        coaching.set(a.where.participantId, row);
        return row;
      }),
    }),
  };
  const prisma: any = new Proxy(models, { get: (t, key) => (key === 'then' ? undefined : (t[key as string] ??= anyModel())) });
  const events = new EventEmitter2();

  /* The real conversation service, with stand-ins for everything at the close that is not the assessment or the coach. */
  const service = Object.create(ConversationService.prototype) as any;
  Object.assign(service, { prisma, events, usage: { emit: jest.fn(async () => undefined) }, logger: { log: jest.fn(), warn: jest.fn(), error: jest.fn() } });
  for (const m of ['itIsFinished', 'waitForTheCardBeingBuilt', 'theEndCardAtTheEnd', 'scoreSessionSpecificity', 'fitTheirAnswer', 'extractStatedFigures', 'extractExpectations',
    'extractWhatTheySayHappened', 'extractOperatingDifferences', 'extractObjection', 'extractRoleConfirmation', 'rememberStyle', 'ensureNextSession',
    'whatChangedOnTheirDealsToday']) service[m] = jest.fn(async () => null);
  /* The conversation's assessment, a model call: written, then ready, exactly as assessAndThenRead announces it. */
  service.assessAndThenRead = jest.fn(async (checkIn: any, how: any) => {
    await new Promise((r) => setTimeout(r, 2));
    theAssessmentIsReady({ events }, { checkInId: checkIn.id, groundId: checkIn.groundId, participantId: checkIn.participantId, sessionNumber: checkIn.sessionNumber, howItEnded: how.howItEnded });
  });

  /* The pattern detector, five model reads: it takes a while, then counts this week's period on the row. */
  const detector: any = {
    analyzeCheckIn: jest.fn(async (checkInId: string) => {
      await new Promise((r) => setTimeout(r, 20));
      const week = Number(checkInId.replace('kito-', ''));
      if (seenIn.includes(week)) {
        k3.seenInSessions = [...new Set([...k3.seenInSessions, week])].sort((a, b) => a - b);
        k3.periodsObserved = k3.seenInSessions.length;
      }
    }),
  };
  const listener = new (PatternsListener as any)(detector, events);
  wireLikeNest(events, listener);
  wireLikeNest(events, service);

  /** Kito finishes his check-in for this week by WhatsApp (the door does not wait for the card), and everything after it settles. */
  const finishWeek = async (week: number) => {
    closed.add(week);
    await service.finishTheSession({ id: `kito-${week}`, groundId: 'g-stock', participantId: 'kito', sessionNumber: week, completedAt: null }, 'the person', { waitForTheCard: false });
    await new Promise((r) => setTimeout(r, 80));
  };
  return { service, prisma, coaching, detector, finishWeek, k3 };
}

describe('Kito\'s month: the warm cold room, said once', () => {
  it('gives him no step in any week, because one thing said once is not a pattern (decision 8; two items from two check-ins)', async () => {
    const m = kitosMonth([2]);
    for (const week of [1, 2, 3, 4]) {
      await m.finishWeek(week);
      expect(m.coaching.get('kito')?.currentStep ?? null).toBeNull();
      expect(await m.service.coachingBlock('kito', week + 1)).toBe('');
    }
    /* The coach did run after each check-in: it wrote why it waited. */
    expect(m.coaching.get('kito').lastInput).toMatchObject({ move: 'wait', reason: null, hadSubstance: false, sessionNumber: 4 });
    expect(await thePatternToNameTo(m.prisma, 'kito')).toBeNull();
  });

  it('the assessment\'s own layer starts no step on a pattern that is still forming', () => {
    const forming = { key: 'slipping-promises' as const, participantId: 'kito', kind: 'needs work' as const, saying: 'x', state: 'forming' as const,
      instances: [{ checkInId: 'kito-2', sessionNumber: 2, on: WEDNESDAYS[1], item: 'the cold room', words: [WHAT_HE_SAID] }] };
    expect(theInterventionsAfter([], [forming], { checkInId: 'kito-2', sessionNumber: 2 })).toEqual([]);
  });
});

describe('Kito\'s month: something that does come back every week', () => {
  it('is chosen after the third week, once the library has counted that week, and raised with him in his fourth check-in', async () => {
    const m = kitosMonth([1, 2, 3, 4]);
    await m.finishWeek(1);
    await m.finishWeek(2);
    expect(m.coaching.get('kito')?.currentStep ?? null).toBeNull();
    await m.finishWeek(3);
    /* The coach read the row with week 3 counted on it: three periods, so the pattern is theirs to hear. */
    expect(m.k3.seenInSessions).toEqual([1, 2, 3]);
    expect(m.coaching.get('kito')).toMatchObject({ currentStep: THE_STEP_AGREED, stepGivenAt: 3 });
    expect(m.coaching.get('kito').history).toEqual([{ step: THE_STEP_AGREED, givenAtSession: 3, outcome: null, pattern: 'K3' }]);

    /* What his fourth check-in is given, for him alone. */
    const block = await m.service.coachingBlock('kito', 4);
    expect(block).toContain('# One thing that keeps coming up, to raise with them once');
    expect(block).toContain(`Their own record shows one thing that has come up more than once: "${K3_NAME}". It came up on 4 November, on 11 November and on 18 November.`);
    expect(block).toContain(WHAT_HE_SAID);
    expect(block).toContain('Never say what kind of person they are, and never use a label for them.');
    expect(block).toContain('Never raise a second pattern.');
    /* What he reads on his own page is the step, never the pattern's name; nothing stored for other readers holds it. */
    expect(aStepSaidToYou(m.coaching.get('kito').currentStep)).toBe('One thing to try this week is to do the one step you agreed in your check-in, by the day you agreed.');
    expect(JSON.stringify(m.coaching.get('kito'))).not.toContain(K3_NAME);
    expect(JSON.stringify(m.coaching.get('kito'))).not.toContain('cold room');
  });

  it('the coach runs once per check-in, after the library has read it, and never on a setup, a decline or a missed session', async () => {
    const m = kitosMonth([1, 2, 3]);
    const order: string[] = [];
    const read = m.detector.analyzeCheckIn.getMockImplementation();
    m.detector.analyzeCheckIn.mockImplementation(async (id: string) => { await read(id); order.push('the library counted it'); });
    const coach = jest.spyOn(m.service, 'observeForCoaching').mockImplementation(async () => { order.push('the coach'); });
    await m.finishWeek(1);
    expect(coach).toHaveBeenCalledTimes(1);
    expect(coach).toHaveBeenCalledWith('kito-1', 'kito', 1);
    expect(order).toEqual(['the library counted it', 'the coach']);
    for (const howItEnded of ['declined', 'setup saved', 'missed']) {
      (m.service.events as EventEmitter2).emit('assessment.ready', { checkInId: 'kito-x', groundId: 'g-stock', participantId: 'kito', sessionNumber: 9, howItEnded });
    }
    await new Promise((r) => setTimeout(r, 60));
    expect(coach).toHaveBeenCalledTimes(1);
  });

  it('a failing detector never stops the coach, and a failing coach never stops the check-in completing', async () => {
    const m = kitosMonth([1]);
    m.detector.analyzeCheckIn.mockRejectedValueOnce(new Error('the model was unreachable'));
    const coach = jest.spyOn(m.service, 'observeForCoaching');
    await m.finishWeek(1);
    expect(coach).toHaveBeenCalledWith('kito-1', 'kito', 1);
    coach.mockRejectedValueOnce(new Error('the coach fell over'));
    await expect(m.service.finishTheSession({ id: 'kito-2', groundId: 'g-stock', participantId: 'kito', sessionNumber: 2, completedAt: null }, 'the person', { waitForTheCard: false })).resolves.toMatchObject({ status: 'completed' });
    await new Promise((r) => setTimeout(r, 80));
  });
});

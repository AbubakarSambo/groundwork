import { aFunctionThatMayBeUsed, theStatedRole } from '../board/function-detection';
import { buildRoleProbeBlock, roleMapFor, RoleFunction } from '../board/role-maps';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { ConversationService } from '../conversation/conversation.service';
import { PatternsListener } from '../patterns/patterns.listener';
import { theAssessmentIsReady } from '../conversation/assess-the-conversation';
import { WHAT_KIND_OF_WORK_PROMPT } from '../board/a-job-is-read-from-what-they-do';

/**
 * A SALE GIVEN UP ON REACHES THE SALES COACHING (production check-in, 15 October 2026).
 *
 * A sales executive on a daily "Pulse check", over WhatsApp: "No sales closed", "The client didn't want
 * the product", the approved discount never offered, "I am shutting it down", finish. The sales map has
 * the behaviours for exactly this - "Avoids the deal that has gone wrong rather than reopening it",
 * "Discounts early to keep a deal warm" and their pairs - and none of it was used, for three reasons
 * found by running the same check-in locally:
 *
 *   1. The read on every turn took the role from the lead's description only. Her role was in her own
 *      job title ("Sales executive"), so the turn-by-turn read had nothing: no sales questions, and no
 *      "It sounds like most of your work is sales. Is that right?" in her first check-in.
 *   2. The coach read the sales behaviours only at 0.5 and above. A title alone is 0.4, held there on
 *      purpose until the role is confirmed (decision 57, item 5) - and a confirmed role was then ignored,
 *      so confirming changed nothing.
 *   3. The coach ran beside the role read and the confirmation, so in the check-in where she confirmed,
 *      which behaviours it read depended on which finished first.
 *
 * Nothing about WHEN a step is offered changes: still one step, still only after the same thing is
 * seen in two distinct periods, still never the thing they asked for themselves.
 *
 * 2 November 2026 (F2, Hafsah's decisions): reasons 2 and 3 were about the coach's own transcript read
 * against the role map, which is removed: coaching has one owner, layer 3 on the check-in's
 * assessment, and the role played is layer 2's role detection there. So the coach's part of this file
 * now asserts that the coach reads no role map and makes no model call, and that it runs after the
 * assessment. Reason 1, the read on every turn, is unchanged and still asserted.
 */

const SALES = roleMapFor(RoleFunction.SALES)!;
const REOPEN = 'Avoids the deal that has gone wrong rather than reopening it';

describe('the stated role is the same for every read', () => {
  it('uses the lead\'s words and the person\'s own title together', () => {
    expect(theStatedRole(null, 'Sales executive')).toBe('Sales executive');
    expect(theStatedRole('runs the Westlands accounts', 'Sales executive')).toBe('runs the Westlands accounts. Sales executive');
    expect(theStatedRole('  ', null)).toBeNull();
  });
});

describe('a confirmed role is used (decision 57, item 5)', () => {
  it('a guess below the line is not used until somebody confirms it', () => {
    expect(aFunctionThatMayBeUsed({ fn: RoleFunction.SALES, confidence: 0.4 }, null)).toBe(false);
    expect(aFunctionThatMayBeUsed({ fn: RoleFunction.SALES, confidence: 0.4 }, new Date())).toBe(true);
  });
  it('a confident read is used as before, and no function is never used', () => {
    expect(aFunctionThatMayBeUsed({ fn: RoleFunction.SALES, confidence: 0.6 }, null)).toBe(true);
    expect(aFunctionThatMayBeUsed({ fn: null, confidence: 0.9 }, new Date())).toBe(false);
  });
});

function aService(o: { jobTitle?: string | null; confirmedAt?: Date | null; confidence?: number } = {}) {
  const upserts: any[] = [];
  const prisma: any = {
    user: { findUnique: jest.fn(async () => ({ jobTitle: o.jobTitle ?? null })) },
    recordEntry: { findMany: jest.fn(async () => []) },
    groundParticipant: {
      findUnique: jest.fn(async (a: any) => {
        /* The one read of the role (readTheRole) asks for what was said about them and who they are; their title is read from the user. */
        if (a?.select?.userId) return { roleAsDescribed: null, userId: 'u1', ground: { organizationId: 'org', kindOfWork: null } };
        return {
          detectedFunction: RoleFunction.SALES, detectedFunctionConfidence: o.confidence ?? 0.4,
          detectedFunctionConfirmedAt: o.confirmedAt ?? null, joinedAt: null, leftAt: null, leavePeriods: null,
        };
      }),
    },
    conversationTurn: {
      findMany: jest.fn(async () => [
        { role: 'AI', content: 'What are the one or two things you are working to right now?' },
        { role: 'PERSON', content: 'No sales closed' },
        { role: 'AI', content: 'Was this after a discount was approved, or before?' },
        { role: 'PERSON', content: 'Before' },
        { role: 'PERSON', content: 'That I am shutting it down' },
      ]),
    },
    coachingState: {
      findUnique: jest.fn(async () => null),
      upsert: jest.fn(async (a: any) => { upserts.push(a); return a.create; }),
    },
  };
  const anthropic: any = { extract: jest.fn(async (prompt: string) => prompt === WHAT_KIND_OF_WORK_PROMPT
    /* The model maps the role as described onto the library's functions; a sales executive does sales. */
    ? { fn: 'SALES', certainty: 'probable', basis: 'Their own job title is Sales executive.' }
    : ({ index: SALES.failureSignals!.indexOf(REOPEN), reason: 'They stopped on the first no, before the approved discount was offered.', lastStepOutcome: null })) };
  const service = new ConversationService(
    prisma, {} as any, anthropic, {} as any,
    { emit: () => Promise.resolve() } as any, {} as any, {} as any, {} as any, {} as any,
    { get: jest.fn(() => true) } as any,
  );
  return { service, prisma, anthropic, upserts };
}

describe('the read on every turn knows a sales executive does sales', () => {
  /*
   * Round 3, group 13: the turn no longer reads the role again from the words of the turn. The one read is readTheRole, made on the
   * first open from the role as described (here only her own title) and stored; every turn reads the stored read. So the title
   * reaches the turn through the first open, which is what these two tests now follow.
   */
  it('reads the role from their own job title when the lead wrote nothing about them', async () => {
    const { service, prisma } = aService({ jobTitle: 'Sales executive' });
    prisma.groundParticipant.update = jest.fn(async () => ({}));
    const participant = { id: 'p1', roleAsDescribed: null, detectedFunction: null, detectedFunctionConfidence: null };
    await (service as any).provisionalFunctionFromTheStatedRole(participant);
    const read = await (service as any).roleReadForThisTurn({ id: 'ci1', participantId: 'p1', participant }, 'No sales closed');
    expect(read.fn).toBe(RoleFunction.SALES);
    /* And so the turn carries the sales questions, among them the one for a deal that stopped. */
    const block = buildRoleProbeBlock(read.fn, read.confidence, read.modes);
    expect(block).toContain(SALES.label);
    expect(block).toContain('It went quiet, then what did you try?');
  });

  it('and on the first open, so the role confirmation can be asked in the first check-in', async () => {
    const { service, prisma } = aService({ jobTitle: 'Sales executive' });
    prisma.groundParticipant.update = jest.fn(async () => ({}));
    const p = { id: 'p1', roleAsDescribed: null, detectedFunction: null, detectedFunctionConfidence: null };
    await (service as any).provisionalFunctionFromTheStatedRole(p);
    /* A probable read of a title nobody has confirmed: stored, and below the line until she confirms it. */
    expect(prisma.groundParticipant.update).toHaveBeenCalledWith(expect.objectContaining({
      data: expect.objectContaining({ detectedFunction: RoleFunction.SALES, detectedFunctionConfidence: 0.45 }),
    }));
  });
});

describe('the coach no longer reads the role map itself', () => {
  it('confirmed or not: no model call, no list of sales behaviours, and no count of its own', async () => {
    for (const confirmedAt of [new Date('2026-10-15T09:00:00Z'), null]) {
      const { service, prisma, anthropic, upserts } = aService({ confirmedAt });
      prisma.checkIn = { findUnique: jest.fn(async (a: any) => (a?.select?.sessionReport ? { sessionReport: { kind: 'assessment', version: 1, interventions: [] } } : { groundId: 'g1', isSetup: false })) };
      prisma.ground = { findUnique: jest.fn(async () => ({ organizationId: 'org' })) };
      prisma.organization = { findUnique: jest.fn(async () => ({ personJudgementsOn: true })) };
      await (service as any).observeForCoaching('ci1', 'p1', 1);
      expect(anthropic.extract).not.toHaveBeenCalled();
      expect(prisma.conversationTurn.findMany).not.toHaveBeenCalled();
      expect(JSON.stringify(upserts)).not.toContain(REOPEN);
      expect(upserts[0].create.observations).toBeUndefined();
      expect(upserts[0].create.currentStep).toBeNull();
    }
  });
});

describe('the coach runs after the conversation\'s assessment', () => {
  it('waits for the assessment, which holds the role played and the step, and not for the role confirmation', async () => {
    const checkIn = {
      id: 'ci1', groundId: 'g1', sessionNumber: 1, status: 'IN_PROGRESS',
      isSelfCorrection: true, participantId: 'p1',
      participant: { userId: 'user1', email: 'p@example.test' },
    };
    const prisma: any = {
      roundCompletion: { create: jest.fn(async (a: any) => a.data) },
      groundParticipant: { findMany: jest.fn(async () => [{ id: 'p1' }]) },
      checkIn: {
        count: jest.fn(async () => 1),
        findUnique: jest.fn(async () => checkIn),
        update: jest.fn(async () => ({ status: 'COMPLETED', groundId: 'g1' })),
        updateMany: jest.fn(async () => ({ count: 1 })),
      },
      ground: {
        findUnique: jest.fn(async () => ({ status: 'ACTIVE', organizationId: 'org1', isFreeGround: false })),
        updateMany: jest.fn(async () => ({ count: 1 })),
      },
      conversationTurn: {
        findFirst: jest.fn(async () => null),
        findMany: jest.fn(async () => [{ role: 'PERSON', content: 'Yes, my work is sales.' }]),
        create: jest.fn(async ({ data }: any) => ({ content: data.content })),
      },
    };
    const events = new EventEmitter2();
    const service = new ConversationService(
      prisma, {} as any, { respond: jest.fn(async () => 'x') } as any, {} as any,
      events as any, {} as any, { canStartSession: jest.fn() } as any, {} as any,
      { emit: jest.fn(() => Promise.resolve()) } as any, { get: jest.fn(() => true) } as any,
    );
    /* (1 November 2026: the coach now also waits for the conversation's assessment, stubbed here like the other readers.) */
    for (const m of ['theEndCardAtTheEnd', 'buildSoloArtifact', 'ensureNextSession', 'extractDependencies', 'extractWorkMentions']) {
      jest.spyOn(service as any, m).mockResolvedValue(undefined);
    }
    const order: string[] = [];
    const later = (name: string, ms: number) => () => new Promise<void>((r) => setTimeout(() => { order.push(name); r(); }, ms));
    jest.spyOn(service as any, 'reviseDetectedFunction').mockResolvedValue(undefined);
    /*
     * Changed for the Msingi Foods test month: the coach runs once the pattern library has read the check-in, which is after its assessment,
     * so the patterns it reads have this check-in counted (it used to run beside the library and read every pattern one period short).
     */
    jest.spyOn(service as any, 'assessAndThenRead').mockImplementation(async (c: any, how: any) => {
      await later('assessed', 30)();
      theAssessmentIsReady({ events }, { checkInId: c.id, groundId: c.groundId, participantId: c.participantId, sessionNumber: c.sessionNumber, howItEnded: how.howItEnded });
    });
    const library = new PatternsListener({ analyzeCheckIn: jest.fn(later('the patterns read', 10)) } as any, events);
    events.on('assessment.ready', (e: any) => library.onCheckInCompleted(e));
    events.on('patterns.read', (e: any) => (service as any).coachOnceThePatternsAreRead(e));
    jest.spyOn(service as any, 'extractRoleConfirmation').mockResolvedValue(undefined);
    const coached = new Promise<void>((resolve) => {
      jest.spyOn(service as any, 'observeForCoaching').mockImplementation(async () => { order.push('coach'); resolve(); });
    });
    await service.complete('ci1', 'user1');
    await coached;
    expect(order).toEqual(['assessed', 'the patterns read', 'coach']);
  });
});

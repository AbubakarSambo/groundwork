import { STYLE_WITH_CONTEXT } from './the-engine-drafts-it-the-model-words-it';
import { whatToWorkOnNext } from './what-to-work-on-next';
import { serviceFor } from './__fixtures__/sales-team-q3-two-sessions';

/**
 * THE COACHING NAMES THE CHECK-IN'S REAL KIND OF WORK, OR NONE (Msingi round 9). The block for somebody who gave no role has the heading
 * "What you said", and the heading was put where a kind of work goes, so the model was told "What on track looks like in what you said
 * work" and "This is about what you said work". The block now carries its kind of work separately: the map's own, or none, and the
 * coaching reads that, or the check-in's own kind of work, or says nothing about a kind of work.
 */
describe('the block for somebody who gave no role', () => {
  it('names no kind of work of its own', () => {
    const note: any = whatToWorkOnNext({ sessionNumber: 1, totalSessions: 4, role: null, roleToSay: null, patterns: [], detectedFunction: null, functionConfidence: null, noticedBehaviour: null, holdingUp: [], waitingOn: [], aboutYou: [], saidSomethingSpecific: true, anythingDocumented: false } as any);
    expect(note.role?.label).toBe('What you said');
    expect(note.role?.ofWork).toBeNull();
  });
});

describe('what the coaching wording is told about the kind of work', () => {
  beforeAll(() => { jest.useFakeTimers({ doNotFake: ['nextTick', 'setImmediate', 'queueMicrotask'] }); jest.setSystemTime(new Date('2026-10-02T09:00:00Z')); });
  afterAll(() => { jest.useRealTimers(); });

  async function theContextsSent(kindOfWork: string | null) {
    const { svc } = serviceFor('sales');
    const contexts: string[] = [];
    const before = (svc as any).prisma.ground.findUnique;
    (svc as any).prisma.ground.findUnique = async (a: any) => ({ ...(await before(a)), kindOfWork });
    (svc as any).anthropic = {
      respond: jest.fn(async (system: string, msgs: any[]) => {
        if (system === STYLE_WITH_CONTEXT) contexts.push(String(msgs[0].content).match(/<context>\n([\s\S]*?)\n<\/context>/)?.[1] ?? '');
        return null;
      }),
    };
    await (svc as any).wordTheReadsNow('g1', 1);
    return contexts;
  }

  it("never a heading as a kind of work; the check-in's own kind where it has one", async () => {
    const contexts = await theContextsSent('sales team');
    console.log(`THE COACHING IS TOLD\n${[...new Set(contexts)].join('\n')}`);
    expect(contexts.length).toBeGreaterThan(0);
    for (const c of contexts) expect(c).not.toMatch(/what you said work/i);
    expect(contexts.some((c) => /sales team work/.test(c))).toBe(true);
  });

  it('and nothing about a kind of work where the check-in has none', async () => {
    const contexts = await theContextsSent(null);
    for (const c of contexts) {
      expect(c).not.toMatch(/what you said work/i);
      expect(c).not.toMatch(/ in work| about work/);
    }
  });
});

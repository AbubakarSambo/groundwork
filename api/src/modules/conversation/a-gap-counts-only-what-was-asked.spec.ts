import { ConversationService } from './conversation.service';

/**
 * A GAP COUNTS ONLY WHAT WAS ASKED (Msingi round 8 plan, group F). settleTheGaps ran at every close and added one ask to every thing
 * still owed, whether or not the check-in had raised it. Two closes later a thing nobody had asked read as "asked twice": the turn
 * plan let it go unasked, and the lead's report said "Groundwork asked Kito this in check-in 1 and once more since". Now the asks
 * are counted from the check-in's own turns.
 */
const OWED = [
  { id: 'blocker', what: 'what is getting in the way now', role: ['member'], stage: ['first'], satisfiedBy: ['BLOCKER'] },
  { id: 'needs', what: 'what they need from other people', role: ['member'], stage: ['first'], satisfiedBy: ['DEPENDENCY'] },
];

function aService(turns: { role: 'AI' | 'PERSON'; content: string }[], gaps: any[] = [], theModelReads: (asked: string) => string[] = () => []) {
  const svc: any = Object.create(ConversationService.prototype);
  const judged: string[] = [];
  /* The model judges which questions their words answered (R7-12); here it says what the test gives it. */
  svc.anthropic = { extract: async (_s: string, history: any[]) => { judged.push(history[0].content); return { answered: theModelReads(history[0].content) }; } };
  svc.logger = { log: () => {}, warn: () => {} };
  const created: any[] = [];
  const updated: any[] = [];
  svc.prisma = {
    ground: { findUnique: async () => ({ scenario: 'X', brief: null, initiatorId: 'u-lead' }) },
    groundParticipant: { findUnique: async () => ({ userId: 'u-kito', roleAsDescribed: null, partyType: null }) },
    recordEntry: { findMany: async () => [] },
    checkInGap: {
      findMany: async () => gaps,
      create: async ({ data }: any) => { created.push(data); return data; },
      update: async ({ where, data }: any) => { updated.push({ id: where.id, ...data }); return data; },
      updateMany: async () => ({ count: 0 }),
    },
    conversationTurn: { findMany: async () => turns },
  };
  svc.whichOwedListFor = () => OWED;
  svc.roleOfTheReaderFor = () => 'member';
  return { svc, created, updated, judged };
}

const checkIn = { id: 'c1', groundId: 'g1', participantId: 'p-kito', sessionNumber: 1, isFinal: false };

describe('a gap counts only what the check-in asked', () => {
  it('records a thing the check-in asked and did not get, once for each time it asked', async () => {
    const { svc, created } = aService([
      { role: 'AI', content: 'What is getting in the way now?' },
      { role: 'PERSON', content: 'ok' },
    ]);
    await svc.settleTheGaps(checkIn);
    expect(created.map((c) => [c.slug, c.asked])).toEqual([['blocker', 1]]);
  });

  it('records nothing for a thing the check-in never raised', async () => {
    const { svc, created } = aService([
      { role: 'AI', content: 'Morning, Kito. How did the Nakuru count go?' },
      { role: 'PERSON', content: 'Fine, all done on Saturday.' },
    ]);
    await svc.settleTheGaps(checkIn);
    expect(created).toEqual([]);
  });

  it('does not add an ask to an open gap at a close that never raised it', async () => {
    const { svc, updated } = aService(
      [{ role: 'AI', content: 'How did the Nakuru count go?' }, { role: 'PERSON', content: 'Done.' }],
      [{ id: 'gap-1', slug: 'blocker', asked: 1, answeredAt: null }],
    );
    await svc.settleTheGaps(checkIn);
    expect(updated).toEqual([]);
  });
});

/*
 * WHETHER IT WAS ANSWERED IS JUDGED FROM WHAT THEY SAID (Msingi round 7, R7-12). From the round 7 record: Kito's first message answered
 * "How is the work going right now?", and so did Imani's, and the board read "has not answered it yet" for both, because a question was
 * settled only by the kind of line kept. The model is now given the check-in and each question, and says which they answered.
 */
describe('a question is answered when their words answer it', () => {
  const RIGHT_NOW = { id: 'right-now', what: 'how the work is going right now, not in general', role: ['member'], stage: ['first'], satisfiedBy: ['INTENT', 'WORRY', 'TENSION'] };
  const NEEDS = OWED[1];
  const withTheSlots = (svc: any) => { svc.whichOwedListFor = () => [RIGHT_NOW, NEEDS]; return svc; };
  const answersQ = (q: string) => (asked: string) => asked.split('\n').filter((l) => l.startsWith('Q') && l.includes(q)).map((l) => l.split('.')[0]);

  it("Kito: \"Ledgerline fine this week. Cold room is a bit warm, 9 to 11\" answers how the work is going, and is not \"has not answered\"", async () => {
    const { svc, created, judged } = aService([
      { role: 'AI', content: 'Morning, Kito. How is the work going right now at Nakuru?' },
      { role: 'PERSON', content: "Ledgerline fine this week. Cold room is a bit warm, 9 to 11. It's normal when it's hot, the compressor is old. Yoghurt and milk are moving fast anyway." },
      { role: 'AI', content: 'What do you need from other people to keep the cold room right?' },
      { role: 'PERSON', content: 'About 2.3m of dairy in there. County health people are coming on the 24th for the yearly inspection.' },
    ], [], answersQ('how the work is going'));
    await withTheSlots(svc).settleTheGaps(checkIn);
    console.log(`WHAT THE MODEL IS GIVEN FOR KITO\n${judged[0]}`);
    expect(judged[0]).toContain("They: Ledgerline fine this week. Cold room is a bit warm, 9 to 11.");
    expect(judged[0]).toMatch(/Q\d\. how the work is going right now, not in general/);
    /* Answered, so no gap; the question about what he needs from others really went unanswered, and still shows. */
    expect(created.map((c) => c.slug)).toEqual(['needs']);
  });

  it("Imani: \"Nakuru variance after the first week is 0.8 percent, good\" answers it too, and an open gap from before is settled", async () => {
    const { svc, created, judged } = aService([
      { role: 'AI', content: 'Hi Imani. How is the work going right now?' },
      { role: 'PERSON', content: 'Nakuru variance after the first week is 0.8 percent, good. Kisumu report next week, I am waiting for the count file from Lerato.' },
    ], [{ id: 'gap-imani', slug: 'right-now', asked: 2, answeredAt: null }], answersQ('how the work is going'));
    const updatedMany: any[] = [];
    svc.prisma.checkInGap.updateMany = async (a: any) => { updatedMany.push(a); return { count: 1 }; };
    await withTheSlots(svc).settleTheGaps(checkIn);
    expect(judged[0]).toContain('They: Nakuru variance after the first week is 0.8 percent, good.');
    expect(updatedMany.map((u) => u.where.id.in)).toEqual([['gap-imani']]);
    expect(created).toEqual([]);
  });

  it('a question the model reads as not answered stays open, as before', async () => {
    const { svc, created } = aService([
      { role: 'AI', content: 'How is the work going right now?' },
      { role: 'PERSON', content: 'Can we talk about it next week?' },
    ], [], () => []);
    await withTheSlots(svc).settleTheGaps(checkIn);
    expect(created.map((c) => c.slug)).toEqual(['right-now']);
  });
});

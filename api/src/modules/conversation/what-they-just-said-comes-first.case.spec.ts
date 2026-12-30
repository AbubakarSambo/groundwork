import { GroundScenario, PartyType } from '@prisma/client';
import { ConversationService } from './conversation.service';
import { ConversationContextService } from './context.service';
import { theFrameFrom } from './what-a-complete-answer-holds';
import { WHAT_THEY_JUST_SAID_COMES_FIRST, newsComesBeforeTheQuestionsHanded } from './what-they-just-said-comes-first';

/**
 * WHAT IMANI JUST SAID, AND THE QUESTIONS THE TURN WAS HANDED (Msingi round 9, R9-6 and R9-7).
 *
 * Her message held her Nakuru variance and her wait on Lerato's count file, and she was asked about the depots she left out. This builds
 * her turn's prompt the way the product does, with both questions owed (the lead's field, and the depots the brief names that she has not
 * spoken about), and checks the rule is read after both. What the model does with it is read in journey/live/round-10-conversation-live.ts.
 */
const BARAKA = {
  id: 'p0', groundId: 'g1', partyType: PartyType.INITIATOR, managingOnly: false, roleAsDescribed: 'Operations lead', createdAt: new Date('2026-11-01'),
  nameGiven: null, email: 'baraka@msingi.test', user: { firstName: 'Baraka', lastName: 'Odhiambo' },
};
const IMANI = {
  id: 'p1', groundId: 'g1', partyType: PartyType.PARTICIPANT, managingOnly: false, roleAsDescribed: 'Finance analyst', createdAt: new Date('2026-11-02'),
  nameGiven: null, email: 'imani@msingi.test', user: { firstName: 'Imani', lastName: 'Hassan' },
};
const HER_MESSAGE = 'Nakuru variance after the first week is 0.8 percent, good. Kisumu report next week, I am waiting for the count file from Lerato.';
const FRAME = theFrameFrom({
  fields: [
    { id: 'depots-covered', asks: 'Which of the four depots do you run the variance report for?', shape: 'PLACE', matters: 'see which depots have a variance report' },
    { id: 'variance', asks: 'What is the stock variance so far?', shape: 'QUANTITY', matters: 'size the gap' },
    { id: 'blockers', asks: 'What is holding the move up?', shape: 'THING', matters: 'see what is in the way' },
  ],
});

const nothingBack = (method: string) => async () => (String(method).endsWith('Many') || String(method) === 'groupBy' ? [] : null);
function everythingElseAnswersEmpty(seed: Record<string, any>) {
  return new Proxy(seed, {
    get: (target: any, model: string) => new Proxy(target[model] ?? {}, { get: (m: any, method: string) => m[method] ?? nothingBack(method) }),
  });
}

async function herPrompt(o: { said?: { role: string; content: string }[]; kept?: string[] } = {}) {
  const theGround = {
    id: 'g1', organizationId: 'org1', scenario: GroundScenario.NEW_ADVISOR, moment: 'STARTING', label: 'Ledgerline stock system move',
    mode: 'SHARED', timelineDays: 60, cadence: 'WEEKLY', startsAt: null, endsAt: null, status: 'ACTIVE', leadRemit: null, resolutionState: null,
    brief: 'We are moving the four depots, Nairobi, Nakuru, Kisumu and Mombasa, onto Ledgerline. I want to know where each depot stands and what the variance is.',
    initiatorId: 'p0', peersVisibleToEachOther: null, expectThemToUnblock: true, participantsHearTheLeadsExpectation: false,
    objectives: [], report: null, leadContextNotes: [], participants: [BARAKA, IMANI],
  };
  const prisma: any = everythingElseAnswersEmpty({
    ground: { findUnique: jest.fn(async () => theGround), findFirst: jest.fn(async () => theGround) },
    conversationTurn: {
      findMany: jest.fn(async (args: any) => (args?.where?.checkInId === 'ci2' ? (o.said ?? [{ role: 'PERSON', content: HER_MESSAGE }]).map((t) => ({ ...t, createdAt: new Date() })) : [])),
    },
    /* A question the lead confirmed for her, kept word for word and asked every round (source LEAD). */
    groundContextItem: { findMany: jest.fn(async () => (o.kept ?? []).map((q) => ({ kind: 'QUESTION_FOR_PERSON', text: q, aboutParticipantId: 'p1', exactQuestion: q, questionConfirmedAt: new Date('2026-11-01'), source: 'LEAD' }))) },
  });
  const nothing: any = { get: () => undefined };
  const service = new ConversationService(
    prisma, { getActiveContent: jest.fn(async (k: string) => (k === 'system' ? 'SYS' : null)) } as any,
    { respond: jest.fn(async () => ''), extract: jest.fn(async () => null) } as any,
    new ConversationContextService(prisma), nothing, nothing, nothing, nothing, nothing, nothing,
  );
  jest.spyOn(service as any, 'theFrameFor').mockResolvedValue(FRAME);
  return (service as any).composeSystemPrompt(
    { id: 'ci2', groundId: 'g1', participantId: 'p1', sessionNumber: 2, participant: { ...IMANI, userId: 'u-p1' } },
    (o.said ?? [{ role: 'PERSON', content: HER_MESSAGE }]).filter((t) => t.role === 'PERSON').pop()?.content ?? HER_MESSAGE,
  ) as Promise<string>;
}

describe('what the person just said, and the questions the turn was handed', () => {
  it('both questions are still handed to the turn, and the rule that her news comes first is read after both', async () => {
    const prompt = await herPrompt();
    const field = prompt.indexOf('THE THING THIS TURN IS FOR: Which of the four depots do you run the variance report for?');
    const leftOut = prompt.indexOf('Imani has spoken about Nakuru and Kisumu only.');
    const rule = prompt.indexOf(WHAT_THEY_JUST_SAID_COMES_FIRST);
    expect(field).toBeGreaterThan(-1);
    expect(leftOut).toBeGreaterThan(field);
    expect(rule).toBeGreaterThan(leftOut);
    expect(prompt.split(WHAT_THEY_JUST_SAID_COMES_FIRST)).toHaveLength(2);
  });

  it('and nothing is added to a turn that was handed no question', () => {
    expect(newsComesBeforeTheQuestionsHanded(['', null, undefined, '  '])).toBe('');
    expect(newsComesBeforeTheQuestionsHanded(['', 'Ask about volumes.'])).toBe(WHAT_THEY_JUST_SAID_COMES_FIRST);
  });

  /*
   * THE 21 DECEMBER DEMO RUN, F2.4, F4.E2 AND F5.E3. Tunde said the boiler parts application went to the ministry "today" and gave its value,
   * and was asked the kept question "When was it sent, and when is a reply due?" word for word. Every block that hands a question was written
   * from the record before what he said in this conversation; the one rule that says so is read after all of them, the kept question included.
   */
  it('a question kept word for word is handed with the rule after it, that what was said in this conversation is newer and only the missing part is asked', async () => {
    const said = [
      { role: 'PERSON', content: 'We also sent a new IDEC application to the ministry today, for the boiler parts.' },
      { role: 'AI', content: 'That adds a third file with the Ministry of Finance. What is it worth in naira?' },
      { role: 'PERSON', content: '₦40,000,000.' },
    ];
    const prompt = await herPrompt({ said, kept: ['When was it sent, and when is a reply due?'] });
    const kept = prompt.indexOf('- "When was it sent, and when is a reply due?"');
    const rule = prompt.indexOf(WHAT_THEY_JUST_SAID_COMES_FIRST);
    console.log(`THE RULE READ AFTER THE KEPT QUESTION\n${prompt.slice(rule, rule + WHAT_THEY_JUST_SAID_COMES_FIRST.length)}`);
    expect(kept).toBeGreaterThan(-1);
    expect(rule).toBeGreaterThan(kept);
    /* CHANGED 24 DECEMBER (one-source plan, step 4, part 4): the sentence saying every question was written from the record before this
       conversation is gone. What they said in this conversation is in the account the check-in reads, beside the item it names. */
    expect(WHAT_THEY_JUST_SAID_COMES_FIRST).not.toContain('Every question handed to you above was written from the record before');
    expect(WHAT_THEY_JUST_SAID_COMES_FIRST).toContain('WHAT THEY HAVE JUST TOLD YOU COMES BEFORE EVERY QUESTION YOU WERE HANDED ABOVE, WHERE IT IS NEWS.');
  });
});

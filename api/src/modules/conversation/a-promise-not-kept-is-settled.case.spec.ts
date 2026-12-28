import { ConversationService } from './conversation.service';
import { aCommitmentKey, oneOfEach } from './what-happened-to-what-they-said';
import { assessTheConversation } from './assess-the-conversation';
import { whatHappenedToTheirOpenPromises } from './the-assessment';
import { anAssessmentHolding } from './an-assessment-for-a-spec';
import { yourBoard } from '../grounds/your-board';

/**
 * WEEK 9, READ LIVE (29 September 2026). Ngozi said in session 1 "I will follow up with Mr. Adebayo
 * again" (by tomorrow). In session 3, asked "What have you done to get an answer from Mr. Adebayo
 * after escalating?", she said "I haven't done anything further. He didn't reply." It stayed open,
 * because the reading was given her answers without the questions they answered. And the one promise
 * was two rows, so her You board listed it twice.
 */
const TWO_COPIES = [
  { id: 'c1', text: 'I will follow up with Mr. Adebayo again', whenSaid: 'by tomorrow', status: 'UNKNOWN' },
  { id: 'c2', text: 'I will follow up with Mr. Adebayo again by tomorrow.', whenSaid: 'by tomorrow', status: 'UNKNOWN' },
];

describe('the same promise, written twice', () => {
  it('is one promise', () => {
    expect(aCommitmentKey(TWO_COPIES[0].text, 'by tomorrow')).toBe(aCommitmentKey(TWO_COPIES[1].text, 'by tomorrow'));
    expect(oneOfEach(TWO_COPIES).map((c) => c.id)).toEqual(['c1']);
    expect(aCommitmentKey('Call the buyer at Lakeside')).not.toBe(aCommitmentKey('Call the buyer at Westgate'));
  });

  it('is listed once on her You board', () => {
    const board: any = yourBoard(
      [{ id: 'g1', label: 'Credit sales against this quarter target', organizationId: 'o1', initiatorId: 'u-lead', participants: [{ id: 'p-ngozi', userId: 'u-ngozi' }] } as any],
      { userId: 'u-ngozi', organizationId: 'o1' },
      { objectives: [], ownedTargets: [], coaching: [], todos: [],
        commitments: TWO_COPIES.map((c, i) => ({ ...c, groundId: 'g1', participantId: 'p-ngozi', settledBy: null, createdAt: new Date(`2026-09-2${i}T10:00:00Z`) })) as any },
      new Date('2026-09-29T12:00:00Z'),
    );
    const texts = JSON.stringify(board);
    /* Request 98: the You board now writes a promise as an action with a capital letter, so count the promise whatever its first letter. */
    expect(texts.toLowerCase().split('follow up with mr. adebayo again').length - 1).toBe(1);
  });
});

describe('reading what happened to it', () => {
  /* Changed 1 November 2026: what happened is read by the conversation's assessment, given the open promises once by id, and the settling reads it there. */
  function aService(outcomes: any[]) {
    const assessment: any = anAssessmentHolding();
    assessment.comparedWithLastTime.promisesDue = outcomes.map((o, i) => ({ id: `d${i}`, words: o.words ?? '', from: [1], whoMaySee: 'the people in this check-in', saidWordForWord: false, previousItem: `c:${TWO_COPIES[o.item - 1].id}`, happened: o.happened }));
    const prisma: any = {
      checkIn: { findUnique: jest.fn(async () => ({
        groundId: 'g1', participantId: 'p-ngozi', startedAt: new Date('2026-09-29T13:40:00Z'), sessionReport: assessment,
        turns: [
          { role: 'AI', content: 'What have you done to get an answer from Mr. Adebayo after escalating?' },
          { role: 'PERSON', content: "I haven't done anything further. He didn't reply." },
        ],
      })) },
      groundCommitment: { findMany: jest.fn(async () => TWO_COPIES), updateMany: jest.fn(async () => ({ count: 1 })) },
    };
    const anthropic: any = { extract: jest.fn(async () => { throw new Error('read from the assessment'); }) };
    const nothing: any = { get: () => undefined, emit: jest.fn(() => Promise.resolve()) };
    return { svc: new ConversationService(prisma, {} as any, anthropic, {} as any, nothing, nothing, nothing, nothing, nothing, nothing) as any, prisma, anthropic };
  }

  it('each answer goes with the question it answered, and the promise is put once', async () => {
    const calls: string[] = [];
    const prisma: any = {
      checkIn: {
        findUnique: async () => ({ id: 'ci3', groundId: 'g1', participantId: 'p-ngozi', sessionNumber: 3, startedAt: new Date('2026-09-29T13:40:00Z'), sessionReport: null, whatWeHave: null,
          turns: [
            { id: 't1', role: 'AI', content: 'What have you done to get an answer from Mr. Adebayo after escalating?' },
            { id: 't2', role: 'PERSON', content: "I haven't done anything further. He didn't reply." },
          ], participant: { partyType: 'PARTICIPANT', user: { firstName: 'Ngozi' } }, ground: { label: null } }),
        findMany: async () => [], update: async () => ({}),
      },
      groundCommitment: { findMany: async () => TWO_COPIES },
    };
    await assessTheConversation({ prisma, anthropic: { extract: async (_s: string, h: any[]) => { calls.push(h[0].content); return { summary: '', nothingToRecord: [1] }; } } as any }, 'ci3', { howItEnded: 'finished by the person', closedAt: new Date() });
    expect(calls[0]).toContain("GROUNDWORK: What have you done to get an answer from Mr. Adebayo after escalating?\n[1] THE PERSON: I haven't done anything further. He didn't reply.");
    expect(calls[0]).toContain('[c:c1] I will follow up with Mr. Adebayo again (by tomorrow)');
    expect(calls[0]).not.toContain('[c:c2]');
  });

  it('not done settles both copies, on her word', async () => {
    const { svc, prisma } = aService([{ item: 1, happened: 'NOT_DONE' }]);
    expect(await svc.settleWhatTheySaidTheyWouldDo('ci3')).toBe(2);
    expect(prisma.groundCommitment.updateMany.mock.calls.map((c: any) => [c[0].where.id, c[0].data.status, c[0].data.settledBy])).toEqual([
      ['c1', 'NOT_DONE', 'SAID'], ['c2', 'NOT_DONE', 'SAID'],
    ]);
  });
});

/*
 * RETEST 14, D-02-R14-07. Wairimu promised in the cold room check-in to tell Achieng the Powerline service date, and in D2U2 she said "I've sent
 * Achieng that date." The cold room still said the promise was open. Her promises in every check-in of hers in the organisation are read with
 * what she says anywhere, from one owner, and a promise in another check-in is settled without her words moving there.
 */
describe('a promise kept in another check-in of the same organisation', () => {
  const COLD_ROOM_PROMISE = { id: 'c-cold', text: 'I will tell Achieng the Powerline service date directly', whenSaid: null, status: 'UNKNOWN', groundId: 'g-cold-room' };
  function aBed() {
    const asked: any[] = [];
    const assessment: any = anAssessmentHolding();
    assessment.comparedWithLastTime.promisesDue = [{ id: 'd0', words: "I've sent Achieng that date.", from: [1], whoMaySee: 'the people in this check-in', saidWordForWord: true, previousItem: 'c:c-cold', happened: 'DONE' }];
    const prisma: any = {
      checkIn: { findUnique: jest.fn(async () => ({
        groundId: 'g-d2u2', participantId: 'p-wairimu-d2u2', startedAt: new Date('2027-01-16T06:00:00Z'), sessionReport: assessment,
        turns: [{ role: 'AI', content: 'Did the Powerline date reach Achieng?' }, { role: 'PERSON', content: "I've sent Achieng that date." }],
      })) },
      groundParticipant: { findUnique: jest.fn(async () => ({ userId: 'u-wairimu' })) },
      ground: { findUnique: jest.fn(async () => ({ organizationId: 'org-d2' })) },
      groundCommitment: {
        findMany: jest.fn(async (q: any) => { asked.push(q.where); return [COLD_ROOM_PROMISE]; }),
        updateMany: jest.fn(async () => ({ count: 1 })),
      },
    };
    const anthropic: any = { extract: jest.fn(async () => { throw new Error('read from the assessment'); }) };
    const nothing: any = { get: () => undefined, emit: jest.fn(() => Promise.resolve()) };
    return { svc: new ConversationService(prisma, {} as any, anthropic, {} as any, nothing, nothing, nothing, nothing, nothing, nothing) as any, prisma, asked };
  }

  it('her open promises are read across her check-ins in the organisation, and the cold room one is settled, with no words from D2U2 kept on it', async () => {
    const { svc, prisma, asked } = aBed();
    expect(await svc.settleWhatTheySaidTheyWouldDo('ci-d2u2')).toBe(1);
    expect(asked[0]).toEqual({ status: 'UNKNOWN', participant: { userId: 'u-wairimu' }, ground: { organizationId: 'org-d2' } });
    const data = prisma.groundCommitment.updateMany.mock.calls[0][0];
    expect(data.where.id).toBe('c-cold');
    expect(data.data).toMatchObject({ status: 'DONE', settledBy: 'SAID', settledWords: null });
  });
});

/* RETEST 53, D-03-R53-01. "Birembo photo I forgot yesterday, I send it today", said a day before it was due, ended the photo, and the next read kept it as a new promise. */
describe('a promise spoken of again after its conversation settled it', () => {
  it('is never not done before its day, and is not done once its day has passed or it was given none', () => {
    const became = (dayPassed?: boolean) => {
      const a: any = anAssessmentHolding();
      a.comparedWithLastTime.promisesDue = [{ previousItem: 'c:photo', happened: 'NOT_DONE', words: 'I forgot the photo', dayPassed }];
      return whatHappenedToTheirOpenPromises(a)[0].happened;
    };
    expect([became(false), became(true), became(undefined)]).toEqual(['OPEN', 'NOT_DONE', 'NOT_DONE']);
  });

  it('is shown to the next reading as settled here, though the day it happened was before the conversation began', async () => {
    const started = new Date('2026-12-28T07:00:00Z');
    const rows = [
      { id: 'photo', text: 'I will send the Birembo photo', status: 'NOT_DONE', settledAt: new Date('2026-12-27T12:00:00Z'), settledInCheckInId: 'ci' },
      { id: 'older', text: 'I will count the pipes', status: 'DONE', settledAt: new Date('2026-12-20T12:00:00Z'), settledInCheckInId: 'before' },
      { id: 'later', text: 'I will ring the depot', status: 'DONE', settledAt: new Date('2026-12-30T12:00:00Z'), settledInCheckInId: 'after' },
    ].map((r) => ({ ...r, groundId: 'g1', participantId: 'p1', whenSaid: null, createdAt: new Date('2026-12-19T09:00:00Z') }));
    const holds = (w: any, v: any) => (w?.in ? w.in.includes(v) : w?.gte ? v >= w.gte : w === v);
    const read: string[] = [];
    const prisma: any = {
      checkIn: {
        findUnique: async () => ({ id: 'ci', groundId: 'g1', participantId: 'p1', sessionNumber: 2, startedAt: started, sessionReport: null, whatWeHave: null,
          turns: [{ id: 't1', role: 'PERSON', content: 'The Birembo photo goes today.' }], participant: { partyType: 'PARTICIPANT', user: { firstName: 'Moses' } }, ground: { label: null } }),
        findMany: async () => [], update: async () => ({}),
      },
      groundCommitment: { findMany: async ({ where }: any) => rows.filter((r: any) => ['status', 'settledAt', 'settledInCheckInId'].every((k) => where[k] === undefined || holds(where[k], r[k]))) },
    };
    await assessTheConversation({ prisma, anthropic: { extract: async (_s: string, h: any[]) => { read.push(h[0].content); return { summary: '', nothingToRecord: [1] }; } } as any }, 'ci', { howItEnded: 'the person', closedAt: started } as any);
    const text = read.find((t) => t.includes('Birembo photo goes today'))!;
    expect(text).toMatch(/\[c:photo\] I will send the Birembo photo.*already marked not kept in this conversation/);
    expect(text).not.toContain('[c:older]');
    expect(text).not.toContain('[c:later]');
  });
});

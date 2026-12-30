import { ConversationService } from './conversation.service';
import { THE_ASSESSMENT_KIND, THE_ASSESSMENT_SCHEMA } from './the-assessment';
import { READ_WHAT_HAPPENED } from './what-happened-to-what-they-said';
import { CORRECTION_SCHEMA, theVerdictMadeSafe } from '../assistant/a-correction-is-checked-like-a-claim';
import { settleAPromiseByACorrection } from '../assistant/a-commitment-has-one-writer';

/**
 * A PROMISE IS KEPT ON THE DAY THE WORDS SAY, NOT THE DAY THEY WERE HEARD (fix round 28, BA: D-02-R28-02).
 *
 * Retest 28, Friday 22 January. Neema promised on Monday 18 January "I'll call Musa first thing tomorrow", and in her check-in of the 22nd
 * said "I called him at 7". Achieng's correction the same morning said Wairimu's Naivas re-pick "received it on Monday the 18th". Both
 * promises were stored as kept on the 22nd, the moment the words were heard, so both read as late: "it was done on Friday 22 January",
 * "one of them late". The day now comes from the same reading that gives the words: the check-in's reading of what happened to each open
 * promise, and the correction's check. Where the words give no day, the time they were heard is kept.
 */
const MONDAY = new Date('2027-01-18T09:00:00Z');
const HEARD = new Date('2027-01-22T05:18:52Z');

function neemasCheckIn(due: Record<string, unknown>) {
  const rows: any[] = [{ id: 'c-musa', groundId: 'g-d2u2', participantId: 'p-neema', text: "I'll call Musa first thing tomorrow", whenSaid: 'first thing tomorrow', status: 'UNKNOWN', settledAt: null, createdAt: MONDAY }];
  const service: any = Object.create(ConversationService.prototype);
  service.logger = { warn: jest.fn(), log: jest.fn(), error: jest.fn() };
  service.events = { emit: jest.fn() };
  service.prisma = {
    checkIn: { findUnique: jest.fn(async () => ({
      groundId: 'g-d2u2', participantId: 'p-neema', startedAt: HEARD,
      sessionReport: { kind: THE_ASSESSMENT_KIND, version: 1, promises: [], comparedWithLastTime: { promisesDue: [{ id: 'd1', words: 'I called him at 7', from: [2], previousItem: 'c:c-musa', outcome: 'kept', happened: 'DONE', ...due }] } },
      turns: [{ role: 'AI', content: 'Did you reach Musa?' }, { role: 'PERSON', content: 'I called him at 7' }],
    })) },
    groundCommitment: {
      findMany: jest.fn(async ({ where }: any) => rows.filter((r) => r.status === where.status)),
      updateMany: jest.fn(async ({ where, data }: any) => { const r = rows.find((x) => x.id === where.id && x.status === where.status); if (r) Object.assign(r, data); return { count: r ? 1 : 0 }; }),
    },
  };
  return { service, rows };
}

async function at<T>(now: Date, run: () => Promise<T>): Promise<T> {
  jest.useFakeTimers({ now, doNotFake: ['nextTick', 'setImmediate', 'setTimeout', 'setInterval', 'queueMicrotask'] as any });
  try { return await run(); } finally { jest.useRealTimers(); }
}

describe("Neema's call to Musa, said on Friday 22 January to have been made at 7 on Tuesday 19 January", () => {
  it('is kept as done on Tuesday 19 January, the day the reading gave, with her words', async () => {
    const { service, rows } = neemasCheckIn({ on: '2027-01-19' });
    await at(HEARD, () => service.settleWhatTheySaidTheyWouldDo('ci-neema-2'));
    expect(rows[0]).toMatchObject({ status: 'DONE', settledBy: 'SAID', settledWords: 'I called him at 7' });
    expect(new Date(rows[0].settledAt).toISOString().slice(0, 10)).toBe('2027-01-19');
  });

  it('where the words give no day, it is kept on the day they were heard', async () => {
    const { service, rows } = neemasCheckIn({ on: '' });
    await at(HEARD, () => service.settleWhatTheySaidTheyWouldDo('ci-neema-2'));
    expect(new Date(rows[0].settledAt).toISOString().slice(0, 10)).toBe('2027-01-22');
  });

  it('a day after today is no day: it is kept on the day it was heard', async () => {
    const { service, rows } = neemasCheckIn({ on: '2027-01-25' });
    await at(HEARD, () => service.settleWhatTheySaidTheyWouldDo('ci-neema-2'));
    expect(new Date(rows[0].settledAt).toISOString().slice(0, 10)).toBe('2027-01-22');
  });

  it('the reading is asked for the day, in its rules and in its schema', () => {
    expect(READ_WHAT_HAPPENED).toContain('give "on": the day it was done');
    const due = (THE_ASSESSMENT_SCHEMA as any).input_schema.properties.comparedWithLastTime.properties.promisesDue.items.properties;
    expect(due.on).toBeDefined();
  });
});

describe("Achieng's correction of Friday 22 January about Wairimu's Naivas re-pick, \"they received it on Monday the 18th\"", () => {
  const record: any = { firstName: 'Achieng', promises: [{ id: 'c-naivas', table: 'commitment', text: "We're re-picking the Naivas order from Mombasa stock, they get it on Monday instead.", status: 'UNKNOWN', checkIn: 'Cold room', madeOn: 'Friday 15 January', who: 'Wairimu' }], lines: [], documents: [], facts: [], items: [], asks: [], received: [] };

  it('the check must say on which day, an empty string only where she gave none', () => {
    const promise = (CORRECTION_SCHEMA as any).input_schema.properties.promises.items;
    expect(promise.required).toContain('on');
  });

  it('the day it gave is the day kept on the promise, with her words and her as the one who said it', async () => {
    const checked = await at(HEARD, async () => theVerdictMadeSafe({ verdict: 'backed', found: 'The delivery note is signed.', promises: [{ id: 'c-naivas', is: 'DONE', on: '2027-01-18' }] }, record));
    expect(checked!.promises[0].on!.toISOString().slice(0, 10)).toBe('2027-01-18');
    const writes: any[] = [];
    const prisma: any = {
      groundCommitment: { findMany: jest.fn(async () => [{ id: 'c-naivas', groundId: 'g-cold', status: 'UNKNOWN' }]), update: jest.fn(async (a: any) => writes.push(a.data)) },
      groundParticipant: { findFirst: jest.fn(async () => ({ id: 'gp-achieng' })) },
    };
    await settleAPromiseByACorrection(prisma, { id: 'c-naivas', table: 'commitment', nowIs: 'DONE', words: 'they received it on Monday the 18th', byUserId: 'u-achieng' }, checked!.promises[0].on ?? HEARD);
    expect(writes[0]).toMatchObject({ status: 'DONE', settledByParticipantId: 'gp-achieng' });
    expect(new Date(writes[0].settledAt).toISOString().slice(0, 10)).toBe('2027-01-18');
  });
});

/*
 * A PROMISE CALLED OFF IS DATED BY THE WORDS TOO (fix round 29, CA: D-12-R29-03). Grace said in Ask on Friday 22 January, "I am not sending the
 * fundi's quote at all, I took that back on Tuesday." The board said "It was called off on Friday 22 January", the day it was heard, beside her
 * words that say Tuesday. The check gives the day for every ending, and the one writer keeps it for DROPPED as for DONE.
 */
describe("Grace's correction of Friday 22 January, \"I took that back on Tuesday\"", () => {
  const record: any = { firstName: 'Grace', promises: [{ id: 'c-quote', table: 'commitment', text: 'I can forward it later.', status: 'UNKNOWN', checkIn: 'Chemka 2 pump controller', madeOn: 'Monday 18 January' }], lines: [], documents: [], facts: [], items: [], asks: [], received: [] };

  it('the check is asked for the day it was called off', () => {
    const on = (CORRECTION_SCHEMA as any).input_schema.properties.promises.items.properties.on.description;
    expect(on).toContain('the day it was called off ("I took that back on Tuesday" is that Tuesday)');
  });

  it('is kept as called off on Tuesday 19 January, with her words and her as the one who said it', async () => {
    const checked = await at(HEARD, async () => theVerdictMadeSafe({ verdict: 'backed', found: 'Your promise to forward the quote is called off.', promises: [{ id: 'c-quote', is: 'DROPPED', on: '2027-01-19' }] }, record));
    const writes: any[] = [];
    const prisma: any = {
      groundCommitment: { findMany: jest.fn(async () => [{ id: 'c-quote', groundId: 'g-pump', status: 'UNKNOWN' }]), update: jest.fn(async (a: any) => writes.push(a.data)) },
      groundParticipant: { findFirst: jest.fn(async () => ({ id: 'gp-grace' })) },
    };
    await settleAPromiseByACorrection(prisma, { id: 'c-quote', table: 'commitment', nowIs: 'DROPPED', words: 'I took that back on Tuesday', byUserId: 'u-grace' }, checked!.promises[0].on ?? HEARD);
    expect(writes[0]).toMatchObject({ status: 'DROPPED', settledBy: 'SAID', settledByParticipantId: 'gp-grace', settledWords: 'I took that back on Tuesday' });
    expect(new Date(writes[0].settledAt).toISOString().slice(0, 10)).toBe('2027-01-19');
  });
});

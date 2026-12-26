import { ConversationService } from './conversation.service';
import { THE_ASSESSMENT_KIND } from './the-assessment';

/**
 * A CHECK-IN SETTLES A PROMISE ONLY AS ITS ONE READING HOLDS IT (fix round 29, CA: D-17-R29-02).
 *
 * Friday 22 January, George's check-in on WhatsApp. He said "On the Mto Mawe pump, the invoice got to finance on Tuesday and they paid the
 * supplier yesterday. So you can put the payment down as done." Collins had said the day before that there was no receipt, only what
 * George told him on the phone. The check-in told George, "I cannot mark the payment as confirmed on Wairimu's word alone, so it stays
 * unconfirmed." Its reading held the payment as a claim Collins's line says otherwise about, yet the same reading's list of open promises
 * read the same words as done, and the board said "It was done on Thursday 21 January, as George Omondi said".
 */
const MADE = new Date('2027-01-14T07:26:18Z');
const HEARD = new Date('2027-01-22T13:47:00Z');
const SAID = 'On the Mto Mawe pump, the invoice got to finance on Tuesday and they paid the supplier yesterday. So you can put the payment down as done.';

function georgesCheckIn(theRecord: 'says otherwise' | 'agrees' | undefined) {
  const rows: any[] = [{ id: 'c-pay', groundId: 'g-pump', participantId: 'p-george', text: 'Within a week of receiving it.', whenSaid: 'within a week of receiving it', status: 'UNKNOWN', settledAt: null, createdAt: MADE }];
  const service: any = Object.create(ConversationService.prototype);
  service.logger = { warn: jest.fn(), log: jest.fn(), error: jest.fn() };
  service.events = { emit: jest.fn() };
  service.prisma = {
    checkIn: { findUnique: jest.fn(async () => ({
      groundId: 'g-pump', participantId: 'p-george', startedAt: HEARD,
      sessionReport: {
        kind: THE_ASSESSMENT_KIND, version: 1, promises: [],
        claims: [{ id: 'r1.claims.1', from: [1], words: 'they paid the supplier yesterday.', claim: 'Finance paid the Mto Mawe pump supplier on Thursday 21 January 2027.', proof: 'said', needsProof: true, proofAsked: true, ...(theRecord ? { theRecord } : {}) }],
        comparedWithLastTime: { promisesDue: [{ id: 'd1', words: 'they paid the supplier yesterday. So you can put the payment down as done.', from: [1], previousItem: 'c:c-pay', outcome: 'kept', happened: 'DONE', on: '2027-01-21' }] },
      },
      turns: [{ role: 'PERSON', content: SAID }],
    })) },
    groundCommitment: {
      findMany: jest.fn(async ({ where }: any) => rows.filter((r) => r.status === where.status)),
      updateMany: jest.fn(async ({ where, data }: any) => { const r = rows.find((x) => x.id === where.id && x.status === where.status); if (r) Object.assign(r, data); return { count: r ? 1 : 0 }; }),
    },
  };
  return { service, rows };
}

describe("George's payment, said done on Wairimu's word, with Collins's line saying there is no receipt", () => {
  beforeAll(() => jest.useFakeTimers({ now: HEARD, doNotFake: ['nextTick', 'setImmediate', 'setTimeout', 'setInterval', 'queueMicrotask'] as any }));
  afterAll(() => jest.useRealTimers());

  it('stays open, as the check-in told him, because its reading holds those words as a claim the record says otherwise about', async () => {
    const { service, rows } = georgesCheckIn('says otherwise');
    await service.settleWhatTheySaidTheyWouldDo('ci-george-2');
    expect(rows[0]).toMatchObject({ status: 'UNKNOWN', settledAt: null });
  });

  it('is done on his word, on the day his words give, where nothing on record says otherwise', async () => {
    for (const theRecord of [undefined, 'agrees'] as const) {
      const { service, rows } = georgesCheckIn(theRecord);
      await service.settleWhatTheySaidTheyWouldDo('ci-george-2');
      expect(rows[0]).toMatchObject({ status: 'DONE', settledBy: 'SAID', settledByParticipantId: 'p-george' });
      expect(new Date(rows[0].settledAt).toISOString().slice(0, 10)).toBe('2027-01-21');
    }
  });
});

/**
 * A PROMISE SETTLED BEFORE THAT RULE, READ ONCE AGAIN (fix round 30, DF: D-17-R29-02, D-12-R23-04). The one-time re-read opens again a promise
 * kept done on words its check-in no longer lets stand, and names whose words settled one where that was never kept, through these writers.
 */
describe('the promises settled before the rule, put right once', () => {
  const { aPromiseSettledOnWordsThatDoNotStand, whoseWordsSettledAPromise } = jest.requireActual('../assistant/a-commitment-has-one-writer');
  function aStore(row: any) {
    return { groundCommitment: { updateMany: jest.fn(async ({ where, data }: any) => {
      const ok = Object.entries(where).every(([k, v]) => k === 'id' ? row.id === v : k === 'settledAt' ? new Date(row.settledAt).getTime() === new Date(v as any).getTime() : row[k] === v);
      if (ok) Object.assign(row, data);
      return { count: ok ? 1 : 0 };
    }) } } as any;
  }
  it("George's payment, done on Wairimu's word, is open again and nobody is said to have settled it", async () => {
    const row = { id: 'c-pay', status: 'DONE', settledAt: new Date('2027-01-21T12:00:00Z'), settledBy: 'SAID', settledWords: SAID, settledInCheckInId: 'ci-george-2', settledByParticipantId: null };
    expect(await aPromiseSettledOnWordsThatDoNotStand(aStore(row), row)).toBe(1);
    expect(row).toMatchObject({ status: 'UNKNOWN', settledAt: null, settledBy: null, settledWords: null, settledInCheckInId: null });
  });
  it('one a hand settled, or proof, is left as it is', async () => {
    const row = { id: 'c-pay', status: 'DONE', settledAt: new Date('2027-01-21T12:00:00Z'), settledBy: 'PROVEN', settledByParticipantId: null };
    expect(await aPromiseSettledOnWordsThatDoNotStand(aStore(row), { ...row })).toBe(0);
    expect(row.status).toBe('DONE');
  });
  it("Ruth's called-off promise is given the person whose words called it off, and one already named keeps its name", async () => {
    const ruths = { id: 'c-ruth', status: 'DROPPED', settledBy: 'SAID', settledByParticipantId: null as string | null };
    expect(await whoseWordsSettledAPromise(aStore(ruths), 'c-ruth', 'p-ruth')).toBe(1);
    expect(ruths.settledByParticipantId).toBe('p-ruth');
    expect(await whoseWordsSettledAPromise(aStore(ruths), 'c-ruth', 'p-someone-else')).toBe(0);
    expect(ruths.settledByParticipantId).toBe('p-ruth');
  });
});

/*
 * THE RE-READ GOES BY THE SETTLING WORDS, NOT THE LIST OF OPEN PROMISES (fix round 30, DF, the 20-day bed's dry run). George's check-in was read
 * again after 9d8e5400 was settled, so its reading lists only the promises still open, and says nothing of 9d8e5400. The re-read kept it done.
 * Its settling words are checked against the reading's claims, by the same rule the check-in settles by. These are the stored claims.
 */
describe("George's settled payment, against his check-in's reading as stored", () => {
  const { theWordsStandIn } = jest.requireActual('./the-assessment');
  const reading: any = { claims: [
    { words: 'On the Mto Mawe pump, the invoice got to finance on Tuesday', theRecord: null },
    { words: 'they paid the supplier yesterday.', theRecord: 'says otherwise' },
    { words: 'The finance clerk Wairimu told me at lunch.', theRecord: null },
  ] };
  it('his settling words do not stand, so the promise is opened again', () => {
    expect(theWordsStandIn(reading, 'they paid the supplier yesterday. So you can put the payment down as done.')).toBe(false);
  });
  it('words the reading holds nothing against still stand', () => {
    expect(theWordsStandIn(reading, 'On the Mto Mawe pump, the invoice got to finance on Tuesday')).toBe(true);
  });
});

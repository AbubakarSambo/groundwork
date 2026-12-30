import { readFileSync } from 'fs';
import { join } from 'path';
import { PartyType } from '@prisma/client';
import { ConversationService } from './conversation.service';
import { THE_ASSESSMENT_KIND, THE_ASSESSMENT_PROMPT, THE_ASSESSMENT_SCHEMA, theMaterialAsText, whatTheyPromisedThemselves, aPromiseOfTheirOwn } from './the-assessment';
import { theRecordLinesIn } from './the-record-from-the-assessment';
import { READ_WHAT_HAPPENED } from './what-happened-to-what-they-said';
import { WHICH_COMMITMENT_A_LINE_KEEPS_PROMPT, theProofSettlements } from './settled-by-proof';
import { aCommitmentSaid } from '../reports/what-the-record-shows-over-time';
import { boardAs, person } from '../board/the-switchboards-sections-harness';
import { GroundworkEvents } from '../../common';

/**
 * A DELIVERY CLOSES THE COMMITMENT, AND A STATUS IS NEVER ONE (Msingi round 2, M18).
 *
 * In Msingi Foods' stock check-in, Imani said on Monday 23 November that she would send Baraka the Kisumu count by Friday. On Friday
 * 27 November she sent "486 of 486, file attached", with the count sheet. The promise stayed open, and Imani was told "Two things you
 * said you would do are still open". Two causes, both in the one reading of what she said:
 *   - a session is a period, so her promise and her delivery were the same session's words, and only the promises from before the session
 *     started were put to the read: the delivery was never read against the promise it delivered;
 *   - the file behind her line was matched to the promise only where they shared a word, and "486 of 486, file attached" shares none.
 * And "I am working on the count" was kept as a promise of hers: the reading did not say what its words were.
 */
const MONDAY = new Date('2026-11-23T08:00:00Z');
const PROMISED = new Date('2026-11-23T08:20:00Z');
const FRIDAY = new Date('2026-11-27T14:05:00Z');
const DELIVERY = '486 of 486, file attached';

const IMANIS_PROMISE = { id: 'k-count', groundId: 'g-stock', participantId: 'p-imani', text: 'Send the Kisumu count to Baraka by Friday', whenSaid: 'by Friday', status: 'UNKNOWN', settledBy: null as string | null, settledAt: null as Date | null, settledInCheckInId: null as string | null, createdAt: PROMISED };

/** Her session of that week, read again on Friday: the read says her message delivered the promise. */
const theAssessmentOnFriday = (promisesDue: any[], promises: any[] = []) => ({
  kind: THE_ASSESSMENT_KIND, version: 1, promises, comparedWithLastTime: { promisesDue },
});

function hersAndTheRecord() {
  const rows: any[] = [{ ...IMANIS_PROMISE }];
  const prisma: any = {
    checkIn: {
      findUnique: jest.fn(async () => ({
        groundId: 'g-stock', participantId: 'p-imani', sessionNumber: 4, startedAt: MONDAY,
        sessionReport: theAssessmentOnFriday([{ id: 'd1', words: DELIVERY, from: [3], previousItem: 'c:k-count', outcome: 'kept', happened: 'DONE' }]),
        turns: [
          { role: 'AI', content: 'What will you get done on the Kisumu count this week?' },
          { role: 'PERSON', content: 'I will send you the Kisumu count by Friday.' },
          { role: 'AI', content: 'Thank you, Imani.' },
          { role: 'PERSON', content: DELIVERY },
        ],
      })),
    },
    groundCommitment: {
      findMany: jest.fn(async ({ where }: any) => rows.filter((r) => r.status === where.status && (!where.createdAt || r.createdAt < where.createdAt.lt))),
      updateMany: jest.fn(async ({ where, data }: any) => { const r = rows.find((x) => x.id === where.id && x.status === where.status); if (r) Object.assign(r, data); return { count: r ? 1 : 0 }; }),
      create: jest.fn(async () => ({ id: 'k-new' })),
      update: jest.fn(async () => ({})),
    },
  };
  const events = { emit: jest.fn() };
  const service: any = Object.create(ConversationService.prototype);
  service.logger = { warn: jest.fn(), log: jest.fn(), error: jest.fn() };
  service.prisma = prisma;
  service.events = events;
  return { service, prisma, rows, events };
}

describe("Imani's delivery on Friday closes her promise of Monday, in the same session", () => {
  it('her promise from earlier in the session is put to the read, and her "486 of 486, file attached" marks it done on Friday', async () => {
    const { service, prisma, rows, events } = hersAndTheRecord();
    jest.useFakeTimers({ now: FRIDAY, doNotFake: ['nextTick', 'setImmediate', 'setTimeout', 'setInterval', 'queueMicrotask'] as any });
    try {
      expect(await service.settleWhatTheySaidTheyWouldDo('ci-imani-4')).toBe(1);
    } finally {
      jest.useRealTimers();
    }
    /* Every open promise of hers, not only those from before the session started on Monday. */
    expect(prisma.groundCommitment.findMany.mock.calls[0][0].where).toEqual({ groundId: 'g-stock', participantId: 'p-imani', status: 'UNKNOWN' });
    expect(rows[0]).toMatchObject({ status: 'DONE', settledBy: 'SAID', settledInCheckInId: 'ci-imani-4' });
    expect(new Date(rows[0].settledAt).toISOString().slice(0, 10)).toBe('2026-11-27');
    /* The board and the report are told something new came in. */
    expect(events.emit).toHaveBeenCalledWith(GroundworkEvents.COMMITMENTS_SETTLED, { groundId: 'g-stock', participantId: 'p-imani' });
  });

  it('the read itself is given every open promise, and told a delivery is what happened to one', () => {
    const src = readFileSync(join(__dirname, 'assess-the-conversation.ts'), 'utf8');
    const query = src.slice(src.indexOf('const openPromises = '), src.indexOf('const openPromises = ') + 400);
    /* Every open promise of theirs, in any of their check-ins (fix plan 14, T2), read through the one owner, which asks only for open ones. */
    expect(query).toContain('theirOpenPromisesAcrossTheOrganisation');
    expect(readFileSync(join(__dirname, '../board/where-each-thing-stands-now.ts'), 'utf8')).toContain("status: 'UNKNOWN' as const, participant: { userId: them.userId }");
    expect(query).not.toContain('createdAt: { lt');
    const material = theMaterialAsText({
      who: 'Imani', isTheLead: false, checkIn: 'The new stock system, four depots', givenRole: null, priorities: [],
      turns: [{ role: 'person', content: 'I will send you the Kisumu count by Friday.', n: 1 }, { role: 'person', content: DELIVERY, n: 2 }],
      setup: null, draft: { claims: [], lines: [] }, previous: null,
      openPromises: [{ id: 'k-count', text: IMANIS_PROMISE.text, whenSaid: 'by Friday', saidOn: '2026-11-23' }],
    });
    expect(material).toContain('made before this conversation or earlier in it');
    expect(material).toContain('[c:k-count] Send the Kisumu count to Baraka by Friday (said on 2026-11-23, by Friday)');
    expect(READ_WHAT_HAPPENED).toContain('"all 120 invoices checked, list attached" delivers a promised check');
    expect(THE_ASSESSMENT_PROMPT).toContain(READ_WHAT_HAPPENED);
  });

  it('is written through the one writer of commitments', () => {
    const src = readFileSync(join(__dirname, 'conversation.service.ts'), 'utf8');
    const body = src.slice(src.indexOf('async settleWhatTheySaidTheyWouldDo('), src.indexOf('async writeWhatTheyPromised('));
    expect(body).toContain('settleAPromiseFromTheirWords(');
    expect(body).not.toContain('groundCommitment.updateMany');
  });
});

describe('the count sheet behind her line is the proof, read by meaning and not by shared words', () => {
  const HER_LINE = { id: 'e-count', participantId: 'p-imani', type: 'PROGRESS', text: DELIVERY, recallBased: false, anchoredDocumentId: 'd-sheet', anchoredOrigin: null, confirmedAt: null, disputedAt: null, createdAt: FRIDAY };

  function theStockCheckIn(pairs: any[]) {
    const prisma: any = {
      groundParticipant: {
        findUnique: jest.fn(async () => ({ groundId: 'g-stock' })),
        findMany: jest.fn(async () => [{ id: 'p-imani', nameGiven: null, user: { firstName: 'Imani' } }, { id: 'p-lerato', nameGiven: null, user: { firstName: 'Lerato' } }]),
      },
      groundCommitment: { findMany: jest.fn(async () => [IMANIS_PROMISE]), updateMany: jest.fn(async () => ({ count: 1 })) },
      recordEntry: { findMany: jest.fn(async () => [HER_LINE]) },
      groundDocument: { findMany: jest.fn(async () => [{ id: 'd-sheet', participantId: 'p-imani' }]) },
    };
    const anthropic: any = { extract: jest.fn(async () => ({ pairs })) };
    const events: any = { get: () => undefined, emit: jest.fn(() => Promise.resolve()) };
    return { svc: new ConversationService(prisma, {} as any, anthropic, {} as any, events, events, events, events, events, events) as any, prisma, anthropic, events };
  }

  it('the model pairs "486 of 486, file attached" with the promise of the count, and it is closed as proven, though no word is shared', async () => {
    const { svc, prisma, anthropic } = theStockCheckIn([{ commitment: 1, line: 'A' }]);
    expect(await svc.settleByProof('p-imani')).toBe(1);
    expect(anthropic.extract.mock.calls[0][1][0].content).toContain('A. Imani said 486 of 486, file attached');
    expect(prisma.groundCommitment.updateMany.mock.calls[0][0]).toEqual({
      where: { id: 'k-count', status: 'UNKNOWN' }, data: { status: 'DONE', settledAt: expect.any(Date), settledInCheckInId: null, settledBy: 'PROVEN' },
    });
  });

  it('the model is told to read what each means, with this very case', () => {
    expect(WHICH_COMMITMENT_A_LINE_KEEPS_PROMPT).toContain('Read what each means, not whether they share words');
    expect(WHICH_COMMITMENT_A_LINE_KEEPS_PROMPT).toContain('"all 120 invoices checked, list attached", with the list behind it, delivers a promise to go through the invoices, though no word is the same');
  });

  it('code still checks the ids, the proof and the order: a line from before the promise keeps nothing', () => {
    expect(theProofSettlements([IMANIS_PROMISE as any], [{ ...HER_LINE, createdAt: MONDAY }], new Map([['d-sheet', 'p-imani']]), [{ commitment: 1, line: 'A' }])).toEqual([]);
    expect(theProofSettlements([IMANIS_PROMISE as any], [HER_LINE], new Map([['d-sheet', 'p-imani']]), [{ commitment: 2, line: 'A' }])).toEqual([]);
  });
});

describe('what Baraka, who runs the check-in, reads after the delivery', () => {
  const BARAKA_LEADS = person('p-baraka', 'u-baraka', 'Baraka', 'Mutua', PartyType.INITIATOR);
  const IMANI = person('p-imani', 'u-imani', 'Imani', 'Hassan');
  const LERATO = person('p-lerato', 'u-lerato', 'Lerato', 'Nkosi');
  const done = { ...IMANIS_PROMISE, explicit: true, source: 'CHECK_IN', statedInSession: 4, saidAgainIn: [], saidWordForWord: false, whenSaidWordForWord: false, status: 'DONE', settledBy: 'PROVEN', settledAt: FRIDAY, updatedAt: FRIDAY };

  it('the board says Imani\'s commitment was marked done on 27 November, the day she sent the file', async () => {
    const b = await boardAs({ people: [BARAKA_LEADS, IMANI, LERATO], initiatorId: 'u-baraka', commitments: [done], label: 'The new stock system, four depots' } as any, 'u-baraka', 'MEMBER');
    const said = ((b.timeline ?? []) as any[]).map((e) => e.says);
    expect(said).toContain('On 27 November, Imani Hassan\'s commitment to send the Kisumu count to you by Friday was marked done.');
    expect(JSON.stringify(b)).not.toMatch(/still open|nobody has said whether it happened/i);
  });

  it('the report says a document on record shows it was done, never that it is open', () => {
    const said = aCommitmentSaid({ who: 'Imani', what: 'send the Kisumu count to Baraka', when: 'by Friday', statedInSession: 4, restatedIn: [], status: 'DONE', settledBy: 'PROVEN', theySaidIt: true, saidWordForWord: false }, 4);
    expect(said).toBe('In check-in 4, Imani committed to send the Kisumu count to Baraka. Imani said it would be done by Friday. A document on record shows it was done.');
    expect(said).not.toMatch(/open|nobody has said/i);
  });

  it('before the file was read, on her words, the report quotes what settled it', () => {
    const said = aCommitmentSaid({ who: 'Imani', what: 'send the Kisumu count to Baraka', when: 'by Friday', statedInSession: 4, restatedIn: [], status: 'DONE', settledBy: 'SAID', settledWords: 'Kisumu count sent, 486 of 486', theySaidIt: true, saidWordForWord: false }, 4);
    /* CHANGED (fix round 28, BA): the one sentence says it was done, then whose words; the words' day is the settling line's. */
    expect(said).toContain('It was done, as Imani said, "Kisumu count sent, 486 of 486."');
  });

  /* Retest 26, D-02-R26-01: settled with no words of hers on record, she is not named as having said it. */
  it('settled with no words on record, the report names nobody as having said it', () => {
    const said = aCommitmentSaid({ who: 'Imani', what: 'send the Kisumu count to Baraka', when: 'by Friday', statedInSession: 4, restatedIn: [], status: 'DONE', settledBy: 'SAID', theySaidIt: true, saidWordForWord: false }, 4);
    expect(said).toContain('It is marked done, and the record does not say who marked it.');
    expect(said).not.toContain('Imani said later');
  });
});

describe('"I am working on the count" is where the work stands, never a promise', () => {
  const STATUS = { id: 'pr1', words: 'I am working on the count', from: [2], whoMaySee: 'the people in this check-in', saidWordForWord: true, byThePerson: true, whatTheWordsAre: 'status', action: 'I am working on the count', when: 'by Friday' };
  const DELIVERED = { id: 'pr2', words: DELIVERY, from: [3], whoMaySee: 'the people in this check-in', saidWordForWord: true, byThePerson: true, whatTheWordsAre: 'delivery', action: 'Send the count' };
  const PROMISE = { id: 'pr3', words: 'I will send you the Kisumu count by Friday', from: [1], whoMaySee: 'the people in this check-in', saidWordForWord: true, byThePerson: true, whatTheWordsAre: 'promise', action: 'I will send you the Kisumu count', when: 'by Friday' };

  it('the reading says what each item is, by its meaning, with this very case', () => {
    expect(THE_ASSESSMENT_PROMPT).toContain('"status" when they say where the work stands now ("I am working on the count"), which is never a promise');
    expect(THE_ASSESSMENT_PROMPT).toContain('"delivery" when they deliver or send something they promised ("all 120 invoices checked, list attached")');
    const promiseItem = (THE_ASSESSMENT_SCHEMA as any).input_schema.properties.promises.items.properties;
    expect(promiseItem.whatTheWordsAre.enum).toEqual(['promise', 'status', 'delivery']);
  });

  it('only the promise is kept as something Imani will do', () => {
    const a: any = { promises: [STATUS, DELIVERED, PROMISE] };
    expect(whatTheyPromisedThemselves(a).map((p) => p.action)).toEqual(['I will send you the Kisumu count']);
    expect([STATUS, DELIVERED, PROMISE].map((p) => aPromiseOfTheirOwn(p as any))).toEqual([false, false, true]);
    /* An item read before the reading said what it is stays a promise, as it always was. */
    expect(aPromiseOfTheirOwn({ ...PROMISE, is: undefined } as any)).toBe(true);
  });

  it('no commitment row is written for it, and Imani\'s record holds it as what happened, not as a commitment', async () => {
    const { service, prisma } = hersAndTheRecord();
    prisma.checkIn.findUnique = jest.fn(async () => ({
      groundId: 'g-stock', sessionNumber: 4, participantId: 'p-imani',
      sessionReport: theAssessmentOnFriday([], [STATUS, DELIVERED]),
      turns: [{ role: 'PERSON', content: 'I am working on the count', stage: null, createdAt: FRIDAY }],
    }));
    service.prisma.ground = { findUnique: jest.fn(async () => ({ organizationId: 'o-msingi' })) };
    service.prisma.organization = { findUnique: jest.fn(async () => ({ release1SalesBoardOn: false })) };
    await service.writeWhatTheyPromised('ci-imani-4');
    expect(prisma.groundCommitment.create).not.toHaveBeenCalled();
    const lines = theRecordLinesIn({ messages: [1, 2, 3].map((n) => ({ n, where: 'check-in' })), promises: [STATUS, DELIVERED, PROMISE] } as any, () => true);
    expect(lines.map((l) => [l.text, l.type])).toEqual([
      ['I am working on the count', 'PROGRESS'],
      [DELIVERY, 'PROGRESS'],
      ['I will send you the Kisumu count by Friday', 'COMMITMENT'],
    ]);
  });
});

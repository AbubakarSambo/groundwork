import { theSettlements } from '../conversation/what-happened-to-what-they-said';
import { settleAPromiseFromTheirWords } from '../assistant/a-commitment-has-one-writer';
import { theWorkPlan, type WhoIsReading } from './the-switchboards-own-sections';
import { theRoom } from '../reports/the-judgement-over-the-answers';
import { whatSettledIt } from '../reports/what-the-record-shows-over-time';
import { THE_ASSESSMENT_PROMPT } from '../conversation/the-assessment';

/**
 * A PROMISE SAYS WHAT SETTLED IT, IN THE PERSON'S WORDS (day 2, retest 8, D2U2 Kitengela yard).
 *
 * Achieng promised in check-in 2 "I'll have the timesheet totals". In check-in 10, on Saturday 16 January, she wrote "640 stands. The 590
 * was before Thursday's late shift went in, 640 is the full week." The reading took that as keeping the promise, and the work plan said
 * "You said later that it was done." while What to do said no timesheet was on record. A figure said in the chat settles a promise to say
 * that figure, and a promise to send something is kept when the thing comes (the decision for the client). Either way the promise now
 * keeps the words that settled it, from the same reading, and the work plan and the judgement behind What to do both say them.
 */
const ACHIENG = 'p-achieng';
const HER_WORDS = "The 590 was before Thursday's late shift went in, 640 is the full week.";
const SETTLED_AT = new Date('2027-01-16T01:53:34Z');
const THE_PROMISE = {
  id: '9e8e2220', participantId: ACHIENG, text: "I'll have the timesheet totals", whenSaid: 'by Friday', theySaidIt: true, status: 'DONE',
  source: 'CHECK_IN', statedInSession: 2, saidAgainIn: [], settledBy: 'SAID', settledAt: SETTLED_AT, settledInCheckInId: 'e93bf127',
  settledWords: HER_WORDS, saidWordForWord: true, whenSaidWordForWord: true, createdAt: new Date('2027-01-14T09:00:00Z'),
};
/* The team's session (theSessionAndItsCount), which the board hands the work plan. */
const THE_TEAMS_SESSION = 2;
const reader = (r: Partial<WhoIsReading>): WhoIsReading => ({
  meId: null, mayReadEveryone: false, theLeadsId: ACHIENG,
  personMayBeRead: () => true, handoffMayBeRead: () => true, commitmentMayBeRead: () => true,
  nameOf: (id: string) => (id === ACHIENG ? 'Achieng Oduya' : null), aColleague: () => 'A colleague',
  ...r,
} as WhoIsReading);

describe("Achieng's timesheet totals, settled by \"640 is the full week\"", () => {
  it('the reading keeps the words that settled it, and the one writer stores them on the promise', async () => {
    const open = [{ id: '9e8e2220', text: "I'll have the timesheet totals", whenSaid: 'by Friday', status: 'UNKNOWN' }];
    const said = ["640 stands. The 590 was before Thursday's late shift went in, 640 is the full week."];
    expect(theSettlements(open, [{ item: 1, happened: 'DONE', words: HER_WORDS }], said)).toEqual([{ id: '9e8e2220', status: 'DONE', words: HER_WORDS }]);

    const updateMany = jest.fn(async () => ({ count: 1 }));
    await settleAPromiseFromTheirWords({ groundCommitment: { updateMany } } as any, { id: '9e8e2220', status: 'DONE', checkInId: 'e93bf127', words: HER_WORDS }, SETTLED_AT);
    expect((updateMany.mock.calls[0] as any[])[0]).toEqual({
      where: { id: '9e8e2220', status: 'UNKNOWN' },
      data: { status: 'DONE', settledAt: SETTLED_AT, settledInCheckInId: 'e93bf127', settledBy: 'SAID', settledWords: HER_WORDS },
    });
  });

  it('Achieng reads in her work plan what settled it, and never "You said later that it was done."', () => {
    const [row] = theWorkPlan([THE_PROMISE as any], THE_TEAMS_SESSION, reader({ meId: ACHIENG, mayReadEveryone: true }));
    /* CHANGED (fix round 28, BA): the day it was done and the day the words were said are two days; with no settling line here, the words have none. */
    expect(row.says).toContain(`It was done, as you said on Saturday 16 January, "${HER_WORDS}"`);
    expect(row.says).not.toContain('said later that it was done');
  });

  it('a reader who does not read her words is told only that she said it, as before', () => {
    const [row] = theWorkPlan([THE_PROMISE as any], THE_TEAMS_SESSION, reader({ meId: 'p-other', readsExactWords: false }));
    expect(row.says).not.toContain('640 is the full week');
  });

  it('What to do is written from the same sentence the work plan says', () => {
    const settled = whatSettledIt('Achieng Oduya', 'done', HER_WORDS, SETTLED_AT);
    expect(settled).toBe(`It was done, as Achieng Oduya said on Saturday 16 January, "${HER_WORDS}"`);
    const material = theRoom([{ who: 'Achieng Oduya', isLead: true, role: null, finding: null, patterns: [], openCommitments: [{ clause: 'have the timesheet totals', when: 'by Friday', settled }] } as any], [], 10);
    expect(material).toContain(`said they would have the timesheet totals, and the time they gave was "by Friday". ${settled}`);
    expect(material).not.toContain('timesheet totals, and the time they gave was "by Friday". Nobody has closed it.');
  });

  it('the reading is told a promise to send something is kept when it comes, and a figure said keeps a promise to give that figure', () => {
    expect(THE_ASSESSMENT_PROMPT).toBeDefined();
    const { theMaterialAsText } = require('../conversation/the-assessment');
    const text = theMaterialAsText({ who: 'Achieng', isTheLead: true, checkIn: null, givenRole: null, priorities: [], turns: [], setup: null, draft: { claims: [], lines: [] }, previous: null, openPromises: [{ id: '9e8e2220', text: "I'll have the timesheet totals" }] });
    expect(text).toContain('a promise to send something, such as a file, a timesheet or a document, is kept when that thing comes; a figure said in the conversation keeps a promise to give that figure');
  });

  /* Retest 26, D-02-R26-01: with no words of theirs on record, nobody is named as having said it (a correction or a hand settles a
     promise with no words of its maker's). */
  it('a row settled with no words on record names nobody as having said it', () => {
    expect(whatSettledIt('You', 'done', null, SETTLED_AT)).toBe('It is marked done, and the record does not say who marked it.');
  });
});

/*
 * THE DAY IT WAS DONE AND THE DAY THE WORDS WERE SAID (fix round 28, BA; D-02-R28-02). Neema promised on Monday 18 January to call Musa first
 * thing the next morning, and said in her check-in of Friday 22 January "I called him at 7". The promise is kept as done on Tuesday 19 January,
 * the day the words say, and every reader gives the words their own day, from the line that settled it.
 */
describe("Neema's call to Musa, done on Tuesday 19 January and said on Friday 22 January", () => {
  const NEEMA = 'p-neema';
  const LINE = { id: 'l-7am', participantId: NEEMA, checkInId: 'ci-neema-2', text: 'I called him at 7', createdAt: new Date('2027-01-22T05:18:00Z') };
  const PROMISE = {
    id: 'c-musa', participantId: NEEMA, text: "I'll call Musa first thing tomorrow", whenSaid: 'first thing tomorrow', theySaidIt: true, status: 'DONE', source: 'CHECK_IN',
    statedInSession: 1, saidAgainIn: [], settledBy: 'SAID', settledAt: new Date('2027-01-19T12:00:00Z'), settledInCheckInId: 'ci-neema-2', settledWords: 'I called him at 7',
    saidWordForWord: true, createdAt: new Date('2027-01-18T09:00:00Z'),
  };
  const { theLineThatSettledIt } = require('../conversation/the-lines-said');
  const { whatEachPromiseCameToSaid } = require('./where-each-thing-stands-now');
  const settledWordsOn = theLineThatSettledIt(PROMISE, [LINE])?.createdAt;
  const asLead = reader({ meId: ACHIENG, mayReadEveryone: true, nameOf: (id: string) => (id === NEEMA ? 'Neema Wekesa' : id === ACHIENG ? 'Achieng Oduya' : null) });

  it('the line that settled it is found, and its day is the day the words were said', () => {
    expect(settledWordsOn).toEqual(LINE.createdAt);
  });

  it('Achieng reads in the work plan that it was done on Tuesday 19 January, as Neema said on Friday 22 January', () => {
    const [row] = theWorkPlan([{ ...PROMISE, settledWordsOn } as any], 2, asLead);
    console.log(`WHAT ACHIENG READS\n${row.says}`);
    expect(row.says).toContain('It was done on Tuesday 19 January, as Neema Wekesa said on Friday 22 January, "I called him at 7."');
    expect(row.says).not.toContain('on Tuesday 19 January Neema Wekesa said');
  });

  it('the writers read the same sentence', () => {
    const said = whatEachPromiseCameToSaid([{ ...PROMISE, whenSaidWordForWord: false, settledWordsOn }], () => 'Neema Wekesa', (d: Date) => d.toISOString().slice(0, 10));
    expect(said).toContain('It was done on Tuesday 19 January, as Neema Wekesa said on Friday 22 January, "I called him at 7."');
  });

  it('a correction, with no line of theirs, gives the words no day rather than the day it was done', () => {
    expect(whatSettledIt('Achieng Oduya', 'done', 'they received it on Monday the 18th', new Date('2027-01-18T12:00:00Z'), null))
      .toBe('It was done on Monday 18 January, as Achieng Oduya said, "they received it on Monday the 18th."');
  });
});


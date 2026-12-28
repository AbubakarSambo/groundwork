import { A_DAY_IN_A_SENTENCE } from './plain-words';
import { whatTheySaidTheyWouldDo } from './what-the-context-already-holds';
import { whatTheRecordAlreadyHolds } from './what-the-record-already-holds';

/**
 * EACH EARLIER THING REACHES THE MODEL WITH ITS DAY, AND THE MODEL IS TOLD WHAT DAY IT IS (messages test, third run, items 7, 10, 12, 13).
 * Read here as the model reads its prompt, from the runs' own lines, in Nairobi.
 *
 *  - Brian, Monday 12 October: "I will send the draft reply to Wanjiru for her review tomorrow." On Tuesday he was asked "Did you send
 *    it to her yesterday?" and "What made it miss the internal deadline for Wanjiru's review?".
 *  - David, Monday 12 October: "I will finish reviewing the Jamii Clinics bundle by Friday, October 16th." On Wednesday he was asked
 *    "What happened with that review by Friday, October 16th?".
 *  - Aisha, Tuesday 13 October: "I chased their HR manager about them yesterday." On Wednesday she was asked about "chasing them
 *    yesterday".
 */
const ZONE = 'Africa/Nairobi';
const at = (s: string) => new Date(s);

describe('what they said they would do, with the day it was said and the day it was for', () => {
  it("Brian's \"tomorrow\", read on Tuesday, is today", () => {
    const block = whatTheySaidTheyWouldDo([{ text: 'I will send the draft reply to Wanjiru for her review', when: 'tomorrow', saidOn: at('2026-10-12T08:03:05Z') }], { now: at('2026-10-13T08:00:28Z'), zone: ZONE });
    expect(block).toContain('- I will send the draft reply to Wanjiru for her review (said on Monday 12 October, "tomorrow", which is Tuesday 13 October, today)');
  });
  it("David's Friday, read on Wednesday, has not come yet", () => {
    const block = whatTheySaidTheyWouldDo([{ text: 'I will finish reviewing the Jamii Clinics bundle', when: 'by Friday, October 16th', saidOn: at('2026-10-12T08:05:02Z') }], { now: at('2026-10-14T08:04:57Z'), zone: ZONE });
    expect(block).toContain('(said on Monday 12 October, "by Friday, October 16th", which is Friday 16 October, two days from now, so it has not come yet)');
  });
  it('the one rule for days says a year nobody said is never added (28 December 2026)', () => {
    /* "starting in October", said on 28 December 2026, was kept as "October 2027". */
    expect(A_DAY_IN_A_SENTENCE).toContain('A month or a day somebody said without a year is written without one, as they said it');
  });
  it('without the days, it reads as before', () => {
    expect(whatTheySaidTheyWouldDo([{ text: 'Call Paul', when: 'tomorrow' }])).toContain('- Call Paul (said: tomorrow)');
  });
});

describe('what this person said last time, with its day, under today', () => {
  it("Aisha's \"yesterday\" is put as said on Tuesday 13 October, and today is Wednesday 14 October", () => {
    const block = whatTheRecordAlreadyHolds({
      targets: [], inTheWay: [], now: at('2026-10-14T08:03:27Z'), zone: ZONE, sayToday: true,
      saidLastTime: ['I chased their HR manager about them yesterday.'], saidLastTimeOn: [at('2026-10-13T03:30:57Z')],
    });
    /* Changed 21 December (fix plan 16, V5): the check-in reads the one instruction for days, A_DAY_IN_A_SENTENCE, in place of its own sentence. */
    expect(block.startsWith(`TODAY IS Wednesday 14 October. Each earlier thing below says the day it was said. ${A_DAY_IN_A_SENTENCE}`)).toBe(true);
    expect(block).toContain('a weekday alone in something that has already happened, such as "it burnt out on Wednesday", is the one before the day it was said');
    expect(block).toContain('- On Tuesday 13 October they said "I chased their HR manager about them yesterday." ("yesterday" there is Monday 12 October.)');
  });
});

/*
 * THE SESSION SAYS WHICH PERIOD IT IS (channels month, run 11, R11-19). Zawadi's Friday spending check-in opened on Friday 5 February; she
 * answered "KES 74,200" on Saturday morning and was asked "Which Friday does the KES 74,200 spending report cover?".
 */
describe('the day this session opened, said beside today', () => {
  it("Saturday's answer is read as Friday 5 February's", () => {
    const block = whatTheRecordAlreadyHolds({ targets: [], inTheWay: [], saidLastTime: [], now: at('2027-02-06T06:00:08Z'), zone: ZONE, sayToday: true, sessionOpenedOn: at('2027-02-05T05:00:00Z') });
    expect(block.startsWith('TODAY IS Saturday 6 February. This check-in is the one that opened on Friday 5 February, and what they tell you in it is for that period unless they say it is for another.')).toBe(true);
  });
  it('a session that opened today says nothing more', () => {
    const block = whatTheRecordAlreadyHolds({ targets: [], inTheWay: [], saidLastTime: [], now: at('2027-02-05T13:30:00Z'), zone: ZONE, sayToday: true, sessionOpenedOn: at('2027-02-05T05:00:00Z') });
    expect(block).not.toContain('opened on');
  });
});

/*
 * D-02-R7-01 (20-day run, retest 7). Achieng wrote on Friday 15 January "The insurer emailed Musa on Thursday, the certificate should come next
 * Tuesday." On Saturday 16 January her check-in asked what had been done "since the insurer's email on Thursday 21 January". The model counted the
 * Thursday forward from today. The line now carries the days it names, counted from the day it was said.
 */
describe('the days an earlier line names, counted from the day it was said', () => {
  /* "Next Tuesday" said on a Friday is the Tuesday of the week after, 26 January, as the one day reader reads it on every board (one-source
     audit R6). This file counted it as the coming Tuesday, 19 January, by its own weekday sums, so the model and the board gave two Tuesdays. */
  it("Achieng's Thursday is 14 January if it came before she said it, and her next Tuesday is 26 January", () => {
    const block = whatTheRecordAlreadyHolds({
      targets: [], inTheWay: [], now: at('2027-01-16T00:15:00Z'), zone: ZONE, sayToday: true,
      saidLastTime: ['The insurer emailed Musa on Thursday, the certificate should come next Tuesday.'], saidLastTimeOn: [at('2027-01-15T08:04:35Z')],
    });
    console.log(`WHAT THE MODEL IS HANDED\n${block}`);
    expect(block).toContain('- On Friday 15 January they said "The insurer emailed Musa on Thursday, the certificate should come next Tuesday." ("Thursday" there is Thursday 14 January if it came before they said it, or Thursday 21 January if after, a day that has not come yet; "next Tuesday" there is Tuesday 26 January, a day that has not come yet.)');
  });
  /* Retest 9, D-02-R7-01: the opening of her next check-in asked about "Wednesday 20 January night's cold room power cut". The line was read when
     she said it, as Wednesday 13 January; that reading is the line's date, and no weekday is counted again. */
  it("Achieng's Wednesday night outage is given as it was read when she said it, Wednesday 13 January, never as two Wednesdays", () => {
    const block = whatTheRecordAlreadyHolds({
      targets: [], inTheWay: [], now: at('2027-01-16T02:40:00Z'), zone: ZONE, sayToday: true,
      saidLastTime: ['the Wednesday night KPLC outage hit the cold room'], saidLastTimeOn: [at('2027-01-16T01:46:03Z')],
      saidLastTimeReadBack: ['You reported that the Wednesday 13 January night KPLC power outage hit the Kitengela yard cold room.'],
    });
    console.log(`WHAT THE MODEL IS HANDED\n${block}`);
    expect(block).toContain('- On Saturday 16 January they said "the Wednesday night KPLC outage hit the cold room", which was read back to them then as "You reported that the Wednesday 13 January night KPLC power outage hit the Kitengela yard cold room." Say any day in it as that reading gives it.');
    expect(block).not.toContain('Wednesday 20 January');
  });
  it('"yesterday" is the day before it was said, and a line with no day is left as it was', () => {
    const block = whatTheRecordAlreadyHolds({
      targets: [], inTheWay: [], now: at('2026-10-14T08:03:27Z'), zone: ZONE,
      saidLastTime: ['I chased their HR manager about them yesterday.', 'The contract is signed.'], saidLastTimeOn: [at('2026-10-13T03:30:57Z'), at('2026-10-13T03:30:57Z')],
    });
    expect(block).toContain('- On Tuesday 13 October they said "I chased their HR manager about them yesterday." ("yesterday" there is Monday 12 October.)');
    expect(block.endsWith('- On Tuesday 13 October they said "The contract is signed."')).toBe(true);
  });
});

/*
 * D-02-R7-01 (20-day run, retest 8). On Saturday 16 January Achieng wrote, in the check-in in hand, "reefer downtime was 2 hours on Thursday night
 * when the genset tripped"; two questions later she was asked about the genset that "tripped on Thursday 21 January night". What she says in the
 * check-in in hand reaches the model with its days too, from the same writer, even in a first session.
 */
describe('the days named in the check-in in hand, counted from the day they were said', () => {
  it("Achieng's Thursday night, said on Saturday 16 January, is Thursday 14 January if it came before", () => {
    const block = whatTheRecordAlreadyHolds({
      targets: [], inTheWay: [], saidLastTime: [], now: at('2027-01-16T01:46:03Z'), zone: ZONE,
      saidHere: [
        { text: 'Small fix first, Musa\'s leave now starts Wednesday 20th, not Monday, HR moved it. Numbers: overtime came to 640 dollars, reefer downtime was 2 hours on Thursday night when the genset tripped, and Hamid has hit all 60 containers.', on: at('2027-01-16T01:44:10Z') },
        { text: '640 stands. The 590 was before the late shift went in.', on: at('2027-01-16T01:46:03Z') },
      ],
    });
    console.log(`WHAT THE MODEL IS HANDED\n${block}`);
    expect(block.startsWith('TODAY IS Saturday 16 January.')).toBe(true);
    expect(block).toContain('THE DAYS THEY HAVE NAMED IN THIS CHECK-IN');
    expect(block).toContain('"Thursday" there is Thursday 14 January if it came before they said it, or Thursday 21 January if after');
    /* A line that names no day is in the conversation already and is not given again. */
    expect(block).not.toContain('640 stands');
  });
  it('nothing is added where nothing they said names a day', () => {
    const block = whatTheRecordAlreadyHolds({ targets: [], inTheWay: [], saidLastTime: [], now: at('2027-01-16T01:46:03Z'), zone: ZONE, saidHere: [{ text: '640 stands.', on: at('2027-01-16T01:46:03Z') }] });
    expect(block).toBe('');
  });
});

/**
 * A DATE SAID WITH ITS DAY OF THE MONTH IS THAT DATE, AND A DAY STILL TO COME IS SAID TO BE (20-day run, retest 12, D-02-R12-02). On Saturday
 * 16 January Wairimu wrote "The genset service by Powerline was Tuesday the 12th" and was told "Tuesday 19 January the 12th". The same Saturday
 * she was asked whether Achieng's Monday electrician visit "happened as booked", a visit that had not come yet.
 */
describe("Wairimu's days, read on Saturday 16 January", () => {
  const SATURDAY = at('2027-01-16T16:40:40Z');
  it('"Tuesday the 12th" is Tuesday 12 January, one day, never next Tuesday', () => {
    const block = whatTheRecordAlreadyHolds({
      targets: [], inTheWay: [], now: SATURDAY, zone: ZONE,
      saidLastTime: [], saidHere: [{ text: "Electrician is booked for Monday 8am. The genset service by Powerline was Tuesday the 12th, I've sent Achieng that date.", on: SATURDAY }],
    });
    console.log(`WHAT THE MODEL IS GIVEN\n${block}`);
    expect(block).toContain('"Tuesday the 12th" there is Tuesday 12 January.)');
    expect(block).not.toContain('Tuesday 19 January');
    expect(block).toContain('"Monday" there is Monday 11 January if it came before they said it, or Monday 18 January if after, a day that has not come yet');
  });
  it("Achieng's Monday, said that Saturday morning, is a day still to come, so it is never asked about as past", () => {
    const block = whatTheRecordAlreadyHolds({
      targets: [], inTheWay: [], now: SATURDAY, zone: ZONE, sayToday: true,
      saidLastTime: ['No, the electrician is coming Monday morning, Wairimu just keeps an eye on the temperature log till then.'], saidLastTimeOn: [at('2027-01-16T08:51:57Z')],
    });
    expect(block).toContain('or Monday 18 January if after, a day that has not come yet');
  });
  it('the day resolver reads the date before the weekday', () => {
    const { theDayTheyMeant } = require('../grounds/when-a-handoff-is-due');
    const sat = new Date(Date.UTC(2027, 0, 16));
    expect(theDayTheyMeant('Tuesday the 12th', sat).toISOString().slice(0, 10)).toBe('2027-01-12');
    expect(theDayTheyMeant('last Tuesday, the 12th', sat).toISOString().slice(0, 10)).toBe('2027-01-12');
    expect(theDayTheyMeant('on Tuesday 26 January', sat).toISOString().slice(0, 10)).toBe('2027-01-26');
    expect(theDayTheyMeant('on Tuesday', sat).toISOString().slice(0, 10)).toBe('2027-01-19');
    expect(theDayTheyMeant('Monday 8am', sat).toISOString().slice(0, 10)).toBe('2027-01-18');
    expect(theDayTheyMeant('the 3 shops on Friday', sat).toISOString().slice(0, 10)).toBe('2027-01-22');
  });
  it('a report never puts a second date beside the one she gave', () => {
    const { aWeekdayWithItsDate } = require('../board/a-day-said-in-full');
    expect(aWeekdayWithItsDate('The genset was serviced on Tuesday the 12th.', SATURDAY)).toBe('The genset was serviced on Tuesday the 12th.');
  });
});

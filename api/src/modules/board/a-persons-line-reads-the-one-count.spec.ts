import { whereEachPersonIs, type PersonRow } from './where-each-person-is-against-their-number';
import { thePersonsRecord } from './the-persons-record';
import { theRecordInWords } from './the-persons-record-in-words';
import { theCheckInsCounted } from './a-day-they-checked-in';

/*
 * FIX ROUND 6, G1: a person's line on a board reads the one count and the record, never a missing grade. Each test renders what the
 * reader sees: the lead's row about the person, and the person's record in words.
 *   D-01-R5-01  Wanza Kioko, while her emailed answers were being read: "Nothing Wanza Kioko said in this check-in can be checked yet."
 *   D-09-R5-01  Baraka, who had not started: "Nothing Baraka said in this check-in can be checked yet", tag "Nothing checkable".
 *   D-12-R3-02  Mercy Jeptoo, who named the bank branch and the Wednesday: "It did not name the item, what changed and the day."
 *   D-03-R5-03  Brian, 5 of the 14 fridges: "did not name the item" while his answer was still being read.
 *
 * Changed 19 December 2026 (fix round 7, H1; D-03-R4-02 and D-12-R3-02 in retest 6). A session with an answer in it and not finished was said
 * as "Groundwork is still reading it" for days: Grace's had been open since 15 January, and Mercy's row read "has checked in" above the
 * count's "Mercy has started and not finished yet". Started and not finished is now said in the one count's words, on the row and the record.
 */

const row = (over: Partial<PersonRow>): PersonRow => ({
  participantId: 'p', who: 'Someone', target: null, count: 0, answeredThisRound: true, roundsSoFar: 1, inTheWay: [], saidAnythingCheckable: true, ...over,
});

describe("the lead's row about a person reads whether they answered and whether it is read", () => {
  it('Wanza, whose answers are in a session she has not finished, is said as started and not finished, never "nothing checkable"', () => {
    const [r] = whereEachPersonIs([row({ participantId: 'p-wanza', who: 'Wanza Kioko', answeredThisRound: false, startedNotFinished: true, saidAnythingCheckable: false })], null);
    expect(r.reason).toBe('not finished');
    expect(r.says).toBe('Wanza Kioko has started this check-in and not finished it yet.');
    expect(r.ask).toBe('Ask Wanza Kioko to finish the check-in.');
    expect(r.says).not.toMatch(/can be checked|checkable|has checked in/i);
  });

  it('Baraka, who has not started, is said as not checked in, never as having said something uncheckable', () => {
    const [r] = whereEachPersonIs([row({ participantId: 'p-baraka', who: 'Baraka', answeredThisRound: false, saidAnythingCheckable: false, roundsSoFar: 1 })], null);
    expect(r.reason).toBe('has not answered');
    expect(r.says).toBe('Baraka has not checked in yet.');
    expect(r.says).not.toMatch(/checkable|can be checked/i);
  });

  it('once read, somebody who gave nothing checkable is still told so, with what to ask for', () => {
    const [r] = whereEachPersonIs([row({ participantId: 'p-x', who: 'Kito', saidAnythingCheckable: false })], null);
    expect(r.reason).toBe('nothing checkable');
    expect(r.ask).toBe('Ask Kito for a number or a date for what moved since the last check-in.');
  });
});

describe('a session marked finished is not read until its grade is written, and an open one is started, not done', () => {
  it('COMPLETED with no grade is done and not read yet; graded, it is read; open with an answer, it is started and not done', () => {
    const now = new Date('2027-01-15T12:00:00Z');
    /* Changed 20 December 2026 (one-source audit, R5): whether Groundwork is still reading it is the read's one owner's (the-read-is-owed.ts),
       handed in as the check-ins it is still reading, as My work and the person's record read it from the owner. */
    const one = (c: Record<string, unknown>, beingRead: string[] = []) => theCheckInsCounted([{ id: 'c', sessionNumber: 1, availableFrom: '2027-01-15T05:00:00Z', answers: 2, ...c } as any], { now, zone: 'Africa/Nairobi', due: () => true, beingRead: new Set(beingRead) })[0];
    expect(one({ status: 'COMPLETED', completedAt: null, specificityLevel: null }, ['c'])).toMatchObject({ done: true, started: false, notReadYet: true, beingRead: true });
    /* No grade and no read under way: neither named nor not named, and never said to be being read. */
    expect(one({ status: 'COMPLETED', completedAt: null, specificityLevel: null })).toMatchObject({ done: true, notReadYet: true, beingRead: false });
    expect(one({ status: 'COMPLETED', completedAt: '2027-01-15T11:40:00Z', specificityLevel: 'vague' })).toMatchObject({ done: true, notReadYet: false });
    expect(one({ status: 'IN_PROGRESS', completedAt: null, specificityLevel: null })).toMatchObject({ done: false, started: true, onTime: false });
  });
});

describe("a person's record in words never says an answer did not name the item before it is read", () => {
  const now = new Date('2027-01-15T12:00:00Z');
  const recordOf = (participantId: string, checkIn: Record<string, unknown>, beingRead: string[] = []) => thePersonsRecord({
    participantId, now, zone: 'Africa/Nairobi', sales: false, beingRead: new Set(beingRead),
    checkIns: [{ id: `c-${participantId}`, sessionNumber: 1, availableFrom: new Date('2027-01-15T05:00:00Z'), createdAt: new Date('2027-01-15T05:00:00Z'), _count: { turns: 4 }, ...checkIn }],
    lines: [], items: [], commitments: [], blockers: [], codes: [], ourTurns: [],
    theirTurns: [{ checkInId: `c-${participantId}`, role: 'PERSON', createdAt: new Date('2027-01-15T09:00:00Z') }],
  } as any);
  const theCheckInsPart = (r: ReturnType<typeof thePersonsRecord>, name: string) =>
    theRecordInWords(r, [], { self: false, firstName: name }, 'this check-in').parts.find((p) => p.key === 'check-ins')!;

  it('Mercy, who named the bank branch and the Wednesday in a session she has not finished, reads as started and not finished', () => {
    const part = theCheckInsPart(recordOf('p-mercy', { status: 'IN_PROGRESS', completedAt: null, specificityLevel: null }), 'Mercy');
    expect(part.says).toBe('Mercy has started one check-in and not finished it yet.');
    expect(part.evidence.join(' ')).not.toMatch(/did not name the item/);
  });

  it('Brian, whose session is marked finished while his 5 of 14 is still being read, reads as being read', () => {
    const part = theCheckInsPart(recordOf('p-brian', { status: 'COMPLETED', completedAt: null, specificityLevel: null }, ['c-p-brian']), 'Brian');
    expect(part.says).toBe('Brian did one of one check-in, and it was on time. Groundwork is still reading it.');
    expect(part.evidence).toEqual([]);
  });

  it('Zainab, whose session holds no grade and whose read is not under way (her letters answered it), is never said to be being read, nor not to have named anything', () => {
    const part = theCheckInsPart(recordOf('p-zainab', { status: 'COMPLETED', completedAt: new Date('2027-01-15T10:00:00Z'), specificityLevel: null }), 'Zainab');
    console.log(`THE LEAD READS: ${part.says}`);
    expect(part.says).toBe('Zainab did one of one check-in, and it was on time.');
    expect(part.evidence).toEqual([]);
  });

  it('once read as not naming them, it says so', () => {
    const part = theCheckInsPart(recordOf('p-kito', { status: 'COMPLETED', completedAt: new Date('2027-01-15T10:00:00Z'), specificityLevel: 'vague' }), 'Kito');
    expect(part.says).toBe('Kito did one of one check-in, and it was on time. It did not name the item, what changed and the day.');
  });
});

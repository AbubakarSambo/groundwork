import { whereEachPersonIs, type PersonRow } from './where-each-person-is-against-their-number';
import { theSessionReport } from '../reports/the-session-report';

/*
 * FIX PLAN 17, W3 AND W5, AS THE LEAD READS THEM.
 *   D-08-R17-02  R9-08's team line said "Faith Achieng has not checked in yet" beside "6 of 6 checked in": the line now names the round the
 *                count beside it reads, and says nothing about a round somebody is not counted in.
 *   D-03-R17-03  R8-03's report said "Nothing is open. Everything anybody raised has been settled." beside the board's Still open, "The 6
 *                signed job cards ... have not been sent yet": both read the one still-open list.
 * Changed 24 December 2026 (the 21 December demo run, E): that list is the account's now (whatIsStillOpenSaid), not the report's stored
 * lines, so the report's What is still open is given the account's sentences and lists them after the differences.
 */
const row = (over: Partial<PersonRow>): PersonRow => ({
  participantId: 'p', who: 'Someone', target: null, count: 0, answeredThisRound: true, roundsSoFar: 1, inTheWay: [], saidAnythingCheckable: true, ...over,
});

describe('the team line names the round the count reads', () => {
  it('says which check-in Faith has not checked in to, never "not checked in yet" as if never', () => {
    const [r] = whereEachPersonIs([row({ participantId: 'p-faith', who: 'Faith Achieng', answeredThisRound: false, round: 2 })], null);
    console.log(`THE LEAD READS: ${r.says}`);
    expect(r.says).toBe('Faith Achieng has not checked in to check-in 2 yet.');
  });
  it('says check-in 2 for somebody partway through it', () => {
    const [r] = whereEachPersonIs([row({ participantId: 'p-neema', who: 'Neema Mwakio', answeredThisRound: false, startedNotFinished: true, round: 2 })], null);
    expect(r.says).toBe('Neema Mwakio has started check-in 2 and not finished it yet.');
  });
});

describe('one still-open list, read from the account by the report', () => {
  const said = [
    "The 6 signed job cards are written down, and nobody has said since that it has moved, with nothing filed that shows it yet.",
    'Grace Nansubuga is waiting on the county office for the final deadline for all fifteen rainwater tanks, since Monday 4 January.',
  ];
  it('the report lists the same lines under What is still open, never "Nothing is open"', () => {
    const shape = theSessionReport({ sessionNumber: 1, closed: true, agreements: ['The six tanks were repaired.'], divergences: [], stillOpenSaid: said, entries: [], previousEntries: [], baselineSuccess: null, startingPoint: null, previousSharedPicture: null, evidence: [], specificityLevel: null, movedOnTargets: null, blocked: 0, centralQuestion: null, peopleInAll: 1, answeredThisSession: [{ who: 'Grace Nansubuga', isYou: false }] } as any);
    console.log(`THE LEAD READS UNDER WHAT IS STILL OPEN: ${shape.whereThingsStand.open.join(' | ')}`);
    expect(shape.whereThingsStand.open).toEqual(said);
    expect(shape.whereThingsStand.differences).toEqual([]);
  });
});

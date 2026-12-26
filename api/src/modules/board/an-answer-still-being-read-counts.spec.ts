import { theCheckInsCounted, theCheckInsSaid, theyAnsweredIn } from './a-day-they-checked-in';
import { CLOSED_BY_THE_CLOCK } from '../../common/closed-by-the-clock';
import { whoHasAnswered } from '../reports/how-many-have-answered';
import { whyNothingIsCrossReferenced } from './why-nothing-is-cross-referenced';
import { whatToProbe } from '../reports/what-to-probe';

/*
 * D-12-R3-02 (20-day run, day 12, Lilian's Chemka kiosk handover board). Peter Langat finished on WhatsApp; Mercy Jeptoo answered by email,
 * naming the bank branch, the Wednesday and the ID copies, and her session stayed open while her answer was read. The board said "Mercy
 * Jeptoo has not answered this check-in", "It did not name the item, what changed and the day" and "There is nothing to compare yet. 1
 * person has still to answer.", while Ask read their disagreement on the bank account. One rule of answering now reads her answer.
 */
describe('an answer in a session still being read counts on the board and on her record', () => {
  it('a row read with its first person turn is answered while still open, and one with none is not', () => {
    expect(theyAnsweredIn({ status: 'IN_PROGRESS', turns: [{ id: 't2' }] })).toBe(true);
    expect(theyAnsweredIn({ status: 'IN_PROGRESS', turns: [] })).toBe(false);
    expect(theyAnsweredIn({ status: 'COMPLETED', closedReason: CLOSED_BY_THE_CLOCK, turns: [] })).toBe(false);
  });

  it('her record does not say her answer failed to name the item before it has been read', () => {
    const now = new Date('2027-01-14T10:00:00Z');
    const counted = theCheckInsCounted(
      [{ id: 'ci-mercy', sessionNumber: 1, status: 'IN_PROGRESS', availableFrom: '2027-01-13T06:00:00Z', firstAnsweredAt: '2027-01-13T15:00:00Z', answers: 1, specificityLevel: null }],
      { now, zone: 'Africa/Nairobi', due: () => true, beingRead: new Set(['ci-mercy']) },
    );
    const said = theCheckInsSaid('Mercy', { done: counted.filter((x) => x.done).length, due: counted.length, onTime: counted.filter((x) => x.onTime).length, specific: counted.filter((x) => x.specific).length, notReadYet: counted.filter((x) => x.notReadYet).length, started: counted.filter((x) => x.started).length });
    /* Neither "It did not name" nor "It named" before the read is written. Changed 19 December 2026 (fix round 7, H1, D-03-R4-02): a session
       she has not finished is said as started and not finished, the one count's words, not "Groundwork is still reading it" for days. */
    expect(said).toBe('Mercy has started one check-in and not finished it yet.');
    /* Changed 20 December 2026 (one-source audit, R5): "still reading" is said only for what the read's one owner is still reading (beingRead). */
    expect(theCheckInsSaid('Mercy', { done: 3, due: 3, onTime: 3, specific: 2, notReadYet: 1, beingRead: 1 })).toBe('Mercy did 3 of 3 check-ins, all on time. 2 of them named the item, what changed and the day. Groundwork is still reading one more.');
  });

  /* The one count of the session, read by Differences and by the lead's questions (reports.service): one owner of "has answered". */
  const peter = { id: 'p-peter', checkIns: [{ status: 'COMPLETED', sessionNumber: 1, completedAt: '2027-01-14T08:00:00Z', turns: [{ id: 't1' }] }] };
  const mercy = { id: 'p-mercy', checkIns: [{ status: 'IN_PROGRESS', sessionNumber: 1, turns: [{ id: 't2' }] }] };
  const neema = { id: 'p-neema', checkIns: [{ status: 'IN_PROGRESS', sessionNumber: 1, turns: [] }] };

  it('the one count has Mercy started, not checked in and not still to answer, so the approved "started" wording stays', () => {
    const c = whoHasAnswered([peter, mercy, neema], 1);
    expect(c.answered).toEqual(['p-peter']);
    expect(c.started).toEqual(['p-mercy']);
    expect(c.notYet).toEqual(['p-mercy', 'p-neema']);
    const stillToAnswer = c.onTheCheckIn.length - c.answered.length - c.started.length;
    expect(whyNothingIsCrossReferenced({ stillToAnswer, peopleExpected: c.onTheCheckIn.length })).toMatch(/One person has still to answer/);
    const two = whoHasAnswered([peter, mercy], 1);
    expect(whyNothingIsCrossReferenced({ stillToAnswer: two.onTheCheckIn.length - two.answered.length - two.started.length, peopleExpected: 2 })).not.toMatch(/still to answer/);
  });

  it('Lilian reads that Mercy has started and not finished, never that she has not answered', () => {
    const p = whatToProbe({ who: 'Mercy Jeptoo', whoInASentence: 'Mercy Jeptoo', participantId: 'p-mercy', role: null, answeredThisSession: false, startedThisSession: true, waitingOn: [], holdingUp: [], concrete: [], documentsAttached: 0, sessionNumber: 1, totalSessions: null, scenario: 'PULSE_CHECK' });
    expect(p.probe[0]).toBe('Mercy Jeptoo has started this check-in and not finished it yet, so nothing below is from this check-in.');
  });
});

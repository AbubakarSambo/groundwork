import { inTheTeamsNumbering, whichRoundIsOpen } from './which-round-is-open';

/**
 * THE TEAM'S SESSIONS ARE THE SCHEDULE'S (20-day run, retest 18: D-08-R18-02, D-08-R17-02).
 *
 * R9-08, the Shela Dunes brochure, read on Monday 18 January. Session 1 opens on 21 January and session 2 on 28 January. Neema and Rehema
 * each answered an extra check-in on 17 January, on rows that open on 28 January, and the late joiners' rows were stored as 3. The team was
 * numbered from those answers, so the timeline said "Check-in 2 is over, and 5 people missed it" and the team lines said Faith "has not
 * checked in to check-in 3 yet", while those five people's next check-in opens on 28 January. These are the bed's rows, as stored.
 */
const at = (d: string) => new Date(`2027-${d}:00Z`);
const row = (participantId: string, sessionNumber: number, status: string, opens: string, done: string | null) => ({
  id: `${participantId}-${sessionNumber}`, participantId, sessionNumber, status, isSetup: false,
  availableFrom: at(opens), createdAt: at('01-16T05:00'), completedAt: done ? at(done) : null,
});
const ROWS = [
  row('rehema', 2, 'COMPLETED', '01-21T05:00', '01-17T14:02'),
  row('rehema', 3, 'COMPLETED', '01-28T05:00', '01-17T14:17'),
  row('rehema', 4, 'NOT_STARTED', '02-04T05:00', null),
  row('juma', 3, 'COMPLETED', '01-21T05:00', '01-17T20:13'),
  row('juma', 4, 'NOT_STARTED', '01-28T05:00', null),
  row('faith', 1, 'COMPLETED', '01-21T05:00', '01-17T00:23'),
  row('faith', 2, 'NOT_STARTED', '01-28T05:00', null),
  row('neema', 1, 'COMPLETED', '01-21T05:00', '01-17T08:50'),
  row('neema', 2, 'COMPLETED', '01-28T05:00', '01-17T09:00'),
  row('neema', 3, 'NOT_STARTED', '02-04T05:00', null),
];
const MONDAY_18_JANUARY = at('01-18T10:00');

describe('the team is numbered by the schedule, never by early or extra answers (R9-08)', () => {
  it('every answer given on 17 January is in session 1, and the rows that open on 28 January are session 2', () => {
    const team = inTheTeamsNumbering(ROWS);
    const of = (id: string) => team.find((r) => r.id === id)!.sessionNumber;
    expect([of('rehema-2'), of('rehema-3'), of('juma-3'), of('faith-1'), of('neema-1'), of('neema-2')]).toEqual([1, 1, 1, 1, 1, 1]);
    expect([of('juma-4'), of('faith-2')]).toEqual([2, 2]);
    expect([of('rehema-4'), of('neema-3')]).toEqual([3, 3]);
  });

  it('so the team is on session 1 on 18 January, not session 3', () => {
    expect(whichRoundIsOpen(ROWS, MONDAY_18_JANUARY)).toBe(1);
  });

  it('and on 28 January the team is on session 2', () => {
    expect(whichRoundIsOpen(ROWS, at('01-28T06:00'))).toBe(2);
  });

  it('reading it twice changes nothing', () => {
    expect(inTheTeamsNumbering(inTheTeamsNumbering(ROWS)).map((r) => r.sessionNumber)).toEqual(inTheTeamsNumbering(ROWS).map((r) => r.sessionNumber));
  });
});

/*
 * AND EVERY LINE IS TOLD IN THE TEAM'S CHECK-IN (retest 20, D-08-R18-02). A promise is stored with its person's own session number, and the
 * board turned that into the team's with one shift per person. Neema's own sessions 1 and 2 are both the team's check-in 1, so one shift could
 * not hold both: the work plan and her history read "In check-in 2, Neema Mwakio said they would write the two beach page captions" under
 * "Check-in 1 of 13". Each stored number is now read row by row.
 */
import { theShiftOf, inTheTeamsSession } from '../grounds/this-sessions-count';
import { thePersonHistory, theWorkPlan, type ACommitment, type WhoIsReading } from './the-switchboards-own-sections';

describe('a number stored in a person\'s own numbering is told in the team\'s, row by row (D-08-R18-02)', () => {
  const round = { shiftOf: theShiftOf(ROWS) };
  it('Neema\'s own 1 and 2, Rehema\'s own 2 and 3 and Juma\'s own 3 are all the team\'s check-in 1', () => {
    expect([inTheTeamsSession(round, 'neema', 1), inTheTeamsSession(round, 'neema', 2), inTheTeamsSession(round, 'rehema', 2), inTheTeamsSession(round, 'rehema', 3), inTheTeamsSession(round, 'juma', 3)]).toEqual([1, 1, 1, 1, 1]);
    expect([inTheTeamsSession(round, 'neema', 3), inTheTeamsSession(round, 'juma', 4), inTheTeamsSession(round, 'faith', 2)]).toEqual([3, 2, 2]);
  });

  const NAMES: Record<string, string> = { neema: 'Neema Mwakio', rehema: 'Rehema Ali', juma: 'Juma Said', faith: 'Faith Akinyi' };
  const theLead: WhoIsReading = {
    meId: 'amani', mayReadEveryone: true, theLeadsId: 'amani',
    personMayBeRead: () => true, handoffMayBeRead: () => true, commitmentMayBeRead: () => true,
    nameOf: (id) => NAMES[id] ?? null, aColleague: () => 'A colleague',
  } as WhoIsReading;
  const promise = (id: string, participantId: string, ownSession: number, text: string): ACommitment => ({
    id, participantId, text, whenSaid: null, theySaidIt: true, status: 'UNKNOWN', source: 'CHECK_IN',
    statedInSession: inTheTeamsSession(round, participantId, ownSession), saidAgainIn: [], settledBy: null, settledAt: null,
    saidWordForWord: false, whenSaidWordForWord: false, createdAt: at('01-17T09:00'),
  });
  const commitments = [
    promise('c1', 'neema', 2, 'I will write the two beach page captions'),
    promise('c2', 'rehema', 3, 'I will ink the cottages'),
  ];
  const sessions = inTheTeamsNumbering(ROWS).map((r) => ({ ...r, turns: [{ createdAt: r.completedAt }] }));

  it('the work plan says check-in 1 for the lead, never check-in 2', () => {
    const says = theWorkPlan(commitments, 1, theLead).map((r) => r.says).join(' ');
    expect(says).not.toMatch(/check-in 2/);
    expect(says).toMatch(/In check-in 1, Neema Mwakio/);
    expect(says).toMatch(/In check-in 1, Rehema Ali/);
  });

  it('a person\'s history has one line for the team\'s check-in 1, with both of Neema\'s answers in it', () => {
    const neema = thePersonHistory([{ id: 'neema', managingOnly: false }], commitments, [], sessions as any, theLead).find((p) => p.participantId === 'neema')!;
    expect(neema.sessions.map((s) => s.says)).toEqual(['In check-in 1, Neema Mwakio made 1 commitment.']);
    expect(neema.says).toMatch(/^Neema Mwakio has answered 1 check-in and made 1 commitment\./);
  });
});

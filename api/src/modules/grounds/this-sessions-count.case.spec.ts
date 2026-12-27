import { theSessionAndItsCount, theCountSaid, theCountOfASession } from './this-sessions-count';
import { theCountAsServed } from './the-count-as-served';
import { howACheckInIsGoing } from './how-a-check-in-is-going';
import { theOpenSession, whereOneStands } from '../engagement/heres-what-is-new';

/**
 * ONE COUNT FOR A SESSION, READ BY THE BOARD, THE CHECK-IN'S PAGE AND ASK (Hafsah, 30 October 2026, first-experience round 1).
 *
 * Akua, a field lead, read "all three people have checked in" from Ask and "3 of 5 people have answered this session" on her board, and
 * a third count on the check-in's own page. Here is her check-in: she answered, Kwame and Ama answered, Adwoa and Kofi joined and have
 * not answered, and Yaw was invited and has not joined. Each reader is built from the same rows, the way each one is served, and every
 * one of them says the same session and the same "N of M", with Yaw said beside it, never dropped.
 */
const NOW = new Date('2027-02-08T18:00:00Z');
const person = (id: string, over: any = {}) => ({
  id, userId: `u-${id}`, partyType: 'PARTICIPANT', managingOnly: false, cameThroughTheLink: false, acceptedAt: new Date('2027-02-01'),
  invitedAt: new Date('2027-02-01'), inviteTokenExpiresAt: null, nameGiven: null, email: `${id}@field.test`,
  user: { firstName: id.charAt(0).toUpperCase() + id.slice(1), lastName: null }, ...over,
});
const PEOPLE = [
  person('akua', { partyType: 'INITIATOR' }),
  person('kwame'), person('ama'), person('adwoa'), person('kofi'),
  person('yaw', { userId: null, acceptedAt: null, user: null }),
];
const row = (participantId: string, status: string) => ({
  participantId, sessionNumber: 1, status, isSetup: false, availableFrom: new Date('2027-02-08T08:00:00Z'), startedAt: status === 'COMPLETED' ? new Date('2027-02-08T09:00:00Z') : null,
  completedAt: status === 'COMPLETED' ? new Date('2027-02-08T09:30:00Z') : null, closedReason: null, turns: status === 'COMPLETED' ? [{ id: `t-${participantId}` }] : [],
});
const ROWS = [row('akua', 'COMPLETED'), row('kwame', 'COMPLETED'), row('ama', 'COMPLETED'), row('adwoa', 'NOT_STARTED'), row('kofi', 'NOT_STARTED'), row('yaw', 'NOT_STARTED')];
const GROUND = { scenario: 'PULSE_CHECK', timelineDays: 84, cadence: 'WEEKLY', runsUntilEnded: false };

/* As every reader is given the people: Yaw marked as not joined, by the one joined rule (withWhoHasNotJoinedMarked). */
const MARKED = PEOPLE.map((p) => (p.id === 'yaw' ? { ...p, notJoinedYet: true } : p));

function aPrismaFor() {
  return {
    ground: { findUnique: jest.fn(async () => ({ organizationId: 'org', ...GROUND })) },
    /* As Ask reads them: each session's rows with the person on each. */
    checkIn: { findMany: jest.fn(async () => ROWS.map(({ participantId, ...r }) => ({ ...r, participant: { ...PEOPLE.find((p) => p.id === participantId), checkIns: [] } }))) },
    user: { findMany: jest.fn(async () => []) },
    groundParticipant: { findMany: jest.fn(async () => []) },
    organization: { findUnique: jest.fn(async () => ({ release1SalesBoardOn: true })) },
  } as any;
}

describe('one session, one count, whoever reads it', () => {
  const { clock, count } = theSessionAndItsCount({ sent: null, participants: MARKED, checkIns: ROWS, ...GROUND }, { now: NOW });

  /* Changed on wip/plan: the person who has not joined is counted now, named as not joined (wip/assessment's one count, Hafsah,
     1 November 2026: "everybody on the check-in is counted"), so the five who joined and the one invited make six. */
  it('is the session the clock names, counting the person who has not joined, who is said beside it', () => {
    expect(clock.currentSession).toBe(1);
    expect(count).toMatchObject({ session: 1, answered: 3, ofPeople: 6, everyoneIn: false });
    expect(count.waitingOn.sort()).toEqual(['adwoa', 'kofi', 'yaw']);
    /* F5's words, less "was invited": before an admin approves a check-in nobody is invited, so the line says only what is known (D-113). */
    expect(count.says).toBe('3 of 6 have answered the first check-in. One of them has not joined yet.');
  });

  it('the board reads the same numbers for the same session', () => {
    const board = howACheckInIsGoing({ ...GROUND, checkIns: ROWS as any, participants: MARKED, dependencies: [], sharedPicture: null, round: clock.currentSession }, NOW).glance.progress;
    expect([board.answeredThisRound, board.ofPeople]).toEqual([count.answered, count.ofPeople]);
  });

  it('Ask reads the same numbers for the same session, and says who is not counted', async () => {
    const asked = await theOpenSession(aPrismaFor(), 'g', 'u-akua');
    expect(asked).toMatchObject({ answered: count.answered, ofHowMany: count.ofPeople, round: count.session });
    /* Changed 3 November (F5 part 3): Ask says the one count's own sentence, by name, not a count of its own. */
    const said = whereOneStands({ ...asked!, label: 'Farmer Training' });
    expect(said).toBe(`In "Farmer Training", ${asked!.says.charAt(0).toLowerCase()}${asked!.says.slice(1)}`);
    expect(said).toContain('3 of 6 have answered the first check-in');
    expect(said).not.toMatch(/all three people/);
  });

  it('says everybody only when everybody counted has answered', () => {
    /* Changed in F5: the approved journey's words, "2 of 4 have checked in", with no session number. */
    expect(theCountSaid(0, 4, 0, 1)).toBe('Nobody has answered the first check-in yet');
    expect(theCountSaid(4, 4, 0, 2)).toBe('All 4 have answered the second check-in');
    expect(theCountSaid(1, 1, 0, 1)).toBe('The one person in it has answered the first check-in');
    expect(theCountSaid(2, 4, 0, 12)).toBe('2 of 4 have answered the 12th check-in');
  });
});

/*
 * THE RULES THE SCREENS USED TO COUNT FOR THEMSELVES, NOW PINNED HERE, WHERE THE ONE COUNT IS (the client's who-the-count-counts,
 * the-lead-who-only-manages-is-not-counted-waiting and the-anchor-leads-first-screen specs pinned them on the screen before).
 */
describe('who the one count counts', () => {
  const anchor = (over: any[] = []) => [
    person('baraka', { partyType: 'INITIATOR', managingOnly: true }), person('kito'), person('lerato'), ...over,
  ];
  it('an anchor lead who only manages, and her set-up conversation, are not counted: none of the two has answered', () => {
    const rows = [{ ...row('baraka', 'COMPLETED'), isSetup: true }, row('kito', 'NOT_STARTED'), row('lerato', 'NOT_STARTED')];
    const { count } = theSessionAndItsCount({ sent: null, participants: anchor(), checkIns: rows, ...GROUND, scenario: 'HELP_TEAM_UNDERSTAND' }, { now: NOW });
    expect([count.answered, count.ofPeople]).toEqual([0, 2]);
    expect(count.says).toBe('Nobody has answered the first check-in yet.');
  });

  it('an anchor lead alone has no count to say, never "one of zero"', () => {
    const { count } = theSessionAndItsCount({ sent: null, participants: [person('baraka', { partyType: 'INITIATOR', managingOnly: true })], checkIns: [{ ...row('baraka', 'COMPLETED'), isSetup: true }], ...GROUND, scenario: 'HELP_TEAM_UNDERSTAND' }, { now: NOW });
    expect(count.ofPeople).toBe(0);
    expect(count.says).toBe('');
  });

  it("the team's session, not the lead's own extra one, with who is held at the door said beside it", () => {
    const people = [
      person('lena', { partyType: 'INITIATOR' }),
      person('pia', { notLetIn: true }), person('ben', { notLetIn: true }), person('cara', { notLetIn: true }),
      person('chidi'), person('dan'),
    ];
    const rows = [
      row('lena', 'COMPLETED'), { ...row('lena', 'COMPLETED'), sessionNumber: 2 },
      row('pia', 'NOT_STARTED'), row('ben', 'NOT_STARTED'), row('cara', 'NOT_STARTED'), row('chidi', 'NOT_STARTED'), row('dan', 'NOT_STARTED'),
    ];
    const { clock, count } = theSessionAndItsCount({ sent: null, participants: people, checkIns: rows, ...GROUND, scenario: 'NEW_PROJECT' }, { now: NOW });
    expect(clock.currentSession).toBe(1);
    expect([count.answered, count.ofPeople]).toEqual([1, 3]);
    expect(count.says).toBe('1 of 3 has answered the first check-in. Three more people are not counted yet, because an admin has not let them in.');
  });

  /* The check-in page's header reads this clock and nothing else (its own client-side count is gone, fix plan group 2), so somebody
     held at the door must not keep it on session 1 once everybody who is in has finished it (GroundAdminPage.notLetInYet spec). */
  it('somebody held at the door does not keep the clock on session 1', () => {
    const people = [person('lead', { partyType: 'INITIATOR' }), person('a'), person('b'), person('c', { notLetIn: true })];
    const session2 = (id: string) => ({ ...row(id, 'NOT_STARTED'), sessionNumber: 2 });
    /* Session 1 opened a month before session 2, as a monthly check-in's rows are written: the sessions are the schedule's (0ca10a54a). */
    const session1 = (id: string, status: string) => ({ ...row(id, status), availableFrom: new Date('2027-01-08T08:00:00Z') });
    /* Everybody who is in finished session 1 and session 2 has come for them; C, held at the door, has not answered session 1. */
    const rows = [session1('lead', 'COMPLETED'), session1('a', 'COMPLETED'), session1('b', 'COMPLETED'), session1('c', 'NOT_STARTED'), session2('lead'), session2('a'), session2('b')];
    const ground = { participants: people, checkIns: rows, scenario: 'SALES', timelineDays: 360, cadence: 'MONTHLY', runsUntilEnded: false };
    expect(theSessionAndItsCount({ sent: null, ...ground }, { now: NOW }).clock.says).toBe('Check-in 2 of 12.');
    /* Let in, C still does not hold the team back: session 2 has begun, so session 1 is over and C missed it (Hafsah, 22 November 2026,
       "Yes, move it on"; before, this read "Check-in 1 of 12." once C was let in). */
    const letIn = { ...ground, participants: people.map((p) => (p.id === 'c' ? { ...p, notLetIn: false } : p)) };
    expect(theSessionAndItsCount({ sent: null, ...letIn }, { now: NOW }).clock.says).toBe('Check-in 2 of 12.');
  });
});

/*
 * THE SERVER'S OTHER READERS OF THE SAME COUNT (Hafsah, 30 October 2026, first-experience round 3): Today's line, the board's
 * at-a-glance line, and The team today's row for somebody who has not joined. A sales lead read "1 of 3" on Today, "Today: 1 of 3
 * checked in" on the board, and Fatuma and James, who never joined, as "has not checked in yet".
 */
import { whatNeedsYou, type ListedCheckIn } from './what-needs-you';
import { theBoardAtAGlance } from '../board/the-board-at-a-glance';
import { whyThisRow, whatHappened, whatToAskFor } from '../board/where-each-person-is-against-their-number';

describe('the one count, as Today and the board say it', () => {
  const { count } = theSessionAndItsCount({ sent: null, participants: MARKED, checkIns: ROWS, ...GROUND }, { now: NOW });
  /* Changed 3 November (F1 part 2): the list and the board serve one shape, theCount, in place of `thisSession` beside `answeredBySession`. */
  const one = theCountOfASession(MARKED, ROWS, count.session, (GROUND as any).scenario ?? null, undefined, NOW);
  const theCount = theCountAsServed({ session: count.session, said: count }, {
    [count.session]: { sessionNumber: count.session, onTheCheckIn: one.counted, answered: one.counted.filter((id) => !one.notAnswered.includes(id)), notYet: count.waitingOn, notJoined: [], declined: [], notLetIn: [] },
  } as any, { onlyThese: null });

  it("Today's line is the count's own sentence, with who it waits on by name", () => {
    const listed = {
      id: 'g', label: 'the Weekly Sales Check-in', status: 'ACTIVE', organizationId: 'org', initiatorId: 'u-akua', cadence: 'WEEKLY', timelineDays: 84,
      participants: MARKED, checkIns: ROWS.map((r, i) => ({ ...r, id: `c${i}` })), theCount,
      glance: { progress: { roundsDone: 0, roundsPlanned: 12, answeredThisRound: count.answered, ofPeople: count.ofPeople, waitingOn: count.waitingOn } },
    } as unknown as ListedCheckIn;
    const t = whatNeedsYou([listed], { userId: 'u-akua', role: 'MEMBER', organizationId: 'org' }, [], NOW);
    expect(t.line).toBe(`In the Weekly Sales Check-in, ${count.says.charAt(0).toLowerCase()}${count.says.slice(1)} Adwoa and Kofi have not checked in yet.`);
  });

  it("the board's at-a-glance line is the same sentence", () => {
    expect(theBoardAtAGlance({ theCount, howItIsGoing: { glance: { progress: { answeredThisRound: 3, ofPeople: 5 } } } }, { readerCheckedInThisRound: true, readerIsTheLead: true }).lines.whoCheckedIn).toBe(count.says);
  });

  it('The team today says somebody who has not joined has not joined, never that they were invited or have not checked in, and asks nothing of them (D-113)', () => {
    const row: any = { participantId: 'yaw', who: 'Yaw', notJoinedYet: true, answeredThisRound: false, inTheWay: [], target: null, count: 0 };
    const reason = whyThisRow(row, 12);
    expect(reason).toBe('not joined');
    expect(whatHappened(row, reason, 12)).toBe('Yaw has not joined yet.');
    expect(whatToAskFor(row)).toBeNull();
  });
});

describe('somebody with no name is counted, never called "Someone", in every state (Mira\'s Today)', () => {
  const { whoSaid } = require('./this-sessions-count');
  const people = [
    { id: 'p1', userId: 'u1', nameGiven: 'Neema' },
    { id: 'p2', userId: 'u2' },
    { id: 'p3', userId: 'u3' },
  ];
  it('one nameless person who has not started', () => {
    expect(whoSaid([people[1]], [], ['p2'], new Set(), 'u-reader')).toEqual(['one person hasn’t started yet']);
  });
  it('a named person and two nameless people who have not started', () => {
    expect(whoSaid(people, [], ['p1', 'p2', 'p3'], new Set(), 'u-reader')).toEqual(['Neema and 2 other people haven’t started yet']);
  });
  it('a nameless person who did not check in before it closed', () => {
    expect(whoSaid([people[1]], [], ['p2'], new Set(['p2']), 'u-reader')).toEqual(['one person didn’t check in before it closed']);
  });
});

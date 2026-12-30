import { anEmailAsRead } from './an-email-as-it-is-read-for-specs';
import { theDirectMorningFor, asServedOnTheBoard } from './the-direct-morning';
import { theMorningByEmail } from './the-morning-by-email';
import { theNightRunsDatabase, theLeadsBoard, theLeadOf, N } from './the-night-run-bed';
import { theirDay, theirUsualTime, twoMissedDaysSaid, notInTodaySaid, mayBeNudged } from './who-answers-and-when';
import { theAccountOf } from '../account/the-account';

/**
 * WHO HAS ANSWERED, AS GRACE READS IT IN HER MORNING AND AT THE TOP OF HER BOARD (nudges that get answers, 20 October 2026), from the
 * second night run (gw_night_run2). Behind the direct morning's switch: off, nothing here is said to anybody.
 *
 *  - Past their usual time today: "Peter hasn't checked in today, and last checked in yesterday."
 *  - Two missed days in a row: "Joseph hasn't checked in for 2 days, on Tuesday 20 October and Wednesday 21 October, so call Joseph."
 *  - Checking in on time: "Kevin answered 6 of 6 check-ins, 6 of them on time, the last 6 in a row."
 */
const DROP = N.drop.ground.id;
const ZONE = 'Africa/Nairobi';
const JOSEPH = '2274e6af-8d37-4388-bd39-8a7aeb582d7b';
const KEVIN = '9f2e58a4-06d8-4a0a-bddc-03cd96df027c';
const PETER = 'dfda363d-d9f3-4f01-bcb0-ae9f8d722f6f';
const dated = (c: any) => ({ ...c, completedAt: c.completedAt ? new Date(c.completedAt) : null, availableFrom: c.availableFrom ? new Date(c.availableFrom) : null, createdAt: new Date(c.createdAt) });

/** The record as it would stand on Thursday 22 October had Joseph's sessions of Tuesday and Wednesday both been closed by the clock. */
function josephMissesTwoDays() {
  const rows = (N.drop.checkIns as any[]).map(dated);
  const seven = rows.find((c) => c.participantId === JOSEPH && c.sessionNumber === 7);
  Object.assign(seven, { status: 'COMPLETED', completedAt: new Date('2026-10-21T05:00:00Z'), closedReason: 'auto_closed' });
  rows.push({ ...seven, id: 'joseph-8', sessionNumber: 8, availableFrom: new Date('2026-10-21T05:00:00Z'), createdAt: new Date('2026-10-21T05:00:00Z'), completedAt: new Date('2026-10-22T05:00:00Z') });
  rows.push({ ...seven, id: 'joseph-9', sessionNumber: 9, status: 'NOT_STARTED', closedReason: null, availableFrom: new Date('2026-10-22T05:00:00Z'), createdAt: new Date('2026-10-22T05:00:00Z'), completedAt: null });
  return rows;
}
const morningAt = async (now: Date, opts: { directMorning?: boolean; rows?: any[] } = {}) => {
  const db = theNightRunsDatabase('drop', { directMorning: opts.directMorning ?? true });
  if (opts.rows) db.checkIn.findMany = jest.fn(async () => opts.rows);
  return theDirectMorningFor(db, { groundId: DROP, leadUserId: theLeadOf('drop').userId, board: theLeadsBoard('drop'), now });
};
const team = (m: any) => asServedOnTheBoard(m).parts.find((p) => p.key === 'team')?.lines ?? [];

describe('each person’s usual time, from their own answers', () => {
  const rows = (N.drop.checkIns as any[]).map(dated);
  it('Kevin answers at about two in the afternoon in Nairobi, so he is late today after about three', () => {
    expect(theirUsualTime(rows.filter((c) => c.participantId === KEVIN), ZONE, '2026-10-20')).toBe(14 * 60 + 4);
    const d = theirDay(KEVIN, rows, new Date('2026-10-20T12:30:00Z'), ZONE);
    expect(d.lateAfter).toEqual({ minutes: 15 * 60 + 4, from: 'their usual time' });
    expect(d.lateToday).toBe(true);
    expect(theirDay(KEVIN, rows, new Date('2026-10-20T11:30:00Z'), ZONE).lateToday).toBe(false);
  });
  it('with fewer than three answers of their own, three hours after the session opened is used, and it says so', () => {
    const one = [{ participantId: 'x', status: 'NOT_STARTED', availableFrom: new Date('2026-10-20T05:00:00Z'), createdAt: new Date('2026-10-20T05:00:00Z') }];
    expect(theirDay('x', one, new Date('2026-10-20T08:30:00Z'), ZONE).lateAfter).toEqual({ minutes: 11 * 60, from: 'the opening' });
    expect(theirDay('x', one, new Date('2026-10-20T08:30:00Z'), ZONE).lateToday).toBe(true);
    expect(theirDay('x', one, new Date('2026-10-20T07:30:00Z'), ZONE).lateToday).toBe(false);
  });
  /* The on-time count is the account's since 24 December (one-source plan, step 4, part 3): who-answers-and-when no longer counts it. */
  it('a session the clock closed is never counted as an answer, on time or otherwise', async () => {
    const d = theirDay(JOSEPH, rows, new Date('2026-10-20T06:00:00Z'), ZONE);
    expect(d.lastCheckedIn).toBe('2026-10-19');
    const a = await theAccountOf(theNightRunsDatabase('drop', { directMorning: true }), DROP, new Date('2026-10-20T06:00:00Z'));
    /* Not one he made: five made of the six that have opened, the newest still open. */
    expect(a.people.find((p) => p.participantId === JOSEPH)!.checkIns).toMatchObject({ due: 6, made: 5 });
  });
});

describe('Grace’s morning and the top of her board, with the switch on', () => {
  it('in the afternoon, past each person’s usual time, names who has not checked in today and the day they last did', async () => {
    const m = await morningAt(new Date('2026-10-20T12:30:00Z'));
    expect(team(m)).toEqual([
      "Peter hasn't checked in today, and last checked in yesterday.",
      "Kevin hasn't checked in today, and last checked in yesterday.",
      "Joseph hasn't checked in today, and last checked in yesterday.",
      "Mercy hasn't checked in today, and last checked in yesterday.",
    ]);
    expect(m!.mayBeNudged!.map((p) => p.firstName)).toEqual(['Peter', 'Kevin', 'Joseph', 'Mercy']);
  });

  it('in the morning, before anybody’s usual time, names nobody as late and credits who checks in on time', async () => {
    const m = await morningAt(new Date('2026-10-20T04:00:00Z'));
    const lines = team(m);
    expect(lines).toContain('Kevin answered 6 of 6 check-ins, 6 of them on time, the last 6 in a row.');
    expect(lines).toContain('Peter answered 6 of 6 check-ins, 6 of them on time, the last 6 in a row.');
    expect(lines).toContain('Mercy answered 6 of 6 check-ins, 6 of them on time, the last 6 in a row.');
    expect(lines.join(' ')).not.toMatch(/hasn't checked in today/);
    /* Joseph's sixth, opened the day he answered his fifth and closed by the clock with nothing in it, is not one of his to count. */
    expect(lines).toContain('Joseph answered 5 of 5 check-ins, 5 of them on time, the last 5 in a row.');
    expect(m!.mayBeNudged).toEqual([]);
  });

  it('after two missed days in a row, says so plainly with the days, and tells Grace to call', async () => {
    const m = await morningAt(new Date('2026-10-22T06:00:00Z'), { rows: josephMissesTwoDays() });
    expect(team(m)).toContain("Joseph hasn't checked in for 2 days, on Tuesday 20 October and Wednesday 21 October, so call Joseph.");
    /* In this record nobody else answered on those days either: Peter's daily session opened on Tuesday 20 October stayed open through
       Wednesday 21, and each of those days is now counted as missed too (final real-model check, item 5). */
    expect(team(m)).toContain("Peter hasn't checked in for 2 days, on Tuesday 20 October and Wednesday 21 October, so call Peter.");
    /* Changed 30 December 2026 (every email looks right): her email asks for both calls as one thing to do, with the day they last checked in. */
    const { lines } = anEmailAsRead(theMorningByEmail('Grace', [{ ...m!, lateFirst: null, parts: m!.parts.map((p) => ({ ...p, lines: p.lines.filter((l) => l.quiet) })) }], 'https://app.test/b'));
    const call = lines.find((l) => /^Call (?=.*\bJoseph\b)(?=.*\bPeter\b)/.test(l));
    expect(call).toBeDefined();
    expect(lines.indexOf(call!)).toBeGreaterThan(lines.indexOf('Do today'));
    expect(lines[lines.indexOf(call!) + 1]).toMatch(/^No check-in from (?:either|any of them) since \d{1,2} October\.$/);
    /* On this morning three more serious things come first, so the calls are only counted, and are not marked as told: the next morning may say them. */
    const whole = theMorningByEmail('Grace', [m!], 'https://app.test/b');
    const left = whole.notSaid.lines.map((x) => x.line.quiet?.name).filter(Boolean);
    expect(left).toEqual(expect.arrayContaining(['Joseph', 'Peter']));
    expect(m!.mayBeNudged!.map((p) => p.participantId)).toContain(JOSEPH);
  });

  it('never names Grace herself, and says no label about anybody', async () => {
    const all = [...team(await morningAt(new Date('2026-10-20T12:30:00Z'))), ...team(await morningAt(new Date('2026-10-22T06:00:00Z'), { rows: josephMissesTwoDays() }))].join(' ');
    expect(all).not.toMatch(/\bGrace\b/);
    expect(all).not.toMatch(/\b(?:unreliable|lazy|at risk|PIP|exit|poor|bad|late person|slacker)\b/i);
  });
});

describe('the sentences, one at a time', () => {
  const day = (over: any) => ({ participantId: 'p', dueToday: true, answeredToday: false, answeredOnTimeToday: false, lateAfter: null, lateToday: false, lastCheckedIn: '2026-10-19', missedDays: [], ...over });
  it('two missed days on a weekly check-in are said as the times it opened, not as days in a row', () => {
    expect(twoMissedDaysSaid('Peter', day({ missedDays: ['2026-10-12', '2026-10-19'] }), [1, 2, 3, 4, 5])).toBe("Peter hasn't checked in the last 2 times the check-in opened, on Monday 12 October and Monday 19 October, so call Peter.");
    expect(twoMissedDaysSaid('Peter', day({ missedDays: ['2026-10-16', '2026-10-19'] }), [1, 2, 3, 4, 5])).toBe("Peter hasn't checked in for 2 days, on Friday 16 October and Monday 19 October, so call Peter.");
    expect(twoMissedDaysSaid('Peter', day({ missedDays: ['2026-10-14', '2026-10-15', '2026-10-16'] }), null)).toBe("Peter hasn't checked in for 3 days, since Wednesday 14 October, so call Peter.");
    expect(twoMissedDaysSaid('Peter', day({ missedDays: ['2026-10-19'] }), null)).toBeNull();
  });
  it('not in today, and the credit', async () => {
    expect(notInTodaySaid('Peter', day({ lateToday: true, lastCheckedIn: '2026-10-16' }), '2026-10-20')).toBe("Peter hasn't checked in today, and last checked in on Friday 16 October.");
    expect(notInTodaySaid('Peter', day({ lateToday: true, lastCheckedIn: null }), '2026-10-20')).toBe("Peter hasn't checked in today, and has not checked in yet.");
    expect(notInTodaySaid('Peter', day({ lateToday: false }), '2026-10-20')).toBeNull();
    /* The credit is said from the account's count by the one renderer since 24 December (one-source plan, step 4, part 3), on the
       morning (theirCheckInsOnTimeSaid) and on the person's own report alike; it is read whole in the morning tests above. */
    const m = await morningAt(new Date('2026-10-20T04:00:00Z'));
    expect(team(m).filter((l) => /answered \d+ of \d+ check-ins/.test(l))).toEqual([
      'Peter answered 6 of 6 check-ins, 6 of them on time, the last 6 in a row.',
      'Kevin answered 6 of 6 check-ins, 6 of them on time, the last 6 in a row.',
      'Joseph answered 5 of 5 check-ins, 5 of them on time, the last 5 in a row.',
      'Mercy answered 6 of 6 check-ins, 6 of them on time, the last 6 in a row.',
    ]);
  });
  it('only somebody with a session open and unanswered, who is late or missed a day, may be nudged', () => {
    expect(mayBeNudged(day({ lateToday: true }))).toBe(true);
    expect(mayBeNudged(day({ missedDays: ['2026-10-19'] }))).toBe(true);
    expect(mayBeNudged(day({}))).toBe(false);
    expect(mayBeNudged(day({ lateToday: true, answeredToday: true }))).toBe(false);
    expect(mayBeNudged(day({ lateToday: true, dueToday: false }))).toBe(false);
  });
  it('Peter, from the record, is credited before his usual time and late after it', async () => {
    const rows = (N.drop.checkIns as any[]).map(dated);
    const a = await theAccountOf(theNightRunsDatabase('drop', { directMorning: true }), DROP, new Date('2026-10-20T06:00:00Z'));
    expect(a.people.find((p) => p.participantId === PETER)!.checkIns.onTimeInARow).toBe(6);
    expect(theirDay(PETER, rows, new Date('2026-10-20T13:00:00Z'), ZONE).lateToday).toBe(true);
  });
});

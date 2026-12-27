import { whoHasMissedCheckIns, whatTheLeadReads, TOLD_THE_LEAD } from './missed-check-ins';
import { theirDay, twoMissedDaysSaid } from '../engagement/who-answers-and-when';
import { withWhatTheySent, theWindowOf } from '../board/did-they-say-anything';
import { wasAQuietClose } from './an-answer-includes-a-refusal';
import { CLOSED_BY_THE_CLOCK } from '../../common/closed-by-the-clock';

/**
 * HALDEN QUARTER TEST, RUN 2, R47. On 30 November Ebele read "Zainab has missed 4 of the last 4 check-ins on "Federal Government liaison".
 * Speak to Zainab this week." and "Musa hasn't checked in the last 2 times the check-in opened ... so call Musa." Zainab had sent letters,
 * and Musa had sent his update between sessions, which pulled his next session open early and went on that one. Each session was counted
 * on its own: closed by the clock with no typed turn in it, so missed.
 *
 * Now a session is missed only when the person sent nothing at all to the check-in in its window (board/did-they-say-anything.ts).
 * Kunle, who sent nothing, is still named to the lead, in the same words.
 */
const NOW = new Date('2026-11-30T08:00:00Z');
const LABEL = 'Federal Government liaison';
const day = (n: number) => new Date(Date.UTC(2026, 9, 12 + 7 * (n - 1), 8));
const quiet = (who: string, n: number) => ({ id: `${who}-${n}`, sessionNumber: n, status: 'COMPLETED', isSetup: false, optional: false, closedReason: CLOSED_BY_THE_CLOCK, turns: [] as any[], availableFrom: day(n), createdAt: day(n), completedAt: new Date(day(n).getTime() + 86_400_000), missedReason: null });
const open = (who: string, n: number) => ({ ...quiet(who, n), status: 'NOT_STARTED', closedReason: null, completedAt: null });

/* Musa's update on Friday 20 November pulled session 7 open early (it was due Monday 23), and his words went on session 7. */
const MUSA_SENT = new Date('2026-11-20T10:00:05Z');
const musa7 = { ...open('musa', 7), status: 'IN_PROGRESS', availableFrom: new Date('2026-11-20T10:00:00Z'), turns: [{ id: 'mt', createdAt: MUSA_SENT }] };
/* Zainab's letters, one in each of the windows of sessions 3 to 6, two days after each opened. */
const ZAINAB_LETTERS = [3, 4, 5, 6].map((n) => new Date(day(n).getTime() + 2 * 86_400_000));

const person = (id: string, first: string, checkIns: any[]) => ({
  id, groundId: 'g-fgl', userId: `u-${id}`, partyType: 'PARTICIPANT', managingOnly: false, cameThroughTheLink: false, nameGiven: first, joinedAt: day(1),
  user: { firstName: first, lastName: null }, ground: { organizationId: 'org-halden', cadence: 'WEEKLY' }, checkIns,
});
const people = [
  person('zainab', 'Zainab', [1, 2, 3, 4, 5, 6].map((n): any => quiet('zainab', n)).concat(open('zainab', 7))),
  person('musa', 'Musa', [1, 2, 3, 4, 5, 6].map((n): any => quiet('musa', n)).concat(musa7)),
  person('kunle', 'Kunle', [1, 2, 3, 4, 5, 6].map((n): any => quiet('kunle', n)).concat(open('kunle', 7))),
  /* Somebody who answered, so the check-in had begun. */
  person('ada', 'Ada', [1, 2, 3, 4, 5, 6].map((n): any => ({ ...quiet('ada', n), closedReason: null, turns: [{ id: `at${n}`, createdAt: day(n) }] })).concat(open('ada', 7))),
];

const prismaWith = (o: { theRecordOfWhatTheySent: boolean }): any => ({
  groundParticipant: { findMany: jest.fn(async () => people) },
  leaveRequest: { findMany: jest.fn(async () => []) },
  user: { findMany: jest.fn(async (a: any) => people.map((p) => ({ id: p.userId, passwordHash: 'x', googleId: null, welcomeCardSeenAt: null })).filter((u) => a.where.id.in.includes(u.id))) },
  emailVerificationToken: { findMany: jest.fn(async () => []) },
  checkIn: { findMany: jest.fn(async () => []) },
  ...(o.theRecordOfWhatTheySent ? {
    conversationTurn: { findMany: jest.fn(async () => people.flatMap((p) => p.checkIns.flatMap((c: any) => (c.turns ?? []).map((t: any) => ({ createdAt: t.createdAt, checkIn: { participantId: p.id } }))))) },
    groundDocument: { findMany: jest.fn(async () => ZAINAB_LETTERS.map((createdAt) => ({ participantId: 'zainab', createdAt }))) },
    inboundForward: { findMany: jest.fn(async () => []) },
  } : {}),
});

const whatEbeleReads = async (prisma: any) =>
  (await whoHasMissedCheckIns(prisma, ['g-fgl'], NOW)).filter((f) => f.stand.stage >= TOLD_THE_LEAD).map((f) => whatTheLeadReads(f.name, f.stand, LABEL));

describe("Ebele's Today: who has missed check-ins on Federal Government liaison", () => {
  it('before, read session by session: Zainab and Musa were named although they had sent their updates', async () => {
    const lines = await whatEbeleReads(prismaWith({ theRecordOfWhatTheySent: false }));
    console.log(`BEFORE, EBELE READ:\n${lines.join('\n')}`);
    expect(lines.some((l) => l.startsWith('Zainab has missed 4 of the last 4 check-ins on "Federal Government liaison". Speak to Zainab this week.'))).toBe(true);
    /* Changed 18 December 2026 (D-12-R2-01, 5eae90174): his answer in session 7, still open, now counts as checking in even read session by
       session, so Musa is no longer named before the record of what was sent is read either. Zainab, whose letters only that record holds, still is. */
    expect(lines.some((l) => l.startsWith('Musa has missed'))).toBe(false);
  });

  it('now: Zainab (letters) and Musa (his update on the session it pulled open) are not named; Kunle, who sent nothing, is, in the same words', async () => {
    const lines = await whatEbeleReads(prismaWith({ theRecordOfWhatTheySent: true }));
    console.log(`NOW, EBELE READS:\n${lines.join('\n')}`);
    expect(lines.join('\n')).not.toMatch(/Zainab|Musa|Ada/);
    expect(lines).toHaveLength(1);
    expect(lines[0]).toMatch(/^Kunle has missed 4 of the last 4 check-ins on "Federal Government liaison"\. Speak to Kunle this week\./);
  });
});

describe('the board\'s "Your team today": "hasn\'t checked in the last N times the check-in opened"', () => {
  /* Everybody's sessions, as the board reads them (Ada's answers are when the check-in began). */
  const everybody = people.flatMap((p) => p.checkIns.map((c: any) => ({ ...c, participantId: p.id })));
  const rows = everybody.filter((c) => c.participantId === 'musa');
  const sent = rows.flatMap((c: any) => (c.turns ?? []).map((t: any) => t.createdAt));
  const others = everybody.filter((c) => c.participantId !== 'musa');

  it('before: Musa read as missing every session since the first', () => {
    const said = twoMissedDaysSaid('Musa', theirDay('musa', [...rows, ...others] as any, NOW, 'Africa/Lagos'), [1, 2, 3, 4, 5]);
    console.log(`BEFORE, THE BOARD SAID: ${said}`);
    /* Changed 18 December 2026 (D-12-R2-01, 5eae90174): his answer in session 7, still open, counts as checking in on every board row, so the
       board no longer says he has not checked in, even before what he sent between sessions is read. */
    expect(said).toBeNull();
  });

  it('now: his update between sessions answers session 6, so nothing is said about him', () => {
    const marked = withWhatTheySent(rows, sent, NOW);
    expect(marked.find((c) => c.sessionNumber === 6)!.sentInItsWindowAt).toEqual(MUSA_SENT);
    expect(twoMissedDaysSaid('Musa', theirDay('musa', [...marked, ...others] as any, NOW, 'Africa/Lagos'), [1, 2, 3, 4, 5])).toBeNull();
  });

  it('somebody who sent nothing is still said: Kunle', () => {
    const kunle = people.find((p) => p.id === 'kunle')!.checkIns.map((c: any) => ({ ...c, participantId: 'kunle' }));
    const said = twoMissedDaysSaid('Kunle', theirDay('kunle', [...withWhatTheySent(kunle, [], NOW), ...others] as any, NOW, 'Africa/Lagos'), [1, 2, 3, 4, 5]);
    console.log(`NOW, THE BOARD SAYS: ${said}`);
    expect(said).toMatch(/^Kunle hasn't checked in .*, so call Kunle\.$/);
  });
});

describe('the window, and the one reading of "quiet"', () => {
  it('runs from the opening until the next session opened or it closed, whichever was later', () => {
    const rows = people.find((p) => p.id === 'musa')!.checkIns;
    expect(theWindowOf(rows[5], rows)).toEqual({ from: day(6), to: new Date('2026-11-20T10:00:00Z') });
  });

  it('a file sent after the window, in the next session\'s own time, does not answer the session before', () => {
    const rows: any[] = [quiet('z', 1), open('z', 2)];
    expect(withWhatTheySent(rows, [new Date(day(2).getTime() + 3_600_000)], NOW)[0].sentInItsWindowAt).toBeUndefined();
  });

  it('a session marked with something sent is not a quiet close anywhere that reads it', () => {
    const [marked] = withWhatTheySent([quiet('z', 3), open('z', 4)], [ZAINAB_LETTERS[0]], NOW);
    expect(wasAQuietClose(marked)).toBe(false);
    expect(wasAQuietClose(quiet('z', 3))).toBe(true);
  });
});

describe('the session\'s one count marks what each person sent itself, for every caller (one-source audit, R4 leftovers)', () => {
  /* The board, the check-in page, the list, People and setup, Ask, What's new, the weekly letter and the quiet-people email hand their own rows to the count;
     only the round read from the database (theRoundOn) used to mark them, so a session Zainab answered only by a letter was answered there and missed on the board. */
  const { theSessionAndItsCount } = require('./this-sessions-count');
  const participants = people.map(({ checkIns: _c, ...p }) => p);
  const checkIns = people.flatMap((p) => p.checkIns.map((c: any) => ({ ...c, participantId: p.id })));
  const letters = new Map([['zainab', ZAINAB_LETTERS]]);
  const answeredIn = (sent: any, n: number) => theSessionAndItsCount({ participants, checkIns, sent, cadence: 'WEEKLY' }, { now: NOW }).bySession[n]?.answered ?? [];

  it('with what she sent read, her letter answers session 6 on every reader of the count', () => {
    expect(answeredIn(letters, 6)).toContain('zainab');
    expect(answeredIn(letters, 6)).not.toContain('kunle');
  });

  it('with nothing sent read, she is not answered: the mark comes from what was sent, never from the rows alone', () => {
    expect(answeredIn(null, 6)).not.toContain('zainab');
  });
});

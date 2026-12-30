import { answerAGuest, fromTheServedReport } from './a-guest-asks-only-about-their-own-check-in';

/**
 * SCREENS REQUEST 86: a guest who has already started a check-in is told it is open, not that it opens
 * later, even when the date it was first offered for has not come.
 */
const NOW = new Date('2026-09-30T09:00:00Z');
const LATER = new Date('2026-10-04T09:00:00Z');
const said = (r: any) => JSON.stringify(r);

describe('what a guest is told about their next check-in', () => {
  it('not started, with its date ahead: when it opens', () => {
    expect(said(answerAGuest('next', 'Sales team, Q3', { checkIns: [{ sessionNumber: 2, status: 'NOT_STARTED', availableFrom: LATER }] }, NOW)))
      .toContain('Your next check-in on Sales team, Q3 opens on');
  });

  it('started, with its date still ahead: that it is open and already started', () => {
    const r = said(answerAGuest('next', 'Sales team, Q3', { checkIns: [{ sessionNumber: 2, status: 'IN_PROGRESS', availableFrom: LATER }] }, NOW));
    expect(r).toContain('Your check-in on Sales team, Q3 is open now, and you have already started it. You can carry on from the check-in page.');
    expect(r).not.toContain('opens on');
  });

  /*
   * Night quality run 2: Jared read "You have finished four check-ins." with two answered, because two
   * of his four were closed by the clock with nothing said. Ask Groundwork counts the same way.
   */
  it('nothing waiting: counts only the check-ins they answered, not those the clock closed with nothing said', () => {
    const done = (n: number) => ({ sessionNumber: n, status: 'COMPLETED', availableFrom: LATER, closedReason: null, personTurns: 1 });
    const quiet = (n: number) => ({ sessionNumber: n, status: 'COMPLETED', availableFrom: LATER, closedReason: 'auto_closed', personTurns: 0 });
    const r = said(answerAGuest('next', 'Field sales', { checkIns: [done(1), quiet(2), done(3), quiet(4)] }, NOW));
    expect(r).toContain('There is no check-in waiting for you on Field sales now. You have finished 2 check-ins on it so far.');
    expect(r).not.toContain('finished 4');
  });
});


/*
 * Retest 31, D-01-R31-01: Faith Achola, a guest, asked "Is Kevin waiting on me for anything at the moment?" and read that nobody waited on
 * her, while her Today showed her open promise to email Kevin the written quote. What is on her is read as Today reads it.
 */
describe('a guest asks who is waiting on her', () => {
  const report = { withheld: null, opening: 'The move is planned.', centralQuestion: null, agreements: [], mine: [], waiting: [] };
  it('is told her own open promise, as her Today says it', () => {
    const quote = 'I will email Kevin the written quote on Monday. You said you would do this in S1-01 Office move. It is still open.';
    const r = answerAGuest('stuck', 'S1-01 Office move', { report, onThem: [quote] }, NOW);
    const text = (r.blocks[0] as any).body as string;
    console.log(`WHAT FAITH READS\n${text}`);
    expect(text).toBe(`This is what is waiting in S1-01 Office move, for you or on you.\n${quote}`);
  });
  it('with nothing on her and nothing she waits for, she is told so', () => {
    expect((answerAGuest('stuck', 'S1-01 Office move', { report, onThem: [] }, NOW).blocks[0] as any).body)
      .toBe('In S1-01 Office move, you have not said you are waiting on anybody, and nobody has said they are waiting on you.');
  });
  it('what is on her is never read from the served report, which is a copy', () => {
    expect(fromTheServedReport({ overTime: { dependencies: [{ fromParticipantId: 'p-kevin', onParticipantId: 'p-faith', say: 'Kevin waits on Faith for the quote.' }, { fromParticipantId: 'p-faith', onParticipantId: 'p-kevin', say: 'Faith waits on Kevin for the floor plan.' }] } }, 'p-faith').waiting)
      .toEqual(['Faith waits on Kevin for the floor plan.']);
  });
});

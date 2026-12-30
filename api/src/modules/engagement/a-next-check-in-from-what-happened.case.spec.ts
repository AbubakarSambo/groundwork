/* Changed 22 November 2026 (release test): "handoffs" in what a lead reads is work jargon, so the mails say "people are still waiting on two things" and the like; the expectations below follow the new words. */
import { anEmailAsRead } from './an-email-as-it-is-read-for-specs';
import { theNextCheckInFor, theSuggestionSaid } from './the-next-check-in-from-what-happened';
import { theFollowUpWords } from './the-report-follow-up';

/**
 * JOURNEY 12: THE NEXT CHECK-IN, FROM WHAT HAPPENED (decision 109; spec section 36), AS WAIRIMU READS IT.
 *
 * Three weeks after "Sales team, Q4"'s report, the record is different each time, and so is the one check-in she is pointed to, with why. A "why now" is
 * said only where the record gives one. Never a list, never a generic pitch, and only a situation Groundwork already has.
 */
const said = (r: any) => theSuggestionSaid(theNextCheckInFor(r));

describe('what Wairimu is pointed to', () => {
  it('handoffs waiting and nothing moved a while after the report: the check-in for work that has gone off track, with a real why now', () => {
    expect(said({ scenario: 'REALIGN_TEAM', done: 0, cleared: 0, waiting: 3, open: 2, daysSinceTheReport: 9 })).toBe(
      'I suggest a check-in for work that has gone off track, because people are still waiting on three things and nothing has been marked done or cleared since the report. It is worth doing now because nine days have passed since the report went out and nothing has moved in that time.',
    );
  });
  it('with no real why now, none is made up', () => {
    const s = said({ scenario: 'REALIGN_TEAM', done: 0, cleared: 0, waiting: 3, open: 2, daysSinceTheReport: 3 });
    expect(s).toBe('I suggest a check-in for work that has gone off track, because people are still waiting on three things and nothing has been marked done or cleared since the report.');
    expect(s).not.toMatch(/worth doing now/);
  });
  it('things moved and nothing waits: a regular read on live work, and no invented urgency', () => {
    expect(said({ scenario: 'REALIGN_TEAM', done: 2, cleared: 1, waiting: 0, open: 1 })).toBe(
      'I suggest a check-in for a regular read on live work, because three things have moved since the report and nobody is waiting on anything.',
    );
  });
  it('mixed or nothing in the record: the same check-in again, never an invented other', () => {
    expect(theNextCheckInFor({ scenario: 'REALIGN_TEAM', done: 1, cleared: 0, waiting: 1, open: 0 }).kind).toBe('the same again');
    expect(said({ scenario: 'REALIGN_TEAM', done: 0, cleared: 0, waiting: 0, open: 0 })).toBe(
      'I suggest running the same check-in again, because nothing has been marked done or cleared since the report.',
    );
  });
  it('never points to the situation she already ran, and always one recommendation', () => {
    expect(theNextCheckInFor({ scenario: 'DRIFT', done: 0, cleared: 0, waiting: 3, open: 0 }).kind).toBe('the same again');
    expect(theNextCheckInFor({ scenario: 'PULSE_CHECK', done: 2, cleared: 0, waiting: 0, open: 0 }).kind).toBe('the same again');
  });
  it('is the last line of the follow-up message, and the subject stays short', () => {
    const w = anEmailAsRead(theFollowUpWords('Sales team, Q4', { scenario: 'REALIGN_TEAM', done: 0, cleared: 0, waiting: 3, open: 0 }, 'https://app.test/b'));
    /* The last words before the button, under their own heading. */
    expect(w.lines[w.lines.length - 3]).toBe('What to do next');
    expect(w.lines[w.lines.length - 2]).toContain('I suggest a check-in for work that has gone off track, because');
    for (const c of [{ done: 2, cleared: 1, waiting: 3, open: 4 }, { done: 0, cleared: 0, waiting: 2, open: 0 }, { done: 3, cleared: 0, waiting: 0, open: 0 }, { done: 0, cleared: 0, waiting: 0, open: 0 }]) {
      expect(theFollowUpWords('A very long name for a check-in about the sales pipeline in East Africa', c, 'https://app.test/b').subject.length).toBeLessThanOrEqual(110);
    }
  });
  it('and judges nobody', () => {
    for (const r of [{ done: 0, cleared: 0, waiting: 3, open: 2 }, { done: 3, cleared: 0, waiting: 0, open: 0 }]) expect(said(r)).not.toMatch(/ahead|behind|strong|weak|best|worst|lazy|failed/i);
  });
});

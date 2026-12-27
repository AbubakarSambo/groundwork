import { whenTheBoardLastChanged } from './when-the-board-last-changed';

/**
 * R7-9: "LAST UPDATED" IS NEVER OLDER THAN A LINE UNDER IT (known-issues ledger, round 7).
 *
 * Lerato's session 1 finished on 4 November. On 9 November she said the Kisumu count was done, in the same session opened again, and
 * that line was on the board under "Last updated on Wednesday 4 November". The board's time is the newest thing it is built from,
 * and a line of the record is one of those things, dated by the message its words are in.
 */
describe('when the board last changed', () => {
  it('a line said in a session opened again moves it to that line', () => {
    expect(whenTheBoardLastChanged({
      checkIns: [{ completedAt: '2026-11-04T19:00:00.000Z' }],
      lines: [{ createdAt: '2026-11-09T08:12:00.000Z' }],
    })).toBe('2026-11-09T08:12:00.000Z');
  });
  it('and an older line moves nothing', () => {
    expect(whenTheBoardLastChanged({
      checkIns: [{ completedAt: '2026-11-04T19:00:00.000Z' }],
      lines: [{ createdAt: '2026-11-04T07:40:00.000Z' }],
    })).toBe('2026-11-04T19:00:00.000Z');
  });
  /* S3-12 (retest 19, D-12-R19-04): the board read 15:55:37Z, then 14:58:29Z after the report was shared and written again at the share. */
  it('never goes back when the report is shared', () => {
    const before = whenTheBoardLastChanged({
      checkIns: [{ completedAt: '2027-01-18T15:20:00.000Z' }],
      report: { createdAt: '2027-01-18T14:58:29.000Z', updatedAt: '2027-01-18T15:55:37.000Z', releasedAt: null },
    });
    const after = whenTheBoardLastChanged({
      checkIns: [{ completedAt: '2027-01-18T15:20:00.000Z' }],
      report: { createdAt: '2027-01-18T14:58:29.000Z', updatedAt: '2027-01-18T16:40:00.000Z', releasedAt: '2027-01-18T16:39:58.000Z' },
    });
    expect(before).toBe('2027-01-18T15:55:37.000Z');
    expect(after).toBe('2027-01-18T16:39:58.000Z');
  });
});

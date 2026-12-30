/**
 * WHAT IN A REPORT'S ROWS NEEDS SOMEBODY (change 3). Made-up rows of a refunds register and a liaison table, over several weeks. Each rule is
 * checked against the brief's acceptance cases: an approved row still unpaid weeks later, a row coloured as done whose words say queried,
 * an approval waited on, and a wait past the overdue point in working days. Days are counted by code.
 */
import { theFlags, theThresholds, workingDaysBetween, PLACEHOLDER_THRESHOLDS } from './the-row-rules';

const row = (over: Record<string, any>) => ({ rowKey: 'ref:app-1', item: 'Refund application APP-1', owner: 'Bola Ade', status: null, note: null, fill: null, fileName: 'Refunds.xlsx', tableName: 'sheet 2026', row: 3, receivedAt: '2026-10-01T09:00:00Z', ...over });
const NOW = new Date('2026-10-29T09:00:00Z');
const T = PLACEHOLDER_THRESHOLDS;

describe('approved, not paid', () => {
  it('counts the days from the first report that said approved, and needs her past the threshold (approved in week 1, unpaid in week 4)', () => {
    const flags = theFlags([
      row({ status: 'Pending', receivedAt: '2026-09-24T09:00:00Z' }),
      row({ status: 'Approved', receivedAt: '2026-10-01T09:00:00Z' }),
      row({ status: 'Approved, awaiting payment', receivedAt: '2026-10-22T09:00:00Z', row: 4, fileName: 'Refunds week 4.xlsx' }),
    ], { now: NOW, thresholds: T });
    expect(flags).toEqual([expect.objectContaining({ kind: 'approved, not paid', days: 28, due: true, where: 'Refunds week 4.xlsx, sheet 2026, row 4', owner: 'Bola Ade' })]);
    expect(flags[0].since.toISOString()).toBe('2026-10-01T09:00:00.000Z');
  });

  it('is one to watch under the threshold, and gone once a report says it was paid', () => {
    expect(theFlags([row({ status: 'Approved', receivedAt: '2026-10-22T09:00:00Z' })], { now: NOW, thresholds: T })[0]).toMatchObject({ days: 7, due: false });
    expect(theFlags([row({ status: 'Approved' }), row({ status: 'Approved and paid', receivedAt: '2026-10-20T09:00:00Z' })], { now: NOW, thresholds: T })).toEqual([]);
    expect(theFlags([row({ status: 'Not approved' })], { now: NOW, thresholds: T }).filter((f) => f.kind === 'approved, not paid')).toEqual([]);
  });
});

describe('awaiting approval, and overdue', () => {
  it('ages a wait on the Minister\'s approval from when it began', () => {
    const flags = theFlags([row({ status: 'Awaiting the Minister\'s approval', receivedAt: '2026-10-08T09:00:00Z' })], { now: NOW, thresholds: T });
    expect(flags).toEqual([expect.objectContaining({ kind: 'awaiting approval', days: 21, due: true })]);
  });

  it('calls a wait overdue past the office\'s working days, and not before', () => {
    const waiting = (at: string) => row({ rowKey: 'item:waiver', item: 'Waiver request', fileName: 'Liaison.docx', tableName: 'Table 1', status: 'No response yet', receivedAt: at });
    expect(theFlags([waiting('2026-10-14T09:00:00Z')], { now: NOW, thresholds: T })).toEqual([expect.objectContaining({ kind: 'overdue', days: 11 })]);
    expect(theFlags([waiting('2026-10-20T09:00:00Z')], { now: NOW, thresholds: T })).toEqual([]);
    expect(workingDaysBetween(new Date('2026-10-23T00:00:00Z'), new Date('2026-10-26T00:00:00Z'))).toBe(1);
  });
});

describe('colour and words', () => {
  it('flags a row coloured as the table colours done rows when its words say it was queried, citing the row', () => {
    const rows = [
      row({ rowKey: 'ref:1', status: 'Paid', fill: 'green', row: 3 }),
      row({ rowKey: 'ref:2', status: 'Paid', fill: 'green', row: 4 }),
      row({ rowKey: 'ref:3', status: 'Queried by the agency', fill: 'green', row: 5 }),
      row({ rowKey: 'ref:4', status: 'Pending', fill: 'yellow', row: 6 }),
      row({ rowKey: 'ref:5', status: 'Pending', fill: 'yellow', row: 7 }),
    ];
    const flags = theFlags(rows, { now: NOW, thresholds: T }).filter((f) => f.kind === 'colour and words');
    expect(flags).toEqual([expect.objectContaining({ rowKey: 'ref:3', where: 'Refunds.xlsx, sheet 2026, row 5' })]);
    expect(flags[0].says).toBe('Its colour, green, is the colour this table gives rows that are done, but its words say "Queried by the agency".');
  });

  it('assumes nothing about a colour the table does not use consistently', () => {
    const rows = [row({ rowKey: 'ref:1', status: 'Paid', fill: 'yellow' }), row({ rowKey: 'ref:2', status: 'Pending', fill: 'yellow' })];
    expect(theFlags(rows, { now: NOW, thresholds: T }).filter((f) => f.kind === 'colour and words')).toEqual([]);
  });
});

describe('the thresholds are the office\'s own, in one place', () => {
  it('uses what she set, and the placeholders for anything she has not', () => {
    expect(theThresholds(undefined)).toEqual({ approvalDays: 14, overdueWorkingDays: 10 });
    expect(theThresholds({ thresholds: { approvalDays: 21 } })).toEqual({ approvalDays: 21, overdueWorkingDays: 10 });
    expect(theThresholds({ thresholds: { approvalDays: 'soon' } }).approvalDays).toBe(14);
  });
});

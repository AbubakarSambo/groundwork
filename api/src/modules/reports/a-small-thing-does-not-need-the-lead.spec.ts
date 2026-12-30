import { REPORT_SCHEMA } from './reports.service';
import { NEW_STARTING_REPORT_SCHEMA, RECOGNITION_REPORT_SCHEMA, DRIFT_REPORT_SCHEMA } from '../conversation/prompt-library';
import { boardAs, A_RELEASED_REPORT, AMINA } from '../board/the-switchboards-sections-harness';
import { whatTheBoardAsksOfTheLead } from '../grounds/what-the-board-asks-of-the-lead';
import { withWhatTheBoardsSay } from '../engagement/the-summary-reads-the-board';
import { theBoardAtAGlance } from '../board/the-board-at-a-glance';
import type { WhatIsOutstanding } from '../engagement/the-leads-daily-nudge';

/**
 * A SMALL THING THE PERSON HANDLING IT CAN SETTLE DOES NOT NEED THE LEAD (Msingi Foods round 6, cause C, issue R5-16, trap A8).
 *
 * Baraka's Today, "What needs you, 10 things", listed "Nakuru's receiving screen lags during busy mornings, with no fix reported.": every
 * still-open line the report's model wrote became a "needs you" line. The fix then was a field on each line saying whether the lead was
 * needed.
 *
 * Changed 24 December 2026 (the 21 December demo run, E): the report's model no longer writes a still-open list at all. Fatima read "nobody
 * has named the other two National Assembly bills" while her board held all three. What is still open is the account's, on its own items
 * and waits, so a still-open line a report stored before this is read by nobody: not the board, not Today, not the morning summary, not
 * the glance. Read as Amina, who runs the check-in, from a stored report that still holds two such lines.
 */
const SCREEN = { says: "Nakuru's receiving screen lags during busy mornings, with no fix reported.", settledBy: "Kito Dube should confirm who fixes Nakuru's receiving screen.", needsTheLead: false };
const SCANNERS = { says: 'Nobody has said whether the Mombasa scanners clear the port before the 4 December cutover.', settledBy: 'Ask Lerato when the Mombasa scanners clear the port.', needsTheLead: true };

const aminasBoard = () => boardAs({ report: { ...A_RELEASED_REPORT, stillOpen: [SCREEN, SCANNERS] } } as any, ...AMINA);
const check = { id: 'g-1', organizationId: 'org-1', label: 'The team, Q3' };
const NEITHER = /receiving screen|Mombasa scanners/;

describe('the writer is not asked for a still-open list', () => {
  it('no report schema the writer uses has one', () => {
    for (const schema of [REPORT_SCHEMA, NEW_STARTING_REPORT_SCHEMA, RECOGNITION_REPORT_SCHEMA, DRIFT_REPORT_SCHEMA] as any[]) {
      expect(schema.input_schema.properties.stillOpen).toBeUndefined();
    }
  });
});

describe('a still-open line a report stored before reaches nobody', () => {
  it("Amina's board serves neither line, as still open or as a decision", async () => {
    const board = await aminasBoard();
    /* Changed with H: the board's stillOpen is served again, from the account (nothing open here), never from the stored lines. */
    expect(board.stillOpen ?? []).toEqual([]);
    expect((board.decisions as any[]).filter((d) => d.source === 'still open')).toEqual([]);
    expect(JSON.stringify(board)).not.toMatch(NEITHER);
  });

  it("the board's glance and Today say neither", async () => {
    const board = await aminasBoard();
    const glance = theBoardAtAGlance(board, { readerCheckedInThisRound: null, readerIsTheLead: true });
    const today = whatTheBoardAsksOfTheLead(board, check);
    console.log(`AMINA READS ON TODAY: ${today.map((n) => `${n.title} ${n.detail ?? ''}`).join(' | ') || '(nothing)'}`);
    expect(`${glance.needsTheLead ?? ''}`).not.toMatch(NEITHER);
    expect(today.map((n) => `${n.title} ${n.detail ?? ''}`).join('\n')).not.toMatch(NEITHER);
  });

  it('the morning summary, which reads her board, says neither', async () => {
    const empty: WhatIsOutstanding = { needsYou: [], overdueOnYourTeam: [], risks: [] };
    const all = withWhatTheBoardsSay(empty, [{ label: 'The team, Q3', groundId: 'g-1', board: await aminasBoard() }]);
    expect(all.needsYou.map((t) => t.text).join('\n')).not.toMatch(NEITHER);
  });
});

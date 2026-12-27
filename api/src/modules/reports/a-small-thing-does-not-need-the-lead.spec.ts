import { whatIsADifferenceAndWhatIsStillOpen, theLeadIsNeeded } from './a-difference-is-two-people-disagreeing';
import { whatTheReportKeepsStillOpen } from './what-today-reads-from-the-record';
import { REPORT_SCHEMA } from './reports.service';
import { NEW_STARTING_REPORT_SCHEMA, RECOGNITION_REPORT_SCHEMA, DRIFT_REPORT_SCHEMA } from '../conversation/prompt-library';
import { boardAs, A_RELEASED_REPORT, PEOPLE, AMINA } from '../board/the-switchboards-sections-harness';
import { whatTheBoardAsksOfTheLead } from '../grounds/what-the-board-asks-of-the-lead';
import { withWhatTheBoardsSay } from '../engagement/the-summary-reads-the-board';
import { theBoardAtAGlance } from '../board/the-board-at-a-glance';
import type { WhatIsOutstanding } from '../engagement/the-leads-daily-nudge';

/**
 * A SMALL THING THE PERSON HANDLING IT CAN SETTLE DOES NOT NEED THE LEAD (Msingi Foods round 6, cause C, issue R5-16, trap A8).
 *
 * Baraka's Today, "What needs you, 10 things", listed "Nakuru's receiving screen lags during busy mornings, with no fix reported." with
 * "Kito Dube should confirm who fixes Nakuru's receiving screen." under it, and his weekly letter told him to get Kito to confirm who
 * checks the screen. The depot's supervisor was handling it. Every still-open line on the report became a "needs you" line, because
 * nothing asked whether the lead was needed. The report's writer now says so for each one (`needsTheLead`), the board keeps every
 * line as still open, and only the ones that need the lead are decisions, so Today, the morning summary, the glance and the weekly letter
 * carry only those.
 *
 * Read as Amina, who runs the check-in, from a stored report holding both lines.
 */
const SCREEN = {
  says: "Nakuru's receiving screen lags during busy mornings, with no fix reported.",
  settledBy: "Kito Dube should confirm who fixes Nakuru's receiving screen.",
  needsTheLead: false,
};
const SCANNERS = {
  says: 'Nobody has said whether the Mombasa scanners clear the port before the 4 December cutover.',
  settledBy: 'Ask Lerato when the Mombasa scanners clear the port.',
  needsTheLead: true,
};
const STORED = whatIsADifferenceAndWhatIsStillOpen([], [SCREEN, SCANNERS]).stillOpen;

const aminasBoard = () => boardAs({ report: { ...A_RELEASED_REPORT, stillOpen: STORED } } as any, ...AMINA);
const check = { id: 'g-1', organizationId: 'org-1', label: 'The team, Q3' };

describe('the writer is asked whether the lead is needed', () => {
  it('every report schema the writer uses has the field, and the model must fill it', () => {
    for (const schema of [REPORT_SCHEMA, NEW_STARTING_REPORT_SCHEMA, RECOGNITION_REPORT_SCHEMA, DRIFT_REPORT_SCHEMA] as any[]) {
      const items = schema.input_schema.properties.stillOpen.items;
      expect(items.properties.needsTheLead.type).toBe('boolean');
      expect(items.required).toEqual(expect.arrayContaining(['says', 'needsTheLead']));
    }
  });

  it('the report keeps what the writer said for each line', () => {
    expect(STORED).toEqual([SCREEN, SCANNERS]);
  });

  it('a report stored before the field reads as before: the lead is needed', () => {
    expect(theLeadIsNeeded({ says: 'Something old.' })).toBe(true);
    expect(whatIsADifferenceAndWhatIsStillOpen([], [{ says: 'Something old.' }]).stillOpen).toEqual([{ says: 'Something old.' }]);
  });
});

describe("the board keeps both lines, and only one needs Amina", () => {
  it('the screen line is still open on the board; only the scanners line is a decision', async () => {
    const board = await aminasBoard();
    expect(board.stillOpen).toEqual([{
      question: "Nakuru's receiving screen lags during busy mornings, with no fix reported.",
      why: "Kito Dube should confirm who fixes Nakuru's receiving screen.",
    }]);
    const open = (board.decisions as any[]).filter((d) => d.source === 'still open');
    expect(open.map((d) => `${d.question} ${d.why}`)).toEqual([
      'Nobody has said whether the Mombasa scanners clear the port before the 4 December cutover. Ask Lerato when the Mombasa scanners clear the port.',
    ]);
    expect(JSON.stringify(board.decisions)).not.toMatch(/receiving screen|needsTheLead/);
  });

  it('a still-open line whose writer named nobody to settle it says what is missing, not that nobody disagreed (round 7 re-review, item 3)', async () => {
    const quiet = { says: 'The Eldoret delivery van has a cracked mirror.', needsTheLead: false };
    const asked = { says: 'Nobody has taken on the target of four depots yet.', needsTheLead: true };
    const board = await boardAs({ report: { ...A_RELEASED_REPORT, stillOpen: whatIsADifferenceAndWhatIsStillOpen([], [quiet, asked]).stillOpen } } as any, ...AMINA);
    expect(board.stillOpen).toEqual([{ question: 'The Eldoret delivery van has a cracked mirror.', why: 'Nobody has said who is handling this.' }]);
    /* A decision for the lead keeps its own sentence. */
    expect((board.decisions as any[]).filter((d) => d.source === 'still open').map((d) => d.why)).toEqual(['Nobody has disagreed about this. It is still open.']);
  });

  it("the board's count of what needs her is Today's count", async () => {
    const board = await aminasBoard();
    const glance = theBoardAtAGlance(board, { readerCheckedInThisRound: null, readerIsTheLead: true });
    const today = whatTheBoardAsksOfTheLead(board, check);
    expect(glance.needsTheLead).not.toMatch(/receiving screen/);
    expect(glance.needsTheLead).toMatch(new RegExp(`^${today.length === 1 ? '1 thing' : `${today.length} things`}: `));
  });
});

describe("Amina's Today, her morning summary and her weekly letter carry only what needs her", () => {
  it('Today, which reads her board', async () => {
    const today = whatTheBoardAsksOfTheLead(await aminasBoard(), check);
    const said = today.map((n) => `${n.title} ${n.detail ?? ''}`).join('\n');
    expect(said).toContain('Nobody has said whether the Mombasa scanners clear the port before the 4 December cutover. Ask Lerato when the Mombasa scanners clear the port.');
    expect(said).not.toMatch(/receiving screen/);
  });

  it('the morning summary, which reads her board', async () => {
    const empty: WhatIsOutstanding = { needsYou: [], overdueOnYourTeam: [], risks: [] };
    const all = withWhatTheBoardsSay(empty, [{ label: 'The team, Q3', groundId: 'g-1', board: await aminasBoard() }]);
    const said = all.needsYou.map((t) => t.text).join('\n');
    expect(said).toContain('Mombasa scanners');
    expect(said).not.toMatch(/receiving screen/);
  });

  it('the weekly letter and the report\'s list for the lead, which read the stored report', async () => {
    const prisma = { report: { findUnique: jest.fn(async () => ({ stillOpen: STORED })) } };
    const out = await whatTheReportKeepsStillOpen(prisma, 'g-1', PEOPLE, PEOPLE[0]);
    expect(out).toEqual([{
      id: 'still-open-1',
      decide: 'Ask Lerato when the Mombasa scanners clear the port.',
      why: 'Nobody has said whether the Mombasa scanners clear the port before the 4 December cutover.',
    }]);
  });

  it('an older report without the field still puts both in front of her', async () => {
    const old = STORED.map(({ needsTheLead, ...o }) => o);
    const prisma = { report: { findUnique: jest.fn(async () => ({ stillOpen: old })) } };
    expect((await whatTheReportKeepsStillOpen(prisma, 'g-1', PEOPLE, PEOPLE[0])).length).toBe(2);
    const today = whatTheBoardAsksOfTheLead(await boardAs({ report: { ...A_RELEASED_REPORT, stillOpen: old } } as any, ...AMINA), check);
    expect(today.map((n) => n.title).join('\n')).toMatch(/receiving screen/);
  });
});

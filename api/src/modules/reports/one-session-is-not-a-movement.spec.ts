import { theLatestRoundWithAnAccount } from '../grounds/this-sessions-count';
import { readFileSync } from 'fs';
import { join } from 'path';
import { canShowMovement } from '../grounds/an-objective-belongs-to-a-person';

/**
 * THE GATE THAT KEEPS THE REPORT FROM INVENTING AN ARC.
 *
 * `GroundBaselineEntry` now has a writer and a panel. The last step is the report, and it is the step
 * where getting it wrong does real damage: "here is where this started, here is where it is now" is
 * the most persuasive sentence a report can make, and off a single session it is not true. One
 * session is a POSITION. The distance between two descriptions is a movement.
 *
 * So the report reads the starting point through `canShowMovement` rather than printing it whenever
 * it exists, and the render has no rule of its own - an early report simply has no field to draw.
 */
const SERVICE = readFileSync(join(__dirname, 'reports.service.ts'), 'utf8');
const CODE = SERVICE.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
/* Request 99: the old report body is gone. The section lives in WhatToProbeThemOn, fed by the
   session report page. */
const strip = (t: string) => t.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
/* SessionReportPage.tsx went with the Batch S screens (20 November 2026). WhatToProbeThemOn's one caller now is the board (BoardPage.tsx),
   which passes it the read on each person and no starting point: see the note on the last test. */
const CALLER = strip(readFileSync(join(__dirname, '../../../../client/src/pages/board/BoardPage.tsx'), 'utf8'));
const PAGE = readFileSync(join(__dirname, '../../../../client/src/components/gw/WhatToProbeThemOn.tsx'), 'utf8')
  .replace(/\/\*[\s\S]*?\*\//g, '')
  .replace(/^\s*\/\/.*$/gm, '');

describe('the rule itself', () => {
  const start = { text: 'Her access to the finance system is not set up', capturedAtSession: 1 };

  it('one completed session is a position, not a movement', () => {
    expect(canShowMovement(start, 1)).toBe(false);
  });

  it('a second session is what makes the comparison honest', () => {
    expect(canShowMovement(start, 2)).toBe(true);
  });

  it('and with nothing recorded there is nothing to move from', () => {
    expect(canShowMovement(null, 5)).toBe(false);
  });
});

describe('the report asks before it answers', () => {
  it('the starting point is only attached behind the gate', () => {
    expect(CODE).toMatch(/if \(\s*canShowMovement\(/);
    expect(CODE).toMatch(/out\.whereThisStarted = startedRows\.map/);
  });

  it('and the gate is fed the real session count, not the row count', () => {
    /**
     * The count that matters is COMPLETED sessions. An abandoned second check-in is not a second
     * description of anything, and counting it would let a half-finished session unlock the arc.
     */
    /* The count now comes from the one owner of rounds: the latest round somebody gave an account in. */
    expect(CODE).toMatch(/theLatestRoundWithAnAccount\(sessionsDone\)/);
    /* A second check-in opened and not finished does not count; a finished one does. */
    const rounds = (second: string[]) => ({ bySession: { 1: { sessionNumber: 1, answered: ['p1'], declined: [] }, 2: { sessionNumber: 2, answered: second, declined: [] } } }) as any;
    expect(theLatestRoundWithAnAccount(rounds([]))).toBe(1);
    expect(theLatestRoundWithAnAccount(rounds(['p1']))).toBe(2);
  });

  it('the page renders what it is given and decides nothing', () => {
    /**
     * Asserted as an absence as well as a presence. If the render ever grew its own condition, the
     * server's refusal could be worked around in the client, which is the failure this pins.
     */
    expect(PAGE).toMatch(/startedAt && startedAt\.length > 0 &&/);
    /* Not drawn anywhere since Batch S: the board's caller passes no startedAt, and no endpoint the board reads serves whereThisStarted.
       Reported for a decision rather than rewired here; if it is wired again it must come in as the server sent it, ungated by the page. */
    expect(CALLER).toMatch(/<WhatToProbeThemOn reads=\{b\.coaching\.eachPerson\} \/>/);
    expect(PAGE).not.toMatch(/canShowMovement/);
    expect(CALLER).not.toMatch(/canShowMovement/);
  });
});

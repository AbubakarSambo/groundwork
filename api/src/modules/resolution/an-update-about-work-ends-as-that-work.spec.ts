import { GroundScenario } from '@prisma/client';
import { theEndingsAreOf, endStatesFor, isValidEndState, theEndingSaid } from './end-states';
import { whereThisIsHeading } from '../board/where-this-is-heading';

/**
 * A BOARD TAKES ITS OUTCOMES FROM ITS KIND (board fit, day 02 retest 8). Durban gate, Richards Bay and Port Elizabeth were set up as
 * updates and read as distribution operations: their boards showed the distribution sections with "The update keeps running." and
 * "People stopped answering." under "Where this is heading. Get updates from your team."
 */
describe('an update about a kind of work ends the way that work ends', () => {
  /* Durban has a target; the endings about a target are for an update that has one (D-357W, retest 9). */
  const durban = { scenario: GroundScenario.TEAM_UPDATES, kindOfWork: 'distribution operations', objectives: [{ id: 'o-1' }] };

  it('its endings are the work board\'s, and an update with no kind keeps the update\'s', () => {
    expect(theEndingsAreOf(durban)).toBe(GroundScenario.OKR_ALIGNMENT);
    expect(theEndingsAreOf({ scenario: GroundScenario.TEAM_UPDATES, kindOfWork: null })).toBe(GroundScenario.TEAM_UPDATES);
    expect(theEndingsAreOf({ scenario: GroundScenario.PIP, kindOfWork: 'distribution operations' })).toBe(GroundScenario.PIP);
  });

  it('the lead reads the work board\'s outcomes on the board, and may record one', () => {
    const w = whereThisIsHeading({ scenario: theEndingsAreOf(durban), label: 'Durban deliveries', hadAnObjective: true, readerIsTheLead: true, leadName: 'Thabo', board: {}, decided: null, now: new Date('2027-01-13T09:00:00Z'), who: null } as any);
    /* Changed 19 December 2026 (D-19-R5-02): the heading names the check-in, read from it; the endings below are still the work board's. */
    expect(w.about).toBe('Durban deliveries');
    expect(w.outcomes.map((o) => o.says)).toContain('The team is on course.');
    expect(JSON.stringify(w)).not.toMatch(/The update keeps running|People stopped answering|Get updates from your team/);
    expect(isValidEndState(theEndingsAreOf(durban), 'ALIGNED')).toBe(true);
    expect(endStatesFor(theEndingsAreOf(durban)).map((o) => o.value)).not.toContain('THIN_RESPONSE');
  });

  it('once recorded, its ending is said wherever the ground\'s own kind is read', () => {
    expect(theEndingSaid(GroundScenario.TEAM_UPDATES, 'ALIGNED')).toBe('The team is on course.');
  });

  /* D-357W, retest 9: the Monday ask had no target and ended on "Change the target". */
  it('an update about a kind of work with nothing to measure keeps a read on live work, and never asks to change a target', () => {
    const mondayAsk = { scenario: GroundScenario.TEAM_UPDATES, kindOfWork: 'distribution operations', objectives: [] };
    expect(theEndingsAreOf(mondayAsk)).toBe(GroundScenario.PULSE_CHECK);
    const w = whereThisIsHeading({ scenario: theEndingsAreOf(mondayAsk), hadAnObjective: false, readerIsTheLead: true, leadName: 'Achieng', board: {}, decided: null, now: new Date('2027-01-13T09:00:00Z'), who: null } as any);
    expect(JSON.stringify(w)).not.toMatch(/Change the target|Set goals and keep the team on track|Get updates from your team/);
    expect(theEndingSaid(GroundScenario.TEAM_UPDATES, 'ON_TRACK')).toBe('Things are going as planned.');
  });
});

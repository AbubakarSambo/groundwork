import { buildTheMatterBoard } from './the-matter-board';
import { whereThisIsHeading } from './where-this-is-heading';

/*
 * D-19-R5-02 (20-day run, retest 5, Zuri on S20 Audit fieldwork). The board read "No matter is on record in this check-in yet." twice, and
 * "Where this is heading: Build a workplan and budget.", the situation's fixed name, not this check-in's. What the lead reads now.
 */
describe('an empty matter board and its heading are said once, from the check-in (D-19-R5-02)', () => {
  const empty = (runsIt: boolean) => buildTheMatterBoard({
    checkInName: 'S20 Audit fieldwork', billWord: 'invoice', zone: 'Africa/Nairobi', now: new Date('2027-01-20T09:00:00Z'),
    reader: { runsIt, participantId: runsIt ? null : 'p-neema' }, people: [], lines: [], deadlines: [], waits: [], matters: [], decisions: runsIt ? [] : null,
  });

  it('the lead reads that no matter is on record once', () => {
    const b = empty(true);
    const read = [b.intro, b.mattersEmpty].filter(Boolean);
    expect(read).toEqual(['No matter is on record in this check-in yet.']);
  });

  it('a person in it reads their own sentence once', () => {
    const b = empty(false);
    expect([b.intro, b.mattersEmpty].filter(Boolean)).toEqual(['You have not spoken about a matter in this check-in yet.']);
  });

  it('the heading names this check-in, never the situation\'s fixed name', () => {
    const h = whereThisIsHeading({ scenario: 'WORKPLAN_BUDGET' as any, label: 'S20 Audit fieldwork', hadAnObjective: false, readerIsTheLead: true, leadName: 'Zuri', board: {}, decided: null });
    expect(h.about).toBe('S20 Audit fieldwork');
    expect(JSON.stringify(h)).not.toContain('Build a workplan and budget');
  });
});

import { anItemWithItsHistory, whereItStands, whereItStandsSaid } from './an-item-and-its-history';
import { theWholeCheckIn } from './the-whole-check-in-is-read';

/**
 * A STAGE IS SAID IN WORDS (Msingi round 9, R9-16). Baraka's letter of 13 November: "Nakuru stands at Done on what Kito said", "both ... stand
 * at Logged", "Mombasa scanners stand at Waiting on someone else". The report's writers were handed the board's column names.
 */
const item = (name: string, stage: string, before?: string) => ({
  id: name, kind: 'office item', name, stage, dueAt: null, ownerLabel: 'Participant A',
  fields: { _stages: [...(before ? [{ stage: before, on: '2026-11-04T08:00:00.000Z', by: 'check-in' }] : []), { stage, on: '2026-11-11T08:00:00.000Z', by: 'check-in' }] },
});
const ITEMS = [item('Nakuru', 'Done', 'In progress'), item('Cold room', 'Logged'), item('Mombasa scanners', 'Waiting on someone else')];

describe('the report is handed what a stage means, never the name of a column', () => {
  it('for every item on the board', () => {
    const block = theWholeCheckIn(ITEMS as any, { brief: null }, 2);
    const items = block.split('\n').filter((l) => l.startsWith('- '));
    expect(items).toEqual([
      "- [Nakuru] office item: Nakuru, Participant A's, done, and before that under way",
      "- [Cold room] office item: Cold room, Participant A's, written down, with no work on it reported yet",
      "- [Mombasa scanners] office item: Mombasa scanners, Participant A's, waiting on somebody else to act",
    ]);
  });
  it('a stage people already use is kept, and the board and the risk writer still read the stage itself', () => {
    expect(whereItStandsSaid(anItemWithItsHistory(item('029', 'Paid', 'Waiting on someone else')))).toBe('Paid, and before that waiting on somebody else to act');
    expect(whereItStands(anItemWithItsHistory(ITEMS[1]))).toBe('Logged');
  });
});

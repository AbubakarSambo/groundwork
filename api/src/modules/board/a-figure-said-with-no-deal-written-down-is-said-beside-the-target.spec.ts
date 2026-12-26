import { boardAs, AMINA, RUKIA, BARAKA } from './the-switchboards-sections-harness';
import { theTargetLines } from '../engagement/the-direct-morning';

/**
 * A FIGURE SAID AGAINST A TARGET WITH NO WORK LINKED TO IT IS STILL SAID BESIDE IT (fix round 27, AA, the regression of the first pass).
 * On a sales board people give numbers in their check-ins and nobody writes a deal down. Read only from the work linked to a target, the
 * figures said against it went: the board said nothing beside "0 of 120", and the lead's morning lost "which is 81 between them". The tie
 * is the one the numbers read makes when it reads a line against a target (readTheNumbersOffTheRecord, kept per person as
 * GroundObjectiveSaid), and the account reads it beside the ties through the work, the latest line per person.
 */
const LANTERNS = {
  id: 'o-lanterns', groundId: 'g-1', name: 'Sell 120 solar lanterns in November', target: 120, count: 0, prevCount: 0,
  ownerParticipantId: null, setByParticipantId: null, direction: null, isADecisionAboutAPerson: false, sortOrder: 0, addedAtSession: null,
  assumes: [], suggestedCount: null, suggestedSaid: null,
};
const line = (id: string, who: string, text: string, at: string) => ({ id, participantId: who, text, type: 'PROGRESS', createdAt: new Date(at), checkInId: `c-${who}-1`, aboutParticipantId: null, standing: null, saidWordForWord: true });
const LINES = [
  line('l-r', 'p-rukia', 'I sold 45 lanterns this month.', '2026-11-24T09:00:00Z'),
  line('l-b', 'p-baraka', 'I have sold 36 so far.', '2026-11-25T09:00:00Z'),
];
const TIED = [
  { groundId: 'g-1', objectiveId: 'o-lanterns', participantId: 'p-rukia', count: 45, said: 'I sold 45 lanterns this month.', sessionNumber: 1 },
  { groundId: 'g-1', objectiveId: 'o-lanterns', participantId: 'p-baraka', count: 36, said: 'I have sold 36 so far.', sessionNumber: 1 },
];
const served = async (who: readonly [string, string], figuresSaid: any[] = TIED) =>
  ((await boardAs({ objectives: [LANTERNS], items: [], lines: LINES, recordLines: LINES, figuresSaid }, who[0], who[1])).objectives as any[])[0];
const now = new Date('2026-11-27T05:00:00Z');

describe('a figure said with no deal written down, beside the target', () => {
  it('before: with no tie read, nothing is said beside the target and the morning says nothing is counted', async () => {
    const o = await served(AMINA, []);
    expect((o.saidBy ?? []).map((s: any) => s.says)).toEqual([]);
    expect(theTargetLines({ objectives: [o], workRecords: [] }, now, 'Africa/Nairobi').lines[0].text)
      .toBe('The team’s goal is “The team is aiming for 120 solar lanterns in November”, and nothing is counted against it yet.');
  });
  it('the lead reads each person\'s figure beside the target, and the morning adds them up', async () => {
    const o = await served(AMINA);
    expect((o.saidBy ?? []).map((s: any) => s.says)).toEqual([
      'Rukia Mwangi said on Tuesday 24 November, “I sold 45 lanterns this month.” It is not counted until it is shown.',
      'Baraka Otieno said on Wednesday 25 November, “I have sold 36 so far.” It is not counted until it is shown.',
    ]);
    expect(theTargetLines({ objectiveId: o.id, objectives: [o], workRecords: [] }, now, 'Africa/Nairobi').lines[0].text).toBe(
      'The team’s goal is “The team is aiming for 120 solar lanterns in November”. Rukia Mwangi said on Tuesday 24 November, “I sold 45 lanterns this month.” It is not counted until it is shown. Baraka Otieno said on Wednesday 25 November, “I have sold 36 so far.” It is not counted until it is shown. That is 81 between them.',
    );
  });
  it('each person reads only their own, and never a colleague\'s', async () => {
    expect(((await served(RUKIA)).saidBy ?? []).map((s: any) => s.says)).toEqual(['You said on Tuesday 24 November, “I sold 45 lanterns this month.” It is not counted until it is shown.']);
    expect(((await served(BARAKA)).saidBy ?? []).map((s: any) => s.says)).toEqual(['You said on Wednesday 25 November, “I have sold 36 so far.” It is not counted until it is shown.']);
  });
  it('a tie whose line no longer stands is not said', async () => {
    const o = await served(AMINA, [{ ...TIED[0], said: 'I sold 30 lanterns this month.' }]);
    expect((o.saidBy ?? []).map((s: any) => s.says)).toEqual([]);
  });
});

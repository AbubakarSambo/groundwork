import { BoardListener } from './board.listener';
import { onlyWhatIsWorthOffering, whatToDoWithTheRead, theNumberItProves, theLinesItRestsOn, theQuestion, WHAT_THE_RECORD_SAYS_PROMPT, type ALineOnRecord } from './what-the-record-says-a-number-is';
import { theForecast } from './the-switchboards-own-sections';

/**
 * A TARGET MOVES WITH WHAT PEOPLE REPORTED (Msingi round 3, U17 and N12; test data only, no model is called).
 *
 * Baraka's check-in aims to move 4 depots onto Ledgerline. Nairobi, Nakuru and Kisumu were each said live, one a week, each with proof,
 * and the report and Ask both said three are live. The board said "0 of 4. Behind" and "It has not moved since check-in 1", because the
 * read of a target saw one round's lines at a time and kept a number only where one line held it. The count is where things stand now:
 * it is read from the whole record to the round, and it can rest on several lines, each one thing done. It lands on the goal row, the
 * one owner every page reads.
 */
const NAIROBI = 'Nairobi went live on 26 October with sign-off from Owen.';
const NAKURU = 'Nakuru went live on 2 November.';
const KISUMU = 'Kisumu went live on 9 November.';
const DEPOTS = { id: 'o-depots', name: 'Move 4 depots (Nairobi, Nakuru, Kisumu and Mombasa) onto Ledgerline', target: 4, count: 0, prevCount: 0, ownerParticipantId: null, suggestedCount: null, suggestedSaid: null } as any;
const withProof = (text: string): ALineOnRecord => ({ text, who: 'p-tobi', saidByTheLead: false, kind: 'PROGRESS', proven: Infinity });
const saidOnly = (text: string): ALineOnRecord => ({ text, who: 'p-tobi', saidByTheLead: false, kind: 'PROGRESS', proven: null });
const THREE = { objectiveId: 'o-depots', count: 3, said: KISUMU, restsOn: [NAIROBI, NAKURU, KISUMU] };

describe('the depots Baraka is moving onto Ledgerline', () => {
  it('three depots said live with proof, one a week, are 3 of 4 on the goal', () => {
    const lines = [withProof(NAIROBI), withProof(NAKURU), withProof(KISUMU)];
    expect(onlyWhatIsWorthOffering([THREE], [DEPOTS], lines)).toEqual([THREE]);
    expect(whatToDoWithTheRead(THREE, DEPOTS, lines)).toBe('land');
    expect(theNumberItProves(THREE, theLinesItRestsOn(THREE, lines))).toBe(3);
  });

  it('a count resting on a line nobody said, or on more than its lines say, is dropped', () => {
    const lines = [withProof(NAIROBI), withProof(KISUMU)];
    expect(theLinesItRestsOn(THREE, lines)).toBeNull();
    expect(onlyWhatIsWorthOffering([THREE], [DEPOTS], lines)).toEqual([]);
    expect(onlyWhatIsWorthOffering([{ objectiveId: 'o-depots', count: 3, said: KISUMU, restsOn: [NAIROBI, KISUMU] }], [DEPOTS], lines)).toEqual([]);
  });

  it('where one depot rests on their word alone, it is still not counted (proof given counts)', () => {
    const lines = [withProof(NAIROBI), saidOnly(NAKURU), withProof(KISUMU)];
    expect(whatToDoWithTheRead(THREE, DEPOTS, lines)).toBe('offer');
  });

  it('the model is asked for where it stands now, from everything said so far, with every line it rests on', () => {
    const q = theQuestion([DEPOTS], [{ text: NAIROBI, who: null }, { text: KISUMU, who: null }]);
    expect(q).toContain('WHAT PEOPLE HAVE SAID SO FAR, OLDEST FIRST');
    expect(q).toContain(NAIROBI);
    expect(WHAT_THE_RECORD_SAYS_PROMPT).toContain('each thing reported done counts once');
    expect(WHAT_THE_RECORD_SAYS_PROMPT).toContain('every line the number rests on');
  });

  it('when round 4 closes, the record from round 1 on is read, and the goal and round 4 read 3', async () => {
    const update = jest.fn(() => Promise.resolve({}));
    const updateMany = jest.fn(() => Promise.resolve({ count: 1 }));
    const row = (text: string) => ({ text, type: 'PROGRESS', participantId: 'p-tobi', participant: { partyType: 'PARTICIPANT' }, recallBased: false, anchoredDocumentId: 'd-signoff', anchoredOrigin: 'photo' });
    const prisma: any = {
      groundObjective: { findMany: jest.fn(async () => [DEPOTS]), update },
      recordEntry: {
        findMany: jest.fn(async (args: any) => (args?.where?.checkIn?.sessionNumber?.lte === 4 ? [row(NAIROBI), row(NAKURU), row(KISUMU)] : [])),
      },
      ground: { findUnique: jest.fn(async () => null), update: jest.fn(async () => ({})) },
      groundObjectiveSnapshot: { updateMany },
    };
    const asked: string[] = [];
    const model: any = {
      extract: jest.fn(async (_p: string, m: any[]) => { asked.push(String(m?.[0]?.content ?? '')); return { numbers: [THREE] }; }),
      respond: jest.fn(async () => null),
    };
    await new BoardListener(prisma, model).onRoundCompleted({ groundId: 'g-msingi', sessionNumber: 4, participantCount: 5 } as any);
    expect(asked.some((q) => q.includes(NAIROBI) && q.includes(KISUMU))).toBe(true);
    expect(update).toHaveBeenCalledWith(expect.objectContaining({ where: { id: 'o-depots' }, data: expect.objectContaining({ count: 3, suggestedSaid: KISUMU }) }));
    expect(updateMany).toHaveBeenCalledWith({ where: { groundId: 'g-msingi', objectiveId: 'o-depots', sessionNumber: 4 }, data: { count: 3 } });
  });

  it('and what Baraka reads under where this is heading says it moved, not that it has not', () => {
    const [f] = theForecast([{ id: 'o-depots', about: 'Move 4 depots onto Ledgerline', target: 4, ownerParticipantId: null, direction: 'AIM' }], [
      { objectiveId: 'o-depots', sessionNumber: 1, count: 1 },
      { objectiveId: 'o-depots', sessionNumber: 3, count: 3 },
    ], 4);
    expect(f.says).toBe('If it keeps moving at the pace it has since check-in 1, it would be about 4 by check-in 4, against an aim of 4.');
    expect(f.says).not.toMatch(/has not moved/);
  });
});

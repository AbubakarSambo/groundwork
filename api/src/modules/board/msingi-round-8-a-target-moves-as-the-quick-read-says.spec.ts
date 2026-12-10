import { boardAs, SALES_RUN, BISI, FEMI, answered, type Setup } from './the-switchboards-sections-harness';

/**
 * MSINGI ROUND 8 (R8-11, U-J, N-C). Baraka's target block read "3 now, up from 2" and "Up 3 this check-in." while the quick read said
 * "No target changed this check-in.". The target (4 depots moved) is counted from its items, so its `prevCount` is never written and
 * stayed 0: the block took 3 less 0. Kisumu went live on 9 November, in check-in 2; check-ins 3 and 4 moved nothing. The block now reads
 * the quick read's own movement (whatMovedInTheRound): the count as the round before closed against the count now.
 */
const depots = (count: number, prevCount: number) => ({
  id: 'o-depots', groundId: 'g-1', name: 'Depots moved onto Ledgerline', target: 4, count, prevCount, ownerParticipantId: null, setByParticipantId: 'p-bisi', sortOrder: 0, addedAtSession: null, assumes: [], direction: 'AIM',
});
const fourCheckIns = [1, 2, 3, 4].flatMap((n) => [answered('p-femi', n, `2026-11-${String(3 + 7 * n).padStart(2, '0')}T16:00:00Z`), answered('p-ngozi', n, `2026-11-${String(3 + 7 * n).padStart(2, '0')}T17:00:00Z`), answered('p-kwame', n, `2026-11-${String(3 + 7 * n).padStart(2, '0')}T18:00:00Z`)]);
const MONTH_END: Setup = {
  ...SALES_RUN,
  whoSeesTargets: 'EVERYBODY',
  checkIns: fourCheckIns,
  /* Counted from its items: prevCount never written. */
  objectives: [depots(3, 0)] as any,
  snapshots: [
    { objectiveId: 'o-depots', sessionNumber: 1, count: 2 },
    { objectiveId: 'o-depots', sessionNumber: 2, count: 3 },
    { objectiveId: 'o-depots', sessionNumber: 3, count: 3 },
    { objectiveId: 'o-depots', sessionNumber: 4, count: 3 },
  ] as any,
};

describe('a target moves on the board as the quick read says it moved (R8-11)', () => {
  it.each([['the lead', BISI], ['a participant', FEMI]] as const)('reads no rise for %s at the month’s end, when check-in 4 moved nothing', async (_n, who) => {
    const b: any = await boardAs(MONTH_END, who[0], who[1]);
    const o = b.objectives.find((x: any) => x.id === 'o-depots');
    expect(o.count).toBe(3);
    /* Before: 3, from 3 less a prevCount of 0, drawn "Up 3 this check-in." */
    expect(o.delta).toBe(0);
  });

  it('reads the rise in the check-in it happened, from the round before', async () => {
    const inCheckInTwo: Setup = { ...MONTH_END, checkIns: fourCheckIns.filter((c) => c.sessionNumber <= 2), snapshots: (MONTH_END.snapshots as any[]).filter((s) => s.sessionNumber <= 2) };
    const b: any = await boardAs(inCheckInTwo, ...BISI);
    expect(b.objectives.find((x: any) => x.id === 'o-depots').delta).toBe(1);
  });

  it('reads a fall as a fall', async () => {
    const fell: Setup = { ...MONTH_END, objectives: [depots(2, 0)] as any, snapshots: [...(MONTH_END.snapshots as any[]).slice(0, 3), { objectiveId: 'o-depots', sessionNumber: 4, count: 2 }] };
    const b: any = await boardAs(fell, ...BISI);
    expect(b.objectives.find((x: any) => x.id === 'o-depots').delta).toBe(-1);
  });
});

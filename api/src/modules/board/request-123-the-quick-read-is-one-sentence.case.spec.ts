import { atAGlanceTiles } from '../reports/what-this-session-holds';
import { theBlockersTileIsTheTopLine, theGlanceInASentence } from './the-glance-in-a-sentence';

/**
 * REQUEST 123, ITEM 10. The Blockers tile read "One person is waiting on somebody else, work is held up by the commercial terms
 * for each client, including pricing structures and renewal processes. Nothing is hard-blocked.." : a comma splice, two full
 * stops at the end and a word nobody uses. Every reader of the tile (it is the same tile for the lead and the new hire; only the
 * count differs) now reads one sentence about what holds the work up, then one that says nothing has stopped it completely.
 */
const SPLICED = 'One person is waiting on somebody else, work is held up by the commercial terms for each client, including pricing structures and renewal processes.';
const WHOLE = 'Work is held up by the commercial terms for each client, including pricing structures and renewal processes. Nothing has stopped the work completely.';
const tiles = () => atAGlanceTiles({
  agreed: 0, stillOpen: 0, movedOnTargets: null, blocked: 0, waiting: 4, targetsSet: 0, targetsWithANumber: 0, targetsMoved: 0,
  stillToAnswer: 0, proof: null, numberWasSaid: false, theDifference: null, theBlocker: SPLICED, worries: 0, theWorry: null, waitsFromEarlier: 0,
} as any);

describe('the Blockers tile', () => {
  it('reads as two clean sentences, as the tile is first built', () => {
    expect(tiles().find((t) => t.label === 'Blockers')!.sub).toBe(WHOLE);
  });

  /*
   * Changed 21 December 2026 (fix plan 15, U2b): the board no longer patches the tile's number and name after the fact (the two helpers this
   * case called are deleted). The tile is the top line, counted once, from the Blockers list the reader is served. S3-12: "Blockers: 3" stood
   * under "5 things are in the way".
   */
  it('on the board, the tile gives the Blockers list\'s count and the top line\'s whole sentence', () => {
    const blockers = [
      { who: 'Mercy Jeptoo', name: 'the inspection of Chemka 4', state: 'blocking', raised: { firstRaisedAt: '2027-01-14T08:00:00.000Z' } },
      { who: 'Mercy Jeptoo', name: 'the signed transfer form', state: 'blocking', raised: { firstRaisedAt: '2027-01-15T08:00:00.000Z' } },
      { who: 'Mercy Jeptoo', name: 'the float of 45,000 shillings', state: 'blocking', raised: { firstRaisedAt: '2027-01-16T08:00:00.000Z' } },
      { who: 'Peter Langat', name: 'the Chemka 1 checklist', state: 'waiting', raised: { firstRaisedAt: '2027-01-16T09:00:00.000Z' } },
      { who: 'Peter Langat', name: 'the Chemka 3 checklist', state: 'waiting', raised: { firstRaisedAt: '2027-01-16T10:00:00.000Z' } },
    ];
    const says = theGlanceInASentence(blockers, () => 'Thursday 14 January');
    const tile = theBlockersTileIsTheTopLine(atAGlanceTiles({ ...({} as any), agreed: 0, stillOpen: 0, movedOnTargets: null, blocked: 3, waiting: 1, targetsSet: 0, stillToAnswer: 0, proof: null, numberWasSaid: false, theBlocker: 'the inspection of Chemka 4' } as any), blockers, says)!
      .find((t) => t.label === 'Blockers')! as any;
    expect(tile.value).toBe('5');
    expect(tile.says).toBe('5 things are in the way. The one waiting longest is the inspection of Chemka 4, since Thursday 14 January.');
    expect(tile.tone).toBe('bad');
  });

  it('a tile counting worries over an empty list is left as it is, and a count of waits over an empty list says nothing is in the way', () => {
    const worries = atAGlanceTiles({ ...({} as any), agreed: 0, stillOpen: 0, movedOnTargets: null, blocked: 0, waiting: 0, targetsSet: 0, stillToAnswer: 0, proof: null, numberWasSaid: false, worries: 2, theWorry: null } as any);
    expect(theBlockersTileIsTheTopLine(worries, [], 'Nothing is in the way.')).toEqual(worries);
    const counted = theBlockersTileIsTheTopLine(tiles(), [], 'Nothing is in the way.')!.find((t) => t.label === 'Blockers')! as any;
    expect(counted.value).toBe('None');
    expect(counted.says).toBe('Nothing is in the way.');
  });
});

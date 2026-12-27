/**
 * COUNTS AND WHO CHECKED IN, ONE LIST EACH (fix plan 17, W3).
 *
 * D-12-R17-01: S3-12's quick read said "8 of every 100 things people said have a document behind them" while the judgement said "4 of the
 * 54 things" and 17 of the 54 lines on record have a document. The proof count counts lines on both sides now, and the quick read says the
 * judgement's own sentence.
 * D-12-R17-05, D-08-R17-06: "7 things are waiting on somebody in this check-in" sat above a list of 8. The sentence counts the list.
 */
jest.mock('../board/the-proof-on-each-item', () => ({
  theThingsEachPersonProved: jest.fn(async () => new Map([['mercy', [['l1', 'l2'], ['l3']]], ['peter', [['l9']]]])),
}));
import { whatIsProvedOfTheLinesSaid, type ALineSaid } from '../conversation/the-lines-said';
import { atAGlanceTiles } from './what-this-session-holds';
import { theQuestionsAboutWhatIsWaited, type ADependencyOverTime } from './what-the-record-shows-over-time';
import { THE_LEAD } from '../conversation/who-may-read-a-line';

const line = (id: string, participantId: string): ALineSaid => ({ id, participantId, text: id, type: null, recallBased: null, saidWordForWord: null, createdAt: new Date(0), checkInId: null, sessionNumber: 1 });

it('the lines proved are counted as lines, never as things over lines', async () => {
  const lines = [line('l1', 'mercy'), line('l2', 'mercy'), line('l3', 'mercy'), line('l4', 'mercy'), line('l9', 'peter'), line('l10', 'peter')];
  const p = await whatIsProvedOfTheLinesSaid({}, { groundId: 'g', reader: THE_LEAD }, lines);
  expect(p).toMatchObject({ said: 6, proved: 4 });
  expect(p.byPerson.get('mercy')).toEqual({ said: 4, proved: 3 });
});

it('the lead reads the quick read in the judgement\'s own sentence, never a share of 100', () => {
  const tiles = atAGlanceTiles({ agreed: 0, stillOpen: 0, movedOnTargets: null, blocked: 0, waiting: 0, proof: { said: 54, proved: 17 }, numberWasSaid: false });
  const proof = tiles.find((t) => t.label === 'How much was said')!;
  expect(proof.says).toBe('17 of the 54 things people said have a photo or document behind them.');
  expect(JSON.stringify(proof)).not.toMatch(/every 100|%/);
});

const wait = (chased: boolean, inside = true): ADependencyOverTime => ({ what: 'x', from: 'A', fromParticipantId: 'a', on: inside ? 'B' : null, onParticipantId: inside ? 'b' : null, sessionsWaiting: 0, chased, status: 'WAITING', say: '' } as any);

it('the question above Who is waiting on whom counts the waits listed under it', () => {
  const eight = [...Array(6)].map(() => wait(false)).concat([wait(true), wait(true)]);
  expect(theQuestionsAboutWhatIsWaited(eight)).toEqual([
    '8 things are waiting on somebody in this check-in, and for 6 of them nothing on record says anybody has gone back about them. Ask whether they were raised outside the check-ins, because the record cannot tell you.',
  ]);
  expect(theQuestionsAboutWhatIsWaited([wait(false), wait(false)])[0]).toBe('2 things are waiting on somebody in this check-in, and nothing on record says anybody has gone back about them. Ask whether they were raised outside the check-ins, because the record cannot tell you.');
  expect(theQuestionsAboutWhatIsWaited([wait(true)])).toEqual([]);
});

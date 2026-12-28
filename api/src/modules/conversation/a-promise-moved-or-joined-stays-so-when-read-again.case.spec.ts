import { foldACopyIntoItsPromise, settleAPromiseByACorrection } from '../assistant/a-commitment-has-one-writer';
import { withTheCorrectionsKept } from './a-correction-is-kept-on-its-item';
import { ConversationService } from './conversation.service';
import { THE_ASSESSMENT_KIND, THE_ASSESSMENT_VERSION, theAssessmentIn, theUnmatchedAsText } from './the-assessment';
import { HOW_MANY_FROM_ONE_SESSION, theOnesToKeep } from './what-they-said-they-would-do-next';

/**
 * A PROMISE MOVED OR JOINED IN CHAT STAYS SO WHEN ITS CHECK-IN IS READ AGAIN (28 December 2026). A check-in is read afresh whenever
 * something new is said in it. Each case changes a promise in Chat, reads the check-in again as it was first said, and looks at the
 * promises on record: the change is still there, and nothing came back.
 */
const NOW = new Date('2026-12-28T09:00:00Z');
const LADDER = { words: 'I will drop the ladder on Wednesday.', action: 'I will drop the ladder', when: 'on Wednesday' };
type Said = { words: string; action: string; when?: string | null; sameAs?: string };

/** The check-in as a fresh reading gives it, from what was said. */
const aReading = (said: Said[]) => ({
  kind: THE_ASSESSMENT_KIND, version: THE_ASSESSMENT_VERSION,
  promises: said.map((s, i) => ({ id: `p${i}`, byThePerson: true, whatTheWordsAre: 'promise', history: [], when: null, ...s })),
}) as any;

function aCheckIn(said: Said[], promises: { id: string; text: string; whenSaid?: string | null; status?: string; statedInSession?: number; participantId?: string; groundId?: string; alsoSaidAs?: string[] }[]) {
  const checkIn: any = { id: 'c1', groundId: 'g1', participantId: 'moses', sessionNumber: 1, sessionReport: aReading(said), turns: said.map((s) => ({ content: s.words, stage: null, createdAt: NOW })) };
  let rows: any[] = promises.map((p) => ({ groundId: 'g1', participantId: 'moses', whenSaid: null, status: 'UNKNOWN', statedInSession: 1, saidAgainIn: [], alsoSaidAs: [], ...p }));
  const matches = (where: any) => rows.filter((r) => ['id', 'groundId', 'participantId'].every((k) => typeof where?.[k] !== 'string' || r[k] === where[k]));
  const prisma: any = {
    groundCommitment: {
      findMany: async ({ where }: any) => matches(where).map((r) => ({ ...r })),
      update: async ({ where, data }: any) => { const r = rows.find((x) => x.id === where.id); for (const [k, v] of Object.entries<any>(data)) r[k] = v?.push !== undefined ? [...r[k], ...[v.push].flat()] : v?.set ?? v; return r; },
      delete: async ({ where }: any) => { rows = rows.filter((r) => r.id !== where.id); },
      create: async ({ data }: any) => { const r = { id: `new${rows.length}`, saidAgainIn: [], alsoSaidAs: [], ...data }; rows.push(r); return r; },
    },
    checkIn: {
      findMany: async () => [checkIn], findUnique: async () => checkIn,
      update: async ({ data }: any) => Object.assign(checkIn, data),
    },
    recordEntry: { findMany: async () => [] },
    groundParticipant: { findFirst: async () => ({ id: 'moses' }) },
  };
  const service: any = Object.create(ConversationService.prototype);
  Object.assign(service, { prisma, logger: { log: () => undefined, warn: (m: string) => { throw new Error(m); } }, whenItWasSaid: async () => NOW });
  return {
    prisma,
    /** The check-in is read afresh from what was said, keeps what was corrected, and its promises are written. */
    readAgain: async (asSaid: Said[] = said) => {
      checkIn.sessionReport = withTheCorrectionsKept(aReading(asSaid), theAssessmentIn(checkIn.sessionReport));
      await service.writeWhatTheyPromised('c1');
    },
    onRecord: () => rows.map((r) => [r.text, r.whenSaid]),
    row: (id: string) => rows.find((r) => r.id === id),
  };
}
const moveTheLadder = (prisma: any) => settleAPromiseByACorrection(prisma, { id: 'ladder', table: 'commitment', nowIs: 'OPEN', words: 'the ladder is Thursday, not Wednesday', byUserId: 'u1', dueOn: new Date('2026-12-31T00:00:00Z'), says: 'Drop the ladder' } as any, NOW);

describe('a promise moved to another day', () => {
  it('keeps its new day, and is one promise, when the check-in is read again', async () => {
    const c = aCheckIn([LADDER], [{ id: 'ladder', text: LADDER.action, whenSaid: LADDER.when }]);
    await moveTheLadder(c.prisma);
    const moved = c.onRecord();
    expect(moved).toEqual([['Drop the ladder', 'by Thursday 31 December']]);
    await c.readAgain();
    await c.readAgain();
    expect(c.onRecord()).toEqual(moved);
  });

  it('leaves another promise made in the same sentence as it was said', async () => {
    const words = 'I will drop the ladder on Wednesday and ring the clinic on Friday.';
    const both = [{ ...LADDER, words }, { words, action: 'ring the clinic', when: 'on Friday' }];
    const c = aCheckIn(both, [{ id: 'ladder', text: LADDER.action, whenSaid: LADDER.when }]);
    await moveTheLadder(c.prisma);
    await c.readAgain();
    expect(c.onRecord()).toEqual([['Drop the ladder', 'by Thursday 31 December'], ['ring the clinic', 'on Friday']]);
  });
});

describe('a promise on the list twice', () => {
  const LIST = { words: 'I will send the nine sites list.', action: 'I will send the nine sites list' };
  const RIDE = { words: 'I will write up every place we visit on the ride.', action: 'I will write up every place we visit on the ride' };
  const SHEET = { words: 'I will finish the visits sheet.', action: 'I will finish the visits sheet' };

  it('is kept once, never as called off, and does not come back when the check-in is read again', async () => {
    const c = aCheckIn([LIST, RIDE], [{ id: 'list', text: LIST.action }, { id: 'ride', text: RIDE.action }]);
    expect(await foldACopyIntoItsPromise(c.prisma, 'ride', 'list')).toBe(true);
    await c.readAgain();
    expect(c.onRecord()).toEqual([[LIST.action, null]]);
    expect(c.row('list').status).toBe('UNKNOWN');
  });

  it('stays once when the new reading gives the copy in slightly different words', async () => {
    const c = aCheckIn([LIST, RIDE], [{ id: 'list', text: LIST.action }, { id: 'ride', text: RIDE.action }]);
    await foldACopyIntoItsPromise(c.prisma, 'ride', 'list');
    await c.readAgain([LIST, { words: 'write up every place we visit on the ride', action: 'write up every place we visit on the ride' }]);
    expect(c.onRecord()).toEqual([[LIST.action, null]]);
  });

  it('keeps the words of every copy when one joined copy is itself joined to another', async () => {
    const c = aCheckIn([LIST, RIDE, SHEET], [{ id: 'list', text: LIST.action }, { id: 'ride', text: RIDE.action }, { id: 'sheet', text: SHEET.action }]);
    await foldACopyIntoItsPromise(c.prisma, 'sheet', 'ride');
    await foldACopyIntoItsPromise(c.prisma, 'ride', 'list');
    expect(c.row('list').alsoSaidAs.sort()).toEqual([SHEET.action, RIDE.action].sort());
  });

  it('is never joined to another person’s promise, or to one in another check-in', async () => {
    const c = aCheckIn([LIST], [{ id: 'list', text: LIST.action }, { id: 'hers', text: LIST.action, participantId: 'grace' }, { id: 'elsewhere', text: LIST.action, groundId: 'g2' }]);
    expect(await foldACopyIntoItsPromise(c.prisma, 'hers', 'list')).toBe(false);
    expect(await foldACopyIntoItsPromise(c.prisma, 'elsewhere', 'list')).toBe(false);
    expect(c.onRecord()).toHaveLength(3);
  });
});

describe('a promise said again', () => {
  it('in other words is the promise the reading names, and a new one beside it is its own', async () => {
    const c = aCheckIn([
      { words: 'The ladder gets to them this week.', action: 'get the ladder to them this week', sameAs: 'c:ladder' },
      { words: 'I will take the spare tap when I drop the ladder.', action: 'take the spare tap', when: 'when I drop the ladder' },
    ], [{ id: 'ladder', text: LADDER.action, whenSaid: LADDER.when }]);
    await c.readAgain();
    expect(c.onRecord()).toEqual([[LADDER.action, LADDER.when], ['take the spare tap', 'when I drop the ladder']]);
  });

  it('takes none of the places kept for new promises', () => {
    const old = Array.from({ length: HOW_MANY_FROM_ONE_SESSION }, (_, i) => ({ action: `I will visit site ${i + 1}`, sameAs: `old${i}` }));
    const fresh = Array.from({ length: HOW_MANY_FROM_ONE_SESSION + 1 }, (_, i) => ({ action: `I will order part ${i + 1}` }));
    const kept = theOnesToKeep([...old, ...fresh]);
    expect(kept.filter((k) => k.sameAs)).toHaveLength(HOW_MANY_FROM_ONE_SESSION);
    expect(kept.filter((k) => !k.sameAs)).toHaveLength(HOW_MANY_FROM_ONE_SESSION);
  });

  it('is shown to the second read, with the copies joined to it and what the first read already took', () => {
    const text = theUnmatchedAsText({ who: 'Moses', turns: [], openPromises: [{ id: 'list', text: 'Send the nine sites list', whenSaid: null, alsoSaidAs: ['the ride write-up'] }] } as any, new Map(), ['drop the ladder, on Wednesday']);
    expect(text).toMatch(/\[c:list\] Send the nine sites list.*"the ride write-up"/);
    expect(text).toContain('drop the ladder, on Wednesday');
  });
});

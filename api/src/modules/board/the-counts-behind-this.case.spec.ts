import { CheckInStatus } from '@prisma/client';
import { CLOSED_BY_THE_CLOCK } from '../../common/closed-by-the-clock';
import { countTheRecord, theCountsBehindThis, withTheCountsBehindIt } from './the-counts-behind-this';
import { theBoardsJudgementFor } from '../reports/the-judgement-is-the-leads';

/**
 * DECISION 141 (2): "The counts behind this" under the judgement on the lead's report, filled from the
 * record by code. Every number below is counted from the fixture, never from the model, and the counts
 * reach exactly the readers the judgement reaches.
 */
/* Changed 21 December (fix plan 15, U3): the sessions are the round owner's rows (theRoundOn), so each is a person's session with its day,
   and a session finished and opened again for more (IN_PROGRESS with completedAt) is answered, by the one rule (isAnAccountGiven). */
const at = (d: number) => new Date(Date.UTC(2026, 10, d));
const aSession = (participantId: string, n: number, rest: any) => ({ id: `${participantId}-${n}`, participantId, sessionNumber: n, isSetup: false, createdAt: at(n), availableFrom: at(n), completedAt: at(n), ...rest });
const answered = (who: string, n: number) => Array.from({ length: n }, (_, i) => aSession(who, i + 1, { status: CheckInStatus.COMPLETED, closedReason: null, turns: [{ id: 't', createdAt: at(i + 1) }] }));
const missed = (who: string, n: number) => Array.from({ length: n }, (_, i) => aSession(who, i + 1, { status: CheckInStatus.COMPLETED, closedReason: CLOSED_BY_THE_CLOCK, turns: [] }));

/** The record of a weekly sales check-in: 7 answered (one of them finished and opened again for more), 3 missed (one setup, one still open, neither counted). */
function aRecord() {
  return {
    checkIns: [
      ...answered('a', 5), ...answered('b', 1),
      aSession('b', 2, { status: CheckInStatus.IN_PROGRESS, closedReason: null, turns: [{ id: 't', createdAt: at(2) }] }),
      ...missed('c', 3),
      aSession('c', 4, { status: CheckInStatus.IN_PROGRESS, completedAt: null, closedReason: null, turns: [] }),
      { ...aSession('lead', 1, { status: CheckInStatus.COMPLETED, closedReason: null, turns: [{ id: 's' }] }), isSetup: true },
    ],
    /* Changed 20 December (one-source audit R3): the promises are read through where-each-thing-stands-now.ts, which reads only the states
       a promise stands in. A dropped one is left out there, so the count's own filter for it is gone, and "OPEN", which no promise is
       stored as, is the open state, UNKNOWN. */
    commitments: [{ status: 'DONE' }, { status: 'DONE' }, { status: 'NOT_DONE' }, { status: 'UNKNOWN' }, { status: 'UNKNOWN' }],
    waits: [{ status: 'WAITING' }, { status: 'BLOCKING' }, { status: 'CLEARED' }],
    /* Changed 21 December (fix plan 16, V2): the lines are read through the one count of the lines said (the-lines-said.ts), so each has its
       id and who said it, and the disputed one is left out by the query, as the record does. */
    lines: [
      { id: 'l1', text: 'The Kilele order is signed.', participantId: 'a', anchoredDocumentId: 'doc-1', recallBased: false, standing: 'proved', disputedAt: null },
      { id: 'l2', text: 'I called Green Mart.', participantId: 'a', anchoredDocumentId: null, recallBased: true, disputedAt: null },
      { id: 'l3', text: 'The quote went out on Friday.', participantId: 'b', anchoredDocumentId: null, recallBased: true, disputedAt: null },
      { id: 'l4', text: 'The Mombasa order is signed.', participantId: 'b', anchoredDocumentId: 'doc-2', recallBased: false, standing: 'proved', disputedAt: new Date() },
    ],
  };
}

function aPrisma(r = aRecord()) {
  return {
    ground: { findUnique: jest.fn(async () => ({
      organizationId: 'o', scenario: null, cadence: 'WEEKLY',
      participants: [{ id: 'lead', userId: 'u0', partyType: 'INITIATOR' }, ...['a', 'b', 'c'].map((id) => ({ id, userId: `u-${id}`, partyType: 'PARTICIPANT' }))],
      checkIns: structuredClone(r.checkIns),
    })) },
    groundCommitment: { findMany: jest.fn(async () => r.commitments) },
    groundDependency: { findMany: jest.fn(async () => r.waits) },
    recordEntry: { findMany: jest.fn(async ({ where }: any) => r.lines.filter((l: any) => !l.disputedAt && (!where?.standing || l.standing === where.standing))) },
  };
}

const THE_STORED_REPORT = { theJudgement: { theGap: 'Two of five people count a price range as a budget.', whatToDo: [{ move: 'Agree what qualified means.', because: 'It changes how 4 sales are counted.' }] }, theTable: 'FIELD: ...' };

describe('the counts behind this, counted from the record', () => {
  it('counts sessions answered and missed, commitments made, kept, not kept and open, waits, and backed lines', async () => {
    const counts = await theCountsBehindThis(aPrisma(), 'g1');
    expect(counts).toMatchObject({
      answered: 7, missed: 3,
      commitmentsMade: 5, commitmentsKept: 2, commitmentsNotKept: 1, commitmentsOpen: 2,
      waitsOpen: 2, waitsCleared: 1,
      lines: 3, backedLines: 1,
    });
    expect(counts!.says).toEqual([
      '7 check-ins were answered and 3 were missed.',
      '5 commitments were made. 2 were kept, 1 was not kept and 2 are still open.',
      '2 waits are still open and 1 has been cleared.',
      '1 of the 3 things people said has a photo or document behind it.',
    ]);
  });

  it('says one commitment with where it stands, never "Of it, 0 were kept"', () => {
    const one = (status: string) => countTheRecord({ checkIns: [], commitments: [{ status }], waits: [], proof: { said: 0, proved: 0 } }).says[1];
    expect(one('OPEN')).toBe('1 commitment was made, and it is still open.');
    expect(one('DONE')).toBe('1 commitment was made, and it was kept.');
    expect(one('NOT_DONE')).toBe('1 commitment was made, and it was not kept.');
    expect(countTheRecord({ checkIns: [], commitments: [{ status: 'OPEN' }, { status: 'OPEN' }], waits: [], proof: { said: 0, proved: 0 } }).says[1]).toBe('2 commitments were made. 2 are still open.');
  });

  it('says plainly when there is nothing to count', () => {
    expect(countTheRecord({ checkIns: [], commitments: [], waits: [], proof: { said: 0, proved: 0 } }).says).toEqual([
      '0 check-ins were answered and 0 were missed.',
      'Nobody has made a commitment on the record yet.',
      'Nobody has said they are waiting on anyone.',
      'Nothing is on the record yet.',
    ]);
  });

  it('reads as full sentences, with no colons, dots between pieces, or ratings of a person', async () => {
    const counts = await theCountsBehindThis(aPrisma(), 'g1');
    for (const line of counts!.says) {
      expect(line).toMatch(/^[0-9A-Z].*\.$/);
      expect(line).not.toMatch(/[:·•→]|standing|\bTHIN\b|rated|score/i);
    }
  });
});

describe('who reads the counts', () => {
  it('the lead reads them under the judgement', async () => {
    const served = await withTheCountsBehindIt(aPrisma(), 'g1', theBoardsJudgementFor(THE_STORED_REPORT, { isLead: true }));
    expect((served.theJudgement as any).theGap).toBe('Two of five people count a price range as a budget.');
    expect((served.theJudgement as any).theCountsBehindThis.says[0]).toBe('7 check-ins were answered and 3 were missed.');
    /* The engine's own table still reaches nobody. */
    expect(served.theTable).toBeNull();
  });

  it('a participant, who never has the judgement, never has the counts, and the record is not even read', async () => {
    const prisma = aPrisma();
    const served = await withTheCountsBehindIt(prisma, 'g1', theBoardsJudgementFor(THE_STORED_REPORT, { isLead: false }));
    expect(served).toEqual({ theJudgement: null, theTable: null });
    expect(prisma.ground.findUnique).not.toHaveBeenCalled();
  });
});

import { boardAs, SALES_RUN, BISI, FEMI, NGOZI } from './the-switchboards-sections-harness';
import { BoardListener } from './board.listener';
import { theDealsOnRecord } from './a-sales-aim-is-counted-from-the-deals';
import { theMovesBetween, theStagesKept } from './a-deals-stages-are-kept';
import { onlyRecordsTheLinesSay, theRecordsPrompt } from './the-kind-of-work';
import { theDealWasDropped, theLostDeal, theLostLine } from './a-deal-that-was-dropped';

/**
 * A LOST DEAL, AND WHY (Hafsah, 18 October 2026; the prototype's "Lost deals, and why"). Kevin's real lines about Kamau Electricals
 * from the Drop Access run (gw_sweep_drop10): on 13 October "Kamau Electricals on Ngong Road said no to our units. They're happy
 * with Aqua Pure.", and on 19 October "Kamau Electricals said no because they already buy from Aqua Pure."
 */
const KEVIN = 'p-kevin';
const KAMAU = { name: 'Kamau Electricals', stage: 'Contacted', ownerParticipantId: KEVIN, fields: null };
const line = (text: string, on: string, more: Record<string, any> = {}) => ({ text, participantId: KEVIN, createdAt: new Date(`${on}T11:00:00Z`), disputedAt: null, ...more });

describe('Kamau Electricals is lost, with Kevin\'s own words as the record', () => {
  const d = theDealWasDropped(KAMAU, [
    line("Kamau Electricals on Ngong Road said no to our units. They're happy with Aqua Pure.", '2026-10-13'),
    line('Kamau Electricals said no because they already buy from Aqua Pure.', '2026-10-19'),
  ], { lastStage: 'Won' })!;
  it('Grace reads the reason, that Kevin said it, and no lesson the record does not hold', () => {
    expect(theLostDeal('Kamau Electricals', d, 'Kevin')).toEqual({
      reason: 'They already buy from Aqua Pure.',
      reasonFrom: 'Kevin said it.',
      lesson: null,
      says: 'Kamau Electricals was lost, because they already buy from Aqua Pure.',
    });
  });
  it('Kevin reads it as his own', () => {
    expect(theLostDeal('Kamau Electricals', d, 'You').reasonFrom).toBe('You said it.');
  });
  it('the day it was lost is the day the reason was said', () => {
    expect(d.on).toBe('2026-10-19');
  });
});

describe('the reason, what shows it, and what it teaches', () => {
  it('a customer who only said no gave no reason, and the row says every lost deal needs one', () => {
    const d = theDealWasDropped(KAMAU, [line('Kamau Electricals said no.', '2026-10-19')], { lastStage: 'Won' })!;
    expect(theLostDeal('Kamau Electricals', d, 'Kevin')).toEqual({
      reason: null,
      reasonFrom: 'No reason given.',
      lesson: 'Every lost deal needs a reason.',
      says: 'Kamau Electricals was lost, and no reason was given.',
    });
  });
  it('a deal given up after no reply is lost with that reason, in the rep\'s words', () => {
    const upper = { name: 'Upper Hill Offices', stage: 'Contacted', ownerParticipantId: KEVIN, fields: null };
    const d = theDealWasDropped(upper, [line("Upper Hill Offices: I've stopped chasing them. I called three times with no reply, so I'm moving on.", '2026-10-15')], { lastStage: 'Won' })!;
    expect(theLostDeal('Upper Hill Offices', d, 'Kevin').reason).toBe("Upper Hill Offices: I've stopped chasing them. I called three times with no reply, so I'm moving on.");
  });
  it('a reason that came in with a document is shown by proof', () => {
    const d = theDealWasDropped(KAMAU, [line('Kamau Electricals said no because they already buy from Aqua Pure.', '2026-10-19', { anchoredDocumentId: 'doc-1' })], { lastStage: 'Won' })!;
    expect(theLostDeal('Kamau Electricals', d, 'Kevin').reasonFrom).toBe('Proof shows it.');
  });
  it('a reader who may not read the rep\'s words reads only that it was lost', () => {
    const d = theDealWasDropped(KAMAU, [line("Kamau Electricals is not interested, they have signed with Aqua Pure.", '2026-10-19')], { lastStage: 'Won' })!;
    expect(theLostLine('Kamau Electricals', d, null)).toBe('Kamau Electricals was lost.');
    expect(theLostDeal('Kamau Electricals', d, null).reason).toBeNull();
  });
});

/*
 * A LOSS SAID IN ANY WORDS (the Busara demo, B2.4). A deal at Quoted, then "We lost the Lekki Demo Fund deal. They chose a cheaper team.", on
 * WhatsApp in a check-in, or told to Ask. The board kept it at Quoted, with those words beside it. The model is stubbed with what it reads.
 */
describe.each([['in a check-in', 'c-1'], ['to Ask', null]])('a deal said to be lost %s', (_where, checkInId) => {
  const at = new Date('2026-09-22T10:00:00Z');
  const LINE = { id: 'e-lost', participantId: 'p-femi', checkInId, text: 'We lost the Lekki Demo Fund deal. They chose a cheaper team.', recallBased: false, anchoredOrigin: null, anchoredDocumentId: null, disputedAt: null, createdAt: at };
  const base = { groundId: 'g-1', kind: 'deal', stage: 'Quoted', dueAt: null, addedByUserId: null, sourceEntryId: 'e-first', ownerParticipantId: 'p-femi', createdAt: new Date('2026-09-15T10:00:00Z'), updatedAt: at };
  const theDeal = () => ({ ...base, id: 'w-lekki', name: 'Lekki Demo Fund', fields: { Value: '90,000 dollars', _stages: [{ stage: 'Quoted', on: '2026-09-15T10:00:00.000Z', by: 'check-in' }] } as any });
  const read = async (deal: any, records: any[]) => {
    const prisma: any = {
      ground: { findUnique: jest.fn(async () => ({ kindOfWork: 'sales team', workStages: null })) },
      recordEntry: { findMany: jest.fn(async ({ where }: any) => (where.OR ? [] : [LINE])) },
      workItem: { findMany: jest.fn(async () => [{ ...deal, fields: { ...deal.fields } }]), create: jest.fn(), update: jest.fn(async ({ data }: any) => Object.assign(deal, data)) },
    };
    await (new BoardListener(prisma, { extract: jest.fn(async () => ({ records })) } as any) as any).keepTheRecordsFrom({ groundId: 'g-1', checkInId });
    return deal;
  };
  const LOST_READ = [{ lineId: 'e-lost', kind: 'deal', name: 'Lekki Demo Fund', stage: 'Lost', sameAs: 'w-lekki', details: [{ label: 'Why it was lost', value: 'They chose a cheaper team.' }] }];
  const theBoard = (deal: any, reader: readonly [string, string], more = {}) => boardAs({
    ...SALES_RUN, kindOfWork: 'sales team', releaseOneSalesBoard: true, objectives: [], lines: [LINE], recordLines: [LINE, { ...LINE, id: 'e-first', text: 'Ikeja Bakery and Lekki Demo Fund have our quote.', createdAt: base.createdAt }], clock: { now: new Date('2026-09-23T15:00:00Z'), endsAt: new Date('2026-09-30T17:00:00Z') },
    items: [deal, { ...base, id: 'w-other', name: 'Ikeja Bakery', fields: null }], ...more,
  } as any, ...(reader as readonly [string, string]));
  const grid = (b: any) => (b.workRecords ?? []).find((x: any) => x.section === 'Deal grid') ?? {};

  it('is out of the open deals and shown as lost, with the reason, to whoever may read it', async () => {
    const deal = await read(theDeal(), LOST_READ);
    expect(deal.stage).toBe('Lost');
    for (const [reader, reasonFrom] of [[BISI, 'Femi said it.'], [FEMI, 'You said it.']] as const) {
      const b = await theBoard(deal, reader);
      const g = grid(b);
      expect(g.rows.map((r: any) => r.name)).toEqual(['Ikeja Bakery']);
      /* Nothing else on the board still says where it stood: not what is still open, nor what is being chased. */
      expect(JSON.stringify({ ...b, workRecords: null })).not.toMatch(/Lekki Demo Fund (?:is|was) (?:last said to be )?(?:quoted|lost)/i);
      expect(g.lost).toHaveLength(1);
      expect(g.lost[0]).toMatchObject({ name: 'Lekki Demo Fund', on: '2026-09-22', reason: 'They chose a cheaper team.', reasonFrom, says: 'Lekki Demo Fund was lost, because they chose a cheaper team.' });
    }
    const colleague = await theBoard(deal, NGOZI);
    expect(JSON.stringify(colleague)).not.toMatch(/Lekki|cheaper/);
  });

  it('with no reason given, is lost and says that no reason was given', async () => {
    const deal = await read(theDeal(), [{ ...LOST_READ[0], details: [] }]);
    expect(grid(await theBoard(deal, BISI)).lost[0]).toMatchObject({ reason: null, reasonFrom: 'No reason given.', says: 'Lekki Demo Fund was lost, and no reason was given.' });
  });

  it('is not counted as open by the reports, the morning or the day, and is open again once they correct it', async () => {
    const deal = await read(theDeal(), LOST_READ);
    const db: any = { workItem: { findMany: async () => [deal] }, recordEntry: { findMany: async () => [LINE] }, groundParticipant: { findMany: async () => [] }, ground: { findUnique: async () => null } };
    expect((await theDealsOnRecord(db, 'g-1', {}))[0].dropped).toMatchObject({ on: '2026-09-22', because: 'they chose a cheaper team' });
    /* Lost is not a move forward in the week's numbers: it is said on its own. */
    expect(theMovesBetween(theStagesKept(deal.fields), new Date('2026-09-20T00:00:00Z'), new Date('2026-09-23T00:00:00Z'))).toEqual([]);
    /* Read again after a correction, the same lines no longer say it was lost. */
    const again = await read(deal, [{ lineId: 'e-lost', kind: 'deal', name: 'Lekki Demo Fund', sameAs: 'w-lekki' }]);
    expect(again.stage).toBe('Quoted');
    expect(again.fields).not.toHaveProperty('Why it was lost');
  });
});

it('Lost is a stage a line may give a deal, and no other kind of work', () => {
  const lines = [{ id: 'e1', participantId: 'p', text: 'We lost the pump audit.' }];
  expect(theRecordsPrompt('sales team')).toContain('Lost is a deal that is over with no sale, in whatever words');
  expect(onlyRecordsTheLinesSay('sales team', [{ lineId: 'e1', kind: 'deal', name: 'pump audit', stage: 'Lost' }], lines, null)[0].stage).toBe('Lost');
  expect(onlyRecordsTheLinesSay('engineering release', [{ lineId: 'e1', kind: 'task', name: 'pump audit', stage: 'Lost' }], lines, null)[0].stage).toBeNull();
});

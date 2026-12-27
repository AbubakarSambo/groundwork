import { GroundsService } from './grounds.service';
import { readTheClassification, THE_CLASSIFICATION_SCHEMA, theClassifierPrompt } from '../entry/which-situation-this-is';
import { WHAT_AN_ITEM_MAY_BE, whatEachItemIs } from '../board/what-each-item-is';

/**
 * THE KIND OF BOARD IS CHOSEN STEADILY, BY FIT (fix plan 12, P5: D-12-R12-02). S3-12, four kiosks handed over to the water committees with
 * bank accounts, training and inspections, moved between "a government programme", "an office's open items" and "a funded project" on the
 * same record, because the read named the board as a free choice. And after a switch the board read "No item is on record yet. 0 items"
 * for about three minutes while nine items were on record, filed under the old board's kind of item.
 *
 * The read now counts what each board would list from what the check-in tracks; the board is the highest count, and a tie keeps the
 * board the check-in has. A new board's items are filed for it in the same step as the kind is written.
 */
const FUNDED = 'a funded project';
const OFFICE = "an office's open items";
const GOVT = 'a government programme';

describe('the board is the highest count of what it would list, read in code', () => {
  it('the read is asked for a count for every board', () => {
    expect(THE_CLASSIFICATION_SCHEMA.input_schema.required).toContain('scores');
    expect(theClassifierPrompt('')).toContain('Give every choice its count in scores, each thing counted only where it belongs on that board, and give as the board the one with the highest count.');
  });

  it('the highest count decides, whatever board the read named', () => {
    const read = readTheClassification({ scenario: 'TEAM_UPDATES', confidence: 'high', kind: GOVT, workDescribed: true, scores: [{ board: GOVT, lists: 4 }, { board: FUNDED, lists: 9 }, { board: OFFICE, lists: 7 }] });
    expect(read?.kind).toBe(FUNDED);
  });

  it('S3-12 read three times with counts that tie keeps the board it has, every time', () => {
    const answers = [
      { kind: OFFICE, scores: [{ board: FUNDED, lists: 9 }, { board: OFFICE, lists: 9 }, { board: GOVT, lists: 3 }] },
      { kind: GOVT, scores: [{ board: FUNDED, lists: 8 }, { board: OFFICE, lists: 8 }, { board: GOVT, lists: 8 }] },
      { kind: FUNDED, scores: [{ board: FUNDED, lists: 9 }, { board: OFFICE, lists: 6 }] },
    ];
    const kinds = answers.map((a) => readTheClassification({ scenario: 'TEAM_UPDATES', confidence: 'high', workDescribed: true, ...a }, FUNDED)?.kind);
    expect(kinds).toEqual([FUNDED, FUNDED, FUNDED]);
  });

  it('a board moves only when another would list more', () => {
    expect(readTheClassification({ scenario: 'TEAM_UPDATES', confidence: 'high', kind: FUNDED, scores: [{ board: FUNDED, lists: 9 }, { board: GOVT, lists: 2 }] }, GOVT)?.kind).toBe(FUNDED);
  });

  it('an answer with no counts is read as before, by the board it names', () => {
    expect(readTheClassification({ scenario: 'TEAM_UPDATES', confidence: 'high', kind: OFFICE })?.kind).toBe(OFFICE);
  });
});

/*
 * FIX PLAN 13, Q5 (D-02-R13-02, D-12-R12-02). Where the record holds items, the count is of every one of them, by the kinds of item each
 * board lists; a board that lists none of them counts nothing; and the situation's own board, which lists no items, is never the board of
 * a check-in that holds some (Hafsah, 27 November).
 */
describe('where the record holds items, each board is counted by the items it would list', () => {
  const OWN = "the situation's own board";
  it('the Kitengela cold room, with its two incidents on record, gets the board that lists incidents, not the situation\'s own', () => {
    const read = readTheClassification({ scenario: 'ACUTE_SHOCK', confidence: 'high', kind: OWN, workDescribed: true, scores: [{ board: OWN, lists: 5 }, { board: 'distribution operations', lists: 2 }] }, OWN, [['incident'], ['incident']]);
    expect(read?.kind).toBe('distribution operations');
    expect(read?.ownBoard).toBeUndefined();
  });

  /* Q5b (D-12-R12-02): each item is counted by what it is, never by the board it was filed under. S3-12's nine items are all filed as office
     items; read for what they are, the four kiosks, the training and the minutes are milestones, the account and the transfer form money. */
  const S3_12 = [['milestone'], ['milestone'], ['milestone'], ['milestone'], ['milestone'], ['milestone'], ['money'], ['money'], []];
  it('S3-12, nine items all filed as office items, goes to a funded project, and a tie with client delivery goes by the read\'s count', () => {
    const read = readTheClassification({ scenario: 'PULSE_CHECK', confidence: 'high', kind: GOVT, scores: [{ board: FUNDED, lists: 9 }, { board: 'client delivery', lists: 7 }, { board: OFFICE, lists: 9 }, { board: GOVT, lists: 4 }] }, OFFICE, S3_12);
    expect(read?.kind).toBe(FUNDED);
  });

  /* Retest 33 (D-10-R26-01, D-11-04): this gave the open items' board by rule, so S07's roll-out, S12's pump and S3-10's break-in got the generic
     board once one item was read as none of the kinds. Where no kind's board lists the items, the read of the whole check-in decides. */
  it('where no kind\'s board lists any of the items, the read of the whole check-in decides, never the open items\' board by rule', () => {
    const nothingElse = S3_12.map((): string[] => []);
    expect(readTheClassification({ scenario: 'PULSE_CHECK', confidence: 'high', kind: FUNDED, scores: [{ board: FUNDED, lists: 9 }, { board: OFFICE, lists: 6 }] }, OFFICE, nothingElse)?.kind).toBe(FUNDED);
    /* S07 Vendor portal: three owned, dated targets for a software roll-out, and an item read as none of the kinds. */
    expect(readTheClassification({ scenario: 'NEW_PROJECT', confidence: 'high', kind: 'client delivery', scores: [{ board: 'client delivery', lists: 3 }, { board: OFFICE, lists: 0 }] }, OFFICE, [[]])?.kind).toBe('client delivery');
    /* The read may still find the open items' board fits best: it is chosen by the count, like any other. */
    expect(readTheClassification({ scenario: 'COLLECTIONS', confidence: 'high', kind: OFFICE, scores: [{ board: OFFICE, lists: 2 }, { board: FUNDED, lists: 0 }] }, OFFICE, [[]])?.kind).toBe(OFFICE);
  });

  it('S3-10, a break-in at a studio\'s stand with its police report on record, gets the situation\'s own board, not the open items\' or distribution operations', () => {
    const read = readTheClassification({ scenario: 'ACUTE_SHOCK', confidence: 'high', kind: OWN, workDescribed: true, scores: [{ board: OWN, lists: 1 }, { board: 'distribution operations', lists: 0 }, { board: OFFICE, lists: 0 }] }, OFFICE, [[]]);
    expect(read).toEqual({ scenario: 'ACUTE_SHOCK', confidence: 'high', ownBoard: true });
  });

  it('the read of what each item is is never told the board it is filed under, and is never offered "an open item"', () => {
    expect(WHAT_AN_ITEM_MAY_BE).toEqual(expect.arrayContaining(['milestone', 'money', 'stakeholder', 'project', 'incident']));
    expect(WHAT_AN_ITEM_MAY_BE).not.toContain('office item');
  });

  /* Fix round 29 (D-10-R26-01): S3-10's police report after the Watamu break-in was read as a release's task, so the break-in got the engineering board.
     Retest 33: it was then read as an incident, which only the distribution operations board lists, at a studio that runs no sites. The event and
     the steps taken about it are read as none, unless the organisation's own work is the work of the board that lists them. */
  it('the read of what each item is reads it as part of the check-in\'s own work, and the organisation\'s', async () => {
    const model = { extract: jest.fn(async () => ({ items: [{ id: 'w1', is: [] }] })) };
    expect((await whatEachItemIs(model, [{ id: 'w1', kind: 'task', name: 'police report' }], 'Tell Amani privately what you saw when you closed up the Watamu pop-up stand.'))![0].is).toEqual([]);
    expect((model.extract.mock.calls[0] as any[])[0]).toContain("an item is a kind only where the check-in's own work is the work of a board that lists it, never because its name could be one. A check-in about one thing that happened, such as a break-in, a theft or an accident, is about that event: the event and the steps taken about it, such as a police report, are none, unless the organisation's own work is the work of the board that lists them.");
  });

  it('with no items on record the read\'s own count decides, and the situation\'s own board may be given', () => {
    const read = readTheClassification({ scenario: 'ACUTE_SHOCK', confidence: 'high', kind: OWN, scores: [{ board: OWN, lists: 3 }, { board: 'distribution operations', lists: 1 }] }, null, []);
    expect(read?.ownBoard).toBe(true);
  });
});

describe('a new board\'s items are filed for it in the same step as the board changes', () => {
  function theKiosks() {
    const ground: any = { id: 'g-s3-12', label: 'S3-12 Chemka kiosk handover', brief: 'Four kiosks handed over to the community water committees.', kindOfWork: OFFICE, kindOfWorkSetBy: 'read', scenario: 'TEAM_UPDATES', objectives: [], participants: [] };
    /* Two kiosks were filed as milestones by an earlier read, so the funded project's board lists more of the record than the open items'. */
    const items: any[] = [
      { id: 'w1', kind: 'milestone', name: 'Chemka 1', stage: 'Done' },
      { id: 'w2', kind: 'milestone', name: 'Chemka 2', stage: 'Started' },
      { id: 'w3', kind: 'office item', name: 'Water committee', stage: null },
    ];
    const written: string[] = [];
    const asked: string[] = [];
    const prisma: any = {
      ground: {
        findUnique: jest.fn(async () => ground),
        updateMany: jest.fn(async (a: any) => { written.push(`board ${a.data.kindOfWork}`); Object.assign(ground, a.data); return { count: 1 }; }),
      },
      workItem: {
        findMany: jest.fn(async () => items),
        update: jest.fn(async ({ where, data }: any) => { written.push(`${where.id} ${data.kind}`); Object.assign(items.find((i) => i.id === where.id), data); }),
      },
    };
    const extract = jest.fn(async (system: string, history: any[]) => (system.includes('Say what each item itself is')
      ? (asked.push(history[0].content), { items: [{ id: 'w1', is: ['milestone'] }, { id: 'w2', is: ['milestone'] }, { id: 'w3', is: ['stakeholder'] }, { id: 'w9', is: ['milestone'] }] })
      : { scenario: 'TEAM_UPDATES', confidence: 'high', kind: FUNDED, workDescribed: true, scores: [{ board: FUNDED, lists: 9 }, { board: OFFICE, lists: 5 }] }));
    const emitted: string[] = [];
    const svc = new GroundsService(prisma, {} as any, {} as any, { emit: (name: string) => emitted.push(name) } as any, {} as any, {} as any, { extract } as any);
    return { svc, items, written, emitted, asked };
  }

  it('S3-12 moving to the funded project board has its kiosks on the plan and the committee as a stakeholder at once', async () => {
    const o = theKiosks();
    await o.svc.readTheKindOfWork('g-s3-12');
    console.log(`WHAT IS WRITTEN, IN ORDER\n${o.written.join('\n')}`);
    expect(o.written).toEqual([`board ${FUNDED}`, 'w3 stakeholder']);
    expect(o.items.map((i) => i.kind)).toEqual(['milestone', 'milestone', 'stakeholder']);
    /* One read of what each item is, given the items without the board they were filed under; the count and the filing both take it. */
    expect(o.asked).toEqual(['[w1] Chemka 1, Done\n[w2] Chemka 2, Started\n[w3] Water committee']);
    /* The full read of every check-in still follows. */
    expect(o.emitted.length).toBe(1);
  });
});

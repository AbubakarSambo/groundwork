import { theDifferencesTheReplyRaised, theDifferencesOf } from './the-reconciliation-runs';
import { DID_THE_REPLY_RAISE_IT_PROMPT } from './the-reconciliation-runs';

/**
 * A DIFFERENCE IS MARKED ASKED WHEN THE REPLY RAISES IT, AS THE MODEL READS THE REPLY (the final review, item 4).
 *
 * It was marked asked only when the reply held the product's own amount string, so a reply that asked "Could you add the repair line to the
 * week 2 total?" in its own words left it "not asked": the next turn was told nobody had asked her, which was untrue, and she could be
 * asked twice. Whether the reply raised it is now the model's reading of the reply, with no string match either way.
 */
function aWorld() {
  const rows: any[] = [{
    id: 'd1', key: 'w02-total', cause: 'a total that differs from its lines', minorUnits: 3_875_000, currency: 'KES', periodTo: new Date('2026-11-13T00:00:00Z'),
    state: 'not explained yet', lastAsked: null, lastAskedAt: null, firstSeenAt: new Date('2026-11-13T00:00:00Z'),
    lines: [
      { side: 'document', role: 'the stated total', documentId: 'doc', document: 'spend sheet for week 2', where: 'F16', date: '2026-11-13', ref: '', what: 'Total spent this week', minorUnits: 26_420_000, sentBy: 'p-amara' },
      { side: 'document', role: 'left out', documentId: 'doc', document: 'spend sheet for week 2', where: 'row 15', date: '2026-11-12', ref: '', what: 'Generator repair', minorUnits: 3_875_000, sentBy: 'p-amara' },
    ],
  }];
  return {
    rows,
    db: { difference: { findMany: async () => rows, update: async ({ where, data }: any) => Object.assign(rows.find((r) => r.id === where.id), data) } },
  };
}
const ON = new Date('2026-11-14T09:00:00Z');
const IN_HER_OWN_WORDS = 'Thanks. One thing on the week 2 sheet: the generator repair is not in the total. Could you add it and send the sheet again?';

describe('whether the reply put the difference to her', () => {
  it('a reply that asks in its own words, with no figure, is read as raising it, and she is not asked again', async () => {
    const { db, rows } = aWorld();
    const reader = { extract: jest.fn(async () => ({ raised: [1] as number[] })) } as any;
    await theDifferencesTheReplyRaised(db, { groundId: 'g', participantId: 'p-amara', reply: IN_HER_OWN_WORDS, theirWords: 'Here is week 2.', on: ON }, reader);
    expect(rows[0].lastAskedAt).toEqual(ON);
    expect(rows[0].lastAsked).toBe(IN_HER_OWN_WORDS);
    /* The model is given the reply and the difference in words, and asked what the reply means. */
    const [system, messages] = reader.extract.mock.calls[0] as any[];
    expect(system).toBe(DID_THE_REPLY_RAISE_IT_PROMPT);
    expect(messages[0].content).toContain(IN_HER_OWN_WORDS);
    expect(messages[0].content).toContain('The total leaves out Generator repair for KES 38,750, in row 15.');
  });

  it('a reply that holds the amount but is read as about something else is not marked asked', async () => {
    const { db, rows } = aWorld();
    const reader = { extract: jest.fn(async () => ({ raised: [] as number[] })) } as any;
    await theDifferencesTheReplyRaised(db, { groundId: 'g', participantId: 'p-amara', reply: 'You paid KES 38,750 for the van hire, thank you.', theirWords: '', on: ON }, reader);
    expect(rows[0].lastAskedAt).toBeNull();
    expect((await theDifferencesOf(db, 'g'))[0].lastAsked).toBeNull();
  });

  it('a difference put to nobody else is never read for somebody else\'s reply', async () => {
    const { db, rows } = aWorld();
    const reader = { extract: jest.fn(async () => ({ raised: [1] as number[] })) } as any;
    await theDifferencesTheReplyRaised(db, { groundId: 'g', participantId: 'p-other', reply: IN_HER_OWN_WORDS, theirWords: '', on: ON }, reader);
    expect(reader.extract).not.toHaveBeenCalled();
    expect(rows[0].lastAskedAt).toBeNull();
  });
});

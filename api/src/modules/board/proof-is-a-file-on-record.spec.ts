import { whatIsProvedOfTheLinesSaid } from '../conversation/the-lines-said';
import { theThingsWithProof } from '../reports/the-weekly-report';

/**
 * PROOF IS A FILE OR A PHOTO ON RECORD, NOTHING ELSE (fix round 25, cause C: D-04-R25-01, D-04-R25-02).
 *
 * On R04 Harriet confirmed Daniel's three lines and nobody sent a file, and the board read "All 3 things people said have a photo or
 * document behind them." and "3 of 3 documented". A confirmation, a reference typed in a line and a line another line agrees with are said
 * as what they are where the line is read; only a file counts as proof. Made-up names.
 */
const LINES = [
  { id: 'l1', participantId: 'p-daniel', text: 'Borehole 1 is drilled.', createdAt: new Date('2027-01-18T09:00:00Z'), standing: 'proved', confirmedAt: new Date('2027-01-19T09:00:00Z'), anchoredDocumentId: null },
  { id: 'l2', participantId: 'p-daniel', text: 'Borehole 2 is drilled.', createdAt: new Date('2027-01-18T09:01:00Z'), standing: 'proved', confirmedAt: new Date('2027-01-19T09:00:00Z'), anchoredDocumentId: null },
  { id: 'l3', participantId: 'p-daniel', text: 'Boreholes 3 and 4 are next week because the generator is in Lira.', createdAt: new Date('2027-01-18T09:02:00Z'), standing: 'proved', confirmedAt: new Date('2027-01-19T09:00:00Z'), anchoredDocumentId: null },
  { id: 'l4', participantId: 'p-daniel', text: 'The pump invoice is KES 48,000, ref MPX7Q2.', createdAt: new Date('2027-01-18T09:03:00Z'), standing: null, confirmedAt: null, anchoredDocumentId: null, recallBased: false, anchoredOrigin: 'typed' },
];

function aPrisma(withAFile: boolean) {
  const rows = LINES.map((l) => (withAFile && l.id === 'l1' ? { ...l, confirmedAt: null, anchoredDocumentId: 'd-photo' } : l));
  return {
    recordEntry: {
      findMany: async ({ where }: any) => rows.filter((r) => (where?.standing ? r.standing === where.standing : true) && !(r as any).disputedAt)
        .filter((r) => !where?.OR || where.OR.some((o: any) => (o.anchoredDocumentId?.in ?? []).includes(r.anchoredDocumentId) || (o.id?.in ?? []).includes(r.id))),
    },
    itemEvidence: { findMany: async () => [] },
    workItem: { findMany: async () => [] },
  };
}

const said = (p: { said: number; proved: number }) => theThingsWithProof(p.said, p.proved, false, '')!.says;

describe('proof is a file or a photo on record, nothing else', () => {
  it('three lines confirmed by Harriet and one typed reference, no file: the lead reads that none has a photo or document behind it', async () => {
    const p = await whatIsProvedOfTheLinesSaid(aPrisma(false), { groundId: 'g1' } as any, LINES as any);
    expect(p).toMatchObject({ said: 4, proved: 0 });
    expect(said(p)).toBe('None of the 4 things people said have a photo or document behind them yet.');
  });

  it('a photo sent for one of them: that one is counted, and only that one', async () => {
    const p = await whatIsProvedOfTheLinesSaid(aPrisma(true), { groundId: 'g1' } as any, LINES as any);
    expect(p).toMatchObject({ said: 4, proved: 1 });
    expect(said(p)).toBe('1 of the 4 things people said has a photo or document behind it.');
  });
});

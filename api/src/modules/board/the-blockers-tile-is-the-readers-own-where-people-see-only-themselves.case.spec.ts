import { boardAs, SALES_RUN, A_RELEASED_REPORT, BISI, NGOZI, FEMI, JUMA, type Setup } from './the-switchboards-sections-harness';

/**
 * THE BLOCKERS TILE NAMES ONLY THE READER'S OWN WAITS WHERE PEOPLE SEE ONLY THEMSELVES (run-25, loans).
 *
 * Sunday, a borrower where borrowers do not see each other, read on his board's quick read "Work is held up by the
 * grinding machine, which waits on the supplier.": Musa's wait. The header above it already said nothing was in
 * his way. Read here on the served board, on the sales run with people kept apart, as each reader: Ngozi waits on
 * Mr. Adebayo, Femi on the customers' bank statements.
 */
const HIDDEN: Setup = { ...SALES_RUN, peersVisibleToEachOther: false, report: A_RELEASED_REPORT };
const blockersTile = async (reader: readonly [string, string]) => (await boardAs(HIDDEN, reader[0], reader[1])).quickRead.find((t: any) => t.label === 'Blockers');

describe('the Blockers tile on the board, where people see only themselves', () => {
  it('Ngozi, with no wait of her own, as Sunday had none, reads that nothing holds her up, never Femi\'s bank statements', async () => {
    const noWaitOfHers: Setup = { ...HIDDEN, dependencies: (HIDDEN.dependencies ?? []).filter((d: any) => d.fromParticipantId !== 'p-ngozi') };
    const t = (await boardAs(noWaitOfHers, ...NGOZI)).quickRead.find((x: any) => x.label === 'Blockers');
    expect(t.value).toBe('None');
    expect(JSON.stringify(t)).not.toMatch(/bank statements/);
  });

  it('Ngozi reads her own wait, never Femi\'s bank statements', async () => {
    const t = await blockersTile(NGOZI);
    expect(JSON.stringify(t)).not.toMatch(/bank statements/);
    expect(t.says).toMatch(/a date for the credit decision/);
  });

  it('Femi reads his own wait', async () => {
    const t = await blockersTile(FEMI);
    expect(t.says).toMatch(/bank statements/);
    expect(JSON.stringify(t)).not.toMatch(/credit decision/);
  });

  /* Changed 21 December 2026 (fix plan 15, U2b, S3-12): the tile read "Blockers: 3" while the page said "5 things are in the way". The tile
     now says the page's own top line, counted from the one list of waits, so the two cannot differ. Each reader still reads only what
     they may: the cases above keep Ngozi and Femi to their own waits. */
  it('Bisi, who runs it, and Juma, an admin who only reads, read the team\'s waits, said as the page says them', async () => {
    for (const reader of [BISI, JUMA]) {
      const b = await boardAs(HIDDEN, reader[0], reader[1]);
      const t = b.quickRead.find((x: any) => x.label === 'Blockers');
      expect(t.says).toBe(b.howItIsGoing.glance.inTheWay.says);
      expect(t.says).toMatch(/bank statements|credit decision/);
      expect(t.value).toBe(String((b.blockers ?? []).length));
    }
  });
});

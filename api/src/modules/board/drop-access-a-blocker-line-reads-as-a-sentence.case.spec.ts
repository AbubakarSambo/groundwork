import { AMINA, RUKIA, JUMA, boardAs, handoff } from './the-switchboards-sections-harness';
import { whatItIsHoldingUp } from './the-blockers';

/**
 * DROP ACCESS (TEST), 18 OCTOBER: TWO BLOCKER LINES THAT DID NOT READ AS SENTENCES.
 *
 * Served on gw_sweep_drop10 under `blockers[].holdingUp` on Grace's board:
 *   "Once it is cleared, He wants five units." (a capital pronoun in the middle of the sentence), and
 *   "Once it is cleared, Joseph Kariuki will for that deal to move forward." (a "will" with no verb after it).
 * Now: "Once it is cleared, he wants five units." and "Once it is cleared, that deal can move forward."
 */
/*
 * Changed (fix plan 15, U7, D-02-R15-05): the board put "Once it is cleared," in front of a stored line and lowered its first letter,
 * which made "Once it is cleared, Otieno Barasa will if socket 22 trips at night, ...". The writer now gives one whole sentence, and it is
 * said as it is; a piece is not said. This used to pin the joined sentences.
 */
describe('Drop Access: a blocker line reads as a sentence', () => {
  it('a whole sentence is said as the writer gave it, and a piece is not said', () => {
    expect(whatItIsHoldingUp('He wants five units.')).toBe('He wants five units.');
    expect(whatItIsHoldingUp('for that deal to move forward')).toBeNull();
    expect(whatItIsHoldingUp('if socket 22 trips at night, Otieno can call the electrician directly')).toBeNull();
  });

  const SETUP = { dependencies: [handoff('d1', 'p-rukia', 'an answer on the price', { onParticipantId: 'p-amina', then: 'He wants five units.' })] };
  const holdingUp = (b: any) => ((b.blockers ?? []) as any[]).map((x) => x.holdingUp).filter(Boolean);

  it.each([['Amina, who runs it', AMINA], ['Rukia, who is waiting', RUKIA], ['Juma, an admin who only reads', JUMA]])('%s reads the whole sentence on the board', async (_who, [user, role]) => {
    const b = await boardAs(SETUP, user, role);
    const lines = holdingUp(b);
    expect(lines).toEqual(['He wants five units.']);
    expect(JSON.stringify(b)).not.toMatch(/Once it is cleared/);
  });
});

import { AMINA, RUKIA, JUMA, boardAs, handoff } from './the-switchboards-sections-harness';
import { whatItIsHoldingUp } from './the-blockers';

/**
 * ITEM 18 (THE ONBOARDING AND PROJECT BOARDS): WHAT A WAIT HOLDS UP IS NEVER AN ORDER WITH NOBODY IN IT.
 *
 * Served from the local test database on 2 October 2026, under `blockers[].holdingUp`:
 *   Tobi read "Once it is cleared, lead the client meetings." (an order with nobody in it).
 *
 * Changed (fix plan 15, U7, D-02-R15-05): the person used to be put in front of the piece ("Once it is cleared, you will lead the client
 * meetings."), and each new shape of piece needed another rule. The extraction writer now gives one whole sentence with its own subject,
 * and the board says it whole; a piece stored before that is not said.
 */
describe('item 18: what a wait holds up is a whole sentence or nothing', () => {
  it('a piece is never said, a whole sentence is said as it is', () => {
    expect(whatItIsHoldingUp('lead the client meetings')).toBeNull();
    expect(whatItIsHoldingUp('submit the request to Finance for approval')).toBeNull();
    expect(whatItIsHoldingUp('The client meetings can start.')).toBe('The client meetings can start.');
  });

  const SETUP = { dependencies: [handoff('d1', 'p-rukia', 'an invitation to lead a client meeting', { onParticipantId: 'p-amina', then: 'The client meetings can start.' })] };
  const holdingUp = (b: any) => ((b.blockers ?? []) as any[]).map((x) => x.holdingUp).filter(Boolean);

  it.each([['Rukia, who is waiting', RUKIA], ['Amina, who runs it', AMINA], ['Juma, an admin who only reads', JUMA]])('%s reads the whole sentence', async (_who, [user, role]) => {
    const b = await boardAs(SETUP, user, role);
    expect(holdingUp(b)).toEqual(['The client meetings can start.']);
    expect(JSON.stringify(b)).not.toMatch(/Once it is cleared/);
  });
});

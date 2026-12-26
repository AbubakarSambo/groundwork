import { boardAs, answered, AMINA, BARAKA, RUKIA, JUMA, SETUP_ADMIN, handoff } from './the-switchboards-sections-harness';
import { whatItIsHoldingUp } from './the-blockers';

/**
 * REQUEST 115 (e): "Once it is cleared, I will ask Chandarana for the signed agreement on 2 October when
 * they decide." was a blocker line in the first person with no name, so nobody could tell who "I" was.
 *
 * Changed (fix plan 15, U7, D-02-R15-05): the extraction writer now gives what a wait holds up as one whole sentence with the work as
 * its subject, and the board says it as it is. A line in somebody's own "I" is not a sentence the product can say, so it is not said
 * at all, to any reader; the wait above it already says what is in the way. This used to pin the quoted or rewritten "I" line.
 */
const MINE = 'I will ask Chandarana for the signed agreement on 2 October when they decide.';
const WHOLE = 'The signed agreement can be requested from Chandarana on 2 October.';
const setupWith = (then: string) => ({
  createdByUserId: 'u-setup',
  checkIns: [answered('p-rukia', 1), answered('p-baraka', 1)],
  turns: [{ checkInId: 'c1-p-baraka', content: `I am waiting on Rukia for the discount decision. ${MINE}` }],
  dependencies: [handoff('d-baraka', 'p-baraka', 'the discount decision', { onParticipantId: 'p-rukia', status: 'BLOCKING', then, sourceCheckInId: 'c1-p-baraka' })],
});
const holdingUp = (board: any) => (board.blockers ?? []).find((b: any) => b.id === 'd-baraka')?.holdingUp;
const READERS = [AMINA, SETUP_ADMIN, JUMA, BARAKA, RUKIA] as (readonly [string, string])[];

describe('request 115 (e): what a blocker holds up never has a nameless "I"', () => {
  it('every reader reads the whole sentence as the writer gave it', async () => {
    for (const reader of READERS) expect(holdingUp(await boardAs(setupWith(WHOLE) as any, ...reader))).toBe(WHOLE);
  });

  it('no reader is sent a first-person line', async () => {
    for (const reader of READERS) expect(holdingUp(await boardAs(setupWith(MINE) as any, ...reader)) ?? null).toBeNull();
  });

  it('nothing is put together from pieces', () => {
    expect(whatItIsHoldingUp(MINE)).toBeNull();
    expect(whatItIsHoldingUp('the delivery can go out')).toBeNull();
    expect(whatItIsHoldingUp('The delivery can go out.')).toBe('The delivery can go out.');
  });
});

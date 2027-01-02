import { boardAs, answered, handoff, AMINA, RUKIA, BARAKA } from './the-switchboards-sections-harness';
import { aNameSaidAgainInOneSentence } from '../reports/a-name-said-twice-in-a-row';

/**
 * A PERSON WAITING MAY BE NAMED TO THE OTHERS IN THE SAME CHECK-IN (Hafsah, 22 December 2026; fix plan 23, CC3, item 2).
 *
 * S3-12, the Chemka kiosk handover: Mercy waited on Lilian for "a reminder to Janet about Mercy's leave form", and the board read "Mercy
 * Jeptoo has been waiting on you for a reminder to Janet about their own leave form", which reads as Janet's. The name said once
 * (aNameSaidAgainInOneSentence) turned "Mercy's" into "their own" because Janet is not on the check-in. Now any other name before it keeps
 * the owner's name. Who may read who waits is unchanged: a check-in that keeps its people from each other still names nobody.
 */
const WAIT = handoff('d-1', 'p-rukia', 'a reminder to Janet about Rukia Mwangi’s leave form', { onParticipantId: 'p-amina' });
const setup = (more: Record<string, any> = {}) => ({ checkIns: [answered('p-rukia', 1), answered('p-baraka', 1)], dependencies: [WAIT], ...more });
const read = async (s: any, reader: readonly [string, string]) => JSON.stringify(await boardAs(s, ...reader));

describe('what Rukia waits for keeps her name, for every reader who may read who waits', () => {
  it('Amina, who runs it, reads "Rukia Mwangi’s leave form" in every sentence, never "their own"', async () => {
    const t = await read(setup(), AMINA);
    expect(t).toContain('Rukia Mwangi has checked in, and is waiting on you for a reminder to Janet about Rukia Mwangi’s leave form. Rukia Mwangi said so on 3 September.');
    expect(t).not.toContain('their own leave form');
  });

  it('Baraka, in the same check-in, never reads "their own leave form"', async () => {
    const t = await read(setup(), BARAKA);
    expect(t).not.toContain('their own leave form');
  });

  it('Rukia reads it as hers', async () => {
    const t = await read(setup(), RUKIA);
    expect(t).not.toContain('their own leave form');
  });

  it('where the check-in keeps its people from each other, Baraka is not told who waits', async () => {
    const t = await read(setup({ peersVisibleToEachOther: false }), BARAKA);
    expect(t).not.toMatch(/Rukia Mwangi (?:has been|is) waiting/);
  });
});

describe('the name said once', () => {
  it('keeps the owner\'s name where another name stands before it, on the check-in or not', () => {
    expect(aNameSaidAgainInOneSentence('Mercy Jeptoo has been waiting for a reminder to Janet about Mercy Jeptoo’s leave form.', ['Mercy Jeptoo']))
      .toBe('Mercy Jeptoo has been waiting for a reminder to Janet about Mercy Jeptoo’s leave form.');
  });
  it('and still says "their own" where nobody else is named', () => {
    expect(aNameSaidAgainInOneSentence('Grace Oyelaran took a loan to get a freezer for Grace\'s business.', ['Grace Oyelaran']))
      .toBe('Grace Oyelaran took a loan to get a freezer for their own business.');
  });
});

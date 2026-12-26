/**
 * THE REPORT IS GIVEN WHO HOLDS EACH DEPOT, FROM THE ONE COUNT (Msingi round 7, U5; group H, 6 December 2026).
 *
 * Baraka's Today read "Nobody holds an individual target or share of the 4 depots moving onto Ledgerline yet" and "You need to assign each
 * of the 4 depots", written by the report, though he gave each person their depots at setup. The report is now handed the count every page
 * reads, and who holds each, as far as everybody in the check-in may read it.
 */
import { readFileSync } from 'fs';
import { join } from 'path';
import { aCountFromItsItemsForTheReport } from './a-count-from-its-items-for-the-report';

const DEPOTS = {
  thing: 'depots', done: 'live',
  says: 'Three of the four depots are said to be live (Nairobi, Nakuru and Kisumu). Proof is in for none of them yet.',
  shares: [
    { participantId: 'p-kito', items: [{ name: 'Nakuru', said: true, proven: false }] },
    { participantId: 'p-lerato', items: [{ name: 'Kisumu', said: true, proven: false }, { name: 'Mombasa', said: false, proven: false }] },
    { participantId: 'p-tobi', items: [{ name: 'Nairobi', said: true, proven: false }] },
  ],
};
const LABELS: Record<string, string> = { 'p-kito': 'Participant A', 'p-lerato': 'Participant B', 'p-tobi': 'Participant C' };
const NAME = 'Move the 4 depots onto Ledgerline';

describe('what the report is told about the depots', () => {
  it('where each person sees only their own share, it reads that each depot is held, and not by whom', () => {
    expect(aCountFromItsItemsForTheReport(NAME, DEPOTS, 4, false, (id) => LABELS[id])).toBe(
      'THE RECORD\'S COUNT FOR "Move the 4 depots onto Ledgerline": Three of the four depots are said to be live (Nairobi, Nakuru and Kisumu). Proof is in for none of them yet. The lead has given each of the four depots to one person in the check-in, as that person\'s own share.',
    );
    expect(aCountFromItsItemsForTheReport(NAME, DEPOTS, 4, false, (id) => LABELS[id])).not.toMatch(/Participant/);
  });

  it('where everybody sees every target, it reads who holds which, by the roster\'s labels', () => {
    const said = aCountFromItsItemsForTheReport(NAME, DEPOTS, 4, true, (id) => LABELS[id]);
    expect(said).toContain('Participant A holds Nakuru, which is said to be live.');
    expect(said).toContain('Participant B holds Kisumu and Mombasa. Kisumu is said to be live, and Mombasa is not yet.');
    expect(said).toContain('Participant C holds Nairobi, which is said to be live.');
    expect(said).not.toMatch(/not been given/);
  });

  it('what nobody was given is said, from the same shares, so the writer never reads a held share as nobody holding one (grouph7 rewrite, 6 December)', () => {
    const three = { ...DEPOTS, one: 'depot', shares: DEPOTS.shares.slice(0, 2) };
    expect(aCountFromItsItemsForTheReport(NAME, three, 4, false, (id) => LABELS[id])).toMatch(/The lead has given three of the four depots to people in the check-in, each to one person as their own share\. One depot has not been given to anyone yet\.$/);
    expect(aCountFromItsItemsForTheReport(NAME, three, 4, true, (id) => LABELS[id])).toMatch(/Participant B holds the Kisumu and Mombasa depots\. .* One depot has not been given to anyone yet\.$/);
  });

  it('a depot nobody was given is not said to be held', () => {
    const one = { ...DEPOTS, shares: [DEPOTS.shares[0]] };
    expect(aCountFromItsItemsForTheReport(NAME, one, 4, false, (id) => LABELS[id])).toMatch(/The lead has given one of the four depots to people in the check-in, each to one person as their own share\. Three depots have not been given to anyone yet\.$/);
    expect(aCountFromItsItemsForTheReport(NAME, { ...DEPOTS, shares: [] }, 4, false, (id) => LABELS[id])).toMatch(/Proof is in for none of them yet\.$/);
  });

  it('the report reads it from the one count every page reads, and no line is filtered out afterwards', () => {
    const source = readFileSync(join(__dirname, 'reports.service.ts'), 'utf8');
    expect(source).toMatch(/const theCountsFromTheItems = countedFromItems/);
    expect(source).toMatch(/aCountFromItsItemsForTheReport\(/);
    expect(source).not.toMatch(/individual target or share/i);
  });
});

import { theParagraph } from './the-direct-morning';

/**
 * EACH CHECK-IN IN BARAKA'S MORNING IS NAMED IN A FULL SENTENCE (Msingi round 8, R8-13).
 *
 * Round 8's mornings read "In “Ledgerline stock system move”. Needs you today: ... In “Depots' spend”. Needs you today: ...". The four
 * labels are Hafsah's exception to the wording rule and stay; the check-in's name before them was a fragment on its own.
 */
const aMorning = (label: string, line: string): any => ({
  groundId: label, label, kind: 'direct',
  parts: [{ key: 'needsYou', heading: 'What needs you today', lead: 'Needs you today:', lines: [{ text: line, rank: 1 }] }],
});

describe("Baraka's morning about two check-ins", () => {
  const { text } = theParagraph([
    aMorning('Ledgerline stock system move', 'The Mombasa scanners are still at the port. Lerato is the one to act on it.'),
    aMorning("Depots' spend", 'The week 2 sheet leaves out the KES 38,750 forklift line. Fatuma is the one to act on it.'),
  ], 1000);

  it('names each check-in in a sentence of its own, with the labels after it', () => {
    expect(text).toBe(
      'Here is where “Ledgerline stock system move” stands. Needs you today: The Mombasa scanners are still at the port. Lerato is the one to act on it. '
      + "Here is where “Depots' spend” stands. Needs you today: The week 2 sheet leaves out the KES 38,750 forklift line. Fatuma is the one to act on it.",
    );
    expect(text).not.toMatch(/In “[^”]*”\./);
  });

  it('names no check-in where there is only one', () => {
    expect(theParagraph([aMorning("Depots' spend", 'Fatuma sent the sheet.')], 1000).text).toBe('Needs you today: Fatuma sent the sheet.');
  });
});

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
      'Here is where “Ledgerline stock system move” stands. Needs you today: 1. The Mombasa scanners are still at the port. Lerato is the one to act on it. '
      + "Here is where “Depots' spend” stands. Needs you today: 2. The week 2 sheet leaves out the KES 38,750 forklift line. Fatuma is the one to act on it.",
    );
    expect(text).not.toMatch(/In “[^”]*”\./);
  });

  it('names no check-in where there is only one', () => {
    expect(theParagraph([aMorning("Depots' spend", 'Fatuma sent the sheet.')], 1000).text).toBe('Needs you today: 1. Fatuma sent the sheet.');
  });

  /* the 19 December demo recording, issue 8: "Tell me more about number 2" opens the second thing the morning numbered, across both check-ins. */
  it('numbers each thing across her check-ins, keeps them in order, and lists them one to a line inside the 24 hours', () => {
    const both = theParagraph([
      aMorning('Ledgerline stock system move', 'The Mombasa scanners are still at the port.'),
      aMorning("Depots' spend", 'The week 2 sheet leaves out the forklift line.'),
    ], 1000);
    expect(both.items).toEqual(['The Mombasa scanners are still at the port.', 'The week 2 sheet leaves out the forklift line.']);
    expect(both.listed).toBe('Here is where “Ledgerline stock system move” stands.\nNeeds you today:\n1. The Mombasa scanners are still at the port.\n\n'
      + "Here is where “Depots' spend” stands.\nNeeds you today:\n2. The week 2 sheet leaves out the forklift line.");
  });
});

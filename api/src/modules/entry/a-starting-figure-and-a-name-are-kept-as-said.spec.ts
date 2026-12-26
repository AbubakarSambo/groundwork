import { theTargets, keepTheTargetsGiven, HOW_A_TARGET_IS_READ, theStartingPointSaid } from '../assistant/the-targets-given-at-set-up';
import { readFileSync } from 'fs';
import { join } from 'path';

/*
 * WHAT ACHIENG SAID IN HER PASTED PLAN IS KEPT AS SHE SAID IT (retest 8 web, Namanga line). D-340W: "He has 6 of the 25 booked already."
 * was said back and shown on the panel, and stored as 0, so the board read "0 of 25." D-347W: she typed "D2W2 Namanga line. Here is my
 * plan ..." and the check-in was named "Namanga line".
 */
describe('a starting figure and a name are kept as she said them', () => {
  it('Hamid\'s 6 of the 25 is kept as where the target stands, never 0', async () => {
    const [t] = theTargets([{ name: 'Containers booked', target: 25, unit: 'containers', whose: 'Hamid Qureshi', soFar: 6 }], [{ name: 'Hamid Qureshi' }]);
    expect(t).toMatchObject({ target: 25, soFar: 6, whose: 'Hamid Qureshi' });
    const board = { createObjective: jest.fn(async () => ({})) };
    await keepTheTargetsGiven(board, 'g1', 'u-achieng', [t], [{ participantId: 'p-hamid', name: 'Hamid Qureshi' }]);
    expect((board.createObjective.mock.calls[0] as any[])[2]).toMatchObject({ name: 'Containers booked', target: 25, ownerParticipantId: 'p-hamid', count: 6 });
    expect(HOW_A_TARGET_IS_READ).toContain('soFar is where it stands now, only where they gave a starting figure ("he has 6 of the 25 booked already" gives 6)');
  });

  it('a target with no starting figure starts with nothing reached', async () => {
    const [t] = theTargets([{ name: 'Containers booked', target: 25, whose: 'team' }], []);
    const board = { createObjective: jest.fn(async () => ({})) };
    await keepTheTargetsGiven(board, 'g1', 'u', [t], []);
    expect((board.createObjective.mock.calls[0] as any[])[2]).not.toHaveProperty('count');
  });

  it('the name she typed first is kept whole, codes and all', () => {
    const src = readFileSync(join(__dirname, 'entry.service.ts'), 'utf8');
    expect(src).toContain('or a name written first, before the rest of their message). Keep it exactly as they wrote it, every word, letter, number and code in it ("D2W2 Namanga line", never "Namanga line").');
  });

  it('the starting point says where each stood when she set it up, so People and setup never reads "Nothing recorded yet"', () => {
    const targets = theTargets([
      { name: 'Containers booked', target: 25, unit: 'containers', whose: 'Hamid Qureshi', soFar: 6 },
      { name: 'Clearance time', target: 24, unit: 'hours', whose: 'team', limit: true, soFar: 27 },
      { name: 'Signed SOP sent', whose: 'team' },
    ], [{ name: 'Hamid Qureshi' }])
    expect(theStartingPointSaid(targets)).toEqual([
      'Containers booked stood at 6 of 25 containers for Hamid Qureshi when the check-in was set up.',
      'Clearance time stood at 27 hours when the check-in was set up, against a limit of 24 hours.',
    ])
  })
});

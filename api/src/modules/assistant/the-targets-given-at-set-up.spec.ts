import { theTargetsInHerSetUp, keepTheTargetsGiven, THE_TARGETS_GIVEN_PROMPT } from './the-targets-given-at-set-up';
import { CHECK_IN_SETUP_PROMPT } from './a-check-in-set-up-by-talking';

/**
 * THE TARGETS GIVEN AT SET-UP, ONE READING AND ONE WRITER (20-day run, day 02, D-247W, D-196, D-166). Achieng set up a check-in on the web,
 * said "keep each under 2,000" and pasted a plan of three goals. The board read "0 of 2,000", "Nobody's name is on the target", and two of
 * the three goals, with Musa's bond renewal lost. The web and the chat set-up now read her targets the same way and keep them through the
 * board's one writer. The model is a stand-in, answering as Gemini would.
 */
const PEOPLE = [{ name: 'Musa Kiprono', participantId: 'p-musa' }, { name: 'Wanjiku Njeri', participantId: 'p-wanjiku' }];

function aBoard() {
  const rows: any[] = [];
  return { rows, board: { createObjective: jest.fn(async (_g: string, _u: string, dto: any) => { rows.push(dto); return dto; }) } };
}

describe('the targets Achieng gave setting it up on the web', () => {
  it('a limit for each person is one limit of their own for every person, and each goal of her plan keeps its owner and its day', async () => {
    const engine = { extract: jest.fn(async () => ({ targets: [
      { name: 'Fuel spent a week', target: 2000, unit: 'KES', whose: 'each', limit: true },
      { name: 'Bond renewal filed', whose: 'Musa', dueOn: '2027-01-29' },
      { name: 'Client visits', target: 6, unit: 'client visits', whose: 'Wanjiku Njeri', dueOn: '2027-01-31' },
      { name: 'Invoices sent on time', target: 40, unit: 'invoices', whose: 'team' },
    ] })) };
    const targets = await theTargetsInHerSetUp(engine, ['Keep each under 2,000 a week on fuel.', 'Plan: Musa files the bond renewal by 29 January. Wanjiku makes 6 client visits by 31 January. 40 invoices sent on time.'], PEOPLE, new Date('2027-01-13T09:00:00Z'));
    const { rows, board } = aBoard();
    expect(await keepTheTargetsGiven(board, 'g1', 'u-achieng', targets!, PEOPLE)).toEqual({ targetsKept: 5, targetsNotKept: 0 });
    expect(rows).toEqual([
      { name: 'Fuel spent a week', target: 2000, unit: 'KES', ownerParticipantId: 'p-musa', direction: 'LIMIT' },
      { name: 'Fuel spent a week', target: 2000, unit: 'KES', ownerParticipantId: 'p-wanjiku', direction: 'LIMIT' },
      { name: 'Bond renewal filed', target: null, unit: null, ownerParticipantId: 'p-musa', dueOn: '2027-01-29' },
      { name: 'Client visits', target: 6, unit: 'client visits', ownerParticipantId: 'p-wanjiku', dueOn: '2027-01-31' },
      { name: 'Invoices sent on time', target: 40, unit: 'invoices', ownerParticipantId: null },
    ]);
    /* She is read with the people in it, so a first name is one of them. */
    expect((engine.extract.mock.calls[0] as any[])[1][0].content).toContain('The people in it: Musa Kiprono, Wanjiku Njeri.');
  });

  it('a reading that did not come back is tried again, and words with no target keep none', async () => {
    expect(await theTargetsInHerSetUp({ extract: async () => null }, ['Keep each under 2,000.'], PEOPLE, new Date())).toBeNull();
    expect(await theTargetsInHerSetUp({ extract: async () => ({ targets: [] }) }, ['Updates on the fleet, please.'], PEOPLE, new Date())).toEqual([]);
  });

  /* D-08-R4-02: "the job is worth 240,000 shillings" was kept only in what R4-08 Diani spa rebrand is for, so its board said nothing about money
     was on record. Both readings are told that what the work is worth is one target the team shares; kept, it is the team's target. */
  it('what the work is worth is read as the team\'s target, and kept as one', async () => {
    expect(CHECK_IN_SETUP_PROMPT).toContain('What the work is worth or must bring in');
    expect(THE_TARGETS_GIVEN_PROMPT).toContain('What the work is worth or must bring in');
    const targets = await theTargetsInHerSetUp({ extract: async () => ({ targets: [{ name: 'Value of the job', target: 240000, unit: 'shillings', whose: 'team' }] }) }, ['The job is worth 240,000 shillings.'], PEOPLE, new Date('2027-01-13T09:00:00Z'));
    const { rows, board } = aBoard();
    expect(await keepTheTargetsGiven(board, 'g1', 'u-achieng', targets!, PEOPLE)).toEqual({ targetsKept: 1, targetsNotKept: 0 });
    expect(rows).toEqual([{ name: 'Value of the job', target: 240000, unit: 'shillings', ownerParticipantId: null }]);
  });

  /* Busara recording, 28 December: Neema opened a sales check-in with "Our one open deal is Afya Demo Fund, about 90,000 dollars, proposal
     sent". The deal was kept as the team's target, so the board asked "Will you reach the 90,000 Afya Demo Fund deal?" after it was lost. */
  it('a deal they hope to win is a deal and never a target, in both readings', () => {
    for (const prompt of [CHECK_IN_SETUP_PROMPT, THE_TARGETS_GIVEN_PROMPT]) {
      expect(prompt).toContain('is a deal and never a target');
      expect(prompt).toContain('It is a target only where they say it is what they aim for');
    }
  });

  it('the chat and the web read a target in the same words', () => {
    const rule = /- targets: ([^\n]*)/.exec(CHECK_IN_SETUP_PROMPT)![1];
    expect(THE_TARGETS_GIVEN_PROMPT).toContain(`Give targets: ${rule}`);
  });
});

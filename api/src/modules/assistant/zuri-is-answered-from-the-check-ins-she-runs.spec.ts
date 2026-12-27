import { CHECK_IN_SETUP_PROMPT, NOTHING_YET, theTurnForTheModel } from './a-check-in-set-up-by-talking';

/*
 * D-19-R4-01 (20-day run, round 4, Zuri by email). "What is the best way to keep on top of what my audit people are doing each week?" got
 * "I can run a weekly check-in with your audit people ... Who should be in it?" while she already ran S20 Audit fieldwork, weekly, with Neema
 * and Omari, and S3-19. Her check-ins were on the model's turn; its instructions told it to lead with a suggestion and never to start from
 * what she runs. They now do. What is checked: what the set-up model is given and told for her question.
 */
describe('Zuri is answered from the check-ins she runs (D-19-R4-01)', () => {
  const runs = {
    live: [
      {
        id: 'g-s20', label: 'S20 Audit fieldwork', brief: 'Each week Neema and Omari tell Zuri what fieldwork they did and what is stuck.', cadence: 'WEEKLY', day: 4,
        people: [
          { participantId: 'p1', email: null, joined: true, isHer: false, name: 'Neema Achieng' },
          { participantId: 'p2', email: null, joined: false, isHer: false, name: 'Omari Juma' },
        ],
      },
    ],
    herNumberIsMissing: false,
  } as any;

  it('her running check-in, with its people, is on the turn the model reads', () => {
    const turn = theTurnForTheModel(NOTHING_YET, [], 'x-zuri', 'Hi, what is the best way to keep on top of what my audit people are doing each week? Zuri', runs);
    expect(turn).toContain('"S20 Audit fieldwork"');
    expect(turn).toContain('Neema Achieng, joined');
    expect(turn).toContain('Omari Juma, not joined yet');
  });

  it('the model is told to start from what she runs before it suggests a new check-in', () => {
    expect(CHECK_IN_SETUP_PROMPT).toContain('Start from what they already run.');
    expect(CHECK_IN_SETUP_PROMPT).toContain('Suggest a new check-in only for work none of theirs covers.');
  });
});

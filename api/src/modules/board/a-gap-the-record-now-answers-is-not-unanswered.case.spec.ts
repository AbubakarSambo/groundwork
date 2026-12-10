import { GroundScenario } from '@prisma/client';
import { boardAs, AMINA } from './the-switchboards-sections-harness';
import { KEEP_THE_TEAM_ON_TRACK } from '../conversation/what-a-check-in-owes';

/**
 * THE DROP ACCESS SHORT RUN (gw_sweep_drop3), ITEM 12, AND MSINGI ROUND 7, R7-12.
 *
 * check_in_gaps held Mercy's "how they are making their number" asked three times and never settled, though she had answered it, and
 * Grace's board read "Mercy Wairimu has not answered it yet". The board then read each gap again from the person's lines, by a word rule
 * and the kinds of line: a second copy of the settle, which could disagree with it (Kito and Imani in round 7 read "has not answered it
 * yet" to a question their first message answered).
 *
 * Changed (R7-12): whether a question was answered is judged once, when the check-in closes, from what the person said
 * (conversation.service.ts, settleTheGaps; proved on Kito's and Imani's words in a-gap-counts-only-what-was-asked.spec.ts). The board
 * reads that answer and nothing else: a gap the settle answered is not served, and one it left open is, whatever the lines say.
 */
const HOW = KEEP_THE_TEAM_ON_TRACK.find((o) => o.id === 'how-the-number-is-made')!.what;
const lines = [
  { id: 'l-1', participantId: 'p-rukia', type: 'PROGRESS', text: "Greenfield is secured for 25 units. And I've got Mama Mboga Mart wanting 2 units. So that's 27 units total.", createdAt: new Date('2026-09-16T10:00:00Z') },
  { id: 'l-2', participantId: 'p-baraka', type: 'PROGRESS', text: 'I sold 25 units.', createdAt: new Date('2026-09-16T11:00:00Z') },
];

describe('the board reads the settle\'s answer about each question', () => {
  it('Rukia\'s question, which the settle judged answered, is not served; Baraka\'s, still open, is', async () => {
    /* The settle answered Rukia's: her row is no longer open, so the board's read of open rows does not hold it. */
    const gaps = [{ participantId: 'p-baraka', what: HOW, firstRound: 1, asked: 3, certain: true }];
    const b = await boardAs({ scenario: GroundScenario.OKR_ALIGNMENT, gaps, lines, releaseOneSalesBoard: true }, ...AMINA);
    const says = (b.stillUnanswered ?? []).map((g: any) => g.says).join(' ');
    console.log(`AMINA READS\n${says}`);
    expect(says).toMatch(/Baraka/);
    expect(says).not.toMatch(/Rukia/);
  });

  it('an open question is served as the settle left it, whatever the person\'s lines say, with the switch on or off', async () => {
    const gaps = [
      { participantId: 'p-rukia', what: HOW, firstRound: 1, asked: 3, certain: true },
      { participantId: 'p-baraka', what: HOW, firstRound: 1, asked: 3, certain: true },
    ];
    for (const releaseOneSalesBoard of [true, false]) {
      const b = await boardAs({ scenario: GroundScenario.OKR_ALIGNMENT, gaps, lines, releaseOneSalesBoard }, ...AMINA);
      const says = (b.stillUnanswered ?? []).map((g: any) => g.says).join(' ');
      expect(says).toMatch(/Baraka/);
      expect(says).toMatch(/Rukia/);
    }
  });
});

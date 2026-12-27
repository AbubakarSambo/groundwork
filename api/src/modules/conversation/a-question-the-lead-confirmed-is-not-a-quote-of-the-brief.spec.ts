import { ConversationService } from './conversation.service';

/*
 * D-329A (20-day run, day 01, retest 17, Halima on D1V Office plants care, check-in 40015b2e). Kevin confirmed four questions word for word.
 * The opener asked the first, "What would you charge each month to water and look after the twelve office plants?", but the brief held the same
 * six words ("water and look after the twelve office plants"), so it was cut twice as a quote of the lead's brief, and the check-in closed
 * after one question. A question the lead confirmed for her is what the check-in tells her, so it is never the brief quoted.
 */
const BRIEF = 'Halima Juma at Safi Cleaners has offered to water and look after the twelve office plants. Get Halima Juma’s terms in her own words before agreeing to the office plants care deal.';
const CONFIRMED = ['What would you charge each month to water and look after the twelve office plants?', 'Which day would your team come?', 'What happens if a plant dies?', 'How long do you want this deal to run?'];

function asHalima(confirmed: string[]) {
  const s: any = Object.create(ConversationService.prototype);
  s.prisma = {
    ground: { findUnique: jest.fn(async () => ({ brief: BRIEF, toldToParticipants: null, scenario: 'AGREEMENT', initiator: { firstName: 'Kevin' }, leadContextNotes: [] })) },
    groundContextItem: { findMany: jest.fn(async ({ where }: any) => (where.aboutParticipantId === 'p-halima' && where.kind === 'QUESTION_FOR_PERSON' ? confirmed.map((q) => ({ exactQuestion: q })) : [])) },
  };
  return s;
}
const HALIMAS = { groundId: 'g-d1v', participantId: 'p-halima', participant: { partyType: 'PARTICIPANT' } };

describe('D-329A: a question the lead confirmed word for word is asked as written', () => {
  it('Kevin’s confirmed price question is not cut as a quote of his brief', async () => {
    const quotes = await asHalima(CONFIRMED).aSentenceThatQuotesTheBriefFor(HALIMAS, []);
    expect(quotes(CONFIRMED[0])).toBe(false);
  });
  it('the brief itself is still never quoted to her', async () => {
    const quotes = await asHalima(CONFIRMED).aSentenceThatQuotesTheBriefFor(HALIMAS, []);
    expect(quotes('Kevin said Halima Juma at Safi Cleaners has offered to water and look after the twelve office plants.')).toBe(true);
  });
  it('without the confirmed question, the same sentence was cut, as Halima’s opener was', async () => {
    const quotes = await asHalima([]).aSentenceThatQuotesTheBriefFor(HALIMAS, []);
    expect(quotes(CONFIRMED[0])).toBe(true);
  });
});

import { TEMPLATES, A_TEMPLATE_BODY_LIMIT, fill, oneLine } from './a-message-outside-the-window';

/**
 * WHAT DOES NOT FIT IS LEFT OUT WHOLE (Msingi round 8, R8-13).
 *
 * Baraka's mornings covered two check-ins, and the two first lines together did not fit the 1,024 characters WhatsApp allows. The cut
 * stopped at a word and added "…", so ten mornings ended half way through a sentence about money: "Unless the sheet is…", "yet no receipt
 * or…" (round 8, n38 to n84). Read as Baraka reads it: the message he gets ends on a whole sentence, then the template's link.
 */
const STOCK =
  'In “Ledgerline stock system move”. Needs you today: The Mombasa cutover is waiting for the Ledgerline team on Friday 4 December while ' +
  'StockPro keeps running there, and Sokoware\'s email says the StockPro licence will renew for twelve months on Tuesday 1 December at ' +
  'KES 1,180,000. You can take Sokoware\'s offer of a one-off 30-day extension at KES 155,000 instead if you ask in writing by Monday 30 ' +
  'November. The latest useful day to act is Monday 30 November. It is yours to act on.';
const SPEND =
  'In “Depots\' spend”. Needs you today: The Week 3 spend sheet records KES 84,000 on Tuesday 17 November for the compressor at Nakuru ' +
  'depot, yet no receipt or note was filed with the Friday 20 November check-in. You have no supporting record behind this unusual spend ' +
  'until the receipt or a note is filed. The latest useful day to act was Friday 20 November, so it needs acting on now. Fatuma is the one ' +
  'to act on it.';
const LINK = 'http://localhost:5350/grounds/af6dc329-6d2a-4888-ac11-f637a63eb2c5/board';

describe("Baraka's morning, too long for one WhatsApp message", () => {
  const params = ['Baraka', `${STOCK} ${SPEND}`, LINK];
  const sent = fill(TEMPLATES['lead-summary'].body, params);
  const paragraph = TEMPLATES['lead-summary'].components('', params)[0].parameters[1].text;

  it('fits the limit', () => {
    expect(sent.length).toBeLessThanOrEqual(A_TEMPLATE_BODY_LIMIT);
  });

  it('never ends in the middle of a sentence, and never with "…"', () => {
    expect(sent).not.toContain('…');
    expect(paragraph).toMatch(/[.!?]$/);
    expect(sent).toContain(`${paragraph} You can open your board for the full picture here ${LINK}`);
  });

  it('keeps every sentence it says whole, as it was written, in order', () => {
    expect(`${STOCK} ${SPEND}`.startsWith(paragraph)).toBe(true);
    expect(paragraph).toContain('It is yours to act on.');
    expect(paragraph).toContain('The Week 3 spend sheet records KES 84,000 on Tuesday 17 November for the compressor at Nakuru depot, yet no receipt or note was filed with the Friday 20 November check-in.');
  });

  it('does not split a sentence at an amount or a name in quotation marks', () => {
    const s = 'The sheet shows KES 1,600,000. It was sent on “Friday”. Then nothing more came.';
    expect(oneLine(s, 60)).toBe('The sheet shows KES 1,600,000. It was sent on “Friday”.');
  });

  it('still cuts words with no sentence end at a word, as before', () => {
    expect(oneLine('a very long label '.repeat(10), 30)).toMatch(/…$/);
  });
});

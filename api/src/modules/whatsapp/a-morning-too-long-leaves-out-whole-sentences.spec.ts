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

/**
 * A PARAGRAPH GOES OR STAYS WITH ITS HEADING (the 21 December demo run, F2). Fatima's close message for a check-in, outside the 24 hours,
 * ended "Here is what is at risk, the most urgent first. Not you? Reply STOP.": the heading fitted, the risk it heads did not, and the
 * board's link was lost. Read as Fatima reads it: every paragraph she gets is whole, a heading never stands alone, and the link is there.
 */
describe('a check-in closed, too long for one WhatsApp message', () => {
  const FOUND = `Here is what the report found. ${'Ngozi said she follows the bills for the office, with no document on record to back that statement. '.repeat(6).trim()}`;
  const RISK_1 = 'Here is what is at risk, the most urgent first. The sugar bill needs the office to confirm who will attend and send any written memo by Friday 8 January. Nothing has been filed yet to show who will attend. The latest useful day to act is Friday 8 January. Fatima is the one to act on it.';
  const RISK_2 = 'The customs bill needs written comments by Tuesday 19 January. Nothing has been filed yet. Fatima is the one to act on it.';
  const BOARD = "You can read all of it on the check-in's board at http://localhost:5380/grounds/cf283746";
  const text = ['Everyone has checked in for check-in 2 of National Assembly.', '1 person took part.', FOUND, RISK_1, RISK_2, BOARD].join('\n');
  const sent = fill(TEMPLATES['first-contact'].body, ['Halden', text]);

  it('fits the limit', () => {
    expect(text.length).toBeGreaterThan(A_TEMPLATE_BODY_LIMIT);
    expect(sent.length).toBeLessThanOrEqual(A_TEMPLATE_BODY_LIMIT);
  });

  it('never ends on a heading with nothing after it', () => {
    expect(sent).not.toMatch(/most urgent first\.\s*Not you\?/);
    expect(sent.includes('the most urgent first.')).toBe(sent.includes('The sugar bill needs the office'));
  });

  it('keeps each paragraph it says whole, in order, and the link to the rest', () => {
    for (const p of [FOUND, RISK_2, BOARD]) expect(sent).toContain(p);
    expect(sent.indexOf(FOUND)).toBeLessThan(sent.indexOf(BOARD));
  });

  it('words in one paragraph still keep the whole sentences that fit', () => {
    expect(oneLine('One. Two. Three.', 10)).toBe('One. Two.');
  });
});

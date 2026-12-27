import * as fs from 'fs';
import * as path from 'path';
import { ConversationService } from './conversation.service';
import { theQuestionADifferenceAsks, thisReplyRaisesIt } from './a-document-that-disagrees-is-asked-once';
import { withoutQuotesTheyDidNotSay } from './a-quote-has-to-match-what-they-said';
import { withoutADateNobodyGave } from './a-date-nobody-gave';

/**
 * R9-19 (month run 9). Zawadi emailed her late weekly spend on 30 January: "Sorry, late. This week KES 96,300. Nothing unusual." She read
 * back "Got it. Breakdown attached. Which is right?".
 *
 * The cause, from the log. On 22 January her reply had already asked whether her KES 187,950 or her sheet's KES 193,450 was right. The line
 * was written and read against the sheet the next morning, after that reply, so nothing stamped it as asked, and the reply's own test needed
 * all seven of the sheet's item amounts as well. On 30 January the product wrote the question again from the record, quoting her 22 January
 * words and the sheet's. The quote check knew only this session's words, so both pairs of marks came off; the date check then cut the two
 * sentences naming 22 January, and "Breakdown attached." and "Which is right?" were left.
 */
const LINE = {
  id: 'e-zawadi',
  text: 'Kijani spend this week is KES 187,950. Breakdown attached.',
  documentSays: 'The listed items (38500, 92000, 14750, 6000, 4200, 12000, 26000) total KES 193,450',
  createdAt: '2027-01-22T12:40:00Z',
  checkInId: 'c-22-jan',
};
const SHEET = {
  fileName: 'kijani-spend-22-jan.csv',
  participantId: 'p-zawadi',
  holds: { called: 'spend sheet for 18 to 22 January 2027', sentOn: '2027-01-22T12:40:00Z', sentBy: { participantId: 'p-zawadi', name: 'Zawadi Wanjiru' } },
};
const QUESTION = theQuestionADifferenceAsks(LINE, SHEET, { participantId: 'p-zawadi', isLead: false })!;
const THE_22_JANUARY_REPLY =
  'You said Kijani spend this week is KES 187,950, and your spend sheet for 18 to 22 January 2027, 22 January adds up to KES 193,450 with no receipt for the KES 6,000 airtime for field officers. Which total is right?';

describe('a difference the product writes from the record reaches her whole, and only once (R9-19)', () => {
  it('the 22 January reply that put both totals to her counts as having asked it', () => {
    expect(thisReplyRaisesIt(THE_22_JANUARY_REPLY, LINE)).toBe(true);
    /* One side is not a difference put to her. */
    expect(thisReplyRaisesIt('Your sheet adds up to KES 193,450. Can you send the receipts?', LINE)).toBe(false);
    expect(thisReplyRaisesIt('What moved this week?', LINE)).toBe(false);
  });

  it('a line its own check-in already asked about is not offered again a week later', async () => {
    const s = Object.create(ConversationService.prototype) as any;
    s.prisma = { conversationTurn: { findMany: jest.fn(async () => [{ content: 'Thank you.' }, { content: THE_22_JANUARY_REPLY }]) } };
    expect(await s.itsOwnCheckInPutIt(LINE)).toBe(true);
    s.prisma.conversationTurn.findMany = jest.fn(async () => [{ content: 'Thank you. What moved this week?' }]);
    expect(await s.itsOwnCheckInPutIt(LINE)).toBe(false);
    expect(await s.itsOwnCheckInPutIt({ ...LINE, checkInId: null })).toBe(false);
  });

  it('the question reads whole: its quotes and its day are already said, so neither check takes them', () => {
    const reply = `Got it. ${QUESTION}`;
    const herWordsToday = ['Sorry, late. This week KES 96,300. Nothing unusual.\n\nZawadi'];
    /* What she read before: the gates knew only today's words. */
    const before = withoutADateNobodyGave(withoutQuotesTheyDidNotSay(reply, herWordsToday), herWordsToday).text;
    expect(before).toBe('Got it. Breakdown attached. Which is right?');
    /* Now the product's own question is in what is already said, which both checks read. */
    const known = [...herWordsToday, QUESTION];
    const after = withoutADateNobodyGave(withoutQuotesTheyDidNotSay(reply, known), known).text;
    expect(after).toBe(
      'Got it. On 22 January you said "Kijani spend this week is KES 187,950. Breakdown attached". Your spend sheet for 18 to 22 January 2027 says "The listed items (38500, 92000, 14750, 6000, 4200, 12000, 26000) total KES 193,450". Which is right?',
    );
  });

  it('the check-in wires it: every quote check reads what is already said, and the question is added to it', () => {
    const CONVO = fs.readFileSync(path.join(__dirname, 'conversation.service.ts'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
    expect(CONVO).toContain("const quotable = [...theirWords, message ?? '', ...(this.knownForThisTurn.get(checkIn.id) ?? [])];");
    expect(CONVO).toContain('withoutQuotesTheyDidNotSay(forHumans(rawReply), quotable)');
    expect(CONVO).toContain('withoutQuotesTheyDidNotSay(reply, quotable)');
    expect(CONVO).toContain('theDifferenceWords.push(...asked);');
    expect(CONVO).toContain('for (const r of all.filter((l) => !asked.has(l.id))) if (!(await this.itsOwnCheckInPutIt(r))) return [r];');
  });
});

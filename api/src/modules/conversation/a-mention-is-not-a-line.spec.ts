import { THE_ASSESSMENT_PROMPT, type TheAssessment } from './the-assessment';
import { theRecordLinesIn } from './the-record-from-the-assessment';

/**
 * A THANK-YOU IS NOT A MENTION, AND SO NO LINE (20-day run, retest 8, D-01-R8-01).
 *
 * Faith Achola of Tengeza Movers answered Kevin's office move quote by email, opening "Thank you for thinking of Tengeza." The reading kept
 * it as the words where Tengeza was mentioned (`people`), and the record wrote it as a line of progress, first on her side of the board;
 * "Thanks for choosing Maji Bora." on R7-01 the same. The people section was already told that a greeting or a sign-off is no mention
 * (a-greeting-is-not-progress.spec.ts), and a courtesy that names a company is now read the same way, by the model, not a word list.
 * Mentions that say something about the work ("Owen from Ledgerline says ...") stay lines, as before.
 */
const about = { groundId: 'g-r801', checkInId: 'c-faith', participantId: 'p-faith', who: 'Faith Achola', isTheLead: false, sessionNumber: 1, endedAt: '2027-01-16T01:46:03Z' };
const THANKS = 'Thank you for thinking of Tengeza.';
const PRICE = 'For 14 desks with chairs, one server rack and the kitchen (fridge, microwave, crockery) the all-in price is KES 68,000.';
const INSURANCE = 'Transit insurance is separate, it is 1.5% of the declared value of the goods, so it depends what Kevin declares for the server rack.';
const messages = [{ n: 1, where: 'check-in', words: `${THANKS} ${PRICE}` }, { n: 2, where: 'check-in', words: INSURANCE }];
const theWork = {
  claims: [{ id: 'c1', words: PRICE, from: [1], proof: 'said', isATerm: true, whoMaySee: 'the people in this check-in' }],
  decisions: [{ id: 'd1', words: INSURANCE, from: [2], whoMaySee: 'the people in this check-in' }],
};
const KEVIN = { id: 'p1', kind: 'person', name: 'Kevin', words: INSURANCE, from: [2], spokenOf: 'neutral', theirWork: 'none', whoMaySee: 'the people in this check-in' };

describe('the assessment is told a thank-you that names a company is no mention', () => {
  it('with words like hers, and in the one people rule that already held greetings and sign-offs', () => {
    expect(THE_ASSESSMENT_PROMPT).toContain('A thank-you or another courtesy is the same even where it names a person or an organisation ("Thank you for thinking of Kilele Movers.", "Thanks for choosing us."): it is how they are polite, not a mention, and no item in any section.');
    expect(THE_ASSESSMENT_PROMPT).toContain('Who a message is addressed to or signed by is not a mention');
  });
});

describe("what Kevin's board holds from Faith's email", () => {
  it('read as retest 8 read it, her thank-you was a line of progress', () => {
    const asRead = { about, messages, ...theWork, people: [{ id: 'p0', kind: 'organisation', name: 'Tengeza', words: THANKS, from: [1], spokenOf: 'neutral', theirWork: 'none', whoMaySee: 'the people in this check-in' }, KEVIN] } as unknown as TheAssessment;
    expect(theRecordLinesIn(asRead, () => true).map((l) => l.text)).toContain(THANKS);
  });

  it('read as the assessment is now told, the record holds her price and what she said about insurance, once each, and no thank-you', () => {
    const asToldNow = { about, messages, ...theWork, people: [KEVIN] } as unknown as TheAssessment;
    const kept = theRecordLinesIn(asToldNow, () => true).map((l) => [l.type, l.text]);
    expect(kept).toHaveLength(2);
    expect(kept).toEqual(expect.arrayContaining([['INTENT', INSURANCE], ['TERM', PRICE]]));
    expect(kept.flat().join(' ')).not.toContain('Thank you for thinking of');
  });
});

/**
 * WHAT THEY TELL GROUNDWORK ABOUT KEEPING IT, AND HOW THEY CLOSE, IS NO LINE (fix round 30, DI: D-05-R26-01, D-02-R28-12). Amina's board read
 * "You said, "Please put this in the Kampala clinic stock check-in, not the borehole one:."", and lines held "No, that's it from me this
 * week." and "our target is 15."; Achieng's settled words kept "cold room:" and "Please put that down as from me." The one reading is told
 * these are about Groundwork or how they close, never the work, and never part of an item's words.
 */
describe('routing and closing words are read as nothing to record', () => {
  const { READ_WHAT_HAPPENED } = jest.requireActual('./what-happened-to-what-they-said');
  it('in the rule every message is accounted for by, and in what an item\'s words are', () => {
    expect(THE_ASSESSMENT_PROMPT).toContain('what they tell Groundwork about where or how to keep what they said, such as which check-in it goes in or whose name it goes under ("Please put this in the Kampala clinic stock check-in, not the borehole one.", "Please put that down as from me.")');
    expect(THE_ASSESSMENT_PROMPT).toContain('"No, that\'s it from me this week."');
    expect(THE_ASSESSMENT_PROMPT).toContain('"None yet." or "our target is 15." that only makes sense beside the question');
    expect(THE_ASSESSMENT_PROMPT).toContain('They are only the words about the work: a heading before them ("the invoices:"), a sign-off after them, or what they tell Groundwork about where or how to keep it is never part of them.');
  });
  it('and in the words that settle a promise', () => {
    expect(READ_WHAT_HAPPENED).toContain('and only those: never a heading before them ("the invoices:") or what they tell Groundwork about how to keep it ("Please put that down as from me.")');
    expect(THE_ASSESSMENT_PROMPT).toContain(READ_WHAT_HAPPENED);
  });
});

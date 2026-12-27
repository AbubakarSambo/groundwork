import { aLastTimeInTheirOwnWords } from './a-last-time-is-their-own-words';

/** The four openings of polish round 1 (16 to 19 October 2026) that told somebody what they had said before, wrongly. */
const at = (s: string) => new Date(`${s}T09:00:00+03:00`);

describe('"last time you said" is their own words, or it is not said', () => {
  it('Peter: the receptionist at Upper Hill, not "a key account"', () => {
    const r = aLastTimeInTheirOwnWords('Last time, you said Upper Hill offices was a key account. What happened there this week?', [
      { text: 'I went to Upper Hill offices and spoke to the receptionist. She said to come back Monday.', at: at('2026-10-14') },
    ]);
    expect(r.changed).toBe(true);
    expect(r.text).toBe('You wrote on Wednesday 14 October, “I went to Upper Hill offices and spoke to the receptionist.” What happened there this week?');
    expect(r.text).not.toMatch(/key account/);
  });

  it('Brian: the reply waiting to be filed, not "already filed"; the question after the semicolon stays', () => {
    const r = aLastTimeInTheirOwnWords('Last time you said the reply in Kasarani Foods v Tumaini Traders has already been filed; what is the next step?', [
      { text: 'The reply in Kasarani Foods v Tumaini Traders is ready, waiting for the KES 3,500 filing fee.', at: at('2026-10-16') },
    ]);
    expect(r.text).toBe('You wrote on Friday 16 October, “The reply in Kasarani Foods v Tumaini Traders is ready, waiting for the KES 3,500 filing fee.” What is the next step?');
  });

  it('Wanjiru: words from the setup that she never wrote are cut, and the question stays', () => {
    const r = aLastTimeInTheirOwnWords('Last time, what you said would show it was identifying overdue bills and roadblocks. Which fee notes are paid this week?', [
      { text: 'Aisha is my strongest associate.', at: at('2026-10-14') },
    ]);
    expect(r.text).toBe('Which fee notes are paid this week?');
  });

  it('an opening that tells nobody what they said is left exactly as it was', () => {
    const t = 'Good morning. Which deals moved since Friday?';
    expect(aLastTimeInTheirOwnWords(t, [{ text: 'Westgate signed.', at: at('2026-10-16') }])).toEqual({ text: t, changed: false });
  });

  it('a quotation that is word for word theirs stays', () => {
    const t = 'Last time you said “Westgate will pay on Friday”. Did they?';
    expect(aLastTimeInTheirOwnWords(t, [{ text: 'Westgate will pay on Friday.', at: at('2026-10-14') }]).text).toBe(t);
  });
});

describe('a quotation is kept whole (polish round 2)', () => {
  const at = (d: string) => new Date(`${d}T09:00:00+03:00`);
  it('"Kasarani Foods v. Tumaini Traders" is one sentence, and no stray quotation mark is left at the start', () => {
    const r = aLastTimeInTheirOwnWords('Last time you said “I will file. Then I will call.” What happened?', [
      { text: 'The reply in Kasarani Foods v. Tumaini Traders was filed on Wednesday.', at: at('2026-10-14') },
    ]);
    expect(r.text).not.toMatch(/^\s*”/);
    const s = aLastTimeInTheirOwnWords('Last time you said the reply in Kasarani Foods was filed.', [
      { text: 'The reply in Kasarani Foods v. Tumaini Traders was filed on Wednesday.', at: at('2026-10-14') },
    ]);
    expect(s.text).toBe('You wrote on Wednesday 14 October, “The reply in Kasarani Foods v. Tumaini Traders was filed on Wednesday.”');
  });
});

describe('a quotation that ends a sentence, and a question that pointed at a cut claim (polish round 3)', () => {
  const at = (d: string) => new Date(`${d}T09:00:00+03:00`);
  const e = [{ text: 'I will visit Upper Hill tomorrow.', at: at('2026-10-14') }];
  it('the question after the quotation is kept, with no stray mark', () => {
    expect(aLastTimeInTheirOwnWords('On Wednesday you mentioned “a visit to Upper Hill.” What happened?', e).text)
      .toBe('You wrote on Wednesday 14 October, “I will visit Upper Hill tomorrow.” What happened?');
  });
  it('a question pointing back at a cut claim asks plainly instead', () => {
    expect(aLastTimeInTheirOwnWords('Last time you said “Mr. Kiprop will reply.” What exists in the record now to show that?', e).text)
      .toBe('What has moved since your last check-in?');
  });
});

describe('nothing left over in an opening (26 October 2026)', () => {
  const { anOpeningWithNothingLeftOver } = require('./a-last-time-is-their-own-words');
  it('Kevin\'s "” Did that move forward this period?" is asked plainly', () => {
    expect(anOpeningWithNothingLeftOver('” Did that move forward this period?')).toBe('What has moved since your last check-in?');
  });
  it('a stray closing quote after a sentence goes, and the rest stays', () => {
    expect(anOpeningWithNothingLeftOver('Kevin, welcome back. ” What happened at Ngong Road Minimart?')).toBe('Kevin, welcome back. What happened at Ngong Road Minimart?');
  });
  it('a quotation that is whole is left alone', () => {
    const t = 'You wrote on Friday 16 October: “I spoke to the receptionist.” Did that move forward?';
    expect(anOpeningWithNothingLeftOver(t)).toBe(t);
  });
});

/* D-345W, day 02 retest 8: the quote leads to the question it is put before. */
describe('the quote leads to the question', () => {
  it('a question about Musa\'s permit quotes the permit line, never Hamid\'s containers', () => {
    const r = aLastTimeInTheirOwnWords('Last time you said Hamid Qureshi has 25 containers through Dar es Salaam by 31 March; where does the Namanga bonded yard permit renewal stand?', [
      { text: 'Hamid Qureshi - 25 containers through Dar es Salaam by 31 March. Musa Kiprono - Namanga bonded yard permit renewal, stamped permit by 12 February.', at: at('2027-01-13') },
    ]);
    expect(r.text).toMatch(/^You wrote on Wednesday 13 January(?: 2027)?, “Musa Kiprono - Namanga bonded yard permit renewal, stamped permit by 12 February\.” Where does the Namanga bonded yard permit renewal stand\?$/);
  });
});

/* D-364W, day 02 web retest 10 (Achieng, D2U2 Kitengela yard): a quote already hers word for word still leads to the question after it. */
describe('a quote of theirs, word for word, is the one the question is about', () => {
  const PASTE = 'D2U2 Kitengela yard. Copying this straight from my planning sheet, weekly check-ins on Fridays until 26 March. KITENGELA YARD, JAN-MAR - Hamid Qureshi: 60 containers stuffed and sealed at Kitengela by 26 March. He has done 14 so far. - Musa Kiprono: yard insurance certificate renewed by 12 February, he sends me the PDF. - Wairimu Kamau: reefer plug-in downtime no more than 4 hours a week, last week it was around 11 hours. - Ask Wairimu this every Friday, word for word: "Which reefers lost power this week, for how long, and who was told?" - Yard overtime for the whole team: under 900 dollars a week.';
  it('the overtime question quotes the overtime line, never Hamid\'s containers', () => {
    const r = aLastTimeInTheirOwnWords('This takes about ten minutes. You can stop any time. You wrote on Thursday 14 January, "KITENGELA YARD, JAN-MAR - Hamid Qureshi: 60 containers stuffed and sealed at Kitengela by 26 March." How much was yard overtime this week, in dollars?', [{ text: PASTE, at: at('2027-01-14') }]);
    console.log(`ACHIENG READS (D-364W)\n${r.text}`);
    expect(r.text).toMatch(/You wrote on Thursday 14 January(?: 2027)?, “- Yard overtime for the whole team: under 900 dollars a week\.” How much was yard overtime this week, in dollars\?$/);
    expect(r.text).not.toMatch(/Hamid/);
  });
  it('a quote that already leads to its question stays as written', () => {
    const t = 'You wrote on Thursday 14 January, "Hamid Qureshi: 60 containers stuffed and sealed at Kitengela by 26 March." How many containers has Hamid stuffed and sealed so far?';
    expect(aLastTimeInTheirOwnWords(t, [{ text: PASTE, at: at('2027-01-14') }]).text).toBe(t);
  });
});

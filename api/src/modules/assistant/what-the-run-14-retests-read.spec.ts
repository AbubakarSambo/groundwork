import { everyQuoteFromTheRecord, theRecordsWordsFor } from '../reports/a-quote-is-what-they-said';
import { theAnswerInItsShape, ANSWER_FROM_THE_DOCUMENTS_PROMPT } from './a-question-is-answered-from-the-documents';
import { theCorrectionAsked, checkTheCorrection, type WhatTheRecordHolds } from './a-correction-is-checked-like-a-claim';
import { A_FIRST_CONVERSATION } from '../public-api/somebody-new-writes.service';

/**
 * WHAT EACH PERSON READS, FROM THE THREE RUN 14 FIXES THAT FAILED THEIR RETESTS (channels month, run 14, retests of 14 December 2026).
 */

describe('Amani asks how to get real answers from Joseph (R14-9)', () => {
  /* What the model wrote, word for word, on the run 14 copy, and the lines of Joseph's record that may be quoted. */
  const RECORD = ['All good on our side. Progress is fine.', 'Likoni done. 20 of 22 routes.', 'Fine.'];
  const read = {
    found: true,
    lead: 'Joseph Kirui keeps answering check-ins without a figure or a finish day, and only the sheet of meter reading routes has shown where the work stands.',
    points: [
      'On Monday 18 January Joseph Kirui wrote "All good on our side. Progress is fine.", on Tuesday 2 February Joseph answered a day late with "Likoni done. 20 of 22 routes." and no finish day, and on Monday 8 February Joseph wrote only "Fine.".',
      'You could say, "Joseph, every Tuesday send me the updated sheet of meter reading routes, or tell me how many of the 22 routes are done and the day the rest will be finished." Agree that every Tuesday reply has that count and a day.',
      'In the Tuesday check-in, I will ask Joseph for how many of the 22 routes are done and the day the rest will be finished. If that does not come, I will tell you.',
    ],
    offer: 'I can go through what Joseph has reported in each check-in so far.',
  };
  const amaniReads = everyQuoteFromTheRecord({ answer: theAnswerInItsShape(read, { all: 1_000 }) }, RECORD).value.answer;

  it('keeps the words to say, in their marks, with no colon put in', () => {
    expect(amaniReads).toContain('You could say, "Joseph, every Tuesday send me the updated sheet of meter reading routes, or tell me how many of the 22 routes are done and the day the rest will be finished."');
    expect(amaniReads).not.toMatch(/,:|saying:|say:/);
  });

  it('quotes what Joseph wrote on 8 February as he wrote it, never found in another line with its capital lost', () => {
    expect(amaniReads).toContain('on Monday 8 February Joseph wrote only "Fine."');
    expect(theRecordsWordsFor('Fine.', RECORD)).toBe('Fine.');
  });

  it('closes every quotation it opens', () => {
    expect((amaniReads.match(/"/g) ?? []).length % 2).toBe(0);
  });

  it('the prompt asks for the words to say behind "You could say," and for his words as the record holds them, without an email\'s sign-off', () => {
    expect(ANSWER_FROM_THE_DOCUMENTS_PROMPT).toMatch(/what to say to them: begin it with "You could say," and then the words the person asking can use, in quotation marks/);
    expect(ANSWER_FROM_THE_DOCUMENTS_PROMPT).toMatch(/as the record's lines for them hold them, never with the greeting or the name an email was signed with/);
  });
});

describe('Halima corrects January, 15.92 million and not 16.4 (R14-12)', () => {
  const SHEET = 'Week,Dates,M-Pesa (KES),Bank (KES),Cash office (KES),Total (KES)\n1,1 to 7 January,1840000,1010000,200000,3050000\n2,8 to 17 January,1795000,1080000,175000,3050000\n3,18 to 24 January,2210000,1290000,200000,3700000\n4,25 to 31 January,3420000,2450000,250000,6120000';
  const record: WhatTheRecordHolds = {
    promises: [],
    lines: [{ id: 'l1', text: 'January collections closed at KES 16.4 million against 18 million.', checkIn: 'Tuesday check-in', on: 'Monday 8 February', proof: false }],
    numbers: [],
    documents: [{ name: 'the file january-collections.csv', on: 'Monday 8 February at 9:00 am', says: SHEET }],
    firstName: 'Halima',
  };
  const message = "That's not right. January closed at 15.92 million, not 16.4. The sheet I sent on Monday adds to 15.92, I typed the total wrong in my email.";

  it('the check is given what her sheet holds, so it can add it up, not only its name', () => {
    const asked = theCorrectionAsked(message, record);
    expect(asked).toContain('the file january-collections.csv, which came on Monday 8 February at 9:00 am. It holds:');
    expect(asked).toContain('4,25 to 31 January,3420000,2450000,250000,6120000');
  });

  it('a person waits for it, so it is asked as a turn is, on the model a person talks to', async () => {
    const extract = jest.fn().mockResolvedValue({ verdict: 'backed', found: 'You are right, Halima. I checked january-collections.csv, and the four weeks add up to KES 15.92 million. I have changed the line from Monday 8 February to say KES 15.92 million.', linesOff: ['l1'] });
    const checked = await checkTheCorrection({ extract }, null, message, record);
    expect(extract.mock.calls[0][3]).toEqual({ fast: true, anAnswer: true });
    expect(checked?.found).toBe('You are right, Halima. I checked january-collections.csv, and the four weeks add up to KES 15.92 million. I have changed the line from Monday 8 February to say KES 15.92 million.');
    expect(checked?.linesOff).toEqual(['l1']);
  });
});

describe('Kevin sells 10,000 bags of cement in a day (R14-10)', () => {
  const prompt = A_FIRST_CONVERSATION('whatsapp', 'Sunday 14 February 2027', null);

  it('weighs a figure before the line that keeps what they sent, and asks only that when it does not fit, even when heard before', () => {
    const figure = prompt.indexOf('A FIGURE THAT DOES NOT FIT THEM IS ASKED ABOUT');
    const kept = prompt.indexOf('When they send their work before they have given what you need to start');
    expect(figure).toBeGreaterThan(-1);
    expect(figure).toBeLessThan(kept);
    expect(prompt).toContain('even when you have heard the same figure from them before and kept it: then your reply is that question, and asks for nothing else.');
    expect(prompt).toContain('and every figure in it fits them, take it as you would at any time, say it is kept');
  });
});

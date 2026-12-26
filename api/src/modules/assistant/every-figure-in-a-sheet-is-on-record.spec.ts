/*
 * EVERY FIGURE IN A SHEET IS ON RECORD (R12-21). Run 12, m-halima-6: Ask added Halima's four weekly totals from her January collections
 * sheet and showed the sum, and all of it was flagged as made up, because a CSV row ("1840000,1010000,200000,3050000") was read as one
 * number. The answer was written a second time, 23 seconds more, without the sum. Her sheet is used here as it was given.
 *
 * AND A FIGURE FROM A DOCUMENT'S HEADING. Ask's answer is shown each document under a heading with its name and the
 * day it was sent. A figure taken from it, such as the year of an older file or the week in a file's name, was flagged as one the record
 * cannot carry. The check now reads the heading the answer read, written in one place for both.
 */
import { theFiguresThatCannotBeChecked, theAnswerWithItsFiguresChecked } from './a-question-is-answered-from-the-documents';

const debtors = { fileName: 'aged-debtors-jan.csv', sentOn: new Date('2025-12-09T07:00:00Z'), content: 'County offices,2310000,October' };
const routes = { fileName: 'meter routes week 46.csv', content: 'Likoni,12\nMtwapa,6' };

const collections = {
  fileName: 'your spreadsheet of January weekly collections',
  content: 'Week,Dates,M-Pesa (KES),Bank (KES),Cash office (KES),Total (KES)\n1,1 to 7 January,1840000,1010000,200000,3050000\n2,8 to 17 January,1795000,1080000,175000,3050000\n3,18 to 24 January,2210000,1290000,200000,3700000\n4,25 to 31 January,3420000,2450000,250000,6120000',
};

describe('every figure in a sheet is on record', () => {
  it('each amount in a row of a sheet is held, and a sum shown from them stands', () => {
    const workings = [
      { figure: 'KES 15,920,000', by: 'adding', from: ['3050000', '3050000', '3700000', '6120000'] },
      { figure: 'KES 2,080,000', by: 'taking away', from: ['18000000', 'KES 15,920,000'] },
    ];
    const said = 'The four weekly totals in your spreadsheet (3050000, 3050000, 3700000 and 6120000) add up to KES 15,920,000, which is KES 2,080,000 short of the 18 million target.';
    const target = { fileName: 'the record of Monday check-in', content: 'Halima said January closed at KES 16.4 million against the 18 million target.' };
    expect(theFiguresThatCannotBeChecked(said, [collections, target], 'are we going to hit 18.5 in feb? be honest', workings)).toEqual([]);
  });

  it('a figure written as millions is the same figure written out, either way round', () => {
    const target = { fileName: 'the record of Monday check-in', content: 'Halima said January closed at KES 16.4 million against the 18 million target.' };
    expect(theFiguresThatCannotBeChecked('January closed at KES 16,400,000, and the February aim is 18.5 million.', [target], 'are we going to hit 18.5 in feb?')).toEqual([]);
  });

  it('a total grouped in thousands is still one figure', () => {
    expect(theFiguresThatCannotBeChecked('Week 4 brought in KES 6,120,000.', [collections])).toEqual([]);
  });

  it('a weekly total the sheet does not hold is still flagged', () => {
    expect(theFiguresThatCannotBeChecked('Week 4 brought in KES 6,210,000.', [collections])).toEqual(['KES 6,210,000']);
  });
});

describe('a figure from a document heading is on record', () => {
  it('the year of the day an older file was sent is not flagged', () => {
    expect(theFiguresThatCannotBeChecked('The debtors list sent on Tuesday 9 December 2025 shows KES 2,310,000 unpaid by the county offices.', [debtors])).toEqual([]);
  });

  it('a number in a file name is not flagged', () => {
    expect(theFiguresThatCannotBeChecked('The routes sheet for week 46 shows 12 routes in Likoni.', [routes])).toEqual([]);
  });

  it('a figure in neither the heading nor the file is still flagged, so the second writing stays the check', () => {
    expect(theFiguresThatCannotBeChecked('The debtors list sent on Tuesday 9 December 2025 shows KES 2,900,000 unpaid.', [debtors])).toEqual(['KES 2,900,000']);
  });

  it('the answer a person reads keeps its lead when its only figures come from the heading and the file', () => {
    const read = { found: true, lead: 'The county offices still owe KES 2,310,000, on the list sent on Tuesday 9 December 2025.', points: [], offer: '' };
    const { checked, notChecked } = theAnswerWithItsFiguresChecked(read, [debtors] as any, 'What do the county offices owe?');
    expect(notChecked).toEqual([]);
    expect(checked.lead).toBe('The county offices still owe KES 2,310,000, on the list sent on Tuesday 9 December 2025.');
  });
});

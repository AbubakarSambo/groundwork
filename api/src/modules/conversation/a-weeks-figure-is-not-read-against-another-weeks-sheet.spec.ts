import { ConversationService } from './conversation.service';
import { ANCHOR_TO_DOCUMENTS_PROMPT } from './prompt-library';

/**
 * R9-19, the second half (channels month, run 9). On 31 January Zawadi's "This week KES 96,300. Nothing unusual.", said on 30 January, was
 * recorded as reading differently from her spend sheet for 18 to 22 January, so her next session would have asked her which was right. The
 * read that decides "the same fact" was given the words and no days. Now each line carries the day it was said and each document the day it
 * was sent, the model is told a figure for one week is never read against another week's document, and the latest read is the one source:
 * a difference it no longer finds is not kept.
 */
const SHEET = { id: 'd-22-jan', participantId: 'p-zawadi', fileName: 'kijani-spend-22-jan.csv', content: 'Spend 18 to 22 January 2027. Total KES 193,450.', createdAt: new Date('2027-01-22T12:40:12Z') };
const HER_LINES = [
  { id: 'e-22', text: 'Kijani spend this week is KES 187,950.', recallBased: true, createdAt: new Date('2027-01-22T12:40:08Z'), documentSays: 'Total KES 193,450' },
  { id: 'e-30', text: 'This week KES 96,300. Nothing unusual.', recallBased: true, createdAt: new Date('2027-01-30T08:00:10Z'), documentSays: 'Total KES 193,450' },
];

function aSession(readsDifferently: { line: number; document: number; says: string }[] | null) {
  const s = Object.create(ConversationService.prototype) as any;
  const given: string[] = [];
  s.anthropic = { extract: jest.fn(async (_p: string, history: any[]) => { given.push(String(history[0].content)); return readsDifferently ? { backed: [], readsDifferently } : null; }) };
  s.prisma = {
    groundDocument: { findMany: jest.fn(async () => [SHEET]) },
    recordEntry: { findMany: jest.fn(async () => HER_LINES), update: jest.fn(async () => ({})), updateMany: jest.fn(async () => ({ count: 1 })) },
  };
  s.logger = { log: jest.fn(), warn: jest.fn() };
  return { s, given };
}

describe('a week\'s figure is never read against another week\'s sheet (R9-19)', () => {
  it('the read is given the day each line was said and the day the sheet was sent', async () => {
    const { s, given } = aSession([{ line: 0, document: 0, says: 'Total KES 193,450' }]);
    await s.anchorRecordToDocuments('p-zawadi', 'g-kijani');
    expect(given[0]).toContain('"kijani-spend-22-jan.csv", sent by this person on Friday 22 January 2027');
    expect(given[0]).toContain('(said on Saturday 30 January 2027) This week KES 96,300. Nothing unusual.');
    expect(given[0]).toContain('(said on Friday 22 January 2027) Kijani spend this week is KES 187,950.');
  });

  it('the model is told the same fact is about the same time', () => {
    expect(ANCHOR_TO_DOCUMENTS_PROMPT).toContain('A figure for one week, month or day never reads differently from a document about another week, month or day');
  });

  it('a difference the latest read no longer finds is cleared, so it is not put to her; one it still finds stays', async () => {
    const { s } = aSession([{ line: 0, document: 0, says: 'Total KES 193,450' }]);
    await s.anchorRecordToDocuments('p-zawadi', 'g-kijani');
    expect(s.prisma.recordEntry.updateMany).toHaveBeenCalledWith({ where: { id: { in: ['e-30'] } }, data: { documentSays: null, documentSaysId: null } });
  });

  it('a read that failed changes nothing', async () => {
    const { s } = aSession(null);
    await s.anchorRecordToDocuments('p-zawadi', 'g-kijani');
    expect(s.prisma.recordEntry.updateMany).not.toHaveBeenCalled();
  });
});

/**
 * D-12-R7-01 (20-day run, retest 8). Mercy said "I have the account opening letter here." and emailed that letter twice; the line stayed only her
 * word, because the read was never told the letter came from her, and a letter does not state that somebody holds it. Each document now says
 * who sent it, and the model is told that sending a document shows they had it.
 */
describe('a document says who sent it, so sending it backs "I have it" (D-12-R7-01)', () => {
  const LETTER = { id: 'd-letter', participantId: 'p-mercy', fileName: 'account-letter.txt', content: 'Cooperative Bank of Kenya, Kabarnet Branch. A group current account was opened for Chemka Community Water Committee on 13 January 2027.', createdAt: new Date('2027-01-15T21:00:01Z') };
  const PETERS = { id: 'd-checklists', participantId: 'p-peter', fileName: 'inspection-checklists.txt', content: 'Chemka 1 passed on 12 January 2027.', createdAt: new Date('2027-01-16T02:08:02Z') };
  const MERCYS = [{ id: 'l-holds', text: 'I have the account opening letter here.', recallBased: true, createdAt: new Date('2027-01-14T22:36:50Z'), documentSays: null }];

  it('Mercy\'s letter is read as sent by her, Peter\'s checklists as sent by somebody else, and the line her letter backs is proved', async () => {
    const s = Object.create(ConversationService.prototype) as any;
    const given: string[] = [];
    s.anthropic = { extract: jest.fn(async (_p: string, history: any[]) => { given.push(String(history[0].content)); return { backed: [{ line: 0, document: 0, where: 'A group current account was opened' }], readsDifferently: [] }; }) };
    const proved: any[] = [];
    s.prisma = {
      groundDocument: { findMany: jest.fn(async () => [LETTER, PETERS]) },
      recordEntry: { findMany: jest.fn(async () => MERCYS), update: jest.fn(async (a: any) => { proved.push(a); return { text: MERCYS[0].text, checkInId: null, participant: { groundId: 'g-s312' }, checkIn: null }; }), updateMany: jest.fn(async () => ({ count: 0 })) },
      checkIn: { findUnique: jest.fn(async () => null), update: jest.fn(async () => ({})) },
    };
    s.logger = { log: jest.fn(), warn: jest.fn() };
    s.settleByProof = jest.fn(async () => undefined);
    const out = await s.anchorRecordToDocuments('p-mercy', 'g-s312');
    expect(given[0]).toContain('"account-letter.txt", sent by this person on');
    expect(given[0]).toContain('"inspection-checklists.txt", sent by somebody else on');
    expect(out.backed).toBe(1);
    expect(proved[0]).toMatchObject({ where: { id: 'l-holds' }, data: { standing: 'proved', anchoredDocumentId: 'd-letter' } });
    expect(ANCHOR_TO_DOCUMENTS_PROMPT).toContain('is backed by that very document where this person sent it themselves: sending it shows they had it');
  });
});

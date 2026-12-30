import { theWordsNoReadHoldsYet } from './the-read-is-owed';
import { THE_ASSESSMENT_KIND } from './the-assessment';
import { SAID_AND_NOT_READ_YET, mayReadTheLine, THE_LEAD, thePerson } from './who-may-read-a-line';
import { byEmail } from '../assistant/a-check-in-kept-in-the-app-is-not-read-on-whatsapp';

/**
 * THE 21 DECEMBER DEMO RUN, F5.E6, AS HAJIYA FATIMA, BY EMAIL. She asked "What is pending with the ministries this week?" while Tunde's three
 * emails of that morning were still being read into his check-in, and the answer left out the ₦40,000,000 boiler parts request and his news,
 * which her report, written after the read, holds.
 *
 * UPDATED (recording 9, F5.E5 and F5.E6): the answer used to wait up to five minutes for the read to land, and in recording 9 it came six
 * minutes late and still without his newest words. The wait is gone. What Tunde said that no read holds yet is handed at once, as his own
 * words (theWordsNoReadHoldsYet), to the one account every answer reads. What she still needs is checked here: by email, her answer has his
 * words the moment he said them, with nothing to wait for, read by her and by him and by no colleague of his until the read says whom they
 * are about, never from a check-in she does not read, and never said twice once the read holds them.
 */
const BOILER = 'The boiler parts request is worth ₦40,000,000.';
const NOW = new Date('2027-01-11T07:31:00Z');

function theOffice(read: boolean) {
  const asked: any[] = [];
  const prisma: any = {
    checkIn: {
      findMany: jest.fn(async (q: any) => {
        asked.push(q);
        if (q?.where?.groundId !== 'g-federal') return [{ id: 'c-x', participantId: 'p-x', sessionNumber: 1, sessionReport: null, turns: [{ id: 't-x', content: 'Not hers to read.', createdAt: NOW }] }];
        return [{
          id: 'c-tunde', participantId: 'p-tunde', sessionNumber: 3,
          sessionReport: read ? { kind: THE_ASSESSMENT_KIND, version: 1, messages: [{ turnId: 't1' }], measure: { readyAt: '2027-01-11T07:30:00Z' } } : null,
          turns: [{ id: 't1', content: BOILER, createdAt: new Date('2027-01-11T07:29:00Z') }],
        }];
      }),
    },
  };
  return { prisma, asked };
}

describe('An answer by email reads what was just said at once, with no wait (the 21 December demo run, F5.E6; recording 9)', () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  it('Tunde\'s words, said a minute ago and not read yet, are in the record Hajiya Fatima\'s email answer reads, in one look and with no timer', async () => {
    const { prisma, asked } = theOffice(false);
    const words = await byEmail(() => theWordsNoReadHoldsYet(prisma, 'g-federal', NOW), null);
    console.log(`BY EMAIL, WHAT HAJIYA FATIMA'S ANSWER HAS FROM TUNDE THE MOMENT HE SAID IT\n${words.map((l) => l.text).join('\n')}`);
    expect(words).toHaveLength(1);
    expect(words[0]).toMatchObject({ participantId: 'p-tunde', checkInId: 'c-tunde', text: BOILER, type: SAID_AND_NOT_READ_YET, saidWordForWord: true });
    /* Nothing waited: one look at the record, and no timer was set. */
    expect(asked).toHaveLength(1);
    expect(jest.getTimerCount()).toBe(0);
  });

  it('she reads them, as the lead, and Tunde reads his own words; a colleague does not until the read says whom they are about', async () => {
    const [line] = await byEmail(() => theWordsNoReadHoldsYet(theOffice(false).prisma, 'g-federal', NOW), null);
    expect(mayReadTheLine(line, THE_LEAD)).toBe(true);
    expect(mayReadTheLine(line, thePerson('p-tunde'))).toBe(true);
    expect(mayReadTheLine(line, thePerson('p-bola'))).toBe(false);
  });

  it('never reads a check-in she does not read: only the check-in asked about is looked at', async () => {
    const { prisma, asked } = theOffice(false);
    const words = await byEmail(() => theWordsNoReadHoldsYet(prisma, 'g-federal', NOW), null);
    expect(asked.every((q) => q.where.groundId === 'g-federal')).toBe(true);
    expect(words.map((l) => l.text)).not.toContain('Not hers to read.');
  });

  it('once the read holds his words, they are on the record and are not handed again', async () => {
    const words = await byEmail(() => theWordsNoReadHoldsYet(theOffice(true).prisma, 'g-federal', NOW), null);
    expect(words).toEqual([]);
  });
});

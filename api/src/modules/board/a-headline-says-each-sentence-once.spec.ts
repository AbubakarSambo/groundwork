import { theHeadlineQuestion } from './the-headline-and-where-each-target-stands';

/*
 * D-06-R4-01 (20-day run, retest 4). Thandiwe's whole board read "Nothing has been reported yet. Nothing has been reported yet." under its
 * question: one empty sentence for each of the two targets, joined. Each sentence is said once.
 */
describe('D-06-R4-01: the headline says each sentence once', () => {
  const limit = (id: string, name: string, target: number, unit: string) => ({
    id, name, target, count: 0, start: null, direction: 'LIMIT' as const, journeyDirection: 'down' as const, word: null, nothingReported: true, unit,
  });
  it('two limits nobody has reported against read "Nothing has been reported yet." once', () => {
    const h = theHeadlineQuestion([limit('o1', 'Days a payment is held', 5, 'days'), limit('o2', 'Held payments total', 2000000, 'rand')] as any, null, new Date('2027-01-15T08:00:00Z'));
    expect(h!.answer).toBe('Nothing has been reported yet.');
  });
  it('two limits with figures still say both', () => {
    const h = theHeadlineQuestion([{ ...limit('o1', 'Days a payment is held', 5, 'days'), count: 3, nothingReported: false }, { ...limit('o2', 'Held payments total', 2000000, 'rand'), count: 900000, nothingReported: false }] as any, null, new Date('2027-01-15T08:00:00Z'));
    expect(h!.answer).toBe('So far it is 3 days, within the limit of 5 days. So far it is 900,000 rand, within the limit of 2 million rand.');
  });
});

import { BoardListener } from './board.listener';
import { whereEachThingStandsNow } from './where-each-thing-stands-now';
import { whatWasSaidSince } from '../reports/what-the-record-shows-over-time';

/**
 * A LINE SAID IN CHAT REACHES THE PROMISE IT IS ABOUT, AND THE REPORT'S WHAT TO DO (retest 29, D-03-R29-01).
 *
 * Moses Okwir said in Chat, outside any check-in, that he had left the spare tap at Kisiita health centre on Monday. His work record and
 * the target said so, but the R8-03 report written three minutes later still had "Confirm with Moses Okwir whether a spare tap will be left
 * at Kisiita health centre before Friday 26 March." What was said of each open promise was read only when a check-in ended, never on a
 * line said outside one, and the judgement was told of an open promise only "Nobody has closed it." Now a line said outside a check-in has
 * what follows from it read when it is written, and the judgement reads the latest line said of each open promise, as the board does.
 */
describe('a line said in Chat reaches the promise it is about', () => {
  it('a line written outside a check-in has what follows from it read at once, the promises included', async () => {
    const prisma: any = new Proxy({}, { get: () => new Proxy({}, { get: (_t, m) => async () => (String(m) === 'findMany' ? [] : null) }) });
    const l = new BoardListener(prisma, { extract: async () => null } as any);
    jest.spyOn(l as any, 'keepTheRecordsFrom').mockResolvedValue(null);
    const promises = jest.spyOn(l as any, 'readWhatWasSaidOfThePromises').mockResolvedValue(1);
    await l.onTheRecordWritten({ groundId: 'g-r803', checkInId: null });
    expect(promises).toHaveBeenCalledWith('g-r803');
  });

  it('hands what follows back instead of holding the reply on it, so the reply goes once the items have moved (D-03-R30-02)', async () => {
    const prisma: any = new Proxy({}, { get: () => new Proxy({}, { get: (_t, m) => async () => (String(m) === 'findMany' ? [] : null) }) });
    const l = new BoardListener(prisma, { extract: async () => null } as any);
    jest.spyOn(l as any, 'keepTheRecordsFrom').mockResolvedValue(null);
    let finish: () => void = () => undefined;
    jest.spyOn(l as any, 'readWhatWasSaidOfThePromises').mockReturnValue(new Promise<void>((r) => { finish = r; }));
    const handed: any = await l.onTheRecordWritten({ groundId: 'g-r803', checkInId: null });
    let followed = false;
    void handed.follows.then(() => { followed = true; });
    await Promise.resolve();
    expect(followed).toBe(false);
    finish();
    await handed.follows;
    expect(followed).toBe(true);
  });

  /* Mei's line answered a question about her promise, and read without it, it was about none of hers (2 January 2027). */
  it('a line is read with the question it answered and what it was read to mean', async () => {
    const tables: Record<string, any> = {
      groundCommitment: { findMany: async () => [{ id: 'c-cal', participantId: 'p-mei', text: 'I will switch the calendar to load one month at a time', status: 'UNKNOWN', createdAt: new Date('2027-01-01T09:00:00Z'), saidSinceEntryId: null }] },
      recordEntry: { findMany: async () => [{ id: 'l-cal', participantId: 'p-mei', checkInId: 'ci-2', text: 'The calendar page opens in two seconds now.', summary: 'The calendar loads one month at a time, and opens in two seconds.', createdAt: new Date('2027-01-02T09:00:00Z') }] },
      conversationTurn: { findMany: async () => [
        { checkInId: 'ci-2', role: 'AI', content: 'Did switching to load one month at a time happen?' }, { checkInId: 'ci-2', role: 'PERSON', content: 'The calendar page opens in two seconds now.' },
      ] },
    };
    const prisma = new Proxy(tables, { get: (t, model: string) => t[model] ?? new Proxy({}, { get: (_x, method: string) => async () => (/^findMany|groupBy/.test(method) ? [] : null) }) }) as any;
    const asked: string[] = [];
    await new BoardListener(prisma, { extract: async (...a: any[]) => { asked.push(JSON.stringify(a)); return null; } } as any).readWhatWasSaidOfThePromises('g-1');
    expect(asked.join(' ')).toContain('(answering: \\"Did switching to load one month at a time happen?\\") (read to mean: The calendar loads one month at a time, and opens in two seconds.)');
  });

  it('the open promise carries the line said of it since, and a settled one does not', async () => {
    const tables: Record<string, any> = {
      groundCommitment: { findMany: async () => [
        { id: 'c-tap', participantId: 'p-moses', text: 'I will leave a spare tap at Kisiita health centre before Friday', status: 'UNKNOWN', saidSinceEntryId: 'l-tap' },
        { id: 'c-tanks', participantId: 'p-moses', text: 'I will fix the Kakumiro tanks', status: 'DONE', settledWords: 'Fixed.', saidSinceEntryId: 'l-tap' },
      ] },
      recordEntry: { findMany: async () => [{ id: 'l-tap', participantId: 'p-moses', checkInId: null, text: 'I left the spare tap at Kisiita health centre on Monday.', createdAt: new Date('2027-01-18T10:24:00Z'), participant: { groundId: 'g-r803', userId: 'u-moses' } }] },
    };
    const prisma = new Proxy(tables, { get: (t, model: string) => t[model] ?? new Proxy({}, { get: (_x, method: string) => async () => (/^findMany|groupBy/.test(method) ? [] : /count/.test(method) ? 0 : null) }) }) as any;
    const now = await whereEachThingStandsNow(prisma, 'g-r803');
    const tap = now.promises.find((p) => p.id === 'c-tap')!;
    expect(tap.saidSince?.text).toBe('I left the spare tap at Kisiita health centre on Monday.');
    expect(now.promises.find((p) => p.id === 'c-tanks')!.saidSince).toBeNull();
    const handed = whatWasSaidSince('Participant A', tap.saidSince!.text, tap.saidSince!.createdAt);
    console.log(`WHAT THE JUDGEMENT IS HANDED ABOUT THE SPARE TAP:\n${handed}`);
    expect(handed).toBe('Nobody has closed it. Since then, on Monday 18 January, Participant A said "I left the spare tap at Kisiita health centre on Monday."');
  });
});

import { boardAs, SALES_RUN, BISI, FEMI, answered, type Setup } from './the-switchboards-sections-harness';

/**
 * MSINGI ROUND 8 (U-B, the labels). Team boards' "Who owns what" labelled Lerato's 9 November words "Said in check-in 1" and Kito's
 * 16 November words "Said in check-in 2": each line said the session of the check-in it landed in, and Lerato's landed in her reopened
 * check-in 1. Each line now carries the day it was said, by the record's one rule (whenALineWasSaid), served as "9 November", and the
 * screen says "Said on 9 November.".
 */
const REOPENED: Setup = {
  ...SALES_RUN,
  checkIns: [
    answered('p-femi', 1, '2026-11-04T16:00:00Z'), answered('p-ngozi', 1, '2026-11-04T17:00:00Z'),
    answered('p-femi', 2, '2026-11-11T16:00:00Z'), answered('p-ngozi', 2, '2026-11-11T17:00:00Z'),
  ],
  lines: [
    /* Said on Monday 9 November, kept in Ngozi's reopened check-in 1. */
    { id: 'l-1', participantId: 'p-ngozi', type: 'PROGRESS', text: 'The Kisumu stock count is loaded into Ledgerline, and Kisumu goes live today.', checkInId: 'c1-p-ngozi', createdAt: new Date('2026-11-09T05:30:10Z'), disputedAt: null },
    /* Said on 16 November, kept in Femi's check-in 2. */
    { id: 'l-2', participantId: 'p-femi', type: 'PROGRESS', text: 'We lost a batch of yoghurt and some mala.', checkInId: 'c2-p-femi', createdAt: new Date('2026-11-16T09:00:00Z'), disputedAt: null },
  ],
};

const linesOf = (b: any) => ((b.whoOwnsWhat ?? []) as any[]).flatMap((r) => r.items ?? []);

describe('a line in "Who owns what" says the day it was said, not the check-in it landed in (U-B)', () => {
  it.each([['the lead', BISI], ['the person who said it', FEMI]] as const)('serves the day to %s', async (_n, who) => {
    const b: any = await boardAs(REOPENED, who[0], who[1]);
    const femi = linesOf(b).find((i: any) => i.id === 'l-2');
    expect(femi?.saidOn).toBe('16 November');
  });

  it('serves 9 November for words kept in a reopened check-in 1', async () => {
    const b: any = await boardAs(REOPENED, ...BISI);
    const ngozi = linesOf(b).find((i: any) => i.id === 'l-1');
    expect(ngozi?.sessionNumber).toBe(1);
    expect(ngozi?.saidOn).toBe('9 November');
  });
});

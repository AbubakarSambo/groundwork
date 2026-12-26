import { RecordEntryType } from '@prisma/client';
import { whereYouAreAgainstWhatYouNamed } from './where-you-are-against-what-you-named';

/* D-321A, day 01 retest 15: Kevin's line was listed twice, once with "Just her, once, by Friday." added. One standard is one line, the fuller one. */
describe('one standard said at two lengths', () => {
  it('is one line, the fuller one, whichever comes first', () => {
    const short = 'Halima Juma sets out what it costs, which day of the month they come and how long the deal runs.';
    const full = `${short} Just her, once, by Friday.`;
    for (const order of [[short, full], [full, short]]) {
      const got = whereYouAreAgainstWhatYouNamed({ counting: 'everyone', stated: null, conditions: [], entries: order.map((text) => ({ type: RecordEntryType.SUCCESS_DEFINITION, text, who: 'Kevin Mutua' })) } as any);
      expect(got.definitions.map((d: any) => d.text)).toEqual([full]);
    }
  });
});

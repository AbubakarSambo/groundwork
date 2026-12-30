import { theSummaryTheReadWrote } from './how-a-line-is-known';
import { inOurWords } from './who-reads-their-exact-words';

/**
 * AN OLDER LINE SAYS WHAT IT WAS ABOUT (D-238, day 02 retest 8). An admin read "Musa Kiprono has reported progress. Said on 14 December."
 * of a line kept before the record held summaries. Its check-in's read holds the item it came from, with Groundwork's summary of it.
 */
describe('a line kept before summaries were', () => {
  const prisma = { checkIn: { findMany: async () => [{ id: 'c-1', sessionReport: { kind: 'assessment', version: 1, areas: [
    { item: 'Containers booked through Kilindini this week', words: 'Booked 6 containers through Kilindini this week.' },
    { item: 'The importer form for the MV Tana', words: 'The MV Tana is due on Thursday the 17th.' },
  ] } }] } };

  it('takes the summary of the item its words came from, and nothing where no item holds them', async () => {
    const got = await theSummaryTheReadWrote(prisma, [
      { id: 'e-1', checkInId: 'c-1', text: 'Booked 6 containers through Kilindini this week.' },
      { id: 'e-2', checkInId: 'c-1', text: 'Something nobody wrote down as an item.' },
    ]);
    expect(got.get('e-1')).toBe('Containers booked through Kilindini this week');
    expect(got.has('e-2')).toBe(false);
  });

  it('the admin reads what it was about, never only its kind and never the words', async () => {
    const summary = (await theSummaryTheReadWrote(prisma, [{ id: 'e-1', checkInId: 'c-1', text: 'Booked 6 containers through Kilindini this week.' }])).get('e-1');
    const served: any = inOurWords({ whoOwnsWhat: [{ participantId: 'p-musa', name: 'Musa Kiprono', items: [{ id: 'e-1', type: 'PROGRESS', text: 'Booked 6 containers through Kilindini this week.', summary }] }] } as any);
    expect(served.whoOwnsWhat[0].items[0].text).toBe('Musa Kiprono has reported progress. Containers booked through Kilindini this week.');
    /* Changed for D-354W (retest 9): only a thing takes "It is about"; other summaries are their own sentence, so names keep their capitals. */
  });
});

/* D-040, retest 15: a line that is one sentence of an area's words takes that area's summary when it is written. */
describe('the record writer takes the summary of the area that holds the line', () => {
  const { theSummaryOfTheAreaThatHolds } = require('../conversation/the-record-from-the-assessment');
  it('one sentence of the area\'s words', () => {
    const areas = [{ item: 'Proposed monthly fee and service scope', words: 'KES 3,200 a month for the kitchen and the store room together. That covers spraying.' }];
    expect(theSummaryOfTheAreaThatHolds(areas, 'KES 3,200 a month for the kitchen and the store room together.')).toBe('Proposed monthly fee and service scope');
    expect(theSummaryOfTheAreaThatHolds(areas, 'Something else entirely, said apart.')).toBeNull();
  });
});

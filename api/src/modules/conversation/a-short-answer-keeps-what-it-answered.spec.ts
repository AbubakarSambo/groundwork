import { anAssessmentHolding } from './an-assessment-for-a-spec';
import { theRecordLinesIn, theSummaryOfTheAreaThatHolds } from './the-record-from-the-assessment';
import { clearTheWaitsTheRecordEnds } from './a-wait-is-over-from-what-it-means';

/**
 * A SHORT ANSWER KEEPS WHAT IT ANSWERED (the 21 December demo run, F2.3, F2.7, F4.E3, F5.E4).
 *
 * Halden's Federal requests check-in. Tunde was asked "The reply on the Import Duty Exemption Certificate for the packaging machinery was due
 * on Tuesday 5 January. Has a reply come through yet?" and answered "Done.". The assessment read it with its question, but the record kept only
 * "Done.", with no summary, because a line under eight letters took none. The board read the line with the question before it and showed the
 * item done; the wait on the Ministry was read from the line alone, stayed open, and Ask told the lead the reply was overdue. The whole pattern:
 * every short answer ("Done.", "Yes.", "₦40,000,000.") keeps Groundwork's reading of it, and the reader of the waits reads that reading.
 */

const DONE_READ = 'Tunde reported that the reply on the Import Duty Exemption Certificate for the packaging machinery is done.';
const VALUE_READ = 'Tunde said the boiler parts application is worth ₦40,000,000.';

function tundesAssessment() {
  const a: any = anAssessmentHolding();
  a.messages = [{ n: 1, turnId: 't1', where: 'check-in', at: '2027-01-07T07:15:08.609Z' }, { n: 2, turnId: 't2', where: 'check-in', at: '2027-01-07T07:16:00.000Z' }];
  a.areas = [
    { id: 'r1.areas.0', area: 'Packaging machinery IDEC', item: DONE_READ, words: 'Done.', from: [1], whoMaySee: 'the lead only', saidWordForWord: true },
    { id: 'r1.areas.1', area: 'Boiler parts IDEC', item: VALUE_READ, words: '₦40,000,000.', from: [2], whoMaySee: 'the lead only', saidWordForWord: true },
    { id: 'r1.areas.2', area: 'Spare parts', item: 'Tunde said the spare parts paperwork is done now.', words: 'The spare parts paperwork is done now.', from: [2], whoMaySee: 'the lead only', saidWordForWord: true },
  ];
  a.workUpdates = [{ id: 'r1.workUpdates.0', work: 'Packaging machinery IDEC', stage: 'Done', words: 'Done.', from: [1], whoMaySee: 'the people in this check-in', saidWordForWord: true }];
  a.numbers = [{ id: 'r1.numbers.0', what: 'Boiler parts IDEC value', value: '₦40,000,000', words: '₦40,000,000.', from: [2], whoMaySee: 'the people in this check-in', saidWordForWord: true }];
  return a;
}

describe('a short answer goes on the record with what it answered', () => {
  it('"Done." keeps the reading that names the packaging machinery reply', () => {
    const line = theRecordLinesIn(tundesAssessment(), () => true).find((l) => l.text === 'Done.');
    expect(line?.summary).toBe(DONE_READ);
  });

  it('a figure given alone keeps the reading that names what it is the value of', () => {
    const line = theRecordLinesIn(tundesAssessment(), () => true).find((l) => l.text === '₦40,000,000.');
    expect(line?.summary).toBe(VALUE_READ);
  });

  it('a short answer never takes the reading of a longer line that only contains its word', () => {
    const areas = tundesAssessment().areas.filter((x: any) => x.words !== 'Done.');
    expect(theSummaryOfTheAreaThatHolds(areas, 'Done.')).toBeNull();
    expect(theSummaryOfTheAreaThatHolds(areas, '')).toBeNull();
  });
});

describe('the reader of the waits reads a short answer as what it answered', () => {
  const at = (d: string) => new Date(d);
  function aBed(summary: string | null) {
    const asked: string[] = [];
    const cleared: string[] = [];
    const prisma: any = {
      ground: {
        findUnique: jest.fn(async () => ({ organizationId: 'org-halden' })),
        findMany: jest.fn(async () => [{ id: 'g-fed', scenario: 'TEAM_CHECKIN', label: 'Federal requests' }]),
      },
      groundDependency: {
        findMany: jest.fn(async () => [{ id: 'w-pack', groundId: 'g-fed', fromParticipantId: 'p-tunde', onParticipantId: null, onLabel: 'the Ministry of Finance', what: 'a reply on the packaging machinery IDEC application', createdAt: at('2027-01-04T09:29:04Z'), sourceCheckInId: 'c-1' }]),
        updateMany: jest.fn(async ({ where }: any) => { cleared.push(where.id); return { count: 1 }; }),
      },
      groundParticipant: { findMany: jest.fn(async () => [{ id: 'p-tunde', groundId: 'g-fed', userId: 'u-tunde', user: { firstName: 'Tunde', lastName: 'Adeyemi' } }]) },
      recordEntry: {
        findMany: jest.fn(async () => [
          { id: 'l-done', participantId: 'p-tunde', checkInId: 'c-4', type: 'PROGRESS', text: 'Done.', summary, createdAt: at('2027-01-07T07:15:08Z'), participant: { groundId: 'g-fed', userId: 'u-tunde' } },
        ]),
      },
    };
    const engine = {
      extract: jest.fn(async (_p: string, h: { content: string }[]) => {
        asked.push(h[0].content);
        /* A sharp reader ends the wait only where the line, as read, names the packaging machinery reply. */
        return { over: /packaging machinery is done/.test(h[0].content) ? [{ waitId: 'w-pack', shownBy: 'l-done', why: 'He said the packaging machinery reply is done.' }] : [] };
      }),
    };
    return { prisma, engine, asked, cleared };
  }

  it('"Done." is handed with the reading that names the packaging machinery, and the wait on the Ministry ends', async () => {
    const bed = aBed(DONE_READ);
    const over = await clearTheWaitsTheRecordEnds(bed.prisma, bed.engine, null, 'g-fed');
    expect(bed.asked[0]).toContain(`l-done: Tunde Adeyemi, what happened, in Federal requests, on 2027-01-07: "Done." (as Groundwork read it, with the question it answered: ${DONE_READ})`);
    expect(over?.map((o) => o.id)).toEqual(['w-pack']);
    expect(bed.cleared).toEqual(['w-pack']);
  });

  it('a line with no reading is handed as it was said, and nothing is made up for it', async () => {
    const bed = aBed(null);
    await clearTheWaitsTheRecordEnds(bed.prisma, bed.engine, null, 'g-fed');
    expect(bed.asked[0]).toMatch(/on 2027-01-07: "Done\."$/m);
    expect(bed.asked[0]).not.toContain('as Groundwork read it');
    expect(bed.cleared).toEqual([]);
  });
});

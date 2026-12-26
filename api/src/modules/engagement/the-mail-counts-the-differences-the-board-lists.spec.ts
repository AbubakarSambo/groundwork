import { theFirstInsight, theFindingOnItsOwn } from './the-first-insight';

/**
 * THE RELEASE MAIL'S COUNT IS THE BOARD'S LIST (retest 19, D-12-R19-06). S3-12's report holds four differences; the training one has no topic.
 * The board listed four ("People see four things differently"); the mail said "... and two more differences are still open" (three in all),
 * counting only the differences with a topic. Test data only.
 */
const report = {
  divergences: [
    { topic: 'Whether the Chemka committee account at Cooperative Bank Kabarnet is open' },
    { topic: 'Whether the Chemka 2 pump works' },
    { topic: '', atStake: 'Attendants could reach the handover without agent till banking training.' },
    { topic: 'Whether Chemka 4 is open' },
  ],
  whereThingsStand: {
    settled: [],
    differences: ['Whether the Chemka committee account at Cooperative Bank Kabarnet is open', 'Whether the Chemka 2 pump works', 'Whether Chemka 4 is open'],
    openWithReasons: [],
  },
};

describe('the S3-12 release mail', () => {
  it('says four differences, as the board lists them', () => {
    const lilian = theFirstInsight(report, 'S3-12 Chemka kiosk handover', { isTheLead: true })!;
    const participant = theFirstInsight(report, 'S3-12 Chemka kiosk handover', { isTheLead: false })!;
    console.log(`LILIAN'S MAIL\n${lilian.subjectForTheLead}\n${lilian.lines.join('\n')}\nA PARTICIPANT'S MAIL\n${participant.lines.join('\n')}`);
    expect(lilian.lines[0]).toContain('and three more differences are still open');
    expect(participant.lines[0]).toContain('and three more differences are still open');
    expect(theFindingOnItsOwn(report, 'S3-12 Chemka kiosk handover')!.moreStillOpen).toBe(3);
  });
  it('a report whose only difference has no topic says how many, never that nothing is seen differently', () => {
    const only = { divergences: [{ topic: '' }], whereThingsStand: { settled: [], differences: [], openWithReasons: [] } };
    const read = theFirstInsight(only, 'S3-12', { isTheLead: false })!;
    expect(read.lines[0]).toBe('The report for "S3-12" found one difference still open.');
  });
});

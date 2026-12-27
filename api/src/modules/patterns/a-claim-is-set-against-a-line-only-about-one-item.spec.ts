/**
 * A claim is set against another person's line only where both are about one item, as the record has them (fix round 29, CB; D-02-R28-08).
 * Neema read on the board and the weekly as "Somebody else in the check-in says otherwise about two of them", with her 7 o'clock call to
 * Musa set against his "nothing else open on my side" of 17 January: the check read the writer's own sentence about Musa's line, never
 * the line. Read here through the claims pattern, as the lead reads it.
 */
import { twoLinesAboutOneItemIn, theirRecordAcrossTimeReadAgain } from '../conversation/assess-the-conversation';
import { THE_ASSESSMENT_KIND, THE_ASSESSMENT_VERSION } from '../conversation/the-assessment';
import { theRecordAcrossTime, type AnAssessmentSeen } from './patterns-across-the-assessments';

const releaseOrders = { id: 'w-release', name: 'release orders', cameFrom: { id: 'l-neema-asked' }, saidSince: [{ id: 'l-musa-release' }] };
const account = { items: [releaseOrders] } as any;
const aboutOneItem = twoLinesAboutOneItemIn(account);

const MUSAS_LINE = { who: 'Musa Ochieng', on: '2027-01-17', words: 'nothing else open on my side.', saidWordForWord: true, lineId: 'l-musa-17',
  /* The writer's sentence about it, which names the release orders though Musa's line never did. */
  says: 'he had nothing open, the release orders included' };

const neemasCheckIns = (otherLine: object): AnAssessmentSeen[] => [1, 2, 3].map((n) => ({
  checkInId: `c${n}`, sessionNumber: n, on: `2027-01-1${n + 5}`,
  assessment: {
    about: { who: 'Neema Wanjiru', isTheLead: false },
    claims: [{ id: `k${n}`, claim: `I called Musa at 7 about the release orders, day ${n}.`, words: `I called Musa at 7 about the release orders, day ${n}.`, proof: 'said', needsProof: true, whoMaySee: 'the people in this check-in', theRecord: 'says otherwise', otherLine }],
  },
} as any));

const saysOtherwise = (seen: AnAssessmentSeen[]) =>
  theRecordAcrossTime('p-neema', seen, null, aboutOneItem).patterns.flatMap((p) => p.instances).filter((i: any) => i.saidOtherwise);

describe('a claim is set against a line only about one item', () => {
  it('Neema’s call is not set against Musa’s “nothing else open on my side”, whatever the writer said that line was about (D-02-R28-08)', () => {
    expect(aboutOneItem('I called Musa at 7 about the release orders.', MUSAS_LINE)).toBe(false);
    expect(saysOtherwise(neemasCheckIns(MUSAS_LINE))).toEqual([]);
  });

  it('is set against a line the record ties to the same item, though its words do not name it', () => {
    const tied = { ...MUSAS_LINE, words: 'Not yet, Customs has them.', lineId: 'l-musa-release' };
    expect(aboutOneItem('I called Musa at 7 about the release orders.', tied)).toBe(true);
    expect(saysOtherwise(neemasCheckIns(tied)).map((i: any) => i.saidOtherwise.who)).toContain('Musa Ochieng');
    expect(theRecordAcrossTime('p-neema', neemasCheckIns(tied), null, aboutOneItem).patterns.find((p) => p.key === 'claims-rarely-proved')?.saying)
      .toBe('Neema has said three things that nothing on the record backs. Somebody else in the check-in says otherwise about each of them.');
  });

  it('stands where neither is about any item, since the record has nothing to pair them by', () => {
    expect(aboutOneItem('I sent the minutes on Monday.', { words: 'The minutes never came.' })).toBe(true);
  });

  /* Fix round 30, DC: her board and weekly still paired them, from her record kept on 22 January before the rule and never read again. */
  it('a record kept before the rule reads differently once read again, and only then is written', async () => {
    const beforeTheRule = neemasCheckIns({ ...MUSAS_LINE, lineId: undefined, says: undefined });
    const stored = beforeTheRule.map((s) => ({ ...s.assessment, kind: THE_ASSESSMENT_KIND, version: THE_ASSESSMENT_VERSION, about: { ...s.assessment.about, howItEnded: 'finished by the person' } }));
    const kept = theRecordAcrossTime('p-neema', beforeTheRule, null);
    (stored[2] as any).acrossTime = kept;
    expect(kept.patterns.flatMap((p) => p.instances).filter((i: any) => i.saidOtherwise)).toHaveLength(3);
    const rows = beforeTheRule.map((s, n) => ({ id: s.checkInId, sessionNumber: s.sessionNumber, completedAt: new Date(`${s.on}T09:00:00Z`), sessionReport: stored[n] }));
    const update = jest.fn(async ({ where, data }: any) => { Object.assign(rows.find((r) => r.id === where.id)!, data); return {}; });
    const prisma: any = {
      checkIn: { findMany: jest.fn(async () => rows), findUnique: jest.fn(async ({ where }: any) => rows.find((r) => r.id === where.id) ?? null), update },
      workItem: { findMany: jest.fn(async () => [{ id: 'w-release', kind: 'office item', name: 'release orders', stage: null, fields: {}, createdAt: new Date('2027-01-14T09:00:00Z') }]) },
    };
    expect(await theirRecordAcrossTimeReadAgain(prisma, 'g-d2u2', 'p-neema', { write: false })).toEqual({ changed: true });
    expect(update).not.toHaveBeenCalled();
    expect(await theirRecordAcrossTimeReadAgain(prisma, 'g-d2u2', 'p-neema')).toEqual({ changed: true });
    const now = (rows[2].sessionReport as any).acrossTime;
    expect(now.patterns.flatMap((p: any) => p.instances).filter((i: any) => i.saidOtherwise)).toEqual([]);
    expect(await theirRecordAcrossTimeReadAgain(prisma, 'g-d2u2', 'p-neema')).toEqual({ changed: false });
  });
});

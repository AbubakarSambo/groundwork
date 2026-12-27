/**
 * AN HONEST CLAIM THE RECORD BEARS OUT IS NOT FLAGGED (Msingi round 8, R8-6 and R8-8; fix plan before round 9, group B).
 *
 * Baraka's boards read "Imani has said five things that nothing on the record backs. Somebody else in the check-in says otherwise, or proof
 * was asked for and has not come." All five were true: Lerato's recount gives her Kisumu figure, Kito's inspection report holds the county
 * certificate for the yoghurt destroyed with the county officer there, and nobody in the check-in had said otherwise about any of them.
 * "Backed" counted only a file of her own on the same claim. Now the read is handed what the others in the check-in sent as well as what
 * they said, and the model judges whether something there bears the claim out (`theRecord`, "agrees"); and the sentence the lead reads says
 * only what holds.
 *
 * Kito's coaching step was about the slow receiving screen he mentioned once on 4 November (A8). A problem somebody raises is them doing
 * their job, and something said in an earlier check-in is not a moment to coach now.
 */
import { assessTheConversation } from '../conversation/assess-the-conversation';
import { THE_ASSESSMENT_PROMPT } from '../conversation/the-assessment';
import { theRecordAcrossTime } from './patterns-across-the-assessments';

/* Imani's five claims, in her words, as round 8 kept them (tests/second-org/evidence/round-8/web/boards/board-1-web-1280.txt). */
const HER_FIVE = [
  ['2026-11-11', 'Nakuru variance after the first week is 0.8 percent'],
  ['2026-11-19', 'Nakuru write-off is KES 212,400, 1,416 cartons of yoghurt and mala'],
  ['2026-11-19', 'Destroyed yesterday with the county officer there'],
  ['2026-11-25', "Kisumu re-run with Lerato's second file"],
  ['2026-11-25', '486 of 486 lines counted, variance 2.1 percent'],
] as const;

const claim = (id: string, words: string, more: Record<string, unknown> = {}) => ({ id, claim: words, words, proof: 'said', needsProof: true, isWork: true, proofAsked: true, from: [1], saidWordForWord: true, whoMaySee: 'the people in this check-in', ...more });
const seen = (n: number, on: string, claims: any[]) => ({ checkInId: `ci-${n}`, sessionNumber: n, on: `${on}T09:00:00Z`, assessment: { about: { howItEnded: 'finished', who: 'Imani Hassan' }, claims } as any });
const herRecord = (marks: (Record<string, unknown> | null)[]) => theRecordAcrossTime('p-imani', HER_FIVE.map(([on, words], i) => seen(i + 1, on, [claim('c.0', words, marks[i] ?? {})])));
const LERATO = { who: 'Lerato Nkosi', on: '2026-11-21', words: 'Kisumu recount done Saturday, 486 of 486 lines, second file sent to Imani.', saidWordForWord: true };
const KITOS_REPORT = { who: 'Kito Dube', on: '2026-11-24', words: 'sent "Nakuru inspection report.pdf", which says: ...', saidWordForWord: false, says: 'the county officer certified the destruction of the yoghurt and mala on 18 November' };

describe('Imani, whose five claims the record bears out', () => {
  it('is never told that nothing on the record backs them, once the read finds what bears each out', () => {
    const r = herRecord([{ theRecord: 'agrees', otherLine: LERATO }, null, { theRecord: 'agrees', otherLine: KITOS_REPORT }, { theRecord: 'agrees', otherLine: LERATO }, { theRecord: 'agrees', otherLine: LERATO }]);
    const flagged = r.patterns.find((p) => p.key === 'claims-rarely-proved');
    console.log(`WHAT BARAKA READS ABOUT IMANI: ${r.patterns.filter((p) => p.state === 'holds').map((p) => p.saying).join(' ') || '(nothing to work on)'}`);
    expect(flagged).toBeUndefined();
    expect(r.patterns.filter((p) => p.state === 'holds' && p.kind === 'needs work')).toEqual([]);
    expect(r.settled?.map((s) => s.words)).toEqual([HER_FIVE[0][1], HER_FIVE[2][1], HER_FIVE[3][1], HER_FIVE[4][1]]);
  });

  it('where proof was only asked for and nobody said otherwise, the lead is never told somebody said otherwise', () => {
    const p = herRecord([null, null, null, null, null]).patterns.find((x) => x.key === 'claims-rarely-proved')!;
    console.log(`WHAT BARAKA READS WHEN NOTHING BEARS THEM OUT: ${p.saying}`);
    expect(p.saying).toBe('Imani has said five things that nothing on the record backs. Proof was asked for each of them, and has not come.');
    expect(p.saying).not.toMatch(/says otherwise/);
  });

  it('and where both hold, each is said with how many it is about', () => {
    const p = herRecord([{ theRecord: 'says otherwise', otherLine: LERATO }, null, { theRecord: 'says otherwise', otherLine: LERATO }, null, null]).patterns.find((x) => x.key === 'claims-rarely-proved')!;
    expect(p.saying).toBe('Imani has said five things that nothing on the record backs. Somebody else in the check-in says otherwise about two of them. For three of them, proof was asked for, and has not come.');
  });
});

describe("Imani's read is handed what the others in the check-in sent, as everybody in it may open it", () => {
  function imanisRead(answer: any) {
    const given: string[] = [];
    const prisma: any = {
      checkIn: {
        findUnique: jest.fn(async () => ({
          id: 'ci-3', groundId: 'g', participantId: 'p-imani', sessionNumber: 3, startedAt: new Date('2026-11-25T07:00:00Z'), completedAt: new Date('2026-11-25T08:00:00Z'), whatWeHave: null, sessionReport: null,
          turns: [{ id: 't1', role: 'PERSON', content: 'Destroyed yesterday with the county officer there.' }],
          participant: { partyType: 'PARTICIPANT', nameGiven: null, roleAsDescribed: null, user: { firstName: 'Imani', lastName: 'Hassan', jobTitle: 'Operations analyst' } }, ground: { label: 'Ledgerline stock system move' },
        })),
        findMany: jest.fn(async () => []),
        update: jest.fn(async () => ({})),
      },
      ground: { findUnique: jest.fn(async () => ({ whoSeesTargets: null })) },
      recordEntry: { findMany: jest.fn(async () => []) },
      groundObjective: { findMany: jest.fn(async () => []) },
      groundParticipant: { findMany: jest.fn(async () => []), findFirst: jest.fn(async () => null) },
      groundDocument: {
        findMany: jest.fn(async () => [
          { fileName: 'Nakuru inspection report.pdf', content: 'County health inspection, Nakuru depot, 24 November 2026. Passed. Certificate of destruction: 1,416 cartons of yoghurt and mala destroyed on 18 November in the presence of the county officer.', visibility: 'OPEN', participantId: 'p-kito', createdAt: new Date('2026-11-24T15:00:00Z'), synthesis: null, participant: { leftAt: null, nameGiven: null, user: { firstName: 'Kito', lastName: 'Dube' } } },
          { fileName: 'Kito payslip.pdf', content: 'Net pay KES 61,000.', visibility: 'OWN', participantId: 'p-kito', createdAt: new Date('2026-11-24T15:05:00Z'), synthesis: null, participant: { leftAt: null, nameGiven: null, user: { firstName: 'Kito', lastName: 'Dube' } } },
        ]),
      },
    };
    const anthropic = { extract: jest.fn(async (_s: string, h: any[], tool?: any) => { if (tool?.name === 'record_what_is_said_against_the_lead') return { aboutTheLead: [] }; given.push(h[0].content); return answer; }) };
    return assessTheConversation({ prisma, anthropic: anthropic as any }, 'ci-3', { howItEnded: 'finished by the person', closedAt: new Date('2026-11-25T08:00:00Z') })
      .then((a) => ({ given: given[0], assessment: a as any }));
  }

  it("Kito's inspection report is beside the others' lines, and a document only he may open is not", async () => {
    const { given } = await imanisRead({ summary: '', nothingToRecord: [1] });
    expect(given).toContain('WHAT OTHER PEOPLE IN THIS CHECK-IN HAVE SAID AND SENT');
    /* Named as every reader names a file (documents/a-documents-name.ts): a file nothing has named yet is "the file" with the name its sender gave (the 21 December demo run, F2.6). */
    expect(given).toMatch(/\[o1\] Kito Dube, 2026-11-24: sent the file "Nakuru inspection report\.pdf", which says: County health inspection/);
    expect(given).not.toContain('payslip');
    expect(given).not.toContain('61,000');
  });

  it('when the read finds the report bears her claim out, it is backed, and her record says nothing against it', async () => {
    const { assessment } = await imanisRead({ summary: '', claims: [{ claim: 'The yoghurt was destroyed with the county officer there.', words: 'Destroyed yesterday with the county officer there.', from: [1], proof: 'said', whatItIs: 'their own work done', proofAsked: true, theRecord: 'agrees', otherLine: 'o1', otherLineSays: 'the county officer certified the destruction' }] });
    expect(assessment.claims[0].theRecord).toBe('agrees');
    expect(assessment.claims[0].otherLine).toMatchObject({ who: 'Kito Dube', on: '2026-11-24', saidWordForWord: false, says: 'the county officer certified the destruction' });
    const r = theRecordAcrossTime('p-imani', [{ checkInId: 'ci-3', sessionNumber: 3, on: '2026-11-25T08:00:00Z', assessment }]);
    expect(r.patterns.find((p) => p.key === 'claims-rarely-proved')).toBeUndefined();
    expect(r.settled?.map((s) => s.words)).toEqual(['Destroyed yesterday with the county officer there.']);
  });
});

describe('the read is told what bears a claim out, and what is never a moment to coach', () => {
  it('another person\'s line or document bears a claim out in whatever words; their word alone is still never proof', () => {
    expect(THE_ASSESSMENT_PROMPT).toContain('"agrees" when somebody else\'s line or document bears it out, in whatever words');
    expect(THE_ASSESSMENT_PROMPT).toContain('another person\'s word is never proof');
  });

  it('raising a problem, however small, and anything said in an earlier check-in, are never a moment to coach', () => {
    expect(THE_ASSESSMENT_PROMPT).toContain('Raising a problem is them doing their job, however small it is');
    expect(THE_ASSESSMENT_PROMPT).toContain('that is never a moment to coach, and nor is anything said in an earlier check-in.');
    /* Its examples are not the test's own words. */
    expect(THE_ASSESSMENT_PROMPT).not.toMatch(/receiving screen/);
  });
});

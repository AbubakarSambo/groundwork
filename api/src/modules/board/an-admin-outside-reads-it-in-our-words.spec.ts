import { boardAs, commitment, handoff, answered, AMINA, RUKIA, JUMA, SETUP_ADMIN, A_RELEASED_REPORT } from './the-switchboards-sections-harness';

/**
 * AN ADMIN OUTSIDE THE CHECK-IN READS IT IN GROUNDWORK'S OWN WORDS (Hafsah's decision, 22 November 2026; second review of round 8).
 *
 * Juma is an admin of the organisation who is not on this check-in and did not set it up. He read people's exact words, quotes inside
 * Groundwork's sentences, the coaching and each person's history on the board, as Amina, who runs it, does. Played here as each reader:
 * Amina (runs it), Rukia (in it), the admin who set it up for Amina, and Juma. Only Juma's board changes.
 */
const RUKIAS_WORDS = 'The price list went out to all four shops on Monday.';
const SETUP = {
  checkIns: [answered('p-rukia', 1), answered('p-baraka', 1)],
  lines: [{ id: 'l1', participantId: 'p-rukia', checkInId: 'c1-p-rukia', type: 'PROGRESS', text: RUKIAS_WORDS, saidWordForWord: true, createdAt: new Date('2026-09-02T16:00:00Z'), mark: 'said', sessionNumber: 1 }],
  commitments: [commitment('k1', 'p-rukia', 'I will send the signed price list to the shops by Friday.')],
  report: { ...A_RELEASED_REPORT, sharedPicture: `Rukia said "${RUKIAS_WORDS}" The shops have not ordered yet.`, theOpening: `Rukia said "${RUKIAS_WORDS}" The shops have not ordered yet.` },
};
const everything = (b: any) => JSON.stringify(b);

describe('who reads the exact words on the board', () => {
  it('Juma, an admin outside the check-in, reads no quote, no line in Rukia\'s own words, no coaching and no person\'s history', async () => {
    const b = await boardAs(SETUP, ...JUMA);
    console.log(`JUMA'S BOARD\n${JSON.stringify({ summary: b.howItIsGoing?.latestSummary, whoOwnsWhat: b.whoOwnsWhat, workPlan: b.workPlan }, null, 1)}`);
    expect(everything(b)).not.toContain(RUKIAS_WORDS);
    expect(everything(b)).not.toMatch(/"(?:coaching|personHistory|theJudgement)":/);
    expect(everything(b)).not.toMatch(/“[^”]{12,}”|"[A-Z][^"]{20,}\.?"\s/);
  });

  it.each([
    ['Amina, who runs it', AMINA],
    ['the admin who set it up for her', SETUP_ADMIN],
  ])('%s still reads it as before', async (_who, reader) => {
    const juma = everything(await boardAs(SETUP, ...JUMA));
    const theirs = everything(await boardAs({ ...SETUP, createdByUserId: 'u-setup' }, ...(reader as readonly [string, string])));
    expect(theirs.length).toBeGreaterThan(juma.length);
  });

  it('Zainab, who looks after finance and is not in it, reads the work and its report by her duty, and never anybody\'s words, a pattern or the coaching', async () => {
    const wait = handoff('d1', 'p-rukia', 'the signed price list', { onParticipantId: 'p-baraka', status: 'WAITING' });
    const report = { ...A_RELEASED_REPORT, sharedPicture: 'The shops have not ordered yet.', theOpening: 'The shops have not ordered yet.' };
    const byDuty = (finance: string | null, more: Record<string, unknown> = {}) => boardAs({
      ...SETUP, report, dependencies: [wait], status: 'ACTIVE', mayOpen: finance === 'u-zainab',
      contextItems: [{ kind: 'COACHING', audience: 'LEAD_ONLY', text: 'Ask Rukia to slow down before she promises.' }],
      prismaExtras: {
        organizationSuite: { findUnique: async () => ({ answers: finance ? { finance } : {} }), findMany: async () => [], findFirst: async () => null },
        organizationMembership: { findUnique: async () => ({ role: 'MEMBER', heldForASeat: false }), findMany: async () => [], findFirst: async () => null },
      },
      ...more,
    } as any, 'u-zainab', 'MEMBER');
    const b = await byDuty('u-zainab');
    console.log(`ZAINAB'S BOARD\n${JSON.stringify({ summary: b.howItIsGoing?.latestSummary, stillOpen: b.stillOpen, waits: b.waits }, null, 1)}`);
    expect(everything(b)).toContain('The shops have not ordered yet.');
    expect(everything(b)).toContain('the signed price list');
    expect(everything(b)).not.toContain(RUKIAS_WORDS);
    expect(everything(b)).not.toContain('slow down before she promises');
    expect(everything(b)).not.toMatch(/"(?:coaching|personHistory|theJudgement|overTime|patternQuestions)":(?!null)/);
    /* The duty given to somebody else ends it at once. */
    await expect(byDuty('u-somebody-else')).rejects.toThrow('That check-in could not be found');
  });

  it('Amina, who runs it, and Rukia, who is in it, still read Rukia\'s own words', async () => {
    const amina = await boardAs(SETUP, ...AMINA);
    console.log(`AMINA'S BOARD\n${JSON.stringify({ summary: amina.howItIsGoing?.latestSummary, whoOwnsWhat: amina.whoOwnsWhat }, null, 1)}`);
    expect(everything(amina)).toContain(RUKIAS_WORDS);
    expect(everything(await boardAs(SETUP, ...RUKIA))).toContain(RUKIAS_WORDS);
  });
});

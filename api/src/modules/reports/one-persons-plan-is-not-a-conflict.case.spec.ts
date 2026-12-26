/**
 * ONE PERSON'S PLAN IS NOT A CONFLICT WITH ITSELF (D-316A, retest 14). The D1Y team report said Halima Juma "gave two conflicting start
 * timings": "The first Tuesday after Kevin signs" and "We need one week to order the bins", two parts of one plan. The synthesis is told
 * to read one person's statements together as what they meant, and the version that runs is the file's: report_synthesis is seeded on
 * start and made active while the active version is the seeding's own.
 */
describe('the synthesis reads one person\'s statements together', () => {
  const { REPORT_SYNTHESIS, SEED_PROMPTS } = require('../conversation/prompt-library');
  const RULE = 'Two things one person said are never a contradiction just because they differ';

  it('the report prompt says it, in the gap rules', () => {
    const gap = REPORT_SYNTHESIS.slice(REPORT_SYNTHESIS.indexOf('Where the descriptions explicitly diverge'));
    expect(gap).toContain(RULE);
    expect(gap).toContain('call them conflicting only when both cannot be true at once');
  });

  it('the seeded report_synthesis is that prompt', () => {
    expect((SEED_PROMPTS as any[]).find((p) => p.key === 'report_synthesis')?.content).toContain(RULE);
  });
});

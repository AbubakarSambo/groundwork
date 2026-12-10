import { digestBody } from './nothing-lands-at-3am';

/**
 * "5 PEOPLE TOOK PART. 1 THING NEEDS ATTENTION." (messages test, 19 October, finding 19 in the findings file, 18 in Hafsah's list).
 *
 * Drop Access (test), Monday 12 October 14:15, to Kevin: "Everyone has checked in for session 1 of Sales team, Q4. 5 people took part. 1
 * thing needs attention." It did not say what. The count is of the waits still open in the check-in (somebody waiting on somebody for
 * something). The digest carries no name, quote or finding by design (it leaves the product for a mailbox), so it now says what kind of
 * thing it is and where to see who and what, still with no name in it.
 */
const kevins = { groundLabel: 'Sales team, Q4', sessionNumber: 1, participantCount: 5, needsAttention: 1, permalink: 'http://localhost:5196/grounds/3c5ddb85-2722-4db0-b73b-c407dac19071' };

/*
 * Changed 1 December 2026 (Halden round 3, group 11): the count is no longer of the waits still open, counted by a fixed rule, but of the
 * risks the risk writer keeps that the reader may read (board/the-risk-writer.ts), with the first day one must be acted on. Still no name,
 * no quote and no finding in it. The old wording pinned the waits counted as things needing attention, which group 11 removes.
 */
describe('the session digest says what needs attention', () => {
  it('Kevin, session 1: one risk, said as one, with its day', () => {
    const body = digestBody({ ...kevins, firstActBy: 'Friday 16 October' });
    expect(body).toContain('5 people took part. One risk needs acting on by Friday 16 October, and the check-in\'s board shows what it is and who should act.');
    expect(body).not.toContain('1 thing needs attention');
  });
  it('Kevin, session 2: three', () => {
    const body = digestBody({ ...kevins, sessionNumber: 2, participantCount: 4, needsAttention: 3, firstActBy: 'Friday 16 October' });
    expect(body).toContain('4 people took part. Three risks need acting on, the first by Friday 16 October, and the check-in\'s board shows what they are and who should act.');
  });
  /* Msingi round 9, R9-5: Tobi was told of one risk and the other three of none, for the same check-in, with nothing to say whose it was. */
  it('somebody who does not run it is told the risks are in their part of the work, and the lead is given the whole count', () => {
    expect(digestBody({ ...kevins, onlyTheirOwn: true, firstActBy: 'Friday 16 October' })).toContain('5 people took part. One risk in your part of the work needs acting on by Friday 16 October, and the check-in\'s board shows what it is and who should act.');
    expect(digestBody({ ...kevins, onlyTheirOwn: true, needsAttention: 2, firstActBy: 'Friday 16 October' })).toContain('Two risks in your part of the work need acting on, the first by Friday 16 October,');
    expect(digestBody({ ...kevins, onlyTheirOwn: false, needsAttention: 3, firstActBy: 'Friday 16 October' })).toContain('Three risks need acting on, the first by Friday 16 October,');
  });
  it('and somebody with none is told nothing about anybody else\'s', () => {
    expect(digestBody({ ...kevins, onlyTheirOwn: true, needsAttention: 0 })).not.toMatch(/risk/i);
  });
});

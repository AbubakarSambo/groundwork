/**
 * A CLAIM IS WEIGHED AGAINST THE RECORD, NOT AGAINST A FILE (Msingi rounds 5 to 7, R5-13).
 *
 * Round 7 told Baraka "Tobi has said three pieces of work were done without showing the proof, though it was asked for." Two of Tobi's
 * claims, Nakuru and Kisumu live, are what Kito and Lerato said too, and the pattern missed Lerato, whose "Kisumu stock count done and
 * loaded" stood against Imani still waiting on her for the count file. The read now weighs each claim against what the others in the
 * check-in said (`theRecord`, with the other person's line from the record in `otherLine`). Another person's word is never proof: a claim
 * is backed by a document or by two people agreeing, and a line that goes against it is "says otherwise", both lines quoted, never
 * "false" or "contradicted" (Hafsah, 6 December 2026, group H).
 */
import { theRecordAcrossTime } from './patterns-across-the-assessments';
import { theInstancesAsSentences } from './the-next-step-for-each-pattern';

const IMANI = { who: 'Imani Otieno', on: '2026-11-11', words: 'Kisumu report next week, I am waiting for the count file from Lerato.', saidWordForWord: true };

const claim = (id: string, words: string, more: Record<string, unknown> = {}) => ({ id, claim: words, words, proof: 'said', needsProof: true, proofAsked: false, from: [1], ...more });
const seen = (checkInId: string, sessionNumber: number, on: string, claims: any[], who = 'Lerato Nkosi') => ({
  checkInId, sessionNumber, on, assessment: { about: { howItEnded: 'finished', who }, claims } as any,
});

describe('Tobi, whose claims the record bears out', () => {
  const tobi = theRecordAcrossTime('tobi', [
    seen('t1', 1, '2026-11-04T07:00:00Z', [
      claim('c.0', 'Nairobi went live 26 Oct', { proofAsked: true }),
      claim('c.1', 'Owen signed it off.', { proofAsked: true }),
      claim('c.2', 'Nakuru live 2 Nov.', { theRecord: 'agrees' }),
    ]),
    seen('t2', 2, '2026-11-11T07:00:00Z', [claim('c.0', 'Kisumu live 9 Nov.', { proofAsked: true, theRecord: 'agrees' })]),
  ]);
  const p = tobi.patterns.find((x) => x.key === 'claims-rarely-proved');

  it('is not told the record does not bear him out: a claim somebody else says too is borne out', () => {
    /* Nakuru and Kisumu are borne out by what Kito and Lerato said; Nairobi and Owen's sign-off, asked for and not shown, are two in one
       check-in and do not outnumber them. */
    expect(p).toBeUndefined();
    expect(tobi.patterns.filter((x) => x.state === 'holds' && x.kind !== 'strength')).toEqual([]);
  });
});

describe('Lerato, whose word somebody else says otherwise about', () => {
  const lerato = (more: any[] = []) => theRecordAcrossTime('lerato', [
    seen('l1', 1, '2026-11-09T07:00:00Z', [claim('c.0', 'Kisumu stock count done and loaded into Ledgerline on Saturday.', { theRecord: 'says otherwise', otherLine: IMANI })]),
    ...more,
  ]);

  it('her claim somebody says otherwise about is an instance, named in her words, though nobody asked her for proof', () => {
    const p = lerato().patterns.find((x) => x.key === 'claims-rarely-proved')!;
    expect(p.instances.map((i) => i.words[0])).toEqual(['Kisumu stock count done and loaded into Ledgerline on Saturday.']);
    expect(p.state).not.toBe('holds');
  });

  it('two such things in two check-ins hold, and the lead reads what they are and why', () => {
    const p = lerato([seen('l2', 2, '2026-11-16T07:00:00Z', [claim('c.0', 'The Mombasa scanners are cleared.', { theRecord: 'says otherwise', otherLine: IMANI })])]).patterns.find((x) => x.key === 'claims-rarely-proved')!;
    expect(p.state).toBe('holds');
    /* Changed 9 December 2026 (round 9, group B, R8-6): the sentence said "says otherwise, or proof was asked for" of everybody, and so of
       Imani, about whom nobody had said otherwise. It now says only what holds, and of how many. */
    expect(p.saying).toBe('Lerato has said two things that nothing on the record backs. Somebody else in the check-in says otherwise about each of them.');
    expect(p.instances.map((i) => i.checkInId)).toEqual(['l1', 'l2']);
  });

  it('the lead reads both lines, each in its own words and with its day, and neither is called false', () => {
    const p = lerato().patterns.find((x) => x.key === 'claims-rarely-proved')!;
    const read = theInstancesAsSentences({ instances: p.instances.map((i) => ({ ...i, saidWordForWord: true })) });
    expect(read).toBe('On 9 November, the words were “Kisumu stock count done and loaded into Ledgerline on Saturday”. On 11 November, Imani Otieno said “Kisumu report next week, I am waiting for the count file from Lerato”.');
    expect(read).not.toMatch(/false|contradict|lie|untrue/i);
  });

  /* Changed 7 December 2026 (the final review, item 3): it pinned "Imani Otieno said otherwise, that Kisumu report next week, I am waiting for the
     count file from Lerato.", where the lead reads "I" as herself. A line not typed word for word is said as the model wrote it in the third person. */
  it('a line that was not typed word for word is said as the model wrote it in the third person, never in its own words or quotation marks', () => {
    const p = lerato().patterns.find((x) => x.key === 'claims-rarely-proved')!;
    const read = theInstancesAsSentences({ instances: p.instances.map((i) => ({ ...i, saidOtherwise: { ...IMANI, saidWordForWord: false, says: 'the count file has not arrived from Lerato yet' } })) });
    console.log(`WHAT THE LEAD READS: ${read}`);
    expect(read).toContain('Imani Otieno said otherwise, that the count file has not arrived from Lerato yet.');
    expect(read).not.toMatch(/“Kisumu report|\bI am\b/);
  });

  it('and with no third-person words from the model, only that the line said otherwise, never its "I"', () => {
    const p = lerato().patterns.find((x) => x.key === 'claims-rarely-proved')!;
    const read = theInstancesAsSentences({ instances: p.instances.map((i) => ({ ...i, saidOtherwise: { ...IMANI, saidWordForWord: false } })) });
    expect(read).toContain('Imani Otieno said otherwise.');
    expect(read).not.toMatch(/\bI am\b/);
  });

  it('and a claim somebody confirms later is no longer counted against her', () => {
    const p = lerato([seen('l2', 2, '2026-11-16T07:00:00Z', [claim('c.0', 'Kisumu count file sent to Imani.', { previousItem: 'c.0', theRecord: 'agrees' })])]).patterns.find((x) => x.key === 'claims-rarely-proved');
    expect(p?.instances ?? []).toEqual([]);
  });

  it('another person agreeing backs a claim, but it is never counted as proof shown', () => {
    const tobi = theRecordAcrossTime('tobi', [
      seen('t1', 1, '2026-11-04T07:00:00Z', [claim('c.0', 'Nakuru live 2 Nov.', { theRecord: 'agrees' }), claim('c.1', 'Kisumu live 9 Nov.', { theRecord: 'agrees' })]),
      seen('t2', 2, '2026-11-11T07:00:00Z', [claim('c.0', 'Nairobi went live 26 Oct', { theRecord: 'agrees' })]),
    ]);
    expect(tobi.patterns.find((x) => x.key === 'quiet-excellence')).toBeUndefined();
    expect(tobi.settled?.map((x) => x.words)).toEqual(['Nakuru live 2 Nov.', 'Kisumu live 9 Nov.', 'Nairobi went live 26 Oct']);
  });

  it('a claim with no file that nobody asked about and nobody says otherwise about is never an instance', () => {
    const p = theRecordAcrossTime('kito', [seen('k1', 1, '2026-11-04T07:00:00Z', [claim('c.0', 'Ledgerline is fine this week.')]), seen('k2', 2, '2026-11-11T07:00:00Z', [claim('c.0', 'Nakuru cold room is 9 to 11.')])]).patterns.find((x) => x.key === 'claims-rarely-proved');
    expect(p?.instances ?? []).toEqual([]);
  });
});

import { THE_RECORD_MARK } from './the-assessment';

/**
 * A CLAIM'S MARK AGAINST ANOTHER PERSON'S LINE, READ AGAIN BY THE RULE AS IT IS NOW (retest 32, D-02-R28-08).
 *
 * Fix round 31 (E) said what "says otherwise" means in the assessment's one mark (THE_RECORD_MARK): only where both cannot be true at once.
 * A new read follows it. An assessment kept before it keeps the mark it was read with, and a person's record across time is read from those
 * marks, so Neema's board and weekly still said "Somebody else in the check-in says otherwise about one of them", her "Mercy runs the
 * drivers' hours" set against Mercy's "I don't keep the overtime, Joy has those sheets".
 *
 * This reads each kept mark again by the same rule, one call for an assessment's claims, and keeps the mark the rule gives: the same, the
 * other mark, or none where the two lines are not about the same thing. Nothing else in the assessment is touched.
 */
export type AModel = { extract: <R>(system: string, messages: any[], schema: any, options?: any) => Promise<R | null> };

export const THE_MARKS_READ_AGAIN = `Each entry below is a claim one person made in a check-in, and a line another person in the same check-in said, which an earlier reading set against it. Read each pair again by this rule, and give the mark it gives.

THE RULE: ${THE_RECORD_MARK}

"agrees" where the other line bears the claim out. "says otherwise" only where both cannot be true at once. "neither" where the other line is about a different thing, or where both can be true at once. Each entry's day is the day it was said.`;

export const THE_MARKS_SCHEMA = {
  name: 'the_marks_read_again',
  description: 'For each entry, its id and the mark the rule gives.',
  input_schema: {
    type: 'object',
    properties: {
      marks: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            id: { type: 'string', description: 'The entry\'s id, as given.' },
            theRecord: { type: 'string', enum: ['agrees', 'says otherwise', 'neither'] },
          },
          required: ['id', 'theRecord'],
        },
      },
    },
    required: ['marks'],
  },
} as const;

export interface AMarkReadAgain { id: string; was: string; now: string; claim: string; other: string }

/** An assessment's claims with each kept mark read again by the rule. `changed` lists the marks that read differently; nothing changes where the model gives no answer. */
export async function theMarksReadAgain<A extends { claims?: any[] }>(assessment: A, saidOn: string | null, model: AModel): Promise<{ assessment: A; changed: AMarkReadAgain[] }> {
  const claims = Array.isArray(assessment?.claims) ? assessment.claims : [];
  const marked = claims.map((c, i) => ({ c, key: String(c?.id ?? `claim-${i}`) }))
    .filter(({ c }) => (c?.theRecord === 'agrees' || c?.theRecord === 'says otherwise') && c?.otherLine && typeof c.otherLine === 'object' && String(c.otherLine.words ?? '').trim());
  if (!marked.length) return { assessment, changed: [] };
  const asked = marked.map(({ c, key }) => [
    `[${key}]`,
    `The claim${saidOn ? `, said on ${saidOn}` : ''}: "${String(c.words ?? c.claim ?? '').trim()}"${c.claim && c.words ? ` (read as: ${String(c.claim).trim()})` : ''}`,
    `The other line, said by ${String(c.otherLine.who ?? 'somebody else')}${c.otherLine.on ? ` on ${c.otherLine.on}` : ''}: "${String(c.otherLine.words).trim()}"`,
  ].join('\n')).join('\n\n');
  const read = await model.extract<{ marks?: { id?: string; theRecord?: string }[] }>(THE_MARKS_READ_AGAIN, [{ role: 'user', content: asked }], THE_MARKS_SCHEMA).catch(() => null);
  const given = new Map((Array.isArray(read?.marks) ? read!.marks : []).map((m) => [String(m?.id ?? '').replace(/^\[|\]$/g, ''), String(m?.theRecord ?? '')]));
  const changed: AMarkReadAgain[] = [];
  const now = new Map<string, string>();
  for (const { c, key } of marked) {
    const mark = given.get(key);
    if (!mark || !['agrees', 'says otherwise', 'neither'].includes(mark) || mark === c.theRecord) continue;
    now.set(key, mark);
    changed.push({ id: key, was: c.theRecord, now: mark, claim: String(c.words ?? c.claim ?? ''), other: String(c.otherLine.words ?? '') });
  }
  if (!changed.length) return { assessment, changed };
  const keyOf = (c: any, i: number) => String(c?.id ?? `claim-${i}`);
  return {
    assessment: {
      ...assessment,
      claims: claims.map((c, i) => {
        const mark = now.get(keyOf(c, i));
        if (!mark) return c;
        if (mark !== 'neither') return { ...c, theRecord: mark };
        const { theRecord: _mark, otherLine: _line, ...rest } = c;
        return rest;
      }),
    },
    changed,
  };
}

import { readFileSync, readdirSync, statSync } from 'fs';
import { join } from 'path';
import { aLineIsProved, theShareOfLinesProved } from '../board/the-proof-on-each-item';

/**
 * A PERCENTAGE THAT CAN ONLY BE ZERO. `evidenceType` was read in four places and written in none, so
 * the document-backed share printed 0% on every report and suppressed the strong coverage band for
 * good. Narrowed from the plan's "every enum value read is written somewhere" (which Stripe and SCIM
 * enums would fail) to the one column that was the defect, per planaudit_a_e.md.
 */
const SRC = join(__dirname, '..', '..');
function everyTsFile(dir: string): string[] {
  return readdirSync(dir).flatMap((f) => {
    const p = join(dir, f);
    return statSync(p).isDirectory() ? everyTsFile(p) : p.endsWith('.ts') && !p.endsWith('a-percentage-that-can-only-be-zero.spec.ts') ? [p] : [];
  });
}

describe('the column nothing wrote', () => {
  it('is read nowhere and exists nowhere', () => {
    const strip = (s: string) => s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
    const readers = everyTsFile(SRC).filter((f) => /\bevidenceType\b|\bEvidenceType\b/.test(strip(readFileSync(f, 'utf8'))));
    expect(readers).toEqual([]);
    expect(readFileSync(join(SRC, '..', 'prisma', 'schema.prisma'), 'utf8')).not.toMatch(/EvidenceType|evidenceType/);
  });
});

/* One-source audit, R2 (20 December): backed-by-a-document.ts kept its own rule beside the one owner of proof, and is deleted. A line is
   proved where it stands proved (the-proof-on-each-item.ts), however it was proved; an anchored line the assessment did not read as
   proved is not. */
describe('proved, by the one owner of proof', () => {
  it('means the line stands proved, by a document or by the person who received it, and nothing else', () => {
    expect(aLineIsProved({ standing: 'proved', anchoredDocumentId: 'd1' })).toBe(true);
    expect(aLineIsProved({ standing: 'proved', confirmedAt: new Date() })).toBe(true);
    expect(aLineIsProved({ standing: 'said', anchoredDocumentId: 'd1' })).toBe(false);
    expect(aLineIsProved({ standing: 'said' })).toBe(false);
  });

  it('and the share can be something other than zero', () => {
    const a = { standing: 'proved', anchoredDocumentId: 'd1' };
    const b = { standing: 'said' };
    expect(theShareOfLinesProved([a, b, b, b])).toBe(25);
    expect(theShareOfLinesProved([])).toBe(0);
  });

  it('the report and the pattern detector read through it', () => {
    const strip = (s: string) => s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
    expect(strip(readFileSync(join(__dirname, 'reports.service.ts'), 'utf8'))).toMatch(/theShareOfLinesProved\(allGroundTexts\)/);
    /* Batch S (issue 52, 4 November 2026): the detector reads what each person said from the one reader, theFactsOnRecord, and a claim
       with proof behind it is the anchor, as a line backed by a document was. */
    const detector = strip(readFileSync(join(__dirname, '..', 'patterns', 'patterns.service.ts'), 'utf8'));
    expect(detector).toMatch(/theFactsOnRecord\(/);
    expect(detector).toMatch(/recordEntries\.some\(\(r: any\) => r\.proved\)/);
  });
});

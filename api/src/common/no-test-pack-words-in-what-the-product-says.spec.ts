import * as ts from 'typescript';
import { existsSync, readFileSync, statSync } from 'fs';
import { dirname, join, relative, resolve } from 'path';

/**
 * NOTHING THE PRODUCT SAYS OR TEACHES THE MODEL COMES FROM A TEST PACK (fix rule 4, understand, don't match; Msingi round 8 review).
 *
 * A prompt that teaches with the test pack's own people, places, tools or figures can pass the pack by recognition and fail everybody
 * else. So no text the product ships may hold them: every prompt, every tool and schema given to the model, and every sentence a person
 * reads. Found from the source, never listed by hand: every string in every file the API runs (reachable by import from main.ts, so
 * prompts, tools, schemas and screens' words alike), and not the files only specs reach (test worlds and harnesses), nor comments.
 *
 * The Msingi pack (tests/second-org), and the Halden names the final review found in a prompt (tests/halden-quarter has no list of its own).
 */
const THE_MSINGI_PACK = [
  /* Its people. */
  'Baraka', 'Mutua', 'Fatuma', 'Bello', 'Kito', 'Dube', 'Lerato', 'Nkosi', 'Tobi', 'Adeyemi', 'Imani', 'Msingi',
  /* Its places, tools and suppliers. */
  'Nakuru', 'Kisumu', 'Mombasa', 'Eldoret', 'Ledgerline', 'StockPro', 'Sokoware', 'Bandari', 'Kifaru',
  /* Its things. */
  'depot', 'depots', 'cold room', 'scanner', 'scanners', 'forklift', 'reefer',
  /* Its planted figures and cells. */
  '846,800', '1,180,000', 'LL-2611', 'F5:F14', 'F16', 'row 15', '486', '212 of 486',
];

/** The Halden office's names (the final review, 7 December 2026). */
const THE_HALDEN_NAMES = ['Zainab', 'MITI', 'Chinedu'];

const ROOT = join(__dirname, '..');

function aFileFor(from: string, spec: string): string | null {
  const base = resolve(dirname(from), spec);
  for (const p of [`${base}.ts`, join(base, 'index.ts'), base]) if (existsSync(p) && statSync(p).isFile() && p.endsWith('.ts')) return p;
  return null;
}

/** Every file the API runs: main.ts and everything it imports, however deep, including `import()` at run time. */
function whatTheApiRuns(): { file: string; source: ts.SourceFile }[] {
  const seen = new Map<string, ts.SourceFile>();
  const todo = [join(ROOT, 'main.ts')];
  while (todo.length) {
    const file = todo.pop()!;
    if (seen.has(file)) continue;
    const source = ts.createSourceFile(file, readFileSync(file, 'utf8'), ts.ScriptTarget.Latest, true);
    seen.set(file, source);
    const walk = (n: ts.Node) => {
      let spec: string | null = null;
      if ((ts.isImportDeclaration(n) || ts.isExportDeclaration(n)) && n.moduleSpecifier && ts.isStringLiteral(n.moduleSpecifier)) spec = n.moduleSpecifier.text;
      if (ts.isCallExpression(n) && n.expression.kind === ts.SyntaxKind.ImportKeyword && n.arguments[0] && ts.isStringLiteral(n.arguments[0])) spec = n.arguments[0].text;
      if (spec?.startsWith('.')) { const f = aFileFor(file, spec); if (f) todo.push(f); }
      ts.forEachChild(n, walk);
    };
    walk(source);
  }
  return [...seen].map(([file, source]) => ({ file, source }));
}

function theWordsIn(source: ts.SourceFile): { line: number; text: string }[] {
  const out: { line: number; text: string }[] = [];
  const walk = (n: ts.Node) => {
    if (ts.isStringLiteral(n) || ts.isNoSubstitutionTemplateLiteral(n) || ts.isTemplateHead(n) || ts.isTemplateMiddle(n) || ts.isTemplateTail(n)) {
      out.push({ line: source.getLineAndCharacterOfPosition(n.getStart()).line + 1, text: n.text });
    }
    ts.forEachChild(n, walk);
  };
  walk(source);
  return out;
}

describe('nothing the product says or teaches the model comes from a test pack', () => {
  const runs = whatTheApiRuns();

  it('finds what the API runs, prompts and tools among it', () => {
    const files = runs.map((r) => relative(ROOT, r.file));
    expect(files.length).toBeGreaterThan(300);
    expect(files).toContain('modules/conversation/prompt-library.ts');
    expect(files).toContain('modules/entry/entry.service.ts');
    expect(files.some((f) => f.endsWith('.spec.ts'))).toBe(false);
  });

  it('holds none of the Msingi pack\'s people, places, tools, things or figures, nor the Halden names', () => {
    const found: string[] = [];
    for (const { file, source } of runs) {
      for (const { line, text } of theWordsIn(source)) {
        for (const w of [...THE_MSINGI_PACK, ...THE_HALDEN_NAMES]) {
          const at = new RegExp(`(?<![A-Za-z0-9])${w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![A-Za-z0-9])`, 'i').exec(text);
          if (at) found.push(`${relative(ROOT, file)}:${line} "${w}" in "${text.slice(Math.max(0, at.index - 40), at.index + 40).replace(/\s+/g, ' ')}"`);
        }
      }
    }
    expect(found).toEqual([]);
  });
});

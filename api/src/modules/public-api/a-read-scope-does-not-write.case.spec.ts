import { readFileSync, readdirSync, statSync } from 'fs';
import { join } from 'path';
import { holdsScope } from './scopes';

/**
 * A READ SCOPE DOES NOT WRITE.
 *
 * POST findings/run was annotated findings:read and wrote Recommendation rows, so a customer who
 * issued a read-only credential was writing proposals with it (fix plan A11). The route carries the
 * write scope now, and the one-release grace that still let findings:read open it is gone: a key
 * holding only findings:read ran the job and wrote 12 findings in the 20-day run (D-081).
 */
const MODULES = join(__dirname, '..');
const strip = (t: string) => t.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
function every(dir: string): string[] {
  const out: string[] = [];
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) out.push(...every(p));
    else if (p.endsWith('.controller.ts')) out.push(p);
  }
  return out;
}
const A_WRITE = /\.(create|createMany|update|updateMany|upsert|delete|deleteMany|propose|record|push|accept|decline|run)\(/;

describe('every handler declared with a read scope', () => {
  it('calls nothing that writes', () => {
    const faults: string[] = [];
    let seen = 0;
    for (const file of every(MODULES)) {
      const code = strip(readFileSync(file, 'utf8'));
      /* From the read-scope decorator to the end of the handler it decorates: the next decorator
         stack at the same indent, or the end of the class. */
      for (const m of code.matchAll(/@RequiresScope\('([a-z]+):read'\)([\s\S]*?)(?=\n  @|\n\}\n)/g)) {
        seen += 1;
        const body = m[2];
        const hit = body.match(A_WRITE);
        if (hit) faults.push(`${file.slice(MODULES.length + 1)} ${m[1]}:read calls ${hit[0]}`);
      }
    }
    expect(seen).toBeGreaterThan(10);
    expect(faults).toEqual([]);
  });

  it('and the route that runs the detectors and writes proposals carries the write scope', () => {
    const code = strip(readFileSync(join(MODULES, 'detectors', 'detectors.controller.ts'), 'utf8'));
    const run = code.slice(code.indexOf("@Post('findings/run')"), code.indexOf('async run('));
    expect(run).toContain("@RequiresScope('proposals:write')");
  });
});

describe('there is no grace for a read scope (D-081)', () => {
  it('a key holding only findings:read may not run findings, and only the write scope opens it', () => {
    expect(holdsScope(['findings:read'], 'proposals:write')).toBe(false);
    expect(holdsScope(['findings:read', 'grounds:write'], 'proposals:write')).toBe(false);
    expect(holdsScope(['proposals:write'], 'proposals:write')).toBe(true);
  });

  it('and the refusal names the scope that is missing', () => {
    const guard = readFileSync(join(__dirname, 'machine-token.guard.ts'), 'utf8');
    expect(guard).toContain('This key does not hold the ${required} scope, which this call needs.');
  });
});

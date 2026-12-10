import { readFileSync, readdirSync, statSync } from 'fs';
import { join, relative } from 'path';
import { hashed } from './a-token-is-stored-as-its-hash';

/**
 * A SECRET IS NOT READABLE FROM THE TABLE.
 *
 * Every set-password, reset and magic-link token was stored in plaintext, so a read of
 * email_verification_tokens was a set of working links into other people's accounts. The row holds
 * the hash; the email holds the token; lookups hash first (fix plan A10). validateToken, which
 * disclosed the address behind an unused link, now says valid and nothing else.
 */
const MODULES = join(__dirname, '..');
const strip = (t: string) => t.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
const read = (rel: string) => strip(readFileSync(join(MODULES, rel), 'utf8'));
/*
 * EVERY WRITER, WHEREVER IT IS. This listed five files and asked for at least fifteen writers in them. Batch S (e35c4cbdb) removed
 * three writers, so the floor failed while every writer left was hashed, and a writer added in a sixth file would never have been
 * read. Now every source file under modules is read, so no writer can sit outside the check, and there must still be some.
 */
const everySourceFile = (dir: string, out: string[] = []): string[] => {
  for (const f of readdirSync(dir)) {
    const p = join(dir, f);
    if (statSync(p).isDirectory()) everySourceFile(p, out);
    else if (f.endsWith('.ts') && !/\.spec\.ts$/.test(f)) out.push(relative(MODULES, p));
  }
  return out;
};
const WRITERS = everySourceFile(MODULES);

describe('an emailed token', () => {
  it('hashes the same way every time and never to itself', () => {
    expect(hashed('abc')).toBe(hashed('abc'));
    expect(hashed('abc')).toHaveLength(64);
    expect(hashed('abc')).not.toBe('abc');
  });

  it('is written to the table as its hash, at every writer', () => {
    const plain: string[] = [];
    let seen = 0;
    for (const rel of WRITERS) {
      const code = read(rel);
      let i = 0;
      for (;;) {
        const j = code.indexOf('emailVerificationToken.create(', i);
        if (j < 0) break;
        seen += 1;
        const seg = code.slice(j, code.indexOf('})', j));
        if (!/token: hashed\(/.test(seg)) plain.push(`${rel}: ${seg.slice(0, 80).replace(/\s+/g, ' ')}`);
        i = j + 1;
      }
    }
    /* The writers there are today: auth's eight, users' two, participants' one and grounds' one. */
    expect(seen).toBeGreaterThanOrEqual(12);
    expect(plain).toEqual([]);
  });

  it('is looked up by its hash, never by the token itself', () => {
    const auth = read('auth/auth.service.ts');
    const lookups = [...auth.matchAll(/emailVerificationToken\.findUnique\(\{[\s\S]{0,120}?where:\s*\{\s*token[^}]*\}/g)].map((m) => m[0]);
    expect(lookups.length).toBeGreaterThanOrEqual(2);
    for (const l of lookups) expect(l).toContain('token: hashed(token)');
  });

  it('and validateToken tells nobody whose link it is', () => {
    const auth = read('auth/auth.service.ts');
    const body = auth.slice(auth.indexOf('async validateToken('), auth.indexOf('async validateToken(') + 900);
    expect(body).toContain('return { valid: true };');
    expect(body).not.toMatch(/email: tokenRecord/);
    expect(body).not.toMatch(/firstName: tokenRecord/);
  });
});

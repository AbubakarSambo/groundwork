#!/usr/bin/env node
/*
 * RUN A FOLDER'S SPECS IN A FEW FILES INSTEAD OF HUNDREDS.
 *
 * Jest loads the code under test again for every spec file. In the API, importing reports.service loads 1,053 of
 * the 1,570 source files, so each of the 1,458 spec files that reach it spent 1 to 2 seconds loading before its
 * first test (6 December 2026). The cases themselves are fast.
 *
 * So a folder's specs are kept as they were written, renamed `x.case.spec.ts`, and a few group files
 * (`<folder>.cases-N.spec.ts`) require them, each inside its own describe() named after the file. The code under
 * test is loaded once per group. A case file keeps the .spec.ts ending, so the production build and every check that
 * tells tests from product code by name still treat it as a test; api/jest.config.ts stops Jest running it alone. A case file's own beforeEach, afterAll, fake timers and variables stay scoped to
 * its describe. The groups are balanced by how long their cases took, so they still run side by side.
 *
 * Usage:
 *   node tools/merge-specs/merge.mjs <folder> <groups> [timings.json]
 *       Writes the group files for every `*.case.spec.ts` in <folder>. Run it again after adding or removing a case file.
 *   node tools/merge-specs/merge.mjs --check <folder>
 *       Fails if a case file in <folder> is in no group, or a group names a case file that is gone.
 *
 * Which specs may become cases: ones that do not mock a module at file level (jest.mock is hoisted to the top of
 * the whole group), do not use .only, and are not on the list of known failures (that list is kept per file).
 */
import { readdirSync, readFileSync, writeFileSync, existsSync, unlinkSync } from 'node:fs';
import { basename, join, resolve } from 'node:path';

const args = process.argv.slice(2);
const check = args[0] === '--check';
if (check) args.shift();
const folder = resolve(args[0] ?? '');
if (!args[0] || !existsSync(folder)) {
  console.error('Usage: node tools/merge-specs/merge.mjs <folder> <groups> [timings.json] | --check <folder>');
  process.exit(2);
}
const name = basename(folder);
const cases = readdirSync(folder).filter((f) => f.endsWith('.case.spec.ts')).sort();
const groupFiles = readdirSync(folder).filter((f) => new RegExp(`^${name}\\.cases-\\d+\\.spec\\.ts$`).test(f)).sort();

if (check) {
  const listed = new Map();
  for (const g of groupFiles) {
    for (const m of readFileSync(join(folder, g), 'utf8').matchAll(/require\('\.\/([^']+)'\)/g)) listed.set(`${m[1]}.ts`, g);
  }
  const missing = cases.filter((c) => !listed.has(c));
  const gone = [...listed.keys()].filter((c) => !cases.includes(c));
  if (missing.length) console.error(`These case files run in no group, so their tests never run. Run merge.mjs on ${name} again:\n  ${missing.join('\n  ')}`);
  if (gone.length) console.error(`A group names these case files, which are gone. Run merge.mjs on ${name} again:\n  ${gone.join('\n  ')}`);
  if (missing.length || gone.length) process.exit(1);
  console.log(`${name}: all ${cases.length} case files run, in ${groupFiles.length} groups.`);
  process.exit(0);
}

const groups = Number(args[1]);
if (!(groups >= 1)) { console.error('Say how many groups.'); process.exit(2); }
/* Seconds each case took as its own spec file; unknown ones count as the median. */
const seconds = new Map();
if (args[2]) {
  for (const r of JSON.parse(readFileSync(args[2], 'utf8')).testResults ?? []) {
    seconds.set(basename(r.name).replace(/(\.case)?\.spec\.ts$/, '.case.spec.ts'), (r.endTime - r.startTime) / 1000);
  }
}
const known = [...seconds.values()].sort((a, b) => a - b);
const median = known.length ? known[Math.floor(known.length / 2)] : 1;
const weight = (c) => seconds.get(c) ?? median;

/* Longest first into the lightest group, so the groups finish at about the same time. */
const bins = Array.from({ length: groups }, () => ({ total: 0, files: [] }));
for (const c of [...cases].sort((a, b) => weight(b) - weight(a))) {
  const bin = bins.reduce((a, b) => (b.total < a.total ? b : a));
  bin.files.push(c); bin.total += weight(c);
}

for (const g of groupFiles) unlinkSync(join(folder, g));
bins.forEach((bin, i) => {
  const body = bin.files.sort().map((c) => {
    const mod = c.replace(/\.ts$/, '');
    return `describe('${mod.replace(/\.case\.spec$/, '')}', () => {\n  require('./${mod}');\n});`;
  });
  writeFileSync(join(folder, `${name}.cases-${i + 1}.spec.ts`),
    `/* Written by tools/merge-specs/merge.mjs: run it again rather than editing this file. Each case file keeps its\n` +
    `   own describe, so its hooks and variables stay its own; the code under test is loaded once for all of them. */\n` +
    body.join('\n') + '\n');
});
console.log(`${name}: ${cases.length} case files in ${groups} groups, about ${bins.map((b) => Math.round(b.total)).join(', ')} seconds each as separate files.`);

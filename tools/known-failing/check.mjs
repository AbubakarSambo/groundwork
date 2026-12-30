#!/usr/bin/env node
/*
 * THE TESTS THAT ARE ALREADY FAILING, AND NO MORE.
 *
 * On 6 December 2026 the full suites on main failed in 149 spec files (100 in the API, 49 in the client),
 * almost all broken after the tests stopped running on pull requests on 19 November. They cannot all be
 * fixed at once, and a check that fails on every pull request until they are is a check people stop reading.
 *
 * So the known failures are listed, one file per line, in api.txt and client.txt beside this script. The
 * listed tests still run, nothing is skipped, and a privacy test that is failing is still seen failing. This
 * script reads the test runner's JSON results and fails the check when:
 *   - a spec file that is not on the list fails (something new broke), or
 *   - a spec file that is on the list now passes (it was fixed, so take its line out; the list only shrinks).
 *
 * Usage: node tools/known-failing/check.mjs <api|client> <results.json>
 * The results file is Jest's `--json --outputFile` or Vitest's `--reporter=json --outputFile`; both have the
 * same shape for this: testResults[].name (an absolute path) and testResults[].status.
 */
import { readFileSync, existsSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const [pkg, resultsPath] = process.argv.slice(2);
if (!['api', 'client'].includes(pkg) || !resultsPath) {
  console.error('Usage: node tools/known-failing/check.mjs <api|client> <results.json>');
  process.exit(2);
}
if (!existsSync(resultsPath)) {
  console.error(`The test run wrote no results to ${resultsPath}, so the run itself failed before any test finished. Read the log above.`);
  process.exit(1);
}

const pkgDir = resolve(here, '..', '..', pkg);
const listPath = join(here, `${pkg}.txt`);
const listed = new Set(
  readFileSync(listPath, 'utf8').split('\n').map((l) => l.trim()).filter((l) => l && !l.startsWith('#')),
);
const results = JSON.parse(readFileSync(resultsPath, 'utf8')).testResults ?? [];

/** Each failed test by name with the first line of its error, or the file's own error when no test in it ran. */
const firstLine = (t) => (t ?? '').replace(/\x1b\[[0-9;]*m/g, '').trim().split('\n')[0].slice(0, 300);
const whyItFailed = (r) => {
  const tests = (r.assertionResults ?? []).filter((a) => a.status === 'failed');
  const lines = tests.length ? tests.map((a) => `${a.title}: ${firstLine(a.failureMessages?.[0])}`) : [firstLine(r.message)];
  return lines.map((l) => `\n    ${l}`).join('');
};

const newlyFailing = [];
const nowPassing = [];
for (const r of results) {
  const file = relative(pkgDir, r.name).split('\\').join('/');
  /* Only 'failed' is a failure. Jest says 'focused' for a file with some tests skipped on purpose (the ones that need a
     saved run's output, which is not in git), and the rest of that file passed. */
  const failed = r.status === 'failed';
  if (failed && !listed.has(file)) newlyFailing.push([file, whyItFailed(r)]);
  if (!failed && listed.has(file)) nowPassing.push(file);
}

console.log(`${results.length} spec files ran in ${pkg}. ${listed.size} are on the list of files already failing.`);
if (newlyFailing.length) {
  console.error(`\n${newlyFailing.length} spec file(s) failed that are not on the list of known failures. Fix them before merging:`);
  for (const [f, why] of newlyFailing) console.error(`  ${f}${why}`);
}
if (nowPassing.length) {
  console.error(`\n${nowPassing.length} spec file(s) on the list of known failures pass now. Take their lines out of tools/known-failing/${pkg}.txt in this pull request:`);
  for (const f of nowPassing) console.error(`  ${f}`);
}
if (newlyFailing.length || nowPassing.length) process.exit(1);
console.log('Nothing new is failing.');

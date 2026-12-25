/**
 * PAIRWISE COMPARISON of two versions on the same cases.
 *
 *   npm run eval:reply:compare -- --a <version> --b <version> [--only ...]
 *
 * A version is a comma separated list of:
 *   current            this working copy, as it is
 *   run=<name>         a run already stored (nothing is run again)
 *   model=<name>       the conversation model (GEMINI_CONVERSATION_MODEL)
 *   prompt=<key>=<file> a stored prompt replaced, as activating a version in /prompts would
 *   ref=<git ref>      the product code of a branch or commit, run by this bench and this dataset
 *   dir=<path>         the api folder of another working copy
 *
 * The judge sees two replies without knowing which version wrote which, and sees every pair in both
 * orders. A verdict that changes with the order is reported apart and counts for neither.
 */
import { execFileSync, spawnSync } from 'child_process';
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import { theCases } from './dataset';
import { judgePair, JUDGE_MODEL } from './judge';
import { ARun, inBatches, notComparable, RUNS_DIR, scoresOf, theRun, costOf } from './results';
import { API_ROOT, usage } from './target';

const args = process.argv.slice(2);
const flag = (name: string) => { const i = args.indexOf(`--${name}`); return i < 0 ? undefined : args[i + 1]; };

/** Another copy of the product, with this bench and dataset laid over it. Returns its api folder and how to remove it. */
function checkoutOf(ref: string) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'gw-bench-ref-'));
  const git = (...a: string[]) => execFileSync('git', a, { cwd: API_ROOT, stdio: 'pipe' });
  git('worktree', 'add', '--detach', root, ref);
  const api = path.join(root, 'api');
  fs.cpSync(__dirname, path.join(api, 'src/modules/conversation/eval-bench'), { recursive: true, filter: (f) => path.basename(f) !== 'runs' });
  const sameSchema = fs.readFileSync(path.join(api, 'prisma/schema.prisma'), 'utf8') === fs.readFileSync(path.join(API_ROOT, 'prisma/schema.prisma'), 'utf8')
    && fs.readFileSync(path.join(api, 'package-lock.json'), 'utf8') === fs.readFileSync(path.join(API_ROOT, 'package-lock.json'), 'utf8');
  if (sameSchema) fs.symlinkSync(fs.realpathSync(path.join(API_ROOT, 'node_modules')), path.join(api, 'node_modules'));
  else execFileSync('npm', ['ci'], { cwd: api, stdio: 'inherit' });
  return { api, remove: () => git('worktree', 'remove', '--force', root) };
}

function runVersion(spec: string, side: 'a' | 'b'): ARun {
  const parts = spec.split(',');
  const value = (key: string) => parts.find((p) => p.startsWith(`${key}=`))?.slice(key.length + 1);
  if (value('run')) return theRun(value('run')!);
  for (const p of parts) if (p !== 'current' && !/^(model|prompt|ref|dir)=/.test(p)) throw new Error(`Not a version: ${p}`);

  const other = value('ref') ? checkoutOf(value('ref')!) : null;
  const api = other?.api ?? path.resolve(value('dir') ?? API_ROOT);
  const name = `compare-${side}-${Date.now()}`;
  const env: NodeJS.ProcessEnv = { ...process.env, ...(value('model') ? { GEMINI_CONVERSATION_MODEL: value('model')! } : {}) };
  if (!env.GOOGLE_SERVICE_ACCOUNT_JSON) env.GOOGLE_SERVICE_ACCOUNT_JSON = fs.readFileSync(path.join(API_ROOT, 'credentials/service-account.json'), 'utf8');
  const prompts = parts.filter((p) => p.startsWith('prompt=')).flatMap((p) => {
    const [key, file] = p.slice('prompt='.length).split('=');
    return ['--prompt', `${key}=${path.resolve(file)}`];
  });
  try {
    console.log(`Running version ${side.toUpperCase()} (${spec})`);
    const done = spawnSync('npx', ['ts-node', '-T', 'src/modules/conversation/eval-bench/run.ts', '--name', name, '--no-judges', ...prompts, ...(flag('only') ? ['--only', flag('only')!] : [])],
      { cwd: api, env, stdio: ['ignore', 'ignore', 'inherit'] });
    if (done.status !== 0) throw new Error(`Version ${side.toUpperCase()} did not run.`);
    const made = path.join(api, 'src/modules/conversation/eval-bench/runs', `${name}.json`);
    fs.mkdirSync(RUNS_DIR, { recursive: true });
    if (path.resolve(made) !== path.join(RUNS_DIR, `${name}.json`)) fs.copyFileSync(made, path.join(RUNS_DIR, `${name}.json`));
    return theRun(name);
  } finally {
    other?.remove();
  }
}

type Verdict = 'A' | 'B' | 'tie' | 'flipped' | 'error';

async function main() {
  const [specA, specB] = [flag('a'), flag('b')];
  if (!specA || !specB) throw new Error('Give two versions: --a <version> --b <version>');
  const a = runVersion(specA, 'a');
  const b = runVersion(specB, 'b');
  const { cases, datasetHash } = theCases(flag('only')?.split(','));
  const why = notComparable(a, b) ?? (a.datasetHash !== datasetHash ? 'the runs were made with a different dataset from the one here' : null);
  if (why) throw new Error(`These two cannot be compared: ${why}.`);
  const byId = new Map(cases.map((c) => [c.id, c]));

  const rows = await inBatches(a.cases, 4, async (ra) => {
    const rb = b.cases.find((x) => x.id === ra.id)!;
    const c = byId.get(ra.id)!;
    const row = { id: ra.id, scenario: ra.scenario, a: ra.output.reply, b: rb.output.reply, verdict: 'tie' as Verdict, forward: '', reverse: '' };
    if (ra.output.error || rb.output.error) return { ...row, verdict: 'error' as Verdict };
    if (row.a === row.b) return { ...row, forward: 'identical replies' };
    const [f, r] = await Promise.all([judgePair(c, row.a, row.b), judgePair(c, row.b, row.a)]);
    const first: Verdict = f.winner === '1' ? 'A' : f.winner === '2' ? 'B' : 'tie';
    const second: Verdict = r.winner === '1' ? 'B' : r.winner === '2' ? 'A' : 'tie';
    return { ...row, verdict: first === second ? first : ('flipped' as Verdict), forward: `${first}: ${f.reason}`, reverse: `${second}: ${r.reason}` };
  });

  const count = (list: typeof rows, v: Verdict) => list.filter((x) => x.verdict === v).length;
  console.log(`\n# B (${specB}) against A (${specA}), ${rows.length} cases, judge ${JUDGE_MODEL}\n`);
  console.log('| scenario | B wins | B loses | tie | flipped with order | errored |\n|---|---|---|---|---|---|');
  const scenarios = [...new Set(rows.map((r) => r.scenario)), 'ALL'];
  for (const s of scenarios) {
    const l = s === 'ALL' ? rows : rows.filter((r) => r.scenario === s);
    console.log(`| ${s} | ${count(l, 'B')} | ${count(l, 'A')} | ${count(l, 'tie')} | ${count(l, 'flipped')} | ${count(l, 'error')} |`);
  }
  console.log('\n## Code checks (a judge can prefer a reply that breaks a rule, so read these too)\n\n| evaluator | A | B |\n|---|---|---|');
  const [sa, sb] = [scoresOf(a.cases), scoresOf(b.cases)];
  for (const k of Object.keys(sa).filter((x) => x.startsWith('check:'))) console.log(`| ${k} | ${sa[k]} | ${sb[k]} |`);
  for (const [title, verdict] of [['B loses', 'A'], ['Flipped with the order', 'flipped'], ['B wins', 'B']] as const) {
    const l = rows.filter((r) => r.verdict === verdict);
    console.log(`\n## ${title} (${l.length})`);
    for (const r of l) console.log(`\n### ${r.id}\n  A: ${r.a}\n  B: ${r.b}\n  A first -> ${r.forward}\n  B first -> ${r.reverse}`);
  }
  const out = path.join(RUNS_DIR, `comparison-${Date.now()}.json`);
  fs.writeFileSync(out, JSON.stringify({ date: new Date().toISOString(), a: specA, b: specB, judgeModel: JUDGE_MODEL, rows }, null, 1));
  console.log(`\nJudging cost about $${costOf(usage).toFixed(2)}. Saved to ${out}`);
  process.exit(0);
}
main().catch((e) => { console.error(e?.message ?? e); process.exit(1); });

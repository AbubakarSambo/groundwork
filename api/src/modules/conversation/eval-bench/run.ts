/**
 * THE RUNNER.
 *
 *   npm run eval:reply -- --name <run> [--only id,persona,scenario,m-grace*] [--prompt key=file] [--no-judges]
 *   npm run eval:reply -- --name <run> --moments        the fifty single moments (moments.json) instead of the cases
 *   npm run eval:reply -- --report <run>                 print a stored run again
 *   npm run eval:reply -- --save-baseline <runA> <runB>  baseline from two identical full runs, with the noise between them
 */
import { execFileSync } from 'child_process';
import * as fs from 'fs';
import * as path from 'path';
import { sha, theCases } from './dataset';
import { runChecks } from './checks';
import { judgeAll, JUDGE_MODEL, rubricHash } from './judge';
import { API_ROOT, bootTarget, usage } from './target';
import { ACaseResult, ARun, BASELINE, byGroup, caseFails, costOf, inBatches, notComparable, RUNS_DIR, scoresOf, theRun } from './results';
import { controlsRaw } from './judge-controls';

const args = process.argv.slice(2);
const flag = (name: string) => { const i = args.indexOf(`--${name}`); return i < 0 ? undefined : args[i + 1]; };
const flags = (name: string) => args.flatMap((a, i) => (a === `--${name}` ? [args[i + 1]] : []));
const git = (...a: string[]) => execFileSync('git', a, { cwd: API_ROOT }).toString().trim();

export function report(run: ARun): void {
  const scores = scoresOf(run.cases);
  const errors = run.cases.filter((c) => c.output.error).length;
  console.log(`\n# ${run.name}: ${run.cases.length} cases, ${run.featureModel}, judge ${run.judged ? run.judgeModel : 'off'}, ${run.commit}`);
  console.log(`${Math.round(run.seconds / 60 * 10) / 10} minutes, about $${run.costUsd.toFixed(2)} at list price${errors ? `, ${errors} CASES ERRORED` : ''}`);

  const base = fs.existsSync(BASELINE) ? JSON.parse(fs.readFileSync(BASELINE, 'utf8')) : null;
  const why = base ? notComparable(run, base) : 'there is no baseline yet';
  console.log(`\n## Scores out of 100${why ? ` (not compared with the baseline: ${why})` : ''}\n`);
  console.log(why ? '| evaluator | score |\n|---|---|' : '| evaluator | score | baseline | change | noise | |\n|---|---|---|---|---|---|');
  for (const [k, v] of Object.entries(scores)) {
    if (why) { console.log(`| ${k} | ${v} |`); continue; }
    const b = base.scores[k]; const noise = base.noise[k] ?? 0; const d = Math.round((v - b) * 10) / 10;
    const reading = b === undefined ? 'new' : Math.abs(d) <= noise ? 'noise' : d > 0 ? 'better' : 'WORSE';
    console.log(`| ${k} | ${v} | ${b ?? ''} | ${d > 0 ? '+' : ''}${d} | ±${noise} | ${reading} |`);
  }
  for (const key of ['scenario', 'persona', 'set'] as const) {
    console.log(`\n## By ${key}\n\n| ${key} | cases | no failure | checks | judges |\n|---|---|---|---|---|`);
    for (const [g, s] of Object.entries(byGroup(run, key))) console.log(`| ${g} | ${s.cases} | ${s.clean} | ${s.checks ?? '-'} | ${s.judges ?? '-'} |`);
  }
  const failing = run.cases.filter(caseFails);
  console.log(`\n## Failing cases (${failing.length})`);
  for (const c of failing) {
    console.log(`\n### ${c.id}: ${c.name}\n  said:  ${c.message}\n  reply: ${c.output.reply || '(none)'}`);
    if (c.output.error) console.log(`  ERROR: ${c.output.error}`);
    if (c.judgeError) console.log(`  JUDGE ERROR: ${c.judgeError}`);
    for (const [k, v] of Object.entries(c.checks)) if (v !== null) console.log(`  check "${k}": ${v}`);
    for (const [k, j] of Object.entries(c.judges)) if (j.score === 1) console.log(`  judge "${k}" 1/3: ${j.reason}`);
  }
}

export const checksHash = () => sha(fs.readFileSync(path.join(__dirname, 'checks.ts'), 'utf8'));

function saveBaseline(a: ARun, b: ARun): void {
  const why = notComparable(a, b) ?? (a.featureModel !== b.featureModel || a.commit !== b.commit ? 'the two runs are not of the same version' : null);
  if (why) throw new Error(`No baseline: ${why}.`);
  const { total } = theCases();
  if (!a.judged || a.cases.length !== total) throw new Error('A baseline needs two full, judged runs.');
  if (a.cases.concat(b.cases).some((c) => c.output.error || c.judgeError)) throw new Error('A baseline needs two runs with no errored case.');
  const controlsFile = path.join(RUNS_DIR, 'controls.json');
  const controls = fs.existsSync(controlsFile) ? JSON.parse(fs.readFileSync(controlsFile, 'utf8')) : null;
  if (!controls || controls.rubricHash !== a.rubricHash || controls.controlsHash !== sha(controlsRaw()) || controls.passed !== controls.of) {
    throw new Error('A baseline needs the judge controls to have passed with these rubrics: npm run eval:reply:controls');
  }
  const sa = scoresOf(a.cases); const sb = scoresOf(b.cases);
  const round = (n: number) => Math.round(n * 10) / 10;
  const flipped = a.cases.filter((c) => caseFails(c) !== caseFails(b.cases.find((x) => x.id === c.id)!)).map((c) => c.id);
  const sameReply = a.cases.filter((c) => c.output.reply === b.cases.find((x) => x.id === c.id)!.output.reply).length;
  const baseline = {
    date: a.date.slice(0, 10), commit: a.commit, featureModel: a.featureModel, judgeModel: a.judgeModel, datasetSize: a.cases.length,
    datasetHash: a.datasetHash, rubricHash: a.rubricHash, checksHash: a.checksHash, judged: true, caseIds: a.caseIds,
    scores: Object.fromEntries(Object.keys(sa).map((k) => [k, round((sa[k] + sb[k]) / 2)])),
    noise: Object.fromEntries(Object.keys(sa).map((k) => [k, round(Math.abs(sa[k] - sb[k]))])),
    runA: sa, runB: sb, casesThatChangedBetweenTheRuns: flipped, casesWithTheSameReplyInBoth: sameReply,
  };
  fs.writeFileSync(BASELINE, JSON.stringify(baseline, null, 1) + '\n');
  console.log(JSON.stringify(baseline, null, 1));
}

async function main() {
  if (args.includes('--report')) return report(theRun(flag('report')!));
  if (args.includes('--save-baseline')) {
    const i = args.indexOf('--save-baseline');
    return saveBaseline(theRun(args[i + 1]), theRun(args[i + 2]));
  }
  const name = flag('name');
  if (!name || !/^[\w.-]+$/.test(name) || name === 'controls') throw new Error('Give the run a name: --name <letters, numbers, dots, dashes>');
  const { cases, datasetHash } = theCases(flag('only')?.split(','), args.includes('--moments') ? 'moments' : 'cases');
  if (!cases.length) throw new Error('--only matched no case.');
  const judged = !args.includes('--no-judges');
  const overrides = Object.fromEntries(flags('prompt').map((p) => {
    const [key, file] = p.split('=');
    return [key, fs.readFileSync(path.resolve(file), 'utf8')];
  }));

  const started = Date.now();
  const target = await bootTarget(overrides);
  let results: ACaseResult[];
  try {
    let done = 0;
    results = await inBatches(cases, Number(process.env.EVAL_BENCH_CONCURRENCY ?? 4), async (c) => {
      let output = await target.run(c);
      /* A busy or dropped model is not the version's answer: one more go on a fresh copy of the case. */
      if (output.error) output = await target.run(c);
      let judges = {}; let judgeError: string | undefined;
      if (judged && !output.error) {
        try { judges = await judgeAll(c, output.reply); } catch (e: any) { judgeError = String(e?.message ?? e).slice(0, 300); }
      }
      process.stderr.write(`[${++done}/${cases.length}] ${c.id}${output.error ? ' ERROR' : ''}\n`);
      return { id: c.id, name: c.name, persona: c.persona, scenario: c.scenario, set: c.set, source: c.source, message: c.message, output, checks: output.error ? {} : runChecks(c, output), judges, judgeError };
    });
  } finally {
    await target.close();
  }

  const run: ARun = {
    name, date: new Date().toISOString(), commit: git('rev-parse', '--short', 'HEAD'),
    uncommittedProductChanges: git('status', '--porcelain', '--', 'src', 'prisma', ':!src/modules/conversation/eval-bench').length > 0,
    promptOverrides: Object.keys(overrides), featureModel: target.model, judgeModel: JUDGE_MODEL,
    datasetHash, datasetSize: cases.length, caseIds: cases.map((c) => c.id), rubricHash, checksHash: checksHash(), judged,
    seconds: (Date.now() - started) / 1000, usage, costUsd: costOf(usage), cases: results,
  };
  fs.mkdirSync(RUNS_DIR, { recursive: true });
  fs.writeFileSync(path.join(RUNS_DIR, `${name}.json`), JSON.stringify(run, null, 1));
  report(run);
  process.exit(0);
}
main().catch((e) => { console.error(e?.message ?? e); process.exit(1); });

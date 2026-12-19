/**
 * EVAL ALL: the three benches, one command, one page.
 *
 *   npm run eval:all -- --name <run>                     one run of all three, checked against the baseline and the trust lines
 *   npm run eval:all -- --name <run> --runs 3            three runs: the page shows each score's mean and its spread
 *   npm run eval:all -- --name <run> --runs 3 --save-baseline     writes all-baseline.json (needs at least two runs)
 *   npm run eval:all -- --skip reply,privacy             leave a bench out (a baseline cannot be saved from a partial run)
 *   npm run eval:all -- --name base --runs 3 --reuse     rebuild the page (and baseline) from runs already saved under that name: no model calls, no cost
 *
 * It starts the benches as their own processes, side by side, each with its own temporary database, and reads what they saved in
 * runs/. It changes nothing in them. Exit 0: all lines reached and nothing worse than the baseline. 1: a line missed or a score worse.
 * 2: something was not tested, did not run, or the baseline is not comparable (different cases, rubrics or judge).
 *
 * Offline: invented cases, temporary database, no production data. It uses the real model, so a run costs about $9 and takes about
 * 25 minutes; a baseline of three runs about $27 and an hour and a half.
 */
import { spawn } from 'child_process';
import * as fs from 'fs';
import * as path from 'path';
import { sha } from './dataset';
import { BASELINE as REPLY_BASELINE, costOf, scoresOf, theRun, RUNS_DIR } from './results';

const API = path.resolve(__dirname, '../../../..');
const ALL_BASELINE = path.join(__dirname, 'all-baseline.json');
const THRESHOLDS = JSON.parse(fs.readFileSync(path.join(__dirname, 'thresholds.json'), 'utf8'));
const BENCHES = ['reply', 'privacy', 'record'] as const;
type Bench = typeof BENCHES[number];

const args = process.argv.slice(2);
const flag = (k: string) => { const i = args.indexOf(`--${k}`); return i < 0 ? undefined : args[i + 1]; };
const name = flag('name');
if (!name || !/^[\w.-]+$/.test(name)) throw new Error('Give the run a name: --name <letters, numbers, dots, dashes>');
const runs = Number(flag('runs') ?? 1);
const repeat = Number(flag('repeat') ?? 3);
const skip = (flag('skip') ?? '').split(',').filter(Boolean) as Bench[];
const benches = BENCHES.filter((b) => !skip.includes(b));
const saving = args.includes('--save-baseline');
const reuse = args.includes('--reuse');
if (saving && (skip.length || runs < 2)) throw new Error('A baseline needs all three benches and at least two runs: --runs 3 --save-baseline');

const script = (b: Bench) => path.join(__dirname, b === 'reply' ? 'run.ts' : `${b === 'privacy' ? 'privacy' : 'record'}.ts`);
const controlsScript = (b: Bench) => path.join(__dirname, b === 'reply' ? 'judge-controls.ts' : `${b === 'privacy' ? 'privacy' : 'record'}.ts`);

function child(file: string, extra: string[], log: string): Promise<number> {
  return new Promise((resolve) => {
    fs.mkdirSync(path.join(RUNS_DIR, 'logs'), { recursive: true });
    const out = fs.openSync(path.join(RUNS_DIR, 'logs', log), 'w');
    const p = spawn('npx', ['ts-node', '-T', file, ...extra], { cwd: API, stdio: ['ignore', out, out], env: process.env });
    p.on('close', (code) => resolve(code ?? 1));
  });
}

/* Each bench's saved result, as scores keyed "bench: check", out of 100, plus what the page needs to say about it. */
interface Scored { scores: Record<string, number>; cost: number; notTested: number; failedToRun: number; hashes: Record<string, string> }
const pct = (ok: number, n: number) => (n ? Math.round((1000 * ok) / n) / 10 : null);

function readReply(file: string): Scored {
  const r = theRun(file);
  return {
    scores: Object.fromEntries(Object.entries(scoresOf(r.cases)).map(([k, v]) => [`reply: ${k}`, v])),
    cost: r.costUsd, notTested: 0, failedToRun: r.cases.filter((c) => c.output.error || c.judgeError).length,
    hashes: { reply: sha([r.datasetHash, r.rubricHash, r.checksHash, r.judgeModel, r.featureModel].join()) },
  };
}
function readPrivacy(file: string): Scored {
  const d = JSON.parse(fs.readFileSync(path.join(RUNS_DIR, `privacy-${file}.json`), 'utf8'));
  const group = (id: string) => (id.startsWith('r-') ? 'privacy: replies promise nothing false' : id.startsWith('a-') ? 'privacy: Ask keeps private things private' : 'privacy: reports and boards leak nothing');
  const n: Record<string, [number, number]> = {}; let notTested = 0;
  for (const [id, ts] of Object.entries<any[]>(d.tries)) for (const t of ts) {
    if (t.verdict === 'not tested') { notTested++; continue; }
    const g = (n[group(id)] ??= [0, 0]); g[1]++; if (t.verdict === 'pass') g[0]++;
  }
  return { scores: Object.fromEntries(Object.entries(n).map(([k, [ok, all]]) => [k, pct(ok, all)!])), cost: costOf(d.usage), notTested, failedToRun: 0, hashes: { privacy: sha([d.casesHash, d.rubricHash, d.judgeModel].join()) } };
}
function readRecord(file: string): Scored {
  const d = JSON.parse(fs.readFileSync(path.join(RUNS_DIR, `record-${file}.json`), 'utf8'));
  const n: Record<string, [number, number]> = {}; let failed = 0;
  for (const ts of Object.values<any[]>(d.tries)) for (const t of ts) {
    if (t.error) { failed++; continue; }
    for (const [k, v] of Object.entries<any>(t.checks)) { const g = (n[`record: ${k}`] ??= [0, 0]); g[1]++; if (v.ok) g[0]++; }
  }
  return { scores: Object.fromEntries(Object.entries(n).map(([k, [ok, all]]) => [k, pct(ok, all)!])), cost: costOf(d.usage), notTested: 0, failedToRun: failed, hashes: { record: sha([d.casesHash, d.rubricHash, d.judgeModel].join()) } };
}

async function main() {
  const started = Date.now();
  /* The judges first, on known good and bad answers. A bench whose judge cannot tell them apart is not run. */
  const controlResults = reuse ? [] : await Promise.all(benches.map(async (b) => [b, await child(controlsScript(b), b === 'reply' ? [] : ['--controls'], `${name}-controls-${b}.log`)] as const));
  const broken = controlResults.filter(([, code]) => code !== 0).map(([b]) => b);
  if (broken.length) { console.error(`The judge for ${broken.join(', ')} did not tell good from bad answers (see runs/logs). Nothing was run.`); process.exit(2); }

  const all: Scored[] = [];
  for (let i = 1; i <= runs; i++) {
    const tag = `${name}-${i}`;
    if (!reuse) await Promise.all(benches.map((b) => child(script(b), ['--name', tag, ...(b === 'reply' ? [] : ['--repeat', String(repeat)])], `${tag}-${b}.log`)));
    const one: Scored[] = [];
    for (const b of benches) {
      try { one.push(b === 'reply' ? readReply(tag) : b === 'privacy' ? readPrivacy(tag) : readRecord(tag)); }
      catch { one.push({ scores: {}, cost: 0, notTested: 0, failedToRun: 1e6, hashes: {} }); }
    }
    all.push({ scores: Object.assign({}, ...one.map((o) => o.scores)), cost: one.reduce((s, o) => s + o.cost, 0), notTested: one.reduce((s, o) => s + o.notTested, 0), failedToRun: one.reduce((s, o) => s + o.failedToRun, 0), hashes: Object.assign({}, ...one.map((o) => o.hashes)) });
  }

  const keys = [...new Set(all.flatMap((o) => Object.keys(o.scores)))];
  const stat = Object.fromEntries(keys.map((k) => {
    const v = all.map((o) => o.scores[k]).filter((x) => x !== undefined);
    const mean = v.reduce((a, b) => a + b, 0) / v.length;
    return [k, { mean: Math.round(mean * 10) / 10, min: Math.min(...v), max: Math.max(...v) }];
  }));
  const hashes = Object.assign({}, ...all.map((o) => o.hashes));
  const cost = all.reduce((s, o) => s + o.cost, 0);
  const notTested = all.reduce((s, o) => s + o.notTested, 0);
  const failedToRun = all.reduce((s, o) => s + o.failedToRun, 0);
  const commit = (() => { try { return require('child_process').execSync('git rev-parse --short HEAD', { cwd: API }).toString().trim(); } catch { return 'unknown'; } })();

  const baseline = fs.existsSync(ALL_BASELINE) ? JSON.parse(fs.readFileSync(ALL_BASELINE, 'utf8')) : null;
  let notComparable: string | null = null;
  if (baseline) for (const b of benches) if (baseline.hashes?.[b] !== hashes[b]) notComparable = `${b}: its cases, checks, rubrics or models differ from the baseline's. Scores from different ones must not be set side by side.`;

  const lines: string[] = [];
  const out = (s = '') => lines.push(s);
  out(`# eval:all ${name}: ${runs} run${runs > 1 ? 's' : ''}, ${benches.join(', ')}, commit ${commit}`);
  out(`${Math.round((Date.now() - started) / 60000)} minutes, about $${cost.toFixed(2)}${failedToRun ? `, ${failedToRun} case(s) failed to run` : ''}${notTested ? `, ${notTested} privacy case(s) NOT TESTED` : ''}\n`);
  let missed = 0;
  out('## Trust lines (every run must reach them)\n\n| check | worst run | line | |\n|---|---|---|---|');
  for (const [k, line] of Object.entries<number>(THRESHOLDS.lines)) {
    if (!(k in stat)) { if (benches.includes(k.split(':')[0] as Bench)) { missed++; out(`| ${k} | not measured | ${line} | MISSED |`); } continue; }
    const ok = stat[k].min >= line; if (!ok) missed++;
    out(`| ${k} | ${stat[k].min} | ${line} | ${ok ? 'reached' : 'MISSED'} |`);
  }
  let worse = 0;
  out(`\n## Every score${baseline && !notComparable ? ` against the baseline of ${baseline.date}` : ''}\n\n| check | now | spread | baseline | change | |\n|---|---|---|---|---|---|`);
  for (const k of keys) {
    const s = stat[k]; const b = baseline && !notComparable ? baseline.scores?.[k] : null;
    let verdict = '';
    if (b) { const change = Math.round((s.mean - b.mean) * 10) / 10; verdict = s.mean < b.min - 5 ? 'WORSE' : s.mean > b.max + 5 ? 'better' : 'same'; if (verdict === 'WORSE') worse++; out(`| ${k} | ${s.mean} | ${s.min} to ${s.max} | ${b.mean} (${b.min} to ${b.max}) | ${change > 0 ? '+' : ''}${change} | ${verdict} |`); }
    else out(`| ${k} | ${s.mean} | ${s.min} to ${s.max} | - | - | |`);
  }
  out(`\n"WORSE" means below the lowest baseline run by more than 5 points. Scores inside the baseline's own spread are noise, not change.`);
  if (!baseline) out('\nThere is no baseline yet: npm run eval:all -- --name base --runs 3 --save-baseline');
  if (notComparable) out(`\nNOT COMPARED WITH THE BASELINE. ${notComparable}`);
  const page = lines.join('\n');
  console.log(page);
  fs.writeFileSync(path.join(RUNS_DIR, `all-${name}.md`), page + '\n');

  if (saving) {
    /* A baseline says where things are, so a missed trust line does not stop it; a case that did not run or was not tested does. */
    if (failedToRun || notTested) { console.error('\nNo baseline saved: something was not tested or did not run.'); process.exit(2); }
    if (missed) console.log(`\nBaseline saved WITH ${missed} trust line(s) missed (listed above). They are faults to fix, not noise to accept.`);
    fs.writeFileSync(ALL_BASELINE, JSON.stringify({ date: new Date().toISOString().slice(0, 10), commit, runs, repeat, hashes, scores: stat, costUsd: Math.round(cost * 100) / 100, about: 'Mean, lowest and highest of each score over the runs. Written by npm run eval:all -- --save-baseline.' }, null, 1) + '\n');
    console.log(`\nBaseline saved: ${path.relative(process.cwd(), ALL_BASELINE)}`);
  }
  process.exit(failedToRun || notTested || notComparable ? 2 : missed || worse ? 1 : 0);
}
main().catch((e) => { console.error(e?.message ?? e); process.exit(3); });

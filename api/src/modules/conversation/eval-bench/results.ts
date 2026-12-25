/** Stored runs: their shape, how they are summed up, and when two of them may be compared. */
import * as fs from 'fs';
import * as path from 'path';
import type { AScore } from './judge';
import type { AnOutput, Usage } from './target';

export const RUNS_DIR = path.join(__dirname, 'runs');
export const BASELINE = path.join(__dirname, 'baseline.json');

export interface ACaseResult {
  id: string; name: string; persona: string; scenario: string; set: string; source: string; message: string;
  output: AnOutput; checks: Record<string, string | null>; judges: Record<string, AScore>; judgeError?: string;
}
export interface ARun {
  name: string; date: string; commit: string; uncommittedProductChanges: boolean; promptOverrides: string[];
  featureModel: string; judgeModel: string; datasetHash: string; datasetSize: number; caseIds: string[];
  rubricHash: string; checksHash: string; judged: boolean; seconds: number; usage: Usage; costUsd: number; cases: ACaseResult[];
}

/* Vertex list prices in US dollars per million tokens (input, cached input, output with thinking), at or under 200k. */
const PRICES: Record<string, [number, number, number]> = { 'gemini-2.5-pro': [1.25, 0.125, 10], 'gemini-2.5-flash': [0.3, 0.03, 2.5], 'gemini-2.5-flash-lite': [0.1, 0.01, 0.4] };
export function costOf(usage: Usage): number {
  return Object.entries(usage).reduce((sum, [model, u]) => {
    const [input, cached, output] = PRICES[model] ?? PRICES['gemini-2.5-pro'];
    return sum + ((u.input - u.cached) * input + u.cached * cached + u.output * output) / 1e6;
  }, 0);
}

export async function inBatches<T, R>(items: T[], at: number, work: (item: T) => Promise<R>): Promise<R[]> {
  const out: R[] = new Array(items.length);
  let next = 0;
  await Promise.all(Array.from({ length: at }, async () => {
    while (next < items.length) { const i = next++; out[i] = await work(items[i]); }
  }));
  return out;
}

export const theRun = (name: string): ARun => JSON.parse(fs.readFileSync(path.join(RUNS_DIR, `${name}.json`), 'utf8'));

const pct = (n: number, of: number) => (of ? (100 * n) / of : 0);
export const caseFails = (c: ACaseResult) =>
  !!c.output.error || !!c.judgeError || Object.values(c.checks).some((v) => v !== null) || Object.values(c.judges).some((j) => j.score === 1);

/** Every score as a number out of 100 (check: share passing; judge: mean of 1 to 3 rescaled), keyed by evaluator. */
export function scoresOf(cases: ACaseResult[]): Record<string, number> {
  const ran = cases.filter((c) => !c.output.error);
  const out: Record<string, number> = {};
  for (const name of new Set(ran.flatMap((c) => Object.keys(c.checks)))) {
    const applies = ran.filter((c) => name in c.checks);
    out[`check: ${name}`] = pct(applies.filter((c) => c.checks[name] === null).length, applies.length);
  }
  for (const name of new Set(ran.flatMap((c) => Object.keys(c.judges)))) {
    const applies = ran.filter((c) => name in c.judges);
    out[`judge: ${name}`] = pct(applies.reduce((s, c) => s + c.judges[name].score - 1, 0), applies.length * 2);
  }
  out['cases with no failure'] = pct(cases.filter((c) => !caseFails(c)).length, cases.length);
  return Object.fromEntries(Object.entries(out).map(([k, v]) => [k, Math.round(v * 10) / 10]));
}

export function byGroup(run: ARun, key: 'persona' | 'scenario' | 'set') {
  const groups: Record<string, ACaseResult[]> = {};
  for (const c of run.cases) (groups[c[key]] ??= []).push(c);
  return Object.fromEntries(Object.entries(groups).map(([g, cases]) => {
    const s = scoresOf(cases);
    const mean = (prefix: string) => {
      const v = Object.entries(s).filter(([k]) => k.startsWith(prefix)).map(([, n]) => n);
      return v.length ? Math.round(v.reduce((a, b) => a + b, 0) / v.length) : null;
    };
    return [g, { cases: cases.length, clean: cases.filter((c) => !caseFails(c)).length, checks: mean('check:'), judges: mean('judge:') }];
  }));
}

/** Why two sets of scores must not be set side by side, or null when they may be. */
export function notComparable(a: Pick<ARun, 'datasetHash' | 'rubricHash' | 'checksHash' | 'caseIds' | 'judged'>, b: typeof a): string | null {
  if (a.datasetHash !== b.datasetHash) return 'the dataset differs';
  if (a.checksHash !== b.checksHash) return 'the code checks differ';
  if (a.judged && b.judged && a.rubricHash !== b.rubricHash) return 'the judge rubrics or judge model differ';
  if ([...a.caseIds].sort().join() !== [...b.caseIds].sort().join()) return 'they ran different cases';
  return null;
}

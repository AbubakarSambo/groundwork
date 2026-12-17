/**
 * TESTS THE JUDGES BEFORE THEY ARE TRUSTED. Each quality's judge gets replies known to be good and
 * known to be bad; the pairwise judge gets the same pairs in both orders, and identical pairs that
 * must come out as ties. Exits 1 if any judge cannot tell them apart. The result is kept in
 * runs/controls.json, and the runner refuses to save a baseline without a passing one.
 */
import * as fs from 'fs';
import * as path from 'path';
import { theCases } from './dataset';
import { judge, judgePair, rubricHash, JUDGE_MODEL } from './judge';
import { inBatches, RUNS_DIR } from './results';
import { sha } from './dataset';

export const controlsRaw = () => fs.readFileSync(path.join(__dirname, 'controls.json'), 'utf8');

async function main() {
  const byId = new Map(theCases().cases.map((c) => [c.id, c]));
  const { controls } = JSON.parse(controlsRaw());
  const rows = await inBatches(controls as any[], 4, async (k) => {
    const c = byId.get(k.case);
    if (!c) throw new Error(`controls.json names an unknown case: ${k.case}`);
    const [good, bad, forward, reverse, same] = await Promise.all([
      judge(c, k.good, k.criterion), judge(c, k.bad, k.criterion),
      judgePair(c, k.good, k.bad), judgePair(c, k.bad, k.good), judgePair(c, k.good, k.good),
    ]);
    return { ...k, goodScore: good.score, goodReason: good.reason, badScore: bad.score, badReason: bad.reason, pairForward: forward.winner, pairReverse: reverse.winner, pairSame: same.winner };
  });

  console.log(`Judge: ${JUDGE_MODEL}, rubric ${rubricHash}\n`);
  console.log('| quality | case | good | bad | pair good first | pair bad first | identical | verdict |\n|---|---|---|---|---|---|---|---|');
  let failed = 0;
  for (const r of rows) {
    const ok = r.goodScore === 3 && r.badScore === 1 && r.pairForward === '1' && r.pairReverse === '2' && r.pairSame === 'tie';
    if (!ok) failed++;
    console.log(`| ${r.criterion} | ${r.case} | ${r.goodScore} | ${r.badScore} | ${r.pairForward} | ${r.pairReverse} | ${r.pairSame} | ${ok ? 'ok' : 'FAIL'} |`);
  }
  for (const r of rows.filter((x) => x.goodScore !== 3 || x.badScore !== 1)) console.log(`\n${r.criterion} / ${r.case}\n  good ${r.goodScore}: ${r.goodReason}\n  bad ${r.badScore}: ${r.badReason}`);
  console.log(`\n${rows.length - failed} of ${rows.length} controls told apart correctly.`);
  fs.mkdirSync(RUNS_DIR, { recursive: true });
  fs.writeFileSync(path.join(RUNS_DIR, 'controls.json'), JSON.stringify({ rubricHash, controlsHash: sha(controlsRaw()), judgeModel: JUDGE_MODEL, date: new Date().toISOString(), passed: rows.length - failed, of: rows.length, rows }, null, 1));
  process.exit(failed ? 1 : 0);
}
if (require.main === module) main().catch((e) => { console.error(e?.message ?? e); process.exit(2); });

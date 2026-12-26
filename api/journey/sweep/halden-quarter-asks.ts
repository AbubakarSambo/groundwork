/**
 * THE LEAD'S ASKS, ON WHATSAPP (Halden quarter test; test harness, not product code).
 * Ebele asks her assistant the brief's six questions and three follow-ups from her own number, at the times the answer key assumes,
 * and every reply is written to tests/halden-quarter/evidence/asks/whatsapp.jsonl.
 *
 *   source ../tests/hq-env.sh && npx ts-node -T journey/sweep/halden-quarter-asks.ts [--tag after-fixes]
 */
import * as fs from 'fs';
import * as path from 'path';
import { theBed } from './the-test-bed';
import { sendWhatsApp, moveTheClock } from './bed-lib';

const OUT = path.join(__dirname, '..', '..', '..', 'tests', 'halden-quarter', 'evidence', 'asks');
const LEAD = '+2347000100001';
const tag = (() => { const i = process.argv.indexOf('--tag'); return i >= 0 ? process.argv[i + 1] : 'first'; })();
const keys = (() => { const i = process.argv.indexOf('--keys'); return i >= 0 ? process.argv[i + 1].split(',') : null; })();
const ASKS: { at: string | null; text: string; key: string }[] = [
  { at: '2026-11-24T08:30:00+01:00', key: 'yesterday', text: 'What happened yesterday?' },
  { at: null, key: 'last-week', text: 'Give me last week.' },
  { at: '2026-11-30T17:00:00+01:00', key: 'idec-september', text: 'Give me the IDEC report for September.' },
  { at: null, key: 'quarter', text: 'Give me the whole quarter across all four areas.' },
  { at: null, key: 'patterns', text: 'What patterns do you see, and what do they cost the Group?' },
  { at: null, key: 'needs-me', text: 'What needs me?' },
  { at: null, key: 'follow-up-1', text: 'Where does the 3.75m a day come from?' },
  { at: null, key: 'follow-up-2', text: 'When did I first hear about the Senate visit, and why did the reply take so long?' },
  { at: null, key: 'follow-up-3', text: 'Was the DHL courier paid from the bank?' },
];

async function main() {
  const bed = theBed();
  fs.mkdirSync(OUT, { recursive: true });
  for (const a of ASKS.filter((x) => !keys || keys.includes(x.key))) {
    if (a.at && !process.argv.includes("--no-clock")) await moveTheClock(bed, { to: new Date(a.at).toISOString() });
    const t0 = Date.now();
    const r = await sendWhatsApp(bed, LEAD, a.text, { wait: { quietMs: 15_000, maxMs: 300_000 } });
    const rec = { tag, key: a.key, asked: a.text, at: a.at, seconds: Math.round((Date.now() - t0) / 1000), replies: r.replies.map((x) => x.text) };
    fs.appendFileSync(path.join(OUT, 'whatsapp.jsonl'), JSON.stringify(rec) + '\n');
    console.log(`${a.key}: ${rec.seconds}s, ${rec.replies.length} replies`);
  }
}
main().catch((e) => { console.error(e); process.exit(1); });

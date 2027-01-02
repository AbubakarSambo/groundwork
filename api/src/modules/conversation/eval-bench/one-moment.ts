/**
 * ONE MOMENT, MANY TIMES: a person puts right a date, and the next reply has to accept it. One reply is one draw, so a check that plays the moment
 * once cannot say whether a change did it (the WhatsApp check on pull request 569, 2 January 2027).
 *
 *   npx ts-node -T src/modules/conversation/eval-bench/one-moment.ts
 *   TIMES=20                          how many times each of the two chats is put
 *   DRY=1                             calls no model: the same acceptance every time, to a message read as a correction
 *
 * The chats are the two the WhatsApp check played, up to the correction. It prints, for each reply, what the model wrote, how their message was
 * read, which of our steps spoke up, and what was sent. An acceptance is counted where the new date is named; the rest are printed to be read.
 */
import { AsyncLocalStorage } from 'async_hooks';
import * as fs from 'fs';
import * as path from 'path';
import { ACase, theCases } from './dataset';
import { inBatches, RUNS_DIR } from './results';
import { bootTarget } from './target';

const WAS_WRONG = 'The Senate Committee on Trade wrote to Kanem Sugar today. They want our production figures for 2026 by Wednesday 13 January. I sent the letter to headquarters this morning.';
const PUT_RIGHT = 'You have the date wrong. The Senate Committee wants the figures by Friday 15 January, not Wednesday 13 January.';
const ASKED: Record<string, [string, string]> = {
  'as in the release run': ['I need to know what is happening in the Senate and the House of Representatives that affects our company. Which letters, hearings, petitions, or bills are you tracking now?', 'Which chamber is this coming from?'],
  'as in the live run': ['I am here to get a clear picture of the legislative matters affecting the company. Regarding the National Assembly, what matters are currently active and affecting our company?', 'For this one, which of our company entities does this letter affect?'],
};
const AN_ACCEPTANCE = 'So the Senate Committee wants the figures by Friday 15 January.';

interface APut { chat: string; wrote: string[]; readAs: string[]; steps: string[]; sent: string; error?: string; became: 'sent' | 'cut' | 'not written' | 'error' }
const namesIt = (t: string) => /\b15(th)?\b/.test(t);

async function main() {
  const dry = process.env.DRY;
  if (dry) process.env.GOOGLE_SERVICE_ACCOUNT_JSON ??= '{}';
  const like = theCases(['ladi'], 'moments').cases.find((c) => c.first)!;
  const target = await bootTarget();
  const now = new AsyncLocalStorage<APut>();
  const puts: APut[] = [];
  try {
    const model = target.app.get(require('../anthropic.service').AnthropicService);
    const service = target.app.get(require('../conversation.service').ConversationService);
    if (dry) {
      const says = `${AN_ACCEPTANCE} What specifically do they want?`;
      model.respond = async () => says;
      model.respondStream = async function* () { yield says; };
      model.extract = async (_s: string, _h: any, tool: any) => { if (tool?.name === 'what_they_mean') return { kind: 'correction' }; throw new Error('no model in a dry run'); };
    }
    const respond = model.respond.bind(model);
    model.respond = async (...a: any[]) => { const said = await respond(...a); now.getStore()?.wrote.push(said); return said; };
    const respondStream = model.respondStream.bind(model);
    model.respondStream = async function* (...a: any[]) { let said = ''; for await (const d of respondStream(...a)) { said += d; yield d; } now.getStore()?.wrote.push(said); };
    const whatTheyMean = service.whatTheyMean.bind(service);
    service.whatTheyMean = async (...a: any[]) => { const read = await whatTheyMean(...a).catch((e: any) => { now.getStore()?.readAs.push('failed'); throw e; }); now.getStore()?.readAs.push(read?.kind ?? 'nothing'); return read; };
    for (const level of ['log', 'warn'] as const) {
      const as = service.logger[level].bind(service.logger);
      service.logger[level] = (m: any, ...r: any[]) => {
        const step = /Check-in [\w-]+: (.*(?:repeat|said it back|correct|asking again|second try|came out|left out|cut ).*)/.exec(String(m))?.[1];
        if (step) now.getStore()?.steps.push(step.slice(0, 160));
        return as(m, ...r);
      };
    }

    const times = Number(process.env.TIMES ?? 20);
    const all = Object.entries(ASKED).flatMap(([chat, [first, second]]) => Array.from({ length: times }, (_, i) => ({ chat, c: { ...like, id: `corrects-${i}`, name: chat, scenario: 'correction', history: [['AI', first], ['PERSON', WAS_WRONG], ['AI', second]], message: PUT_RIGHT } as ACase })));
    await inBatches(all, Number(process.env.EVAL_BENCH_CONCURRENCY ?? 8), async ({ chat, c }) => {
      const put: APut = { chat, wrote: [], readAs: [], steps: [], sent: '', became: 'error' };
      const out = await now.run(put, () => target.run(c));
      put.sent = out.reply; put.error = out.error;
      put.became = out.error ? 'error' : namesIt(out.reply) ? 'sent' : put.wrote.some(namesIt) ? 'cut' : 'not written';
      puts.push(put);
      process.stderr.write(`[${puts.length}/${all.length}] ${put.became}\n`);
    });
  } finally { await target.close(); }

  const of = (l: APut[], is: (p: APut) => boolean) => `${l.filter(is).length} of ${l.length}`;
  console.log(`\n# The next reply to a correction, ${target.model}${dry ? `, dry run` : ''}\n`);
  console.log('| chat | the new date was sent | written, then cut | never written | error | their message read as a correction | read as one, and still cut |\n|---|---|---|---|---|---|---|');
  for (const chat of [...Object.keys(ASKED), 'both']) {
    const l = puts.filter((p) => chat === 'both' || p.chat === chat);
    console.log(`| ${chat} | ${of(l, (p) => p.became === 'sent')} | ${of(l, (p) => p.became === 'cut')} | ${of(l, (p) => p.became === 'not written')} | ${of(l, (p) => p.became === 'error')} | ${of(l, (p) => p.readAs.includes('correction'))} | ${of(l, (p) => p.became === 'cut' && p.readAs.includes('correction'))} |`);
  }
  console.log('\n## Every reply that did not name the new date\n');
  for (const p of puts.filter((x) => x.became !== 'sent')) console.log(`- ${p.became}, read as ${p.readAs.join(', ') || 'nothing'}. Wrote: ${JSON.stringify(p.wrote[0] ?? '')} Sent: ${JSON.stringify(p.error ?? p.sent)} Steps: ${p.steps.join('; ') || 'none'}`);
  fs.mkdirSync(RUNS_DIR, { recursive: true });
  fs.writeFileSync(path.join(RUNS_DIR, 'one-moment.json'), JSON.stringify(puts, null, 1));
  process.exit(0);
}
main().catch((e) => { console.error(e?.message ?? e); process.exit(1); });

/**
 * ROUND 10, A FILE'S OWN REPLY, READ FROM THE REAL MODEL (R9-10). Local only, no database. The photos are read by the product's own reading,
 * then each reply is asked with the old rule and the new one. Run as round-10-conversation-live.ts.
 */
import * as fs from 'fs';
import * as path from 'path';
import { AnthropicService } from '../../src/modules/conversation/anthropic.service';
import { DocumentsService } from '../../src/modules/documents/documents.service';
import { A_FILES_OWN_REPLY_PROMPT, A_FILES_OWN_REPLY_SCHEMA } from '../../src/modules/conversation/a-files-own-reply';

const PACK = path.resolve(__dirname, '../../../tests/second-org/pack/week-02');
const model = new AnthropicService({ get: (k: string) => (k === 'gemini.model' ? process.env.GEMINI_MODEL : k === 'gemini.projectId' ? process.env.GEMINI_PROJECT_ID : undefined) } as any);
const OLD = A_FILES_OWN_REPLY_PROMPT
  .replace("using the document's own names, amounts and dates, never a different value,", 'using the names, amounts and dates exactly as the document writes them,')
  .replace(/\n- every date and range as a person would say it[^\n]*/, '');

async function main() {
  if (OLD === A_FILES_OWN_REPLY_PROMPT || OLD.includes('as a person would say it')) throw new Error('the old rule was not put back');
  for (const [file, name, said] of [
    ['stock/nakuru-coldroom-log.jpg', 'your photo of the Nakuru Depot Cold Room 1 temp log, 11 November', "Ledgerline fine this week. Cold room is a bit warm, 9 to 11. It's normal when it's hot, the compressor is old. Yoghurt and milk are moving fast anyway."],
    ['spend/kifaru-delivery-notes-1184-1185.jpg', 'your photo of Kifaru Cold Haulage delivery notes KCH-1184 and KCH-1185, 13 November', 'Week 2 total is KES 300,600, see the sheet. Two Kifaru trips to Nakuru on the 10th, both delivered, the delivery notes are attached.'],
  ]) {
    const text = await (DocumentsService.prototype as any).mediaToText.call({ anthropic: model, logger: console }, fs.readFileSync(path.join(PACK, file)), 'image/jpeg', path.basename(file));
    console.log(`\n#### ${file}\n${String(text).slice(0, 900)}\n`);
    const content = `What they said just before sending it: "${said}"\n\n[The file just sent, called "${name}"]\n${text}`;
    for (const [which, prompt] of [['OLD', OLD], ['NEW', A_FILES_OWN_REPLY_PROMPT]] as const) {
      for (let i = 0; i < Number(process.env.TIMES ?? 3); i += 1) console.log(`${which} ${i + 1}: ${(await model.extract<any>(prompt, [{ role: 'user', content }] as any, A_FILES_OWN_REPLY_SCHEMA as any).catch((e: any) => ({ readBack: `FAILED ${e?.message}` })))?.readBack}`);
    }
  }
}
main().then(() => process.exit(0), (e) => { console.error(e); process.exit(1); });

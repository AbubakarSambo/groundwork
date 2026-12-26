/**
 * ROUND 10, HOW AN ITEM IS NAMED, READ FROM THE REAL MODEL (R9-15). Local only, no database. Run as round-10-conversation-live.ts.
 * The lines are split as the record keeps them, with the photo's words on the cold room's, for each kind of work the check-in could have been read as.
 */
import { AnthropicService } from '../../src/modules/conversation/anthropic.service';
import { theRecordsPrompt, THE_RECORDS_SCHEMA, onlyRecordsTheLinesSay } from '../../src/modules/board/the-kind-of-work';

const model = new AnthropicService({ get: (k: string) => (k === 'gemini.model' ? process.env.GEMINI_MODEL : k === 'gemini.projectId' ? process.env.GEMINI_PROJECT_ID : undefined) } as any);
const LOG = 'NAKURU DEPOT COLD ROOM 1 TEMP LOG Keep 2 - 6 C | 07/11 AM 7 C PM 8 C | 08/11 AM 9 C PM 10 C | 09/11 AM 10 C PM 11 C | 10/11 AM 9 C PM 11 C | compressor noisy at night | door seal ordered';
const SAID = ['Ledgerline fine this week.', `Cold room is a bit warm, 9 to 11. (added with a document that reads: ${LOG})`, "It's normal when it's hot, the compressor is old.", 'About 2.3m of dairy in there.', 'County health people are coming on the 24th for the yearly inspection.'];
const ITEM = process.env.ITEM ?? 'office item';
async function main() {
  const lines = SAID.map((text, i) => ({ id: `l${i + 1}`, text, participantId: 'p', createdAt: new Date('2026-11-11') }));
  const content = ['People in this check-in: Kito Dube, Lerato Nkosi, Tobi Adeyemi, Imani Hassan.', '', 'Items on record:', `[i1] ${ITEM}: Nakuru, Kito Dube's, Done`, `[i2] ${ITEM}: Mombasa scanners, Lerato Nkosi's, Waiting on someone else`, '', ...lines.map((l) => `[${l.id}] On Wednesday 11 November 2026, Kito Dube said: ${l.text}`)].join('\n');
  const kind = (process.env.KIND ?? "an office's open items") as any;
  /* OLD=1 reads them without the rule added for R9-15. */
  const whole = theRecordsPrompt(kind);
  const prompt = process.env.OLD ? whole.replace(/ It is the thing itself, never what the line says about it:.*?never an item of its own\./, '') : whole;
  console.log(`${process.env.OLD ? 'OLD' : 'NEW'}, ${prompt.length} of ${whole.length} characters`);
  for (let i = 0; i < Number(process.env.TIMES ?? 4); i += 1) {
    const r = await model.extract<any>(prompt, [{ role: 'user', content }] as any, THE_RECORDS_SCHEMA as any).catch((e: any) => ({ failed: e?.message }));
    console.log(`${i + 1}: offered ${JSON.stringify((r?.records ?? [r?.failed]).map((x: any) => x?.name ?? x))} kept ${JSON.stringify(onlyRecordsTheLinesSay(kind, r?.records, lines, null).map((x) => `${x.name} [${x.thing}${x.sameAs ? `, is ${x.sameAs}` : ''}]`))}`);
  }
}
main().then(() => process.exit(0), (e) => { console.error(e); process.exit(1); });

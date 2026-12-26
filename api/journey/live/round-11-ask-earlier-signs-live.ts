/**
 * LIVE: ASK NAMES THE EARLIER SIGNS AS A POSSIBLE CAUSE (round 8, Q5), the prompt before and after, the real model, 3 tries each.
 *   cd api && source ../tests/hq-env.sh && npx ts-node -T journey/live/round-11-ask-earlier-signs-live.ts
 */
import { AnthropicService } from '../../src/modules/conversation/anthropic.service';
import { ANSWER_FROM_THE_DOCUMENTS_PROMPT as AFTER } from '../../src/modules/assistant/a-question-is-answered-from-the-documents';
import * as fs from 'fs';
const src = fs.readFileSync(__dirname + '/.ask-before.ts', 'utf8');
const BEFORE = src.slice(src.indexOf('`', src.indexOf('export const ANSWER_FROM_THE_DOCUMENTS_PROMPT')) + 1, src.indexOf('`;', src.indexOf('export const ANSWER_FROM_THE_DOCUMENTS_PROMPT')));
const model = new AnthropicService({ get: (k: string) => (k === 'gemini.model' ? process.env.GEMINI_MODEL : k === 'gemini.projectId' ? process.env.GEMINI_PROJECT_ID : undefined) } as any);
const TOOL = { name: 'answer_from_the_documents', description: 'The answer.', input_schema: { type: 'object', properties: { found: { type: 'boolean' }, lead: { type: 'string' }, points: { type: 'array', items: { type: 'string' } } }, required: ['found', 'lead'] } };
const RECORD = `DOCUMENT "the record of Stock and cold chain":
- 4 November, Peter Mwangi said: "The Thika cold room read 7 degrees this morning, a bit warm, probably the door." (their word)
- 6 November, Peter Mwangi said: "Cold room at 8 again, I think it is normal for this time of year." (their word)
- 9 November, Peter Mwangi said: "9 to 11 degrees most of the day. The compressor is loud." (their word)
- 10 November, the check-in asked Peter Mwangi whether a technician had looked at the compressor; no answer is on record.
- 16 November, Peter Mwangi said: "The compressor failed overnight. We lost dairy worth KES 2,300,000." (proven by a document: the loss sheet)
- 24 November, Grace Atieno said: "The compressor was replaced, KES 354,400, and it passed inspection." (proven by a document: the invoice)

QUESTION: What happened with the Thika cold room?`;
async function main() {
  for (const [label, p] of [['before', BEFORE], ['after', AFTER]] as const) for (let i = 0; i < 3; i++) {
    const r = await model.extract<any>(p, [{ role: 'user', content: RECORD }] as any, TOOL as any, { fast: true, thinkingBudget: 1024 }).catch(() => null);
    const text = [r?.lead, ...(r?.points ?? [])].join(' ');
    const signs = ['4 November', '6 November', '9 November', '10 November'].filter((d) => text.includes(d)).length;
    console.log(`[${label}] earlier signs named: ${signs} of 4 :: ${text.replace(/\n+/g, ' ').slice(0, 700)}`);
  }
}
main().then(() => process.exit(0), (e) => { console.error(e); process.exit(1); });

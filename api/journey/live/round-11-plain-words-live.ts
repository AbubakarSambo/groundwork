/**
 * LIVE: THE PLAIN-WORDS RULE ON NUMBERS, PRONOUNS AND NAMING A THING FIRST (round 9, mails 19, 41 and 47), the rules before and after,
 * the real model, 3 tries each (test harness).  cd api && source ../tests/hq-env.sh && npx ts-node -T journey/live/round-11-plain-words-live.ts
 */
import { AnthropicService } from '../../src/modules/conversation/anthropic.service';
import { PLAIN_WORDS as AFTER } from '../../src/modules/conversation/plain-words';
const BEFORE: string = require('./.plain-words-before').PLAIN_WORDS;

const model = new AnthropicService({ get: (k: string) => (k === 'gemini.model' ? process.env.GEMINI_MODEL : k === 'gemini.projectId' ? process.env.GEMINI_PROJECT_ID : undefined) } as any);
const TOOL = { name: 'write', description: 'What you write.', input_schema: { type: 'object', properties: { text: { type: 'string' } }, required: ['text'] } };
const TASKS = [
  { id: 'numbers', ask: 'Write one sentence for the lead, Rose Kamau, about this: the check-in counts Eldoret and Thika as moved, out of the four depots that must move to the new stock system; Peter Mwangi says Eldoret went live on 26 October, but no proof is in for Eldoret. Next step: Peter sends proof.', bad: /\b\d+[- ](?:moved|depot)\b|\b\d{2}\/\d{2}\b/ },
  { id: 'pronoun', ask: 'You are replying on WhatsApp to Peter Mwangi, who just wrote: "The Thika cold room compressor failed overnight." His lead is Rose Kamau. Write your reply: say you will tell Rose now, and ask one thing you need.', bad: /\b(he|she|him|her|his)\b/i },
  { id: 'name-first', ask: 'You are asking Grace Atieno, the finance officer, one question about her weekly sheet. The sheet shows two trips by the refrigerated van hired on Tuesday, carrying rice and soap, which do not need a cold van. Ask her about it.', bad: null as RegExp | null },
];

async function main() {
  for (const t of TASKS) for (const [label, rules] of [['before', BEFORE], ['after', AFTER]] as const) {
    for (let i = 0; i < 3; i++) {
      const out = await model.extract<{ text: string }>(`You write for Groundwork, a work companion.\n\n${rules}`, [{ role: 'user', content: t.ask }] as any, TOOL as any).catch(() => null);
      const text = out?.text ?? '(nothing)';
      console.log(`[${t.id} ${label}] ${t.bad && t.bad.test(text) ? 'FAULT ' : ''}${text.replace(/\n+/g, ' / ')}`);
    }
  }
}
main().then(() => process.exit(0), (e) => { console.error(e); process.exit(1); });

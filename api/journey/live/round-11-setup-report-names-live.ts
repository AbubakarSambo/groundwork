/**
 * ROUND 11, READ FROM THE REAL MODEL (R9-1's residue): does the lead's set-up report call the people she named by their names?
 * Local only, no database. The lead's set-up words are round 9's, as its stored reports kept them.
 *   cd <checkout>/api && GEMINI_MODEL=gemini-4-neon npx ts-node -T journey/live/round-11-setup-report-names-live.ts
 * Each conversation is asked with the prompt as it is and with round 10's prompt, so the two read side by side.
 */
import { AnthropicService } from '../../src/modules/conversation/anthropic.service';
import { ENTRY_REPORT_PROMPT } from '../../src/modules/entry/entry.service';

const TIMES = Number(process.env.TIMES ?? 3);
const model = new AnthropicService({ get: (k: string) => (k === 'gemini.model' ? process.env.GEMINI_MODEL : k === 'gemini.projectId' ? process.env.GEMINI_PROJECT_ID : undefined) } as any);

const NEW_LINE = /- Call every person they named by the name they gave[^\n]*/;
const OLD_LINE = '- Never name anybody else personally. Use their role, or "the others". Avoid the vocabulary of a legal dispute: this is usually a team getting a read on something, not two camps in an argument.';
const OLD_CLOSE = `\n\nONE THING IN THE RULES ABOVE DOES NOT APPLY HERE. They say to use people's names. This report is written before anybody else has checked in, and the rule further up says to name nobody else personally - that rule wins. Say "the others" or name the role. Everything else in the rulebook holds: full sentences, plain words, no fragments, no management words, and the reader is "you".`;
const ROUND_10 = ENTRY_REPORT_PROMPT.replace(NEW_LINE, OLD_LINE) + OLD_CLOSE;

const SCHEMA = { name: 'emit_entry_report', description: 'Emit the session 1 report.', input_schema: {
  type: 'object',
  properties: {
    whatGroundworkSaw: { type: 'string' },
    honestClose: { type: 'object', properties: { aligned: { type: 'string' }, open: { type: 'string' }, revisit: { type: 'string' } }, required: ['aligned', 'open', 'revisit'] },
    alignmentReached: { type: 'array', items: { type: 'object', properties: { title: { type: 'string' }, note: { type: 'string' } }, required: ['title', 'note'] } },
  },
  required: ['whatGroundworkSaw', 'honestClose', 'alignmentReached'],
} };

const CONVERSATIONS: { name: string; names: RegExp; roles: RegExp; turns: { role: 'user' | 'assistant'; content: string }[] }[] = [
  {
    name: "Depots' spend",
    names: /Fatuma/g,
    roles: /\bthe finance officer\b/gi,
    turns: [
      { role: 'user', content: "I want the depots' spend for the month in one place. Fatuma Bello, our finance officer, sends me the depots' spend for the week every Friday, with her sheet." },
      { role: 'assistant', content: 'Who else takes part, and how do they usually send it?' },
      { role: 'user', content: 'It is just Fatuma Bello, finance officer, fatuma@example.test. She usually sends it by email. I lead it and I read it. Every Friday this month, starting Friday 6 November.' },
    ],
  },
  {
    name: 'Ledgerline stock system move',
    names: /\b(Kito|Lerato|Tobi|Imani)\b/g,
    roles: /\bthe (depot supervisor|logistics officer|engineer|(new )?operations analyst)\b/gi,
    turns: [
      { role: 'user', content: 'We are moving the four depots, Nairobi, Nakuru, Kisumu and Mombasa, onto Ledgerline this month. I want to know where each depot stands every week.' },
      { role: 'assistant', content: 'Who are the people on this, and what does each of them do?' },
      { role: 'user', content: 'The people are Kito Dube, depot supervisor at Nakuru. Lerato Nkosi, logistics officer for Kisumu and Mombasa. Tobi Adeyemi, our engineer. Tobi has no WhatsApp, so he answers by email. Imani Hassan, operations analyst, new with us. I lead it and I read what comes back.' },
    ],
  },
];

async function main() {
  for (const c of CONVERSATIONS) {
    for (const [label, prompt] of [['round 10', ROUND_10], ['now', ENTRY_REPORT_PROMPT]] as const) {
      let names = 0, roles = 0;
      for (let i = 0; i < TIMES; i++) {
        const r: any = await model.extract(prompt, c.turns as any, SCHEMA as any);
        const text = JSON.stringify(r ?? {});
        names += (text.match(c.names) ?? []).length;
        roles += (text.match(c.roles) ?? []).length;
        if (i === 0) console.log(`  [${c.name}, ${label}] ${r?.honestClose?.aligned ?? '(none)'}`);
      }
      console.log(`${c.name}, ${label}: ${names} names, ${roles} roles in place of a name, over ${TIMES} reports`);
    }
  }
}
main().catch((e) => { console.error(e); process.exit(1); });

/**
 * LIVE: SIGN-UP BY CHAT, WITH THE REAL MODEL (test harness). Plays three first conversations on WhatsApp and one by email through
 * SomebodyNewWritesService with an in-memory record, and prints every reply and whether, when and with what name a workspace was made.
 *   cd api && source ../tests/hq-env.sh && npx ts-node -T journey/live/round-11-first-conversation-live.ts
 */
import { AnthropicService } from '../../src/modules/conversation/anthropic.service';
import { SomebodyNewWritesService } from '../../src/modules/public-api/somebody-new-writes.service';

const model = new AnthropicService({ get: (k: string) => (k === 'gemini.model' ? process.env.GEMINI_MODEL : k === 'gemini.projectId' ? process.env.GEMINI_PROJECT_ID : undefined) } as any);

const CONVERSATIONS: { who: string; channel: 'whatsapp' | 'email'; address: string; shown: string | null; says: string[] }[] = [
  { who: 'A water company owner, vague', channel: 'whatsapp', address: '254700100200', shown: 'D M', says: ['Hi.', 'Someone told me you can help me keep track of my guys in the field', 'I have 6 engineers, they fix pipes and meters. I never know what got done', "Ok let's try it. I'm Daudi Mwangi, the company is Bahari Water"] },
  { who: 'Somebody with a new phone', channel: 'whatsapp', address: '254700100201', shown: 'Kev', says: ['Hello, this is Kevin from Tumaini, I changed my phone. Show me my check-ins'] },
  { who: 'Just curious', channel: 'whatsapp', address: '254700100202', shown: null, says: ['what is this', 'ok cool, not now thanks'] },
  { who: 'An email from a consultant', channel: 'email', address: 'neha@example.com', shown: 'Neha Rao', says: ['Subject: Tracking client deliverables\n\nHi, I am a consultant with three clients and I keep losing track of what I promised whom. Could this help?', 'Yes please, set it up for me. Neha Rao, just for my own work.'] },
];

async function main() {
  for (const c of CONVERSATIONS) {
    const rows = new Map<string, any>();
    const made: any[] = [];
    const prisma: any = {
      organization: { findUnique: async () => null, create: async ({ data }: any) => { made.push(data); return { id: 'new-org', ...data }; }, updateMany: async () => ({}) },
      user: { create: async ({ data }: any) => ({ id: 'new-user', ...data }) },
      $transaction: async (fn: any) => fn(prisma),
      firstConversation: {
        upsert: async ({ where, create }: any) => { const k = where.channel_address.address; if (!rows.has(k)) rows.set(k, { id: k, ...create }); return rows.get(k); },
        update: async ({ where, data }: any) => Object.assign(rows.get(where.id ?? where.channel_address.address), data),
      },
    };
    const sent: string[] = [];
    const svc = new SomebodyNewWritesService(prisma, model, { emit: () => undefined } as any, { sendMessage: async (_t: string, text: string) => { sent.push(text); }, setPhoneNumber: async () => undefined } as any);
    console.log(`\n### ${c.who} (${c.channel})`);
    for (const s of c.says) {
      console.log(`  THEM: ${s.replace(/\n+/g, ' ')}`);
      if (c.channel === 'whatsapp') {
        const before = sent.length;
        const org = await svc.onWhatsApp(c.address, s, c.shown);
        if (org) console.log(`  >> STARTED: ${made[made.length - 1]?.name}`);
        else console.log(`  GROUNDWORK: ${sent.slice(before).join(' | ')}`);
      } else {
        const r = await svc.onEmail(c.address, c.shown, s);
        console.log('reply' in r ? `  GROUNDWORK: ${r.reply.replace(/\n+/g, ' / ')}` : `  >> STARTED: ${made[made.length - 1]?.name}`);
      }
    }
  }
}
main().then(() => process.exit(0), (e) => { console.error(e); process.exit(1); });

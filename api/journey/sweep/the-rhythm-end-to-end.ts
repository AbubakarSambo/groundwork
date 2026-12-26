/**
 * EVERY RHYTHM, END TO END, ON A DATABASE ON THIS COMPUTER (20-day run, day 01, D-039; test harness, not product code).
 *
 * For each rhythm a lead can say (one time, every day, every week, every two weeks, every month) and for Lerato's correction, this
 * runs the product's own setup turn (EntryService.onboard, with the model) on her words, then saves the check-in the way the page does
 * (EntryService.commit, with the rhythm the turn heard marked as chosen), and reads the saved Ground.cadence. Nothing is sent.
 *
 *   cd api && source ../tests/hq-env.sh && DATABASE_URL=postgresql://$USER@localhost:5432/gw_sweep_twentyday_<name> PRISMA_LOG=warn \
 *     RESEND_API_KEY= WHATSAPP_ACCESS_TOKEN= npx ts-node -T journey/sweep/the-rhythm-end-to-end.ts <lead's email>
 */
import { NestFactory } from '@nestjs/core';
import { AppModule } from '../../src/app.module';
import { EntryService } from '../../src/modules/entry/entry.service';
import { PrismaService } from '../../src/modules/prisma/prisma.service';
import { itIsADatabaseOnThisComputer, NOT_A_DATABASE_ON_THIS_COMPUTER } from '../a-database-on-this-computer';

const CASES: { name: string; said: string[]; expect: string }[] = [
  { name: 'Lerato, one time only', expect: 'ONE_TIME', said: [
    'We are about to sign a clay supply agreement with Mlima Clay Ltd. Before signing I want each side to say what they think the terms mean: price per tonne, delivery every two weeks, and who pays if a batch is bad.',
    'Yes. It is one time only, before we sign on Friday. The delivery every two weeks is part of the agreement, not how often we check in.'] },
  { name: 'every day', expect: 'DAILY', said: ['I want my depot team to tell me each morning what left the yard and what is stuck. We check in every day.'] },
  { name: 'every week', expect: 'WEEKLY', said: ['A check-in for the freight desk on where each shipment stands. Weekly, please.'] },
  { name: 'every two weeks', expect: 'FORTNIGHTLY', said: ['A check-in for the buying team on prices and suppliers. Every two weeks is enough.'] },
  { name: 'every month', expect: 'MONTHLY', said: ['I want the country managers to report on their targets. Once a month.'] },
  { name: 'a correction', expect: 'WEEKLY', said: ['Monthly check-ins for the kiln team on firing and breakages.', 'Actually, make it weekly.'] },
];

async function main() {
  const url = process.env.DATABASE_URL ?? '';
  if (!itIsADatabaseOnThisComputer(url) || !/\/gw_sweep_/.test(url)) throw new Error(NOT_A_DATABASE_ON_THIS_COMPUTER);
  const app = await NestFactory.createApplicationContext(AppModule, { logger: ['error'] });
  const entry = app.get(EntryService);
  const prisma = app.get(PrismaService);
  const lead = await prisma.user.findFirst({ where: { email: process.argv[2] }, select: { id: true, organizationId: true } });
  if (!lead?.organizationId) throw new Error('No such lead here.');
  const rows: string[] = [];
  for (const c of CASES) {
    const history: { role: 'user' | 'assistant'; content: string }[] = [];
    let heard: string | undefined;
    for (const s of c.said) {
      history.push({ role: 'user', content: s });
      const out: any = await entry.onboard(history as any, undefined, undefined, undefined, undefined, { userId: lead.id, organizationId: lead.organizationId });
      history.push({ role: 'assistant', content: out.reply });
      if (out.extracted?.cadence) heard = out.extracted.cadence;
    }
    const made: any = await entry.commit(lead.organizationId, lead.id, {
      groundLabel: `Rhythm check, ${c.name}`, history, report: null, contributors: [], inviteLater: true, setupKey: require('crypto').randomUUID(),
      ...(heard ? { cadence: heard, cadenceChosen: true } : {}),
    } as any);
    const g = await prisma.ground.findUnique({ where: { id: made.groundId ?? made.id }, select: { cadence: true } });
    rows.push(`${g?.cadence === c.expect ? 'PASS' : 'FAIL'}  ${c.name}: the setup heard ${heard ?? 'nothing'}, saved ${g?.cadence}, expected ${c.expect}`);
    console.log(rows[rows.length - 1]);
  }
  await app.close();
  process.exit(rows.every((r) => r.startsWith('PASS')) ? 0 : 1);
}
main().catch((e) => { console.error(e?.message ?? e); process.exit(2); });

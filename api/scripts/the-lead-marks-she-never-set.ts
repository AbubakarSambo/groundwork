/**
 * TAKE OFF THE LEAD'S MARKS FROM WHAT SHE NEVER SET, THEN READ THE CHECK-IN'S RECORDS AGAIN (D-02-R13-04, retest 13).
 *
 * Before the fix, the lead's change form sent one detail as the record's whole set, and updateWorkItem marked every detail it left out,
 * the due day and the owner as set by her (board/what-the-lead-set-stays-set.ts). Every re-read then kept them off. On D2U2's reefer plugs
 * incident (fd8e9c71-9184-4997-9759-c5a0bfce42b2) Achieng changed the Site alone, and Impact, Downtime, Next step and Where it stands were
 * lost and marked as hers.
 *
 * This keeps the marks named with --keep (a detail's label, or "due" or "owner") and takes off every other mark on that record, then, with
 * --read-again, reads the check-in's records again through the board's own reading (BoardListener.onKindOfWorkRead), so the details she
 * never set come back from the check-in's lines and the one she set stands. Says what it would do without --yes. It starts no app.
 *
 *   DATABASE_URL=... npx ts-node -P tsconfig.json --transpile-only scripts/the-lead-marks-she-never-set.ts --item <id> --keep Site
 *   DATABASE_URL=... npx ts-node -P tsconfig.json --transpile-only scripts/the-lead-marks-she-never-set.ts --item <id> --keep Site --yes --read-again
 *
 * --read-again asks the model (Gemini), so the shell needs the same model settings as the API.
 */
import { PrismaClient } from '@prisma/client';
import { ConfigService } from '@nestjs/config';
import { THE_LEAD_SET, whatTheLeadSet } from '../src/modules/board/what-the-lead-set-stays-set';

const arg = (name: string): string | null => (process.argv.includes(name) ? process.argv[process.argv.indexOf(name) + 1] ?? null : null);

async function main() {
  const itemId = arg('--item');
  if (!itemId) throw new Error('Say which record with --item <id>.');
  const keep = new Set((arg('--keep') ?? '').split(',').map((s) => s.trim()).filter(Boolean));
  const yes = process.argv.includes('--yes');
  const prisma = new PrismaClient();
  try {
    const item = await (prisma as any).workItem.findUnique({ where: { id: itemId }, select: { id: true, groundId: true, name: true, fields: true } });
    if (!item) throw new Error(`No record ${itemId}.`);
    const was = whatTheLeadSet(item.fields);
    const set = {
      details: was.details.filter((d) => keep.has(d)),
      ...(was.due && keep.has('due') ? { due: true } : {}),
      ...(was.owner && keep.has('owner') ? { owner: true } : {}),
    };
    console.log(`${item.name} (${item.id}) is marked as set by the lead: ${JSON.stringify(was)}.`);
    console.log(`${yes ? 'Now' : 'Would be'} marked: ${JSON.stringify(set)}.`);
    if (!yes) return;
    const fields = { ...(item.fields as Record<string, unknown>), [THE_LEAD_SET]: set };
    await (prisma as any).workItem.update({ where: { id: item.id }, data: { fields } });
    if (process.argv.includes('--read-again')) {
      const { BoardListener } = await import('../src/modules/board/board.listener');
      const { AnthropicService } = await import('../src/modules/conversation/anthropic.service');
      await new BoardListener(prisma as any, new AnthropicService(new ConfigService())).onKindOfWorkRead({ groundId: item.groundId } as any);
      const after = await (prisma as any).workItem.findUnique({ where: { id: item.id }, select: { fields: true } });
      console.log(`Read again. Its details now: ${JSON.stringify(Object.fromEntries(Object.entries(after?.fields ?? {}).filter(([k]) => !k.startsWith('_'))))}.`);
    }
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((e) => { console.error(e?.message ?? e); process.exit(1); });

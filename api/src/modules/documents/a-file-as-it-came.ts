import * as crypto from 'crypto';
import { HIDDEN } from './bank-details-are-never-kept';

/**
 * A FILE AS IT CAME, KEPT ONCE (channels month, run 9, R9-31).
 *
 * Zawadi emailed her Friday spending sheet on 22 January, asked on WhatsApp on 11 February "Send me the spending sheet I sent you the other
 * Friday", and read "I kept what it says, but not the file itself, so I cannot send it back". Only a file's words were kept: an emailed file's
 * bytes were fetched again from the mail provider, which keeps them for a while or not at all, and a file sent on WhatsApp or in the app was
 * not kept at all. Now every door keeps the bytes here, the one store (KeptFile), as PrincipalMaterial keeps an original: by organisation and
 * hash, so the same bytes sent twice, or through two doors, are one row. Never throws; null when it could not be kept.
 *
 * BANK DETAILS ARE NEVER KEPT (bank-details-are-never-kept.ts), and a file's bytes cannot have them taken out. So a file is kept only with
 * the words read from it, after they were read, and never when those words held an account or card number: that file stays words only,
 * and its sender is told plainly it cannot be sent back.
 */
export async function keepTheFile(prisma: any, organizationId: string | null | undefined, bytes: Buffer | null | undefined, mimeType: string | null | undefined, words: string | null | undefined): Promise<string | null> {
  if (!organizationId || !bytes?.length || !prisma?.keptFile || typeof words !== 'string') return null;
  if (Object.values(HIDDEN).some((h) => words.includes(h))) return null;
  const hash = crypto.createHash('sha256').update(bytes).digest('hex');
  const where = { organizationId_hash: { organizationId, hash } };
  const row: any = await Promise.resolve(prisma.keptFile.upsert({
    where, update: {}, create: { organizationId, hash, mimeType: mimeType || 'application/octet-stream', size: bytes.length, bytes }, select: { id: true },
  })).catch(() => Promise.resolve(prisma.keptFile.findUnique({ where, select: { id: true } })).catch(() => null));
  return row?.id ?? null;
}

/** The bytes kept for a file, or null. Who may have them is decided by the caller, which serves them only to the person who sent the file. */
export async function theFileAsItCame(prisma: any, keptFileId: string | null | undefined): Promise<Buffer | null> {
  if (!keptFileId || !prisma?.keptFile) return null;
  const row: any = await Promise.resolve(prisma.keptFile.findUnique({ where: { id: keptFileId }, select: { bytes: true } })).catch(() => null);
  return row?.bytes ? Buffer.from(row.bytes) : null;
}

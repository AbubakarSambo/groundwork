/**
 * THE ORDER THINGS WERE SAID, NEVER LEFT TO CHANCE (fix plan 16, V1). A line is dated by the message it came from (whenItWasSaid), so the
 * lines of one message share a moment: Achieng's "710, the 640 was before Friday's late loading." and "Hmm no wait, I've misread the sheet,
 * it's 730" were one message, and whichever the database gave first was "the latest". Lines are put in the order they were said: by their
 * moment, and within one moment by where their words stand in that message. Each gets `saidAt`, its moment with that order added in
 * milliseconds, so every reader that picks "the latest" by time picks the one said last.
 */
type ALine = { text: string; createdAt: Date | string; checkInId?: string | null };

const plain = (t: string) => String(t ?? '').toLowerCase().replace(/\[[^\]]*\]/g, ' ').replace(/[^a-z0-9]+/g, ' ').trim();

/** Where the line's words stand in the message: the first place its opening words are found, or the end where they are not. */
function whereInTheMessage(line: string, message: string): number {
  const said = plain(message);
  const words = plain(line).split(' ').filter(Boolean);
  for (let n = Math.min(words.length, 6); n > 0; n--) {
    const at = said.indexOf(words.slice(0, n).join(' '));
    if (at >= 0) return at;
  }
  return Number.MAX_SAFE_INTEGER;
}

export async function inTheOrderSaid<T extends ALine>(prisma: any, rows: readonly T[]): Promise<(T & { saidAt: Date })[]> {
  const key = (r: ALine) => `${r.checkInId ?? ''}|${new Date(r.createdAt).getTime()}`;
  const count = new Map<string, number>();
  for (const r of rows) count.set(key(r), (count.get(key(r)) ?? 0) + 1);
  const tied = rows.filter((r) => (count.get(key(r)) ?? 0) > 1 && r.checkInId);
  const turns: { checkInId: string; createdAt: Date; content: string | null }[] = tied.length
    ? ((await Promise.resolve(prisma?.conversationTurn?.findMany?.({
      where: { role: 'PERSON', OR: [...new Set(tied.map(key))].map((k) => { const [checkInId, ms] = k.split('|'); return { checkInId, createdAt: new Date(Number(ms)) }; }) },
      select: { checkInId: true, createdAt: true, content: true },
    })).catch(() => [])) ?? [])
    : [];
  const messageOf = new Map(turns.map((t) => [`${t.checkInId}|${new Date(t.createdAt).getTime()}`, String(t.content ?? '')]));
  const place = (r: ALine) => (messageOf.has(key(r)) ? whereInTheMessage(r.text, messageOf.get(key(r))!) : 0);
  const ordered = rows.map((r, i) => ({ r, i })).sort((a, b) =>
    new Date(a.r.createdAt).getTime() - new Date(b.r.createdAt).getTime() || place(a.r) - place(b.r) || a.i - b.i);
  const seen = new Map<string, number>();
  return ordered.map(({ r }) => {
    const n = seen.get(key(r)) ?? 0;
    seen.set(key(r), n + 1);
    return { ...r, saidAt: new Date(new Date(r.createdAt).getTime() + n) };
  });
}

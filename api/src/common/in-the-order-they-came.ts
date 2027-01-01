/**
 * ONE PERSON'S MESSAGES IN ONE CONVERSATION, TAKEN IN THE ORDER THEY CAME (31 December 2026). "You missed me" and "*misred", a second and a half
 * apart, were read side by side: each got its own reply, and the slower reading was written down second. Every door now takes a person's
 * messages through a line of its own. Nobody waits in another person's line, and a message on its own never waits.
 *
 * An answer still being written gives way when the next message comes (`comes`, `waits`), and the next is answered with both in front of it.
 */
export interface TheLine<T = unknown> {
  /** Whether another message of theirs is waiting now. */
  waits(): boolean;
  /** Settles when another is waiting. */
  comes(): Promise<void>;
  /** The next one waiting, left where it is. */
  next(): T | null;
  /** The next one waiting, answered with this one: its own turn in the line is not taken. */
  take(): T | null;
}

/** What an answer that gave way says: nothing, because the message after it is answered with it. */
export const GAVE_WAY = { reply: '', sessionComplete: false, gaveWay: true } as const;

type Waiting<T> = { item: T; at: number; goes: (itsOwnTurn: boolean) => void };

export class InTheOrderTheyCame<T = unknown> {
  private readonly lines = new Map<string, { waiting: Waiting<T>[]; told: (() => void)[] }>();
  private readonly gaveWay = new Map<string, { resolve: (r: any) => void; reject: (e: unknown) => void }[]>();

  /** Runs `work` when everything of theirs that came before it is done. Null when it was answered with the one before. */
  async inTurn<R>(key: string, item: T, work: (line: TheLine<T>) => Promise<R>, at: Date = new Date()): Promise<R | null> {
    const there = this.lines.get(key);
    if (there) {
      const itsOwnTurn = await new Promise<boolean>((goes) => {
        /* By when it came, so one held up on its way in still stands where it belongs. */
        const after = there.waiting.findIndex((w) => w.at > at.getTime());
        there.waiting.splice(after < 0 ? there.waiting.length : after, 0, { item, at: at.getTime(), goes });
        there.told.splice(0).forEach((tell) => tell());
      });
      if (!itsOwnTurn) return null;
    }
    const line = there ?? { waiting: [], told: [] };
    this.lines.set(key, line);
    try {
      return await work({
        waits: () => line.waiting.length > 0,
        comes: () => (line.waiting.length ? Promise.resolve() : new Promise<void>((tell) => { line.told.push(tell); })),
        next: () => line.waiting[0]?.item ?? null,
        take: () => { const taken = line.waiting.shift(); taken?.goes(false); return taken?.item ?? null; },
      });
    } finally {
      line.told.length = 0;
      const next = line.waiting.shift();
      if (next) next.goes(true);
      else this.lines.delete(key);
    }
  }

  /** The same, for a door that owes every message a reply of its own: one that gave way gets the reply that answered it. */
  async answered<R extends { gaveWay?: boolean }>(key: string, item: T, work: (line: TheLine<T>) => Promise<R>): Promise<R> {
    const those = () => { const all = this.gaveWay.get(key) ?? []; this.gaveWay.delete(key); return all; };
    const reply = await this.inTurn(key, item, async (line) => {
      try {
        const r = await work(line);
        if (!r?.gaveWay) { those().forEach((w) => w.resolve(r)); return () => Promise.resolve(r); }
        const later = new Promise<R>((resolve, reject) => { this.gaveWay.set(key, [...(this.gaveWay.get(key) ?? []), { resolve, reject }]); });
        later.catch(() => undefined);
        return () => later;
      } catch (err) {
        those().forEach((w) => w.reject(err));
        throw err;
      }
    });
    return reply!();
  }
}

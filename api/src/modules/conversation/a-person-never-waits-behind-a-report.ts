/**
 * A PERSON NEVER WAITS BEHIND A REPORT (channels month, run 14, R14-12).
 *
 * Halima corrected January's total on WhatsApp ("January closed at 15.92 million, not 16.4") and was told "Give me a moment." The check of
 * her correction ran out at 90 seconds, twice, while report sections were being written: every model call went to the same model and the
 * same per-minute token quota, and nothing held the background work back while a person waited, so report passes took the quota and her
 * reply got what was left.
 *
 * Two lanes. A call a person waits on (a reply, a small read, Ask's answer, the check of a correction) never queues: it starts at once.
 * Background work (reports, readings, rewrites) runs at most `room` calls at a time, and only one while anybody is waiting on an answer,
 * so a report still moves while people talk and never takes the model from them. A background call waits for its turn before its own
 * clock starts, so waiting is never counted as the model being slow.
 */
export class TheTwoLanes {
  private peopleWaiting = 0;
  private running = 0;
  private readonly queue: (() => void)[] = [];
  /** The reads nothing waits for: let in only when the queue above is empty. */
  private readonly last: (() => void)[] = [];

  constructor(private readonly room = 3, private readonly roomWhilePeopleWait = 1) {}

  /** A call a person is waiting on: never queued. */
  async aPersonWaits<T>(work: () => Promise<T>): Promise<T> {
    const done = this.aPersonStartsWaiting();
    try {
      return await work();
    } finally {
      done();
    }
  }

  /** The same, for a reply that streams: call what it returns when the reply has ended, however it ended. */
  aPersonStartsWaiting(): () => void {
    this.peopleWaiting++;
    let over = false;
    return () => {
      if (over) return;
      over = true;
      this.peopleWaiting--;
      this.letTheNextOneIn();
    };
  }

  /**
   * Background work: waits for room, then runs.
   *
   * THE READ THAT PUTS WHAT SOMEBODY SAID ON THE RECORD IS NOT BACKGROUND WORK (the 21 December demo run, F5.E5, F5.E6, F5.E7). It went to
   * the front of this queue (fix round 2, C1: D-12-05, D-320A, D-360W), and could still wait for a slot (one while anybody talks) held by a
   * pattern read or a judgement, then ran beside up to two more of them. In the seventh recording, with eight pattern reads let in at the
   * same moment, the read of Tunde's three emails took four minutes and moving his items another one and a half, and Hajiya Fatima's
   * answer by email waited its full five minutes for it. Every answer, board and report is written from the record, so the
   * read goes in the lane of a call somebody waits on (anthropic.service.ts, `theRecord`): it starts at once and holds the reports to one
   * at a time while it runs. The queue's front door is gone.
   *
   * `nothingWaitsForIt` IS LET IN LAST (27 December 2026). Each check-in starts five to ten pattern reads together, and a report's calls came
   * in one at a time behind them, so with this queue the middle wait for a report went from about 80 seconds to about 240.
   */
  async inTheBackground<T>(work: () => Promise<T>, nothingWaitsForIt = false): Promise<T> {
    if (this.queued === 0 && this.thereIsRoom()) this.running++;
    else await new Promise<void>((go) => (nothingWaitsForIt ? this.last : this.queue).push(go));
    try {
      return await work();
    } finally {
      this.running--;
      this.letTheNextOneIn();
    }
  }

  /** What is running and waiting now, for the log and the tests. */
  get now(): { peopleWaiting: number; background: number; queued: number } {
    return { peopleWaiting: this.peopleWaiting, background: this.running, queued: this.queued };
  }

  private get queued(): number {
    return this.queue.length + this.last.length;
  }

  private thereIsRoom(): boolean {
    return this.running < (this.peopleWaiting > 0 ? this.roomWhilePeopleWait : this.room);
  }

  /* The slot is taken here, as the next one is let in, so two that finish together cannot let in more than there is room for. */
  private letTheNextOneIn(): void {
    while (this.queued && this.thereIsRoom()) {
      this.running++;
      (this.queue.shift() ?? this.last.shift())!();
    }
  }
}

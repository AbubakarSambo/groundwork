import { AsyncLocalStorage } from 'async_hooks';

/** Whether somebody waits for a piece of work now. Read as each of its calls is let in, so it can become true while the work is under way. */
export interface HowItIsWaitedFor { aReportWaits: boolean }

const howItIsWaitedFor = new AsyncLocalStorage<HowItIsWaitedFor>();

/**
 * WHAT A REPORT WAITS FOR: its own writing, and the reads it is written after. Every background call made inside goes to the model before the
 * other background work (TheTwoLanes). Said once around the work, so a step added to a report is never left behind in the queue.
 */
export const aReportWaitsForThis = <T>(work: () => Promise<T>): Promise<T> => asItIsWaitedFor({ aReportWaits: true }, work);

/** Work that somebody may start to wait for after it began: whoever starts to wait sets `aReportWaits`, and its calls go first from then on. */
export const asItIsWaitedFor = <T>(how: HowItIsWaitedFor, work: () => Promise<T>): Promise<T> => howItIsWaitedFor.run(how, work);

/** Whether what is running now is something a report waits for. */
export const aReportWaitsForWhatIsRunning = (): boolean => !!howItIsWaitedFor.getStore()?.aReportWaits;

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
  /** The reads of what somebody said onto the record, under way now. */
  private recordsBeingRead = 0;
  private running = 0;
  /** The background calls waiting, in the order they came. Whose turn it is, is decided as each is let in (nextInTurn). */
  private readonly queue: { go: () => void; how?: HowItIsWaitedFor; nothingWaitsForIt: boolean }[] = [];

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

  /** The read that puts what somebody said on the record: never queued, and what a report waits for still runs beside it (inTheBackground). */
  async theRecordIsRead<T>(work: () => Promise<T>): Promise<T> {
    this.recordsBeingRead++;
    try {
      return await work();
    } finally {
      this.recordsBeingRead--;
      this.letTheNextOneIn();
    }
  }

  /** A person waiting on a reply that streams: call what it returns when the reply has ended, however it ended. */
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
   *
   * WHAT A REPORT WAITS FOR IS LET IN FIRST (29 December 2026). A report makes six or more calls, one after another, and each joined the back of
   * this queue behind reads no report needs, so three check-ins running together had no report five minutes after their last answer. And only a person holds it to one
   * at a time: the reads of the record, minutes each and one after another as people finish, held reports to one for most of a run.
   *
   * AND IT IS DECIDED AS A CALL IS LET IN, NOT AS IT JOINS (31 December 2026). A share waits for the rewrite of its report already under way,
   * and that rewrite, begun because the record moved, kept its place behind the rest: one step of it waited 341 seconds to run for 34.
   */
  async inTheBackground<T>(work: () => Promise<T>, nothingWaitsForIt = false): Promise<T> {
    await new Promise<void>((go) => {
      this.queue.push({ go, how: howItIsWaitedFor.getStore(), nothingWaitsForIt });
      this.letTheNextOneIn();
    });
    try {
      return await work();
    } finally {
      this.running--;
      this.letTheNextOneIn();
    }
  }

  /** What is running and waiting now, for the log and the tests. */
  get now(): { peopleWaiting: number; background: number; queued: number } {
    return { peopleWaiting: this.peopleWaiting, background: this.running, queued: this.queue.length };
  }

  /** Whose turn it is, or nobody's while there is no room for them: what a report waits for, then the rest, then what nothing waits for. */
  private get nextInTurn(): number {
    const forAReport = this.queue.findIndex((c) => c.how?.aReportWaits);
    const heldToOne = this.peopleWaiting > 0 || (this.recordsBeingRead > 0 && forAReport < 0);
    if (!this.queue.length || this.running >= (heldToOne ? this.roomWhilePeopleWait : this.room)) return -1;
    return forAReport >= 0 ? forAReport : Math.max(0, this.queue.findIndex((c) => !c.nothingWaitsForIt));
  }

  /* The slot is taken here, as the next one is let in, so two that finish together cannot let in more than there is room for. */
  private letTheNextOneIn(): void {
    for (let next = this.nextInTurn; next >= 0; next = this.nextInTurn) {
      this.running++;
      this.queue.splice(next, 1)[0].go();
    }
  }
}

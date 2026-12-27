import { Injectable, Logger, Optional, ServiceUnavailableException } from '@nestjs/common';
import { ModuleRef } from '@nestjs/core';
import { OnEvent } from '@nestjs/event-emitter';
import { THE_ENGINE_COULD_NOT_BE_REACHED } from './a-failed-open-says-the-right-thing-to-each-reader';

/**
 * A SLOW MODEL NEVER LOSES A MESSAGE (20-day run, fix round 5, F1: D-18-R4-01, D-03-R4-03).
 *
 * A model call that ran out of time, even after its second try, was the end of the turn. Ruth's email answer was kept and nobody was told
 * anything; Kwame, writing on WhatsApp from a number we did not know, read "I will send it here as soon as it is ready" and then nothing for
 * sixteen minutes. Their words were kept, and the job that answers words left without a reply (GroundsCron.answerTheTurnsLeftWithoutAReply)
 * is the one owner of answering them later and sending that answer the way they wrote. But it runs on the scheduler's minute, and a copy
 * whose scheduler is held (the test bed) never ran it at all, so the promise had nothing behind it.
 *
 * Now every door that keeps somebody's words because the model was late says so plainly, with this sentence, and asks for that same job
 * to run as soon as the words are old enough for it. If the model is late again, the same thing happens again, until the job's own day is up.
 */
export const THE_ANSWER_IS_LATE =
  'I have your message, and my answer is taking longer than usual. I will send it here as soon as it is ready.';

/** Said by whatever kept words the model did not answer in time: a check-in turn, or somebody new's first words. */
export const AN_ANSWER_IS_LATE = 'conversation.an-answer-is-late';

/** Whether this failure is the model not answering in time (or not being reached), rather than something about the message itself. */
export function theModelWasLate(err: any): boolean {
  return err instanceof ServiceUnavailableException && err.message === THE_ENGINE_COULD_NOT_BE_REACHED;
}

/** A little after the job's own wait (LEFT_WITHOUT_A_REPLY_FOR_MS, a minute), so the words just kept are old enough for it. */
export const THE_LATE_ANSWER_IS_TRIED_AFTER_MS = 65_000;

@Injectable()
export class ALateAnswerIsSentWhenReady {
  private readonly logger = new Logger(ALateAnswerIsSentWhenReady.name);
  /** One run waiting at a time: it answers every turn left, so several late answers in the same minute need one run. */
  private waiting: ReturnType<typeof setTimeout> | null = null;
  /** How long after a late answer the job runs. */
  afterMs = THE_LATE_ANSWER_IS_TRIED_AFTER_MS;

  constructor(@Optional() private readonly moduleRef?: ModuleRef) {}

  @OnEvent(AN_ANSWER_IS_LATE)
  soon(): void {
    if (this.waiting) return;
    this.waiting = setTimeout(() => {
      this.waiting = null;
      void this.now();
    }, this.afterMs);
    this.waiting.unref?.();
  }

  /** The minute's run of the job that answers words left without a reply, once across copies, as the scheduler runs it. */
  async now(): Promise<void> {
    try {
      const { GroundsCron } = await import('../grounds/grounds.cron');
      await this.moduleRef?.get(GroundsCron, { strict: false })?.countOrphanedTurns();
    } catch (err: any) {
      this.logger.warn(`Words kept because the model was late could not be answered yet; the next run tries again. ${err?.message ?? err}`);
    }
  }
}

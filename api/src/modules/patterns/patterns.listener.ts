import { Injectable, Logger, Optional } from '@nestjs/common';
import { EventEmitter2, OnEvent } from '@nestjs/event-emitter';
import { PatternsService } from './patterns.service';
import { GroundworkEvents, AssessmentReadyEvent } from '../../common';

/**
 * Analyse patterns as soon as a check-in completes - more responsive than the
 * daily cron, which remains as a backstop. No import of conversation/grounds.
 */
@Injectable()
export class PatternsListener {
  private readonly logger = new Logger(PatternsListener.name);

  constructor(
    private patterns: PatternsService,
    /* Optional so that a listener built by hand still works. */
    @Optional() private events?: EventEmitter2,
  ) {}

  /* When the conversation's assessment is ready, so the detector reads it with the patterns across their assessments (layer 2).
     Then, whatever it found, or if it failed, it says so: the coach waits for this (GroundworkEvents.PATTERNS_READ). */
  @OnEvent(GroundworkEvents.ASSESSMENT_READY)
  async onCheckInCompleted(event: AssessmentReadyEvent) {
    await this.patterns.analyzeCheckIn(event.checkInId).catch((err) =>
      this.logger.error(`Pattern analysis on checkin.completed failed: ${err.message}`),
    );
    this.events?.emit(GroundworkEvents.PATTERNS_READ, event);
  }
}

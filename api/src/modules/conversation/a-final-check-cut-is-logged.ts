import { Logger } from '@nestjs/common';

const log = new Logger('TheFinalCheck');

/**
 * ONE LINE A RUN CAN COUNT, EACH TIME ONE OF THE FINAL CHECK'S CHECKS CUTS A SENTENCE (one-source plan, step 4, 24 December 2026). It
 * changes nothing: it says which check cut which sentence, and where. Step 5 used these lines to delete the lists that judged truth from
 * words; what is left (a name, credit, a label, a reminder or an escalation, and the Company picture's sentences) still logs here.
 */
export function aFinalCheckCut(writer: string | undefined, list: string, sentence: string): void {
  log.warn(`[final-check-cut] ${JSON.stringify({ writer: writer ?? 'not named', list, sentence: sentence.trim() })}`);
}

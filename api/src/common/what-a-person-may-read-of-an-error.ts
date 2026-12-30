import { HttpException } from '@nestjs/common';

/**
 * WHAT A PERSON MAY READ OF AN ERROR (20-day run day 02, D-220). Bashir's yes showed him "Invalid `this.prisma.checkIn.create()` invocation
 * ... Unique constraint failed on the fields: (`participant_id`,`session_number`)". Only the product's own refusals (an HttpException, written
 * as a plain sentence for the person) are ever said; anything else is said as `otherwise`, and the detail stays in the log.
 */
export function whatAPersonMayReadOf(err: unknown, otherwise: string): string {
  const said = err instanceof HttpException && typeof err.message === 'string' ? err.message.trim() : '';
  return said || otherwise;
}

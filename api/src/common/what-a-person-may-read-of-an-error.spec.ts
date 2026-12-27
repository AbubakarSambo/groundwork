import { BadRequestException } from '@nestjs/common';
import { whatAPersonMayReadOf } from './what-a-person-may-read-of-an-error';

/** D-220: Bashir read a raw database error after his yes. */
describe('what a person may read of an error', () => {
  it('a database error is never said; the plain sentence is', () => {
    const raw = new Error('Invalid `this.prisma.checkIn.create()` invocation ... Unique constraint failed on the fields: (`participant_id`,`session_number`)');
    expect(whatAPersonMayReadOf(raw, 'Something went wrong on our side.')).toBe('Something went wrong on our side.');
  });
  it('the product’s own refusal, written for the person, is said as it is', () => {
    expect(whatAPersonMayReadOf(new BadRequestException('This check-in is already confirmed, so there is nothing more to do.'), 'x')).toBe('This check-in is already confirmed, so there is nothing more to do.');
  });
});

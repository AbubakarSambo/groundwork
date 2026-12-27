import { BadRequestException } from '@nestjs/common';
import { CheckInStatus } from '@prisma/client';
import { ConversationService } from './conversation.service';

/*
 * D-329A (20-day run, day 01, retest 17, Halima on D1V Office plants care). Her one-time check-in closed after one question. She then typed
 * her price, the day, her terms and what happens if a plant dies, and read "This check-in is finished, so I did not add what you typed.
 * Anything new can go in your next check-in.", though it has no next one, and her terms were never stored. A finished session takes words now,
 * the way "Add something" makes it, so what she types goes into that check-in's record. A declined one stays shut.
 */
function aSession(status: CheckInStatus) {
  const updateMany = jest.fn(async () => ({ count: 1 }));
  const s: any = Object.create(ConversationService.prototype);
  s.prisma = { checkIn: { updateMany } };
  s.openTheDoor = jest.fn(async (_id: string, _who: any, how: any) => {
    if (status === CheckInStatus.DECLINED) throw new BadRequestException('You declined this session, and that is recorded. The next one is yours to take part in.');
    if (status === CheckInStatus.COMPLETED && !how?.finishedIsDone) throw new BadRequestException('You have already finished this check-in, so there is nothing more to add.');
    return { id: 'ci-halima', status, groundId: 'g-d1v' };
  });
  return { s, updateMany };
}

describe('D-329A: nothing typed after the close is lost', () => {
  it('Halima’s finished check-in takes what she types, into the same check-in', async () => {
    const k = aSession(CheckInStatus.COMPLETED);
    const checkIn = await k.s.aSessionUnderway('ci-halima', 'u-halima');
    expect(checkIn).toMatchObject({ id: 'ci-halima', status: CheckInStatus.IN_PROGRESS });
    expect(k.updateMany).toHaveBeenCalledWith({ where: { id: 'ci-halima', status: CheckInStatus.COMPLETED }, data: { status: CheckInStatus.IN_PROGRESS, closedReason: null } });
  });
  it('a declined session stays shut', async () => {
    await expect(aSession(CheckInStatus.DECLINED).s.aSessionUnderway('ci-halima', 'u-halima')).rejects.toThrow(/declined this session/);
  });
});

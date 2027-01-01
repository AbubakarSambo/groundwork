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

/*
 * A QUESTION ABOUT A FINISHED CHECK-IN DOES NOT OPEN IT AGAIN (31 December 2026). "So what did you write down for me", after "Your check-in is
 * finished", put it back under way, and "Okay session done" ended it twice, with the whole account said again.
 */
describe('a message to a finished check-in is read before it opens it again', () => {
  const sent = async (kind: string, message: string) => {
    const k = aSession(CheckInStatus.COMPLETED);
    k.s.prisma.ground = { findUnique: jest.fn(async () => ({ label: 'Port letters' })) };
    k.s.whatTheyMean = jest.fn(async () => ({ kind }));
    k.s.theSameAnswerAgain = jest.fn(async () => { throw new Error('answered as any message is'); });
    const said = await k.s.sendMessage('ci-halima', 'u-halima', message, { alreadyJoined: true }).catch((e: any) => e.message);
    return { said, opened: k.updateMany.mock.calls.length > 0 };
  };
  it('a question is answered, and it stays finished', async () => {
    expect(await sent('question', 'so what did you write down for me')).toEqual({ said: 'answered as any message is', opened: false });
  });
  it('finishing it again is said to be done already, in a line', async () => {
    expect(await sent('finished', 'Okay session done')).toEqual({ said: { reply: 'You have already finished "Port letters". Anything else you send about it here is added to it until it next asks you.', sessionComplete: false }, opened: false });
  });
  it('news and a correction open it again', async () => {
    expect((await sent('update', 'the port replied')).opened).toBe(true);
    expect((await sent('correction', 'it was Tuesday')).opened).toBe(true);
  });
});

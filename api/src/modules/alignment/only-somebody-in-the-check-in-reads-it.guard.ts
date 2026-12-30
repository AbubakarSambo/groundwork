import { CanActivate, ExecutionContext, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { WHAT_AN_ADMIN_NEEDS_TO_BE_GIVEN_ACCESS, readsAsAnAdmin, runsOrSetItUp } from '../grounds/who-may-read-this-check-in';
import { refuseSomeoneHeldForASeat } from '../participants/held-for-a-seat';
import { waitingForAnAdminsYesIn } from '../participants/held-for-a-seat';

/**
 * A READ ON A CHECK-IN ASKS WHO IS READING BEFORE IT READS ANYTHING (B-149).
 *
 * The figures, claims, differences, obligations and sides of a check-in answered 200, with an empty
 * list, to somebody who is not in the check-in and to an admin of a different organisation, while
 * the board and the report answered 404. Nothing leaked only because nothing was stored; the first
 * row would have been served to a stranger.
 *
 * The rule is the board's, not a new one: somebody in the check-in, the lead who runs it, the person
 * who set it up, or an admin of this organisation (or the admin asked to approve it). Everybody
 * else is told the check-in is not there, never that it exists and is not theirs.
 */
@Injectable()
export class OnlySomebodyInTheCheckInReadsIt implements CanActivate {
  constructor(private readonly prisma: PrismaService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const req = context.switchToHttp().getRequest();
    const userId: string | undefined = req.user?.id;
    const groundId: string | undefined = req.params?.groundId;
    if (!userId || !groundId) throw new NotFoundException('That check-in could not be found, so go back to your check-ins and open it from the list.');

    const ground = await this.prisma.ground.findUnique({
      where: { id: groundId },
      select: { organizationId: true, initiatorId: true, ...WHAT_AN_ADMIN_NEEDS_TO_BE_GIVEN_ACCESS },
    });
    if (!ground) throw new NotFoundException('That check-in could not be found, so go back to your check-ins and open it from the list.');
    const viewer = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { role: true, organizationId: true, email: true },
    });
    /* Nor anybody waiting for an admin's yes in this organisation, by the one reader of waiting (group C third review, item 6). */
    if (!viewer || (await waitingForAnAdminsYesIn(this.prisma, ground.organizationId, userId))) throw new NotFoundException('That check-in could not be found, so go back to your check-ins and open it from the list.');

    const asViewer = { ...viewer, userId };
    const here =
      (ground.participants ?? []).some((p) => p.userId === userId) ||
      runsOrSetItUp(userId, ground as any) ||
      readsAsAnAdmin(asViewer, ground as any);
    if (!here) throw new NotFoundException('That check-in could not be found, so go back to your check-ins and open it from the list.');
    /* Nobody held for a seat reads anything of the check-in (privacy row 5): the figures, claims and sides are the whole check-in's, not their own answers. */
    if (!runsOrSetItUp(userId, ground as any)) await refuseSomeoneHeldForASeat(this.prisma as any, groundId, userId);
    return true;
  }
}

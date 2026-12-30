import { Controller, ForbiddenException, Get, HttpCode, HttpStatus, NotFoundException, Param, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentUser, CurrentUserData } from '../../common';
import { PrismaService } from '../prisma/prisma.service';
import { GroundsService } from './grounds.service';
import { mayTakeSomebodyOff, ONLY_WHO_RUNS_IT_TAKES_SOMEBODY_OFF } from './who-may-take-somebody-off';

/**
 * "SHOULD I KEEP ASKING RITA?", the page an email to the lead opens. Reading it changes nothing. "Stop" is the one writer that takes
 * somebody off a check-in when the lead says so in Ask; "keep" has nothing to write.
 */
@ApiTags('Grounds')
@ApiBearerAuth()
@Controller('grounds/:id/participants/:participantId')
export class StillHereController {
  constructor(private readonly prisma: PrismaService, private readonly grounds: GroundsService) {}

  @Get('still-here')
  @ApiOperation({ summary: 'Who somebody on a check-in is, and whether they are already off it (whoever runs it, or an admin)' })
  async whoItIs(@Param('id') id: string, @Param('participantId') participantId: string, @CurrentUser() user: CurrentUserData) {
    const ground = await this.prisma.ground.findFirst({ where: { id, organizationId: user.organizationId }, select: { initiatorId: true, createdByUserId: true, label: true } });
    if (!ground) throw new NotFoundException('That check-in could not be found, so go back to your check-ins and open it from the list.');
    if (!mayTakeSomebodyOff(ground, { userId: user.id, role: user.role })) throw new ForbiddenException(ONLY_WHO_RUNS_IT_TAKES_SOMEBODY_OFF);
    const p = await this.prisma.groundParticipant.findFirst({ where: { id: participantId, groundId: id }, select: { leftAt: true, nameGiven: true, email: true, user: { select: { firstName: true } } } });
    if (!p) throw new NotFoundException('That person is not in this check-in, so check the name and try again.');
    return { firstName: p.user?.firstName?.trim() || p.nameGiven?.trim().split(/\s+/)[0] || p.email.split('@')[0], checkIn: ground.label, off: !!p.leftAt };
  }

  @Post('take-off')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Take somebody off a check-in; what they said stays on the record (whoever runs it, or an admin)' })
  async takeOff(@Param('id') id: string, @Param('participantId') participantId: string, @CurrentUser() user: CurrentUserData) {
    return this.grounds.takeSomebodyOff({ groundId: id, organizationId: user.organizationId, userId: user.id, role: user.role, participantId });
  }
}

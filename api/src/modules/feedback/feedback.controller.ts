import { Controller, Post, Get, Patch, Body, Param, UseGuards } from '@nestjs/common';
import { IsString, IsNotEmpty, IsOptional, MaxLength, IsIn } from 'class-validator';
import { Throttle } from '@nestjs/throttler';
import { Public } from '../../common';
import { PlatformAdminGuard } from '../../common/guards/platform-admin.guard';
import { FeedbackService } from './feedback.service';

/**
 * THE FORMS OWN THEIR WORDS. The app and the website each offer their own options, and this kept a third copy of the wording and refused
 * whatever was not on it: first everything sent from the app, then everything sent from the website, which told the sender it had arrived.
 * The option is kept in the words the person pressed. Only the three tabs are fixed, because the back office groups by them.
 */
const VALID_TABS = ['reaction', 'build_request', 'something_went_wrong'];
const VALID_STATUSES = ['new', 'reviewed', 'resolved'];

export class CreateFeedbackDto {
  @IsString()
  @IsIn(VALID_TABS)
  tab: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(120)
  pill: string;

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  text?: string;

  /** The website says it is the website. Its options are its own, so what is kept already shows where it came from. */
  @IsOptional()
  @IsIn(['marketing'])
  source?: string;
}

class UpdateStatusDto {
  @IsString()
  @IsIn(VALID_STATUSES)
  status: string;
}

@Controller('feedback')
export class FeedbackController {
  constructor(private readonly feedback: FeedbackService) {}

  @Public()
  /* Anonymous and writes a row on every call; the only public POST with no limit of its own (A9). */
  @Throttle({ global: { limit: 20, ttl: 60_000 } })
  @Post()
  create(@Body() { tab, pill, text }: CreateFeedbackDto) {
    return this.feedback.create({ tab, pill, text });
  }

  @UseGuards(PlatformAdminGuard)
  @Get()
  findAll() {
    return this.feedback.findAll();
  }

  @UseGuards(PlatformAdminGuard)
  @Patch(':id/status')
  updateStatus(@Param('id') id: string, @Body() dto: UpdateStatusDto) {
    return this.feedback.updateStatus(id, dto.status);
  }
}

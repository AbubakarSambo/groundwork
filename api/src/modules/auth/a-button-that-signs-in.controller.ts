import { Body, Controller, HttpCode, HttpStatus, Logger, Post } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { IsBoolean, IsOptional, IsString, Length, MaxLength } from 'class-validator';
import { CurrentUser, CurrentUserData, OptionalAuth, Public } from '../../common';
import { EmailService } from '../email/email.service';
import { PrismaService } from '../prisma/prisma.service';
import { aFreshButtonFrom, whatAButtonOpens } from './a-button-that-signs-in';
import { AuthService } from './auth.service';

class OpenAButtonDto {
  @IsString() @MaxLength(200) token!: string;
  /** Random, made and kept by the browser. Only its hash is stored. */
  @IsString() @Length(32, 128) browserKey!: string;
  /** Pressed "Switch", with somebody else signed in here. */
  @IsOptional() @IsBoolean() switchPerson?: boolean;
}

class AFreshButtonDto {
  @IsString() @MaxLength(200) token!: string;
}

/** The answer to asking for a new link, the same whatever happened. */
export const A_FRESH_ONE_WAS_ASKED_FOR = 'If that link came from Groundwork, a new one is on its way to the same inbox.';

/**
 * WHAT THE PAGE BEHIND AN EMAIL'S BUTTON CALLS. Both are POSTs, so a mail scanner that fetches the address uses nothing up. Public,
 * because the reader may be signed out; the token is the way in, and a session that exists is read.
 */
@ApiTags('Auth')
@Controller('auth/email-button')
export class AButtonThatSignsInController {
  private readonly logger = new Logger(AButtonThatSignsInController.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly auth: AuthService,
    private readonly email: EmailService,
  ) {}

  @Public()
  @OptionalAuth()
  /* A whole office opens its morning emails from one address, and nobody guesses 32 random bytes. */
  @Throttle({ global: { limit: 120, ttl: 60000 } })
  @Post('open')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Open a button from an email: signs its reader in, in the first browser that opens it' })
  async open(@Body() dto: OpenAButtonDto, @CurrentUser() user: CurrentUserData | null) {
    const opens = await whatAButtonOpens(this.prisma, { token: dto.token, browserKey: dto.browserKey, signedInUserId: user?.id, switchPerson: dto.switchPerson });
    if (opens.kind === 'sign-in') {
      return { kind: 'signed-in' as const, next: opens.next, ...(await this.auth.signedInFromAnEmailButton(opens.userId, opens.organizationId)) };
    }
    if (opens.kind === 'already-here') {
      /* Their own sign-in is kept as it is; only the organisation changes, where the page is in another one of theirs. */
      const moved = opens.organizationId && opens.organizationId !== user!.organizationId
        ? await this.auth.switchOrganization(user!.id, opens.organizationId, (user!.signedInVia as any) ?? 'password').catch(() => null)
        : null;
      return { kind: 'already-here' as const, next: opens.next, ...(moved ? { accessToken: moved.accessToken, user: moved.user } : {}) };
    }
    if (opens.kind === 'somebody-else') {
      return { ...opens, signedInAs: [user!.firstName, user!.lastName].filter(Boolean).join(' ').trim() || user!.email };
    }
    return opens;
  }

  @Public()
  @Throttle({ global: { limit: 3, ttl: 60000 } })
  @Post('send-a-new-one')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Email a fresh button for the same page to the address the first one went to' })
  async sendANewOne(@Body() dto: AFreshButtonDto) {
    try {
      const fresh = await aFreshButtonFrom(this.prisma, dto.token);
      if (fresh) await this.email.sendAFreshButton(fresh.email, fresh.token);
    } catch (err: any) {
      this.logger.warn(`A fresh email button could not be sent: ${err?.message}`);
    }
    return { message: A_FRESH_ONE_WAS_ASKED_FOR };
  }
}

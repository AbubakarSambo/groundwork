import { BadRequestException, Controller, Delete, Get, NotFoundException, Param, Post, Res, UploadedFile, UseInterceptors } from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import type { Response } from 'express';
import { CurrentUser, Public, Role, Roles } from '../../common';
import { PrismaService } from '../prisma/prisma.service';
import { A_LOGO_TOO_LARGE, keepTheLogo, MOST_A_LOGO_MAY_WEIGH, removeTheLogo } from './the-organisations-logo';

/** An admin's own organisation only: the organisation is always the session's, never one the request names. */
@ApiTags('Users')
@ApiBearerAuth()
@Controller('users/organization/logo')
@Roles(Role.ADMIN)
export class TheOrganisationsLogoController {
  constructor(private readonly prisma: PrismaService) {}

  @Get()
  @ApiOperation({ summary: 'The key the organisation\'s logo is served by, or null (admin only)' })
  async theLogo(@CurrentUser('organizationId') organizationId: string) {
    const org = await this.prisma.organization.findUnique({ where: { id: organizationId }, select: { logoKey: true } });
    return { logoKey: org?.logoKey ?? null };
  }

  /* The upload library is given twice the limit, so a file a little over it is refused in our own words. */
  @Post()
  @UseInterceptors(FileInterceptor('file', { limits: { fileSize: MOST_A_LOGO_MAY_WEIGH * 2 } }))
  @ApiOperation({ summary: 'Set or replace the organisation\'s logo, a PNG or a JPG of at most 2 MB (admin only)' })
  async set(@CurrentUser('organizationId') organizationId: string, @UploadedFile() file?: Express.Multer.File) {
    if (file && file.size > MOST_A_LOGO_MAY_WEIGH) throw new BadRequestException(A_LOGO_TOO_LARGE);
    return keepTheLogo(this.prisma, organizationId, file?.buffer);
  }

  @Delete()
  @ApiOperation({ summary: 'Remove the organisation\'s logo; its old address stops working (admin only)' })
  async remove(@CurrentUser('organizationId') organizationId: string) {
    return removeTheLogo(this.prisma, organizationId);
  }
}

/** The picture itself, for email programs, which are signed in to nothing. Its random key is the only way to it. */
@ApiTags('Users')
@Controller('logos')
export class LogosController {
  constructor(private readonly prisma: PrismaService) {}

  @Public()
  @Get(':file')
  @ApiOperation({ summary: 'An organisation\'s logo, by its key' })
  async serve(@Param('file') file: string, @Res() res: Response) {
    const key = /^([a-f0-9]{48})\.png$/.exec(file)?.[1];
    const org = key ? await this.prisma.organization.findUnique({ where: { logoKey: key }, select: { logo: { select: { image: true } } } }) : null;
    if (!org?.logo) throw new NotFoundException('There is no picture at this address.');
    res.set({
      'Content-Type': 'image/png',
      'Cache-Control': 'public, max-age=31536000, immutable',
      'X-Content-Type-Options': 'nosniff',
      /* Email programs and the app are on other addresses than the API. */
      'Cross-Origin-Resource-Policy': 'cross-origin',
    });
    res.send(Buffer.from(org.logo.image));
  }
}

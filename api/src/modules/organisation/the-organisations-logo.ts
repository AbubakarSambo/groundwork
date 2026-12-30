import { BadRequestException } from '@nestjs/common';
import { randomBytes } from 'crypto';
import sharp = require('sharp');

/**
 * AN ORGANISATION'S LOGO, for the top of the emails its team gets. `Organization.logoKey` is the one thing that says there is a
 * logo and which one: the picture is served by that key alone, so replacing or removing it ends the old address.
 */
export const MOST_A_LOGO_MAY_WEIGH = 2 * 1024 * 1024;
export const A_LOGO_TOO_LARGE = 'That picture is larger than 2 MB, so nothing was changed. Choose a smaller one.';
export const NOT_A_LOGO_WE_TAKE = 'A logo has to be a PNG or a JPG, so nothing was changed. Choose one of those.';
const HIGH = 44;
const WIDE = 400;

/** Where the logo is, for an email; null while there is none or the API has no public address. */
export function theLogoAddress(org: { logoKey?: string | null }, publicApiUrl: string | null | undefined): string | null {
  const base = publicApiUrl?.trim().replace(/\/+$/, '');
  return org.logoKey && base ? `${base}/api/v1/logos/${org.logoKey}.png` : null;
}

const startsWith = (file: Buffer, bytes: number[]) => bytes.every((b, i) => file[i] === b);
const isAPngOrAJpg = (file: Buffer) => startsWith(file, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]) || startsWith(file, [0xff, 0xd8, 0xff]);

/** The picture as it is kept: a PNG no higher than 44 and no wider than 400, its see-through parts kept. The file's name is never believed. */
export async function asALogo(file: Buffer | null | undefined): Promise<Buffer> {
  if (!file?.length || !isAPngOrAJpg(file)) throw new BadRequestException(NOT_A_LOGO_WE_TAKE);
  if (file.length > MOST_A_LOGO_MAY_WEIGH) throw new BadRequestException(A_LOGO_TOO_LARGE);
  try {
    return await sharp(file, { limitInputPixels: 50_000_000 }).rotate().resize({ width: WIDE, height: HIGH, fit: 'inside', withoutEnlargement: true }).png().toBuffer();
  } catch {
    throw new BadRequestException('That picture could not be read, so nothing was changed. Save it again as a PNG or a JPG, or choose another.');
  }
}

export async function keepTheLogo(prisma: any, organizationId: string, file: Buffer | null | undefined): Promise<{ logoKey: string }> {
  const image = await asALogo(file);
  const logoKey = randomBytes(24).toString('hex');
  await prisma.$transaction([
    prisma.organizationLogo.upsert({ where: { organizationId }, create: { organizationId, image }, update: { image } }),
    prisma.organization.update({ where: { id: organizationId }, data: { logoKey } }),
  ]);
  return { logoKey };
}

export async function removeTheLogo(prisma: any, organizationId: string): Promise<{ logoKey: null }> {
  await prisma.$transaction([
    prisma.organization.update({ where: { id: organizationId }, data: { logoKey: null } }),
    prisma.organizationLogo.deleteMany({ where: { organizationId } }),
  ]);
  return { logoKey: null };
}

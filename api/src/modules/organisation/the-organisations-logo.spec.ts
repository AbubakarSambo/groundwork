import sharp = require('sharp');
import { ROLES_KEY } from '../../common/decorators/roles.decorator';
import { A_LOGO_TOO_LARGE, asALogo, MOST_A_LOGO_MAY_WEIGH, NOT_A_LOGO_WE_TAKE, theLogoAddress } from './the-organisations-logo';
import { LogosController, TheOrganisationsLogoController } from './the-organisations-logo.controller';

const picture = (width: number, height: number, format: 'png' | 'jpeg' = 'png') =>
  sharp({ create: { width, height, channels: 4, background: { r: 10, g: 120, b: 60, alpha: 0.5 } } })[format]().toBuffer();

/** Two organisations and their logos, held in memory. */
function aDatabase() {
  const orgs: any[] = [{ id: 'kijani', logoKey: null }, { id: 'halden', logoKey: null }];
  const logos = new Map<string, Buffer>();
  const prisma: any = {
    organization: {
      findUnique: async ({ where }: any) => { const o = orgs.find((x) => (where.id ? x.id === where.id : x.logoKey === where.logoKey)); return o ? { ...o, logo: logos.has(o.id) ? { image: logos.get(o.id) } : null } : null; },
      update: async ({ where, data }: any) => Object.assign(orgs.find((o) => o.id === where.id), data),
    },
    organizationLogo: {
      upsert: async ({ where, create }: any) => void logos.set(where.organizationId, create.image),
      deleteMany: async ({ where }: any) => void logos.delete(where.organizationId),
    },
    $transaction: (all: Promise<any>[]) => Promise.all(all),
  };
  return { prisma, orgs, logos };
}
const fetched = async (c: LogosController, file: string) => {
  const res: any = { headers: {}, set(h: any) { Object.assign(this.headers, h); }, send(b: Buffer) { this.body = b; } };
  await c.serve(file, res);
  return res;
};

describe('the picture', () => {
  it('is made at most 44 high and 400 wide, as a PNG that keeps its see-through parts', async () => {
    for (const [w, h] of [[2000, 100], [300, 900]]) {
      const m = await sharp(await asALogo(await picture(w, h))).metadata();
      expect(m).toMatchObject({ format: 'png', hasAlpha: true });
      expect(m.height).toBeLessThanOrEqual(44);
      expect(m.width).toBeLessThanOrEqual(400);
    }
    expect(await sharp(await asALogo(await picture(60, 20, 'jpeg'))).metadata()).toMatchObject({ format: 'png', width: 60, height: 20 });
  });
  it('is a PNG or a JPG by its own bytes, whatever its name says', async () => {
    for (const other of [Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"/>'), Buffer.from('GIF89a......'), Buffer.alloc(0), undefined]) await expect(asALogo(other)).rejects.toThrow(NOT_A_LOGO_WE_TAKE);
    await expect(asALogo(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1, 2, 3]))).rejects.toThrow('could not be read');
  });
  it('weighs at most 2 MB', async () => {
    const heavy = Buffer.concat([await picture(10, 10), Buffer.alloc(MOST_A_LOGO_MAY_WEIGH)]);
    await expect(asALogo(heavy)).rejects.toThrow(A_LOGO_TOO_LARGE);
  });
});

describe('an organisation’s logo', () => {
  it('is an admin’s to set', () => {
    expect(Reflect.getMetadata(ROLES_KEY, TheOrganisationsLogoController)).toEqual(['ADMIN']);
  });
  it('is served by its key alone, and replacing or removing it ends the old address', async () => {
    const db = aDatabase();
    const admin = new TheOrganisationsLogoController(db.prisma);
    const open = new LogosController(db.prisma);
    const set = async () => (await admin.set('kijani', { buffer: await picture(200, 80), size: 10 } as any)).logoKey;
    const first = await set();
    expect(first).toMatch(/^[a-f0-9]{48}$/);
    const res = await fetched(open, `${first}.png`);
    expect(res.headers).toMatchObject({ 'Content-Type': 'image/png', 'Cache-Control': 'public, max-age=31536000, immutable' });
    const second = await set();
    await expect(fetched(open, `${first}.png`)).rejects.toThrow('no picture');
    await admin.remove('kijani');
    await expect(fetched(open, `${second}.png`)).rejects.toThrow('no picture');
    for (const guess of ['kijani.png', 'null.png', `${second}`]) await expect(fetched(open, guess)).rejects.toThrow('no picture');
  });
  it('never touches another organisation’s', async () => {
    const db = aDatabase();
    const admin = new TheOrganisationsLogoController(db.prisma);
    const theirs = (await admin.set('halden', { buffer: await picture(200, 80), size: 10 } as any)).logoKey;
    await admin.set('kijani', { buffer: await picture(100, 40), size: 10 } as any);
    await admin.remove('kijani');
    expect(await admin.theLogo('halden')).toEqual({ logoKey: theirs });
    expect(await admin.theLogo('kijani')).toEqual({ logoKey: null });
  });
  it('has an address only with a key and a public API address', () => {
    expect(theLogoAddress({ logoKey: 'k' }, 'https://api.example.test/')).toBe('https://api.example.test/api/v1/logos/k.png');
    expect(theLogoAddress({ logoKey: null }, 'https://api.example.test')).toBeNull();
    expect(theLogoAddress({ logoKey: 'k' }, undefined)).toBeNull();
  });
});

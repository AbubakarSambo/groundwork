/**
 * The quarter test's database: the platform switches and Groundwork staff only. The office itself is
 * made through the product (sign-up, then setup), because setup is one of the six things scored.
 *   cd api && DATABASE_URL=postgresql://$USER@localhost:5432/gw_sweep_hq npx ts-node -T journey/sweep/empty-bed-hq.ts
 */
import { PrismaClient } from '@prisma/client';
import * as bcrypt from 'bcrypt';
import { theyAreInThisOrganisation } from '../a-database-on-this-computer';
const url = process.env.DATABASE_URL ?? '';
/* gw_sweep_hq for Halden; gw_sweep_msingi (and gw_sweep_msingi_*) for the second organisation's run (tests/second-org/run-round.sh). */
if (!/localhost:5432\/gw_sweep_(hq|msingi[a-z0-9_]*|channels[a-z0-9_]*)(\?|$)/.test(url)) throw new Error('Only gw_sweep_hq, gw_sweep_msingi or gw_sweep_channels on this computer.');
const db = new PrismaClient({ datasourceUrl: url });
(async () => {
  if (await db.organization.count()) throw new Error('Not a fresh database.');
  const set = (key: string, value: unknown) => db.platformSetting.upsert({ where: { key }, create: { key, value: value as never, updatedBy: 'the-test-bed' }, update: { value: value as never } });
  await set('pricing.freeTrial', { on: true, teamsUnder: 20, months: 1, onSince: '2026-08-01T00:00:00.000Z' });
  await set('whatsapp_enabled', true);
  const passwordHash = await bcrypt.hash('Sweep-local-only-1', 10);
  const staff = await db.organization.create({ data: { name: 'Groundwork staff', slug: 'sweep-groundwork-staff', email: 'staff@groundwork.test', isInternal: true } as never });
  const ama = await db.user.create({ data: { email: 'ama.staff@groundwork.test', firstName: 'Ama', lastName: 'Staff', organizationId: staff.id, isEmailVerified: true, passwordHash, role: 'ADMIN', isPlatformAdmin: true } as never });
  await theyAreInThisOrganisation(db, staff.id, ama.id, 'ADMIN');
  console.log('Empty bed ready.');
})().finally(() => db.$disconnect());

import * as fs from 'fs';
import * as path from 'path';
import { EntryService } from './entry.service';

/*
 * A MEMBER NEVER RENAMES THE ORGANISATION (20-day run, day 01, D-015, a release blocker).
 *
 * Chausiku joined Tausi Pottery by its email domain, as "Takes part". Her sign-up form had filled in "Tausipottery" from her address,
 * and the moment she saved her first check-in, "Kiln orders", Tausi Pottery was renamed "Tausipottery" for the whole company. Lerato,
 * the admin, then read "It is called “Tausipottery” for now." on Today.
 *
 * The whole pattern: a setup saved by anybody but an admin never writes the name, whether it came from the sign-up form, from a
 * suggestion, or from what they said in the conversation; an admin's own typed name is kept, and a suggestion is never theirs; and
 * nothing else in the server writes an organisation's name except the admin-only rename and this one admin-only step.
 */
const TAUSI = { name: 'Tausi Pottery', nameMadeUp: false, whoMayOpenCheckIns: 'EVERYONE', checkInsNeedApproval: true };

function aSetupSavedBy(role: string, org: Record<string, unknown> = TAUSI) {
  const writes: any[] = [];
  const service: any = Object.create(EntryService.prototype);
  service.prisma = {
    user: { findUnique: async () => ({ role, email: 'someone@tausipottery.test' }) },
    organization: {
      findUnique: async () => org,
      update: async (a: any) => { writes.push(a); return a; },
      updateMany: async (a: any) => { writes.push(a); return { count: 1 }; },
    },
  };
  service.logger = { log: () => undefined, warn: () => undefined, error: () => undefined };
  /* The step after the name: stopping here keeps the test on the name alone. */
  service.grounds = { create: async () => { throw new Error('the check-in itself is not this test'); }, createForLead: async () => { throw new Error('not this test'); } };
  service.withColleaguesAddressed = async (_o: string, c: any[]) => c;
  return { service, writes };
}

const chausikusSetup = {
  groundLabel: 'Kiln orders',
  orgName: 'Tausipottery',
  history: [{ role: 'user', content: 'I run Tausipottery kiln orders and want to know what Amani has fired this week.' }],
  leadsOwnWords: ['We run Tausipottery Works and I want updates.'],
  contributors: [{ email: 'amani@tausipottery.test', displayName: 'Amani' }],
};

async function save(service: any, dto: any) {
  await service.commitInner('org-tausi', 'u-1', dto).catch(() => undefined);
}

describe('a setup saved by anybody but an admin never touches the organisation\'s name', () => {
  it.each(['MEMBER', 'LEAD'])('a %s who typed or was given "Tausipottery" at sign-up leaves Tausi Pottery as it is', async (role) => {
    const { service, writes } = aSetupSavedBy(role);
    await save(service, chausikusSetup);
    expect(writes).toEqual([]);
  });

  it('nor when the organisation\'s name is still one Groundwork made up, and they name a business in the conversation', async () => {
    const { service, writes } = aSetupSavedBy('MEMBER', { ...TAUSI, name: "Lerato's workspace", nameMadeUp: true });
    await save(service, { ...chausikusSetup, orgName: undefined });
    expect(writes).toEqual([]);
  });
});

describe('an admin\'s setup', () => {
  it('keeps the name the admin typed, and it is no longer made up', async () => {
    const { service, writes } = aSetupSavedBy('ADMIN', { ...TAUSI, name: "Lerato's workspace", nameMadeUp: true });
    await save(service, { ...chausikusSetup, orgName: 'Tausi Pottery' });
    expect(writes).toEqual([{ where: { id: 'org-tausi' }, data: { name: 'Tausi Pottery', nameMadeUp: false } }]);
  });

  it('never writes a name that was only suggested from the address', async () => {
    const { service, writes } = aSetupSavedBy('ADMIN', { ...TAUSI, name: 'Tausi Pottery', nameMadeUp: false });
    await save(service, { ...chausikusSetup, orgName: 'Tausipottery', orgNameSuggested: true, leadsOwnWords: [], history: [] });
    expect(writes).toEqual([]);
  });

  it('writes nothing when the name is already the one given', async () => {
    const { service, writes } = aSetupSavedBy('ADMIN');
    await save(service, { ...chausikusSetup, orgName: 'Tausi Pottery' });
    expect(writes).toEqual([]);
  });
});

describe('nowhere else in the server writes an organisation\'s name', () => {
  /* Every source file, read for an organisation write whose data sets `name`. Two owners only, both an admin's. */
  function sourceFiles(dir: string): string[] {
    return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
      const p = path.join(dir, e.name);
      if (e.isDirectory()) return e.name === '__fixtures__' ? [] : sourceFiles(p);
      return /\.ts$/.test(e.name) && !/\.spec\.ts$/.test(e.name) ? [p] : [];
    });
  }
  it('only PATCH /users/organization (admins) and the admin step of a setup', () => {
    const root = path.join(__dirname, '..', '..');
    const writers: string[] = [];
    for (const file of sourceFiles(root)) {
      const text = fs.readFileSync(file, 'utf8');
      /* From each write to the next statement that ends one: a `name:` set there (never `select: { name: true }`) is a name written. */
      for (const m of text.matchAll(/organization\.update(?:Many)?\(/g)) {
        const call = text.slice(m.index!, m.index! + 900).split(/\}\);/)[0];
        if (/\bdata:[\s\S]*\bname:(?!\s*true\b)/.test(call)) writers.push(path.relative(root, file));
      }
    }
    expect([...new Set(writers)].sort()).toEqual(['modules/entry/entry.service.ts', 'modules/users/users.service.ts']);
  });
});

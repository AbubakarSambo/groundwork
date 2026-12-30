import { whatIsNewToTell } from './what-the-morning-said';
import { theSummaryByEmail } from './the-morning-by-email';

/** An email says at most three of each kind and counts the rest. What it only counted was marked as told, so nobody was ever told of it. */
function aStore() {
  const rows = new Map<string, any>();
  return { platformSetting: {
    findUnique: async ({ where }: any) => rows.get(where.key) ?? null,
    create: async ({ data }: any) => { rows.set(data.key, data); return data; },
    update: async ({ where, data }: any) => { rows.set(where.key, { ...rows.get(where.key), ...data }); },
  } };
}
const aThing = (n: number) => ({ groundId: null as any, is: [`w-${n}`], text: `Thing ${n}` });

describe('what an email only counted', () => {
  it('is still new the next morning, and what it said is not', async () => {
    const prisma = aStore();
    const things = [1, 2, 3, 4, 5].map(aThing);
    const monday = await whatIsNewToTell(prisma, 'u-1', things as any, '2026-12-28');
    await monday.keep(things.slice(3) as any);
    const tuesday = await whatIsNewToTell(prisma, 'u-1', things as any, '2026-12-29');
    expect(things.filter((t) => tuesday.isNew(t as any)).map((t) => t.text)).toEqual(['Thing 4', 'Thing 5']);
    await tuesday.keep();
    const wednesday = await whatIsNewToTell(prisma, 'u-1', things as any, '2026-12-30');
    expect(things.some((t) => wednesday.isNew(t as any))).toBe(false);
  });

  it('is handed back by the summary email, beside what it said', () => {
    const waits = [1, 2, 3, 4, 5].map((n) => ({ text: `Thing ${n}.`, group: 0 }));
    const mail = theSummaryByEmail('Stella', { needsYou: waits, overdueOnYourTeam: [], risks: [] } as any, 'https://app.test/today');
    expect(mail.said.needsYou.map((x) => x.text)).toEqual(['Thing 1.', 'Thing 2.', 'Thing 3.']);
    expect(mail.notSaid.map((x) => x.text)).toEqual(['Thing 4.', 'Thing 5.']);
    expect(mail.html).toContain('2 more things are open.');
  });
});

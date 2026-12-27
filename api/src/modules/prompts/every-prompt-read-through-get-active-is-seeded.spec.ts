import { readdirSync, readFileSync, statSync } from 'fs';
import { join } from 'path';
import { PromptsService, SEEDED_ON_START } from './prompts.service';
import { thePromptsReadThroughGetActive } from './the-prompts-read-through-get-active';

/**
 * EVERY PROMPT READ THROUGH getActive IS SEEDED, SO WHAT IT WRITES CAN SAY WHICH VERSION RAN (20-day run, day 01, D-042; CLAUDE.md, "The
 * engine's instructions live in two places"). Thirteen keys, `ask.read-an-arrangement` among them, had no row: they ran from the code with
 * nothing recording which words. This starts the prompt store on an empty table, as a clean install does, and reads what is stored; and it
 * reads the code for every key a getActive call names by a constant, so a new one that is not seeded fails here.
 */
function anEmptyTable() {
  const t: any[] = [];
  const matches = (r: any, where: any) => Object.entries(where ?? {}).every(([k, v]) => r[k] === v);
  const promptVersion = {
    findFirst: jest.fn(async (a: any) => [...t].filter((r) => matches(r, a?.where)).sort((x, y) => y.version - x.version)[0] ?? null),
    findUnique: jest.fn(async (a: any) => t.find((r) => r.id === a.where.id) ?? null),
    create: jest.fn(async (a: any) => { const row = { id: `v-${t.length + 1}`, summary: null, isActive: false, activatedAt: null, activatedBy: null, ...a.data }; t.push(row); return row; }),
    updateMany: jest.fn(async (a: any) => { for (const r of t.filter((x) => matches(x, a.where))) Object.assign(r, a.data); return {}; }),
    update: jest.fn(async (a: any) => { const r = t.find((x) => x.id === a.where.id)!; Object.assign(r, a.data); return r; }),
  };
  return { prisma: { promptVersion, $transaction: async (ops: Promise<unknown>[]) => Promise.all(ops) } as any, rows: t };
}

const THE_THIRTEEN = [
  'ask.read-an-arrangement', 'ask.check-a-correction', 'ask.read-a-goal-change', 'ask.read-the-request', 'ask.understand-the-message',
  'ask.which-job-titles', 'assessment', 'channels.who-a-message-is-for', 'memory.pick-the-books', 'record.a-wait-is-over',
  'suites.draft-the-public-holidays', 'suites.read-into-the-set-up', 'year-end.pick-the-outcomes',
];

describe('a clean install stores every prompt read through getActive', () => {
  it('each of the thirteen has an active version, seeded on start, with the words the code runs', async () => {
    const t = anEmptyTable();
    const prompts = new PromptsService(t.prisma, {} as any);
    await prompts.onModuleInit();
    const fromTheCode = new Map(thePromptsReadThroughGetActive().map((s) => [s.key, s.content]));
    for (const key of THE_THIRTEEN) {
      const runs = await prompts.getActive(key);
      expect({ key, activatedBy: runs.activatedBy, same: runs.content === fromTheCode.get(key) }).toEqual({ key, activatedBy: SEEDED_ON_START, same: true });
      expect(runs.content.length).toBeGreaterThan(100);
      expect(runs.content).not.toMatch(/\bundefined\b/);
    }
  });

  it('every key a getActive call names by a constant in the code is seeded', async () => {
    const t = anEmptyTable();
    await new PromptsService(t.prisma, {} as any).onModuleInit();
    const seeded = new Set(t.rows.map((r) => r.key));
    const files: string[] = [];
    const walk = (dir: string) => {
      for (const f of readdirSync(dir)) {
        const p = join(dir, f);
        if (statSync(p).isDirectory()) walk(p);
        else if (p.endsWith('.ts') && !p.endsWith('.spec.ts')) files.push(p);
      }
    };
    walk(join(__dirname, '..', '..'));
    const all = files.map((f) => readFileSync(f, 'utf8')).join('\n');
    const keyOf = (name: string) => all.match(new RegExp(`export const ${name}\\s*=\\s*'([^']+)'`))?.[1];
    const named = new Set<string>();
    for (const m of all.matchAll(/getActive\(\s*([A-Z][A-Z0-9_]+)\s*\)/g)) {
      const key = keyOf(m[1]);
      if (key) named.add(key);
    }
    expect(named.size).toBeGreaterThanOrEqual(THE_THIRTEEN.length);
    expect([...named].filter((k) => !seeded.has(k))).toEqual([]);
  });
});

/**
 * ROUND 10, THE CHECK OF A FILE'S FIGURES, READ FROM THE REAL MODEL (R9-9). Local only, no database: the rows are in memory.
 * Run from a folder that has credentials/service-account.json, as round-10-conversation-live.ts. Prints how long each check took and what it found.
 */
import * as fs from 'fs';
import * as path from 'path';
import { AnthropicService } from '../../src/modules/conversation/anthropic.service';
import { DocumentsService } from '../../src/modules/documents/documents.service';
import { reconcileTheCheckIn, theDifferencesOf } from '../../src/modules/alignment/the-reconciliation-runs';
import { theDifferenceSaid } from '../../src/modules/alignment/a-statement-and-a-cash-book-are-reconciled';

const TESTS = path.resolve(__dirname, '../../../tests/second-org');
const SETUP = JSON.parse(fs.readFileSync(path.join(TESTS, 'web/setup-texts.json'), 'utf8'));
const find = (dir: string, name: string): string | null => {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    const got = e.isDirectory() ? find(p, name) : e.name === name ? p : null;
    if (got) return got;
  }
  return null;
};
const model = new AnthropicService({ get: (k: string) => (k === 'gemini.model' ? process.env.GEMINI_MODEL : k === 'gemini.projectId' ? process.env.GEMINI_PROJECT_ID : undefined) } as any);

async function main() {
  const { PDFParse } = require('pdf-parse');
  const pdf = fs.readFileSync(find(path.join(TESTS, 'pack'), 'ledgerline-invoice-LL-2611.pdf')!);
  const xlsx = fs.readFileSync(find(path.join(TESTS, 'pack'), 'spend-w02.xlsx')!);
  const docs = [
    { id: 'd-bill', fileName: 'ledgerline-invoice-LL-2611.pdf', content: (await new PDFParse({ data: pdf }).getText()).text, holds: { called: 'Ledgerline invoice LL-2611', ledger: { kind: 'a bill', from: '2026-11-10', to: '2026-11-10' } } },
    { id: 'd-sheet', fileName: 'spend-w02.xlsx', content: (DocumentsService.prototype as any).xlsxToText.call({}, xlsx, 'spend-w02.xlsx'), holds: { called: 'spend sheet for week 2', ledger: { kind: 'a sheet with a total', from: '2026-11-09', to: '2026-11-15' } } },
  ];
  for (const doc of docs) for (let i = 0; i < Number(process.env.TIMES ?? 2); i += 1) {
    const figures: any[] = []; const differences: any[] = [];
    const db: any = {
      ground: { findUnique: async () => ({ organizationId: 'o' }), findMany: async () => SETUP.check_ins.map((c: any) => ({ id: c.key, label: c.name, brief: c.opening })) },
      groundDocument: { findMany: async () => [{ ...doc, synthesis: null, participantId: 'p', replacesId: null, createdAt: new Date('2026-11-13') }] },
      groundParticipant: { findUnique: async () => ({ userId: 'u' }) },
      reportedFigure: { findFirst: async () => null, create: async ({ data }: any) => { figures.push(data); return { id: `f${figures.length}` }; } },
      difference: { findMany: async () => differences, findFirst: async () => null, create: async ({ data }: any) => { differences.push({ id: `x${differences.length}`, ...data }); } },
    };
    const at = Date.now();
    await reconcileTheCheckIn(db, model as any, 'g');
    console.log(`\n#### ${doc.fileName}, run ${i + 1}: ${Math.round((Date.now() - at) / 1000)} seconds, ${figures.length} totals`);
    for (const d of await theDifferencesOf(db, 'g')) { const s = theDifferenceSaid(d); console.log(`FOUND: ${s.title} ${s.says}`); }
  }
}
main().then(() => process.exit(0), (e) => { console.error(e); process.exit(1); });

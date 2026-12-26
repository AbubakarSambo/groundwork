/**
 * EVERY READER OF PROOF GOES THROUGH THE OWNER (one-source audit, 20 December, R2).
 *
 * Whether a line or an item is proved is decided in one place, board/the-proof-on-each-item.ts: a line that stands proved (how it was
 * proved, and the document behind it), and the documents filed on an item with what each was filed as. Each retest found one more page
 * that read the columns itself and disagreed with the board: the person's record counted filed documents only, a report had its own rule
 * (backed-by-a-document.ts, deleted), and two writers called a line its recipient confirmed "a document behind it".
 *
 * This fails when a module outside the owner decides proof from the columns: `standing` compared with or asked for "proved", a line's
 * `anchoredDocumentId` read, or an item's filing read by what it `countsAs`. The reads still outside the owner on 20 December are listed by
 * file and count; most give a document's words or a line's mark to another reader, not proof. The list may only shrink: a count that drops
 * must be lowered here, and a new reader, or one more read in a listed file, fails until it goes through the owner.
 */
import * as fs from 'fs';
import * as path from 'path';
import { howTheLineWasProved, HOW_IT_WAS_PROVED_IN_WORDS, aLineIsProved } from './the-proof-on-each-item';

const ROOT = path.join(__dirname, '..', '..');
const THE_OWNER = 'modules/board/the-proof-on-each-item.ts';
/* Test beds and harnesses stand in for the database in specs; they are not product modules. */
const NOT_A_MODULE = /(-bed|harness)\.ts$|\/__fixtures__\//;

const A_READ_OF_PROOF = /\bstanding\s*[!=]==?\s*['"]proved['"]|\bstanding:\s*['"]proved['"]|\.anchoredDocumentId\b|anchoredDocumentId:\s*\{|\.countsAs\b|\bcountsAs:\s*(?:['"{]|[A-Z][A-Z_]+\b)|\bcountsAs\s*[!=]=/g;

/** Each read of proof outside the owner, counted by file. */
export function theReadsOfProofOutsideTheOwner(files: { file: string; source: string }[]): Record<string, number> {
  const out: Record<string, number> = {};
  for (const { file, source } of files) {
    if (file === THE_OWNER || NOT_A_MODULE.test(file)) continue;
    const n = (source.match(A_READ_OF_PROOF) ?? []).length;
    if (n) out[file] = n;
  }
  return out;
}

function everyModule(dir: string, acc: { file: string; source: string }[] = []) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) everyModule(p, acc);
    else if (p.endsWith('.ts') && !p.endsWith('.spec.ts')) acc.push({ file: path.relative(ROOT, p).split(path.sep).join('/'), source: fs.readFileSync(p, 'utf8') });
  }
  return acc;
}

/* The reads outside the owner on 20 December, after R2. Lower a count when a read moves to the owner; never raise one. */
const READS: Record<string, number> = {
  'modules/board/a-deal-that-was-dropped.ts': 1,
  'modules/board/a-deals-proof-is-about-that-deal.ts': 8,
  'modules/board/a-sales-aim-is-counted-from-the-deals.ts': 9,
  'modules/board/board.listener.ts': 2,
  'modules/board/board.service.ts': 9,
  'modules/board/the-collections-board.service.ts': 2,
  'modules/board/the-persons-record-store.ts': 1,
  'modules/board/what-the-record-says-a-number-is.ts': 1,
  'modules/board/where-each-person-is-against-their-number.ts': 1,
  'modules/conversation/a-typed-reference-backs-its-line.ts': 2,
  'modules/conversation/assess-the-conversation.ts': 1,
  'modules/conversation/confirmed-by-who-received-it.ts': 2,
  'modules/conversation/conversation.service.ts': 14,
  'modules/conversation/settled-by-proof.ts': 1,
  'modules/conversation/the-facts-on-record.ts': 5,
  'modules/documents/proof-filed-on-its-item.ts': 4,
  'modules/grounds/references-and-resources.ts': 3,
  'modules/reports/how-a-line-is-known.ts': 2,
  'modules/reports/reports.service.ts': 3,
  'modules/reports/the-collections-readings-for-a-report.ts': 1,
};

describe('every reader of proof goes through the-proof-on-each-item.ts', () => {
  it('reads no proof outside the owner beyond the reads listed', () => {
    expect(theReadsOfProofOutsideTheOwner(everyModule(path.join(ROOT, 'modules')))).toEqual(READS);
  });

  it('catches a reader that decides proof itself, and passes one that asks the owner', () => {
    expect(theReadsOfProofOutsideTheOwner([
      { file: 'modules/new/a-page.ts', source: "const proved = lines.filter((l) => l.standing === 'proved');" },
      { file: 'modules/new/a-count.ts', source: "await prisma.recordEntry.findMany({ where: { standing: 'proved' } }); const n = rows.filter((l) => !!l.anchoredDocumentId).length;" },
      { file: 'modules/new/a-bill.ts', source: "await prisma.itemEvidence.findMany({ where: { countsAs: 'A payment' } }); filed.filter((e) => e.countsAs != null);" },
      { file: 'modules/new/through-the-owner.ts', source: "const how = howTheLineWasProved(l); const paid = (await theFilingsOnItems(prisma, groundId, { as: [A_PAYMENT] })).filter(itIsAPayment);" },
      { file: THE_OWNER, source: "if (l?.standing !== 'proved') return null;" },
    ])).toEqual({ 'modules/new/a-page.ts': 1, 'modules/new/a-count.ts': 2, 'modules/new/a-bill.ts': 2 });
  });

  it('says how a line was proved, and "a document" only where a document proved it', () => {
    expect(howTheLineWasProved({ standing: 'proved', anchoredDocumentId: 'd1' })).toBe('by a document');
    expect(howTheLineWasProved({ standing: 'proved', confirmedAt: new Date() })).toBe('by the person who received it');
    expect(howTheLineWasProved({ standing: 'said', anchoredDocumentId: 'd1' })).toBeNull();
    expect(aLineIsProved({ standing: 'cannot be true' })).toBe(false);
    expect(HOW_IT_WAS_PROVED_IN_WORDS['by the person who received it']).not.toMatch(/document/);
  });
});

/**
 * A NUMBER TYPED AS TEXT IN A SPREADSHEET (Halden round 3, group 10, F1). In the week 3 cash book, cell F9 holds "185,000" as text, so the
 * cash book's own total leaves it out and every balance after it is ₦185,000 too high. Written as the sheet's rows, it looks like every other
 * amount. So the cells that hold a number as text are found here from the cell's own type, and said beside the rows: a fact about the file,
 * read by code, never a reading of what it means.
 */
import * as XLSX from 'xlsx';
import { A_NUMBER } from '../../common/a-number-as-written';

const looksLikeANumber = (s: string) => new RegExp(String.raw`^\s*[-+(]?\s*[₦N$£€]?\s*${A_NUMBER}(\.\d+)?\s*\)?\s*$`).test(s);

/** Every cell of a sheet below its first row that holds text that reads as a number, by its A1 address. */
export function numbersTypedAsText(ws: XLSX.WorkSheet | undefined): { cell: string; text: string }[] {
  if (!ws?.['!ref']) return [];
  const range = XLSX.utils.decode_range(ws['!ref']);
  const out: { cell: string; text: string }[] = [];
  for (let R = range.s.r + 1; R <= range.e.r; R++) {
    for (let C = range.s.c; C <= range.e.c; C++) {
      const at = XLSX.utils.encode_cell({ r: R, c: C });
      const c = ws[at];
      if (c && c.t === 's' && typeof c.v === 'string' && looksLikeANumber(c.v) && /\d{3}|[.,]/.test(c.v)) out.push({ cell: at, text: c.v.trim() });
    }
  }
  return out;
}

/**
 * A TOTAL'S FORMULA (round 3b, Msingi S1). The rows of a sheet carry a formula's value and never the formula, so a sum that stops one row
 * short ("=SUM(F5:F14)" with a line on row 15) reads like any total. Each formula cell is said beside the rows, from the cell itself: a fact
 * about the file, read by code. What the total should be is worked out from the lines afterwards (alignment/the-reconciliation-runs.ts).
 */
export function theFormulasIn(ws: XLSX.WorkSheet | undefined): { cell: string; formula: string }[] {
  if (!ws?.['!ref']) return [];
  const range = XLSX.utils.decode_range(ws['!ref']);
  const out: { cell: string; formula: string }[] = [];
  for (let R = range.s.r; R <= range.e.r; R++) {
    for (let C = range.s.c; C <= range.e.c; C++) {
      const at = XLSX.utils.encode_cell({ r: R, c: C });
      const f = ws[at]?.f;
      if (typeof f === 'string' && f.trim()) out.push({ cell: at, formula: f.trim().replace(/^=/, '') });
    }
  }
  return out;
}

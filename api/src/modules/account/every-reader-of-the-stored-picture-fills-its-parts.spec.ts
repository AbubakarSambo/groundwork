/**
 * EVERY READER OF THE REPORT'S STORED PICTURE FILLS ITS PARTS FOR THE PERSON READING IT (one-source plan, step 4, 24 December 2026).
 *
 * The report's shared picture is kept as parts, each fact a pointer to the check-in's account, with the words filled for the lead when it
 * was written beside them. The board's header, the check-ins list, the check-in's page, the mail that says the report is ready and a
 * report on request each read the stored words, so a fact corrected on the record stayed wrong there, and each reader read the lead's
 * cut. Each now selects the parts and serves them through the one filler (thePictureFilledFor, account/the-facts-said.ts). This fails when
 * a file selects the stored picture without its parts, or selects them and never fills them.
 */
import * as fs from 'fs';
import * as path from 'path';

const ROOT = path.join(__dirname, '..', '..');
/* A select of the stored picture: `sharedPicture: true`, on its own or beside other fields. */
const SELECTS_THE_PICTURE = /\bsharedPicture: true\b/g;
const SELECTS_ITS_PARTS = /\bsharedPictureParts: true\b/g;
/*
 * The one place that reads the stored words on purpose: the report's writer, which ships the previous picture's words when a new one keeps a
 * severe fault after two passes (reports.service.ts, "shipping the previous picture instead"). It writes; it serves nobody.
 */
/* And the one that points a round kept as plain words at its lines (a-kept-text-points-at-its-lines.ts, retest 33): it reads the words of a
   round that has no parts, to write its parts. It serves nobody. */
const READS_THE_WORDS_TO_WRITE: Record<string, number> = { 'modules/reports/reports.service.ts': 1, 'modules/account/a-kept-text-points-at-its-lines.ts': 1 };

function everyModule(dir: string, acc: { file: string; source: string }[] = []) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) everyModule(p, acc);
    else if (p.endsWith('.ts') && !p.endsWith('.spec.ts') && !/(-bed|harness|stand-in)\.ts$|\/__fixtures__\//.test(p)) acc.push({ file: path.relative(ROOT, p).split(path.sep).join('/'), source: fs.readFileSync(p, 'utf8') });
  }
  return acc;
}

describe('every reader of the report\'s stored picture fills its parts for the person reading it', () => {
  const files = everyModule(path.join(ROOT, 'modules'));

  it('every select of the stored picture also selects its parts, and the file fills them through the one filler', () => {
    const wrong: string[] = [];
    for (const { file, source } of files) {
      const code = source.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
      const picture = (code.match(SELECTS_THE_PICTURE) ?? []).length;
      if (!picture) continue;
      const parts = (code.match(SELECTS_ITS_PARTS) ?? []).length;
      if (picture - parts > (READS_THE_WORDS_TO_WRITE[file] ?? 0)) wrong.push(`${file} selects the stored picture ${picture} times and its parts ${parts} times`);
      if (parts && !/\bthePictureFilledFor\(/.test(code)) wrong.push(`${file} selects the picture's parts and never fills them through thePictureFilledFor`);
    }
    expect(wrong).toEqual([]);
  });

  it('the filler is one function, in the one place, and the reports service keeps no filler of its own', () => {
    const defined = files.filter(({ source }) => /\basync (?:function )?thePictureFilledFor\b/.test(source)).map((f) => f.file);
    expect(defined).toEqual(['modules/account/the-facts-said.ts']);
  });
});

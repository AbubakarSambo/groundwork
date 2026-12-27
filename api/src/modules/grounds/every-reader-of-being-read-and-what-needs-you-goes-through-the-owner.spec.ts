/**
 * EVERY READER OF "BEING READ" AND OF WHAT NEEDS YOU GOES THROUGH THE OWNER (one-source audit, 20 December, R5).
 *
 * Whether Groundwork is still reading somebody's answers is decided in one place, conversation/the-read-is-owed.ts (`theAnswersStillBeingRead`,
 * with the in-process `aReadIsUnderWay`). Three readers decided it themselves: the person's line said "Groundwork is still reading them" for
 * any check-in with no grade (a grade that never came was told as a read under way), the report's catch-up counted an answer as unread by its
 * own readyAt test, and the board said "your full report is coming" for ten minutes after the set-up by its own clock. They read the owner now.
 *
 * What needs the lead is one list, said once by what each thing is about (grounds/what-needs-you-said-once.ts), from the risks the one store
 * keeps (board/the-risk-writer.ts). The lead's morning and the summary that goes when the morning has nothing to say put their lists
 * together themselves, and Ask's carried line and the board's fold read the risk off the item's fields. Each now goes through the owner.
 *
 * This fails when a module outside the owners decides "no grade yet" from the row, says Groundwork is reading, reads or writes the kept risk
 * off an item's fields, or builds a "Needs you" list without handing it to the list's rule. The ones left on 20 December are listed by file
 * and count, each with why. The list may only shrink.
 */
import * as fs from 'fs';
import * as path from 'path';

const ROOT = path.join(__dirname, '..', '..');
const NOT_A_MODULE = /(-bed|harness)\.ts$|\/__fixtures__\//;
/* Comments say what the code does in the same words; only the code counts. */
const withoutComments = (s: string) => s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:'"`\\])\/\/[^\n]*/g, '$1');

const CHECKS = {
  /* A check-in with no grade, read off the row. */
  noGrade: { owners: new Set<string>(), re: /specificityLevel\s*[!=]==?\s*null/g },
  /* The sentence that says a read is under way. */
  beingReadSaid: { owners: new Set(['modules/conversation/the-read-is-owed.ts']), re: /Groundwork is (?:still )?reading/g },
  /* The risk kept on an item's fields, read or written off the fields themselves. */
  riskOffTheFields: { owners: new Set(['modules/board/the-risk-writer.ts']), re: /\btheRiskKeptOn\(|\[RISK_KEPT\]|\._risk\b|\['_risk'\]/g },
  /* A "Needs you" list put together line by line. */
  needsYouBuilt: { owners: new Set(['modules/grounds/what-needs-you-said-once.ts', 'modules/grounds/what-needs-you.ts', 'modules/grounds/what-needs-you.service.ts']), re: /needsYou\.push\(|key: 'needsYou'/g },
} as const;
type ACheck = keyof typeof CHECKS;

/** Each decision outside its owner, counted by check and file; and each file that builds a "Needs you" list without the list's rule. */
export function theReadersOutsideTheOwners(files: { file: string; source: string }[]): { counts: Record<ACheck, Record<string, number>>; notSaidOnce: string[] } {
  const counts = { noGrade: {}, beingReadSaid: {}, riskOffTheFields: {}, needsYouBuilt: {} } as Record<ACheck, Record<string, number>>;
  const notSaidOnce: string[] = [];
  for (const { file, source } of files) {
    if (NOT_A_MODULE.test(file)) continue;
    const code = withoutComments(source);
    for (const k of Object.keys(CHECKS) as ACheck[]) {
      if (CHECKS[k].owners.has(file)) continue;
      const n = (code.match(CHECKS[k].re) ?? []).length;
      if (n) counts[k][file] = n;
    }
    if (counts.needsYouBuilt[file] && !/\b(?:theLinesSaidOnce|whatNeedsYouSaidOnce)\(/.test(code)) notSaidOnce.push(file);
  }
  return { counts, notSaidOnce };
}

function everyModule(dir: string, acc: { file: string; source: string }[] = []) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) everyModule(p, acc);
    else if (p.endsWith('.ts') && !p.endsWith('.spec.ts')) acc.push({ file: path.relative(ROOT, p).split(path.sep).join('/'), source: fs.readFileSync(p, 'utf8') });
  }
  return acc;
}

/* What is left outside the owners on 20 December, after R5, and why. Lower a count when one moves; never raise one. */
const LEFT: Record<ACheck, Record<string, number>> = {
  noGrade: {
    'modules/board/a-day-they-checked-in.ts': 1, // `notReadYet`: no grade written, so the line does not say "it did not name the item" about it; never said as being read
    'modules/reports/reports.service.ts': 1, // grades the model failed to write, counted for the report's own note on what it could not grade
  },
  beingReadSaid: {
    'modules/board/a-day-they-checked-in.ts': 2, // the person's line, said only from the owner's set (`beingRead`)
    'modules/board/the-board-at-a-glance.ts': 2, // the board's "being read" row, from board.service's `stillBeingRead` (the owner's read)
    'modules/reports/the-weekly-sentence-about-each-person.ts': 1, // the weekly sentence, from the weekly report's `beingRead` (the owner's read)
    'modules/documents/what-a-document-says.ts': 1, // a long document's own read, page by page: not an answer, the owner does not hold it
  },
  riskOffTheFields: {},
  needsYouBuilt: {
    'modules/engagement/the-leads-daily-nudge.ts': 15, // the summary's own sentences (the fifteenth is the direction a chief executive set), handed to theLinesSaidOnce before it goes
    'modules/engagement/the-direct-morning.ts': 5, // the morning's own sentences, handed to theLinesSaidOnce before it goes
  },
};

describe('every reader of "being read" and of what needs you goes through its owner', () => {
  it('decides nothing outside the owners beyond those listed, and every "Needs you" list is said once by the list\'s rule', () => {
    const found = theReadersOutsideTheOwners(everyModule(path.join(ROOT, 'modules')));
    expect(found.counts).toEqual(LEFT);
    expect(found.notSaidOnce).toEqual([]);
  });

  it('catches a reader that decides for itself, and passes one that asks the owner', () => {
    const found = theReadersOutsideTheOwners([
      { file: 'modules/new/a-grade.ts', source: "const reading = rows.filter((c) => c.specificityLevel == null).length; say(`Groundwork is still reading ${reading}.`);" },
      { file: 'modules/new/a-risk.ts', source: 'const risk = theRiskKeptOn(item.fields); fields[RISK_KEPT] = risk;' },
      { file: 'modules/new/a-list.ts', source: "needs.push(x); parts.push({ key: 'needsYou', lines: needs });" },
      { file: 'modules/new/a-said-list.ts', source: "const lines = theLinesSaidOnce(needs, about); parts.push({ key: 'needsYou', lines });" },
      { file: 'modules/new/through-the-owner.ts', source: '/* Groundwork is still reading it */ const read = await theAnswersStillBeingRead(prisma, groundId, null, now);' },
      { file: 'modules/conversation/the-read-is-owed.ts', source: "return 'You have answered, and Groundwork is reading your answers now.';" },
    ]);
    expect(found.counts).toEqual({
      noGrade: { 'modules/new/a-grade.ts': 1 },
      beingReadSaid: { 'modules/new/a-grade.ts': 1 },
      riskOffTheFields: { 'modules/new/a-risk.ts': 2 },
      needsYouBuilt: { 'modules/new/a-list.ts': 1, 'modules/new/a-said-list.ts': 1 },
    });
    expect(found.notSaidOnce).toEqual(['modules/new/a-list.ts']);
  });
});

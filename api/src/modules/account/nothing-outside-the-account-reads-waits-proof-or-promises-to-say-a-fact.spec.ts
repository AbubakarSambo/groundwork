/**
 * NOTHING OUTSIDE THE ACCOUNT READS WAITS, PROOF OR PROMISES TO SAY A FACT (one-source plan, step 4, part 0, 24 December 2026).
 *
 * A writer that reads the waits, the proof or the promises itself says what it read its own way, and two pages then say one fact two
 * ways. The account (account/the-account.ts) reads each through its one owner, and a writer says a fact only as a pointer to it
 * (account/the-facts-said.ts). This fails when a module outside account/ queries the wait, proof or promise tables, or calls their owners'
 * readers, beyond the counts below.
 *
 * THE LIST BELOW IS TODAY'S OFFENDERS, AND IT MAY ONLY SHRINK. Step 4's later parts move each writer onto the account and delete its entry
 * (or lower its count). Some will stay, each with its reason written beside it when its part is built: a writer that reads a row in order
 * to change it (settling a promise, ending a wait, filing proof) is not saying a fact. Never raise a count or add a file.
 */
import * as fs from 'fs';
import * as path from 'path';

const ROOT = path.join(__dirname, '..', '..');
/* The account, and the owners it reads each of these through. */
const THE_OWNERS = /^modules\/account\/|^modules\/board\/the-proof-on-each-item\.ts$|^modules\/board\/where-each-thing-stands-now\.ts$/;
const NOT_A_MODULE = /(-bed|harness)\.ts$|\/(__fixtures__|eval-bench)\//;
/* A query of the wait, proof or promise tables, or a call to one of their owners' readers. */
const READS_WAITS_PROOF_OR_PROMISES = new RegExp([
  String.raw`\.(?:groundDependency|itemEvidence|groundCommitment)\??\.(?:findMany|findFirst|findUnique|count|aggregate|groupBy)\b`,
  String.raw`\b(?:theProofOnEachItem|theFilingsOnItems|thePromisesNow|howManyPromisesNow|theOpenWaits|theWaitsEndedBetween|theWaitsEndedAmong)\(`,
].join('|'), 'g');

/** Each read of waits, proof or promises outside the account, counted by file. */
export function theReadsOutsideTheAccount(files: { file: string; source: string }[]): Record<string, number> {
  const out: Record<string, number> = {};
  for (const { file, source } of files) {
    if (THE_OWNERS.test(file) || NOT_A_MODULE.test(file)) continue;
    const code = source.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
    const n = (code.match(READS_WAITS_PROOF_OR_PROMISES) ?? []).length;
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

/* Today's offenders, 24 December 2026. Lower a count when a writer moves onto the account; never raise one. */
const TODAY: Record<string, number> = {
  'modules/assistant/assistant.service.ts': 5,
  'modules/board/a-deal-that-has-stalled.ts': 1,
  'modules/board/a-sales-aim-is-counted-from-the-deals.ts': 1,
  'modules/board/an-aim-is-counted-now.ts': 1,
  'modules/board/board.listener.ts': 3,
  'modules/board/board.service.ts': 7,
  'modules/board/the-anchor-month-record.ts': 2,
  'modules/board/the-collections-board.service.ts': 1, // was 2: the office board counts its items from the account (28 December 2026)
  'modules/board/the-collections-record.ts': 1,
  'modules/board/the-matter-board.service.ts': 2,
  'modules/board/the-persons-record-store.ts': 3,
  'modules/conversation/a-colleagues-fault-is-the-speakers-account.ts': 1,
  'modules/conversation/a-promise-goes-with-its-line.ts': 1,
  'modules/conversation/a-promise-said-done-is-kept.ts': 1,
  'modules/conversation/a-wait-for-a-check-in-is-not-a-wait.ts': 2,
  'modules/conversation/a-wait-is-about-its-item.ts': 1,
  'modules/conversation/a-wait-is-over-from-what-it-means.ts': 2,
  'modules/conversation/conversation.service.ts': 8,
  'modules/conversation/what-references-and-resources-hold.ts': 1,
  'modules/conversation/what-the-record-holds-for-claims.ts': 1,
  'modules/detectors/detectors.service.ts': 1,
  'modules/detectors/the-anchor-recommendations.ts': 3,
  'modules/documents/proof-filed-on-its-item.ts': 3,
  'modules/engagement/a-follow-up-from-their-own-record.ts': 3,
  'modules/engagement/the-participants-week.ts': 6,
  'modules/engagement/the-report-follow-up.ts': 5,
  'modules/engagement/the-sales-morning-from-the-record.ts': 1,
  'modules/engagement/who-has-gone-quiet.ts': 1,
  'modules/grounds/a-wait-is-the-speakers-account.ts': 1,
  'modules/grounds/check-in-links.service.ts': 2,
  'modules/grounds/grounds.service.ts': 3,
  'modules/grounds/missed-check-ins.ts': 2,
  'modules/grounds/references-and-resources.ts': 2,
  'modules/grounds/the-promises-counted-once.ts': 1,
  'modules/grounds/your-board.service.ts': 3,
  'modules/outstanding/the-outstanding-register.ts': 3,
  'modules/people/my-own-record.service.ts': 1,
  'modules/reports/a-promise-line-carries-how-it-ended.ts': 2,
  'modules/reports/a-quote-built-at-the-read.ts': 2,
  'modules/reports/the-sales-readings-for-a-report.ts': 1,
  'modules/reports/the-waits-in-what-the-record-shows.ts': 1,
  'modules/suggestions/suggestions.listener.ts': 1,
  'modules/suites/the-record-read-for-a-review.ts': 2,
  'modules/suites/the-role-gap-notes.service.ts': 1,
  'modules/suites/the-running-record.ts': 1,
  'modules/webhooks/webhooks.cron.ts': 2,
};

describe('nothing outside the account reads waits, proof or promises to say a fact', () => {
  it('reads them nowhere outside the account beyond today\'s list, which only shrinks', () => {
    const now = theReadsOutsideTheAccount(everyModule(path.join(ROOT, 'modules')));
    const grown = Object.entries(now).filter(([f, n]) => n > (TODAY[f] ?? 0));
    expect(grown).toEqual([]);
  });

  it('and a file that has moved onto the account comes off the list', () => {
    const now = theReadsOutsideTheAccount(everyModule(path.join(ROOT, 'modules')));
    const shrunk = Object.entries(TODAY).filter(([f, n]) => (now[f] ?? 0) < n);
    expect(shrunk).toEqual([]);
  });

  it('catches a writer that reads them itself, and passes the account and its owners', () => {
    expect(theReadsOutsideTheAccount([
      { file: 'modules/new/a-writer.ts', source: 'const w = await prisma.groundDependency.findMany({}); const p = await thePromisesNow(prisma, {});' },
      { file: 'modules/new/a-proof-reader.ts', source: 'await prisma.itemEvidence?.count({ where });' },
      { file: 'modules/new/through-the-account.ts', source: 'const a = await theAccountOf(prisma, groundId); theFactSaid({ fact: "wait", ref }, a);' },
      { file: 'modules/account/the-account.ts', source: 'prisma.groundDependency.findMany({})' },
      { file: 'modules/board/the-proof-on-each-item.ts', source: 'prisma.itemEvidence.findMany({})' },
    ])).toEqual({ 'modules/new/a-writer.ts': 2, 'modules/new/a-proof-reader.ts': 1 });
  });
});

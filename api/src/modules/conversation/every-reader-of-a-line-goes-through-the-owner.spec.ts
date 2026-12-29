/**
 * EVERY READER OF A RECORD LINE, AND OF A TARGET, GOES THROUGH THE OWNER (one-source audit, 20 December, R1).
 *
 * Who may read a line is decided in one place, who-may-read-a-line.ts (theLinesThisReaderMayRead, theirOwnLinesWhereverTheyAre), and whose
 * target a person reads in one place, targetsFor (board/whose-number-is-whose-business.ts). Each retest found one more page that read the
 * table itself and reached somebody the rule would not have let read it (the participant's weekly email, Ask's record, report quotes, the
 * agreement's terms, the matter board, the person's record, a review's goals).
 *
 * This fails when a module reads the text of record_entries, or the names and numbers of ground_objectives, without the owner in the
 * read itself. The reads that already did so on 20 December are listed by file and count. Per the audit, each is the lead's, the
 * model's, a write, or one filtered with mayReadTheLine after the read; they move to the owner in R2 to R6. The list may only shrink:
 * a count that drops must be lowered here, and a new reader, or one more read in a listed file, fails until it goes through the owner.
 */
import * as fs from 'fs';
import * as path from 'path';

const ROOT = path.join(__dirname, '..', '..');
const THE_OWNERS = new Set(['modules/conversation/who-may-read-a-line.ts', 'modules/board/whose-number-is-whose-business.ts']);

/** Each read of a line's text, or of a target's name or number, that does not name the owner, counted by file. */
export function theReadsOutsideTheOwner(files: { file: string; source: string }[]): { lines: Record<string, number>; targets: Record<string, number> } {
  const out = { lines: {} as Record<string, number>, targets: {} as Record<string, number> };
  const read = /\b(recordEntry|groundObjective)\??\.(findMany|findFirst|findUnique|findFirstOrThrow|findUniqueOrThrow)\??\.?\(/g;
  for (const { file, source } of files) {
    if (THE_OWNERS.has(file)) continue;
    read.lastIndex = 0;
    let m: RegExpExecArray | null;
    while ((m = read.exec(source))) {
      let i = m.index + m[0].length;
      for (let depth = 1; i < source.length && depth > 0; i++) depth += source[i] === '(' ? 1 : source[i] === ')' ? -1 : 0;
      const args = source.slice(m.index + m[0].length, i - 1);
      const selects = /\bselect\s*:/.test(args);
      if (m[1] === 'recordEntry') {
        if (/\b(theLinesThisReaderMayRead|theirOwnLinesWhereverTheyAre)\(/.test(args)) continue;
        if (selects && !/\b(text|summary)\s*:\s*true/.test(args)) continue;
        out.lines[file] = (out.lines[file] ?? 0) + 1;
      } else {
        if (selects && !/\b(name|target)\s*:\s*true/.test(args)) continue;
        out.targets[file] = (out.targets[file] ?? 0) + 1;
      }
    }
  }
  return out;
}

function everyModule(dir: string, acc: { file: string; source: string }[] = []) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    /* The eval bench tests the model's reading on a practice database; nobody reads what it reads. */
    if (e.isDirectory()) { if (e.name !== 'eval-bench') everyModule(p, acc); }
    else if (p.endsWith('.ts') && !p.endsWith('.spec.ts')) acc.push({ file: path.relative(ROOT, p).split(path.sep).join('/'), source: fs.readFileSync(p, 'utf8') });
  }
  return acc;
}

/* The reads outside the owner on 20 December, after R1. Lower a count when a read moves to the owner; never raise one. */
const LINES: Record<string, number> = {
  'modules/ask/ask.service.ts': 1,
  'modules/board/a-fee-note-due-on-an-event.ts': 1,
  'modules/board/a-sale-counts-only-with-proof.ts': 1,
  'modules/board/a-sales-aim-is-counted-from-the-deals.ts': 1,
  /* Lowered on 21 December (fix plan 15, U1): the figures said, and what each person said they did, are read as each person's current word. */
  'modules/board/board.listener.ts': 4,
  'modules/board/board.service.ts': 11,
  'modules/board/the-anchor-end-of-month.ts': 1,
  'modules/board/the-collections-board.service.ts': 2,
  'modules/board/the-collections-record.ts': 1,
  'modules/board/the-deals-that-have-stalled.ts': 1,
  'modules/board/your-team-person-by-person.ts': 1,
  'modules/conversation/a-colleagues-fault-is-the-speakers-account.ts': 1,
  'modules/conversation/a-promise-said-done-is-kept.ts': 1,
  'modules/conversation/a-wait-is-over-from-what-it-means.ts': 1,
  /* Lowered on 21 December (fix plan 14, T5): what others said is read through the owner, as each person's current word. */
  'modules/conversation/assess-the-conversation.ts': 1,
  'modules/conversation/context.service.ts': 2,
  'modules/conversation/conversation.service.ts': 24,
  'modules/conversation/the-facts-on-record.ts': 1,
  'modules/conversation/the-one-thing-today.ts': 1,
  'modules/conversation/what-the-open-fee-notes-wait-for.ts': 1,
  'modules/embed/embed.service.ts': 1,
  'modules/engagement/a-promise-that-waits-on-news.ts': 1,
  'modules/engagement/a-question-her-own-rule-answers.ts': 1,
  'modules/engagement/the-direct-morning.ts': 1,
  'modules/engagement/the-leads-daily-nudge.ts': 1,
  'modules/engagement/the-sales-morning-from-the-record.ts': 1,
  'modules/grounds/a-wait-is-the-speakers-account.ts': 1,
  'modules/grounds/grounds.service.ts': 2,
  'modules/grounds/the-leads-words-about-someone.ts': 1,
  'modules/reports/a-correction-is-their-latest-word.ts': 1,
  'modules/reports/a-quote-built-at-the-read.ts': 1,
  'modules/reports/reports.service.ts': 18,
  'modules/reports/the-collections-readings-for-a-report.ts': 1,
  'modules/reports/the-weekly-report.service.ts': 2,
  'modules/reports/what-the-record-shows-over-time.ts': 1,
  'modules/reports/what-this-session-holds.ts': 1,
  'modules/users/users.service.ts': 1,
};
const TARGETS: Record<string, number> = {
  /* Lowered on 20 December: R3 moved the other readers to where-each-thing-stands-now.ts, read once there. */
  'modules/board/an-aim-is-counted-now.ts': 1,
  /* Lowered on 25 December: AA (22f22dcc5) deleted keepWhatPeopleSaid, one of the listener's two reads. */
  'modules/board/board.listener.ts': 1,
  'modules/board/board.service.ts': 2,
  'modules/board/where-each-thing-stands-now.ts': 1,
  'modules/conversation/conversation.service.ts': 5,
  'modules/direction/direction.service.ts': 2,
  'modules/documents/write-a-documents-numbers.ts': 1,
  'modules/grounds/grounds.service.ts': 1,
  'modules/grounds/the-leads-words-about-someone.ts': 1,
};

describe('every reader of a record line, and of a target, goes through the owner', () => {
  const found = theReadsOutsideTheOwner(everyModule(path.join(ROOT, 'modules')));

  it('reads no line text outside who-may-read-a-line.ts beyond the reads listed', () => {
    expect(found.lines).toEqual(LINES);
  });

  it('reads no target outside targetsFor beyond the reads listed', () => {
    expect(found.targets).toEqual(TARGETS);
  });

  it('catches a new direct reader, and passes one that goes through the owner', () => {
    const caught = theReadsOutsideTheOwner([
      { file: 'modules/new/a-page.ts', source: "await prisma.recordEntry.findMany({ where: { participant: { groundId } }, select: { text: true } });" },
      { file: 'modules/new/a-page.ts', source: "await prisma.recordEntry?.findMany?.({ where: { participant: { groundId } } });" },
      { file: 'modules/new/a-page.ts', source: "await db.groundObjective.findMany({ where: { groundId }, select: { name: true, target: true } });" },
      { file: 'modules/new/through-the-owner.ts', source: "await prisma.recordEntry.findMany({ where: { participant: { groundId }, ...theLinesThisReaderMayRead(theReader(runsIt, me?.id), whoSeesTargets) }, select: { text: true } });" },
      { file: 'modules/new/a-count.ts', source: "await prisma.recordEntry.findMany({ where: { checkInId }, select: { id: true } });" },
    ]);
    expect(caught).toEqual({ lines: { 'modules/new/a-page.ts': 2 }, targets: { 'modules/new/a-page.ts': 1 } });
  });
});

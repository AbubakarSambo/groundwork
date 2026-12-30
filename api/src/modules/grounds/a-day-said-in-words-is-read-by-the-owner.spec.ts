/**
 * A DAY SAID IN WORDS IS READ BY ONE READER (one-source audit, 20 December, R6).
 *
 * The day a person's words mean is read in one place, grounds/when-a-handoff-is-due.ts (`theDayTheyMeant`, with `theDateNamedIn`). It reads
 * the day of the month before the weekday ("Tuesday the 12th" is 12 January), counts every day from when it was said and never from today,
 * and reads the end of a month or a year. A second parser (conversation/when-words-mean-a-date.ts `whenTheyMeant`) read "next Friday", "end
 * of October" and "Friday if the client comes back" its own way, and the board, the deal's buying date, the stalled count and the days the
 * model was handed each had their own weekday sums, so two screens could give the same words two different days. They read the owner now.
 *
 * This fails when a module outside the owner turns weekday or month words into a date: a weekday or month name in a pattern, or a list of
 * them searched by name, in a file that also counts days. The ones left on 20 December are listed by file and count, each with why. The list
 * may only shrink. Since fix plan 13 no second reader of a day a person said is left: the last three read the owner.
 */
import * as fs from 'fs';
import * as path from 'path';

const ROOT = path.join(__dirname, '..', '..');
const OWNER = 'modules/grounds/when-a-handoff-is-due.ts';
const NOT_A_MODULE = /(-bed|harness)\.ts$|\/__fixtures__\//;
/* Comments say what the code does in the same words; only the code counts. */
const withoutComments = (s: string) => s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:'"`\\])\/\/[^\n]*/g, '$1');

/* Weekday or month names in a pattern, or a list of them searched by name, mapped over included ("June and July" hid a reader behind .map on 25 December). */
const A_DAY_WORD = /(?:monday\|tuesday|sunday\|monday|tuesday\|wednesday|january\|february|\bjan\|feb)|\b[A-Z_]*(?:WEEKDAY|MONTH|DAY_NAME)[A-Z_]*\.(?:join\('\|'\)|indexOf\(|findIndex\(|map\()/gi;
/* And the file counts days, so the words can become a date. */
const COUNTS_DAYS = /getUTCDay\(|getDay\(|Date\.UTC\(|setUTCDate\(|setDate\(|\*\s*DAY\b|86_?400_?000/;

/** Each module outside the owner that turns weekday or month words into a date, with how many places it does. */
export function theDayReadersOutsideTheOwner(files: { file: string; source: string }[]): Record<string, number> {
  const out: Record<string, number> = {};
  for (const { file, source } of files) {
    if (file === OWNER || NOT_A_MODULE.test(file)) continue;
    const code = withoutComments(source);
    if (!COUNTS_DAYS.test(code)) continue;
    const n = (code.match(A_DAY_WORD) ?? []).length;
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

/* What is left outside the owner on 20 December, after R6, and why. Lower a count when one moves; never raise one. */
const LEFT: Record<string, number> = {
  /* Only find where a day is named, and the owner reads it. */
  'modules/assistant/assistant.service.ts': 1, // whether a typed line names a weekday at all; no date is made from it
  'modules/conversation/conversation.service.ts': 3, // counts the day and month words in a clause, and whether a line names a weekday; the owner reads the days
  'modules/conversation/each-earlier-thing-has-its-day.ts': 2, // one pattern (counted twice) that finds the days a line names; each is read by the owner, both its readings for a weekday alone
  'modules/grounds/a-day-said-is-read-on-the-day-it-was-said.ts': 1, // whether the words are relative; the owner reads the day
  'modules/board/the-persons-record.ts': 2, // "until January" as a customer not buying now, and whether words name a day; the owner reads the day
  'modules/board/my-work.ts': 1, // "until January" as a customer not buying now; no date is made from it
  'modules/board/the-blockers.ts': 3, // weekday and month names that are never a person's name; no date is made from them
  'modules/grounds/grounds.service.ts': 2, // whether a pasted line carries any date; no date is made from it
  'modules/reports/the-sales-team-report-from-the-record.ts': 3, // whether a promise names a day at all; no date is made from it
  'modules/team-loop/a-nudge-that-helps.ts': 1, // whether their words for when start with a date, to put "by" before them; their words stay as they are
  'modules/reports/a-sales-report-read-from-the-deals.ts': 2, // where a line names a day, to put the document's date in its place, and month names that are never a person's name; the owner reads the day
  'modules/reports/reports.service.ts': 1, // finds a date written in a document's text to keep it out of a quote; no date is made from it
  /* Read the product's own words back, never a person's: a day the product already wrote out in full. */
  'modules/conversation/a-day-is-named-right.ts': 2, // checks the weekday the model put beside a full date it wrote
  'modules/reports/a-past-day-is-never-advised.ts': 5, // reads the full dates the report itself wrote, to drop advice for a day gone by
  'modules/reports/a-difference-is-within-one-week.ts': 2, // reads the full dates two of our own reports wrote, to compare their weeks
  'modules/conversation/the-one-thing-today.ts': 1, // reads "pays on delivery on Friday 16 October", a line the product wrote from the record
  'modules/engagement/the-direct-morning.ts': 1, // the same line the product wrote from the record
  'modules/engagement/the-sales-morning-from-the-record.ts': 1, // the same line the product wrote from the record
  'modules/board/a-day-said-in-full.ts': 2, // puts the owner's date beside a weekday the product writes in a report
  'modules/grounds/which-days-this-team-works.ts': 1, // the weekday a date falls on, from the calendar; no words are read
  'modules/suites/the-time-sheet-rules.ts': 2, // the cut-off weekday a lead set from a list, never words
  'modules/year-end/the-year-end-versions.ts': 3, // a month heading in the year-end document, and "add in March" said to edit it
  'modules/executive-onboarding/the-months-a-document-covers.ts': 2, // the month a forwarded document says it covers; no model or person's promise, and kept apart by the forwarded-document wall
  'modules/board/a-sales-aim-is-counted-from-the-deals.ts': 2, // the month an aim counts in ("November sales"), a window, not a day
  'modules/assistant/the-period-asked-about.ts': 2, // the month a question to Ask is about ("what did we sell in March"), a window, not a day
  /* Leave, hours and payments: approved or paid, so read by fixed rules people can predict (five fix rules, rule 4). */
  'modules/suites/leave-said-in-chat.ts': 10, // the days of leave asked for, said back for a yes before anything is sent
  'modules/suites/hours-said-in-chat.ts': 5, // the day hours were worked, said back for a yes before anything is kept
  'modules/principal-work/the-payments-tracker.ts': 2, // a payment date in a sheet the principal keeps, as written there
  'modules/board/release-5-projects.ts': 1, // a list named months that is the money records in order, by the year and month written on each; no words are read
};

describe('a day said in words is read by one reader', () => {
  const found = theDayReadersOutsideTheOwner(everyModule(ROOT));

  it('no module outside the owner turns weekday or month words into a date, beyond those left and listed', () => {
    const over = Object.entries(found).filter(([file, n]) => n > (LEFT[file] ?? 0)).map(([file, n]) => `${file}: ${n} (allowed ${LEFT[file] ?? 0})`);
    expect(over).toEqual([]);
  });

  it('the list only shrinks: a count that went down is lowered here', () => {
    const under = Object.entries(LEFT).filter(([file, n]) => (found[file] ?? 0) < n).map(([file, n]) => `${file}: ${found[file] ?? 0} (listed ${n})`);
    expect(under).toEqual([]);
  });

  it('the second parser is gone, and every reader it had reads the owner', () => {
    const second = fs.readFileSync(path.join(ROOT, 'modules/conversation/when-words-mean-a-date.ts'), 'utf8');
    expect(second).not.toMatch(/export function whenTheyMeant\b/);
    for (const file of [
      'modules/assistant/a-change-said-back-first.ts',
      'modules/public-api/what-was-already-agreed.ts',
      'modules/conversation/a-period-is-not-a-day.ts',
      'modules/outstanding/the-outstanding-register.ts',
      'modules/outstanding/the-record-read-whole.ts',
      'modules/board/a-deals-value-and-buying-date.ts',
      'modules/board/a-deal-that-has-stalled.ts',
      'modules/conversation/a-day-to-come-is-never-asked-about-as-past.ts',
      'modules/grounds/today-says-each-thing-once.ts',
      'modules/reports/a-sales-report-read-from-the-deals.ts',
    ]) expect(`${file}: ${/\btheDayTheyMeant\(/.test(fs.readFileSync(path.join(ROOT, file), 'utf8'))}`).toBe(`${file}: true`);
  });

  it('the scan finds a weekday turned into a date in a new module, so the guard is not passing on everything', () => {
    const planted = { file: 'modules/x/a-new-reader.ts', source: "const W = ['sunday','monday']; export const f = (t: string, d: Date) => new Date(d.getTime() + (W.indexOf(t) - d.getUTCDay()) * DAY);\nconst R = /(monday|tuesday)/;" };
    expect(theDayReadersOutsideTheOwner([planted])).toEqual({ 'modules/x/a-new-reader.ts': 1 });
  });
});

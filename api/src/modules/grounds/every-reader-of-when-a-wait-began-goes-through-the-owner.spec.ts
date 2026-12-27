/**
 * EVERY READER OF WHEN A WAIT BEGAN GOES THROUGH THE OWNER (the 21 December demo run, F1.10; rebuilt on r11 from 055ff2259).
 *
 * The day a wait began is worked out in one place, grounds/when-a-wait-began.ts (`whenAWaitBegan`): the day somebody said it began
 * (`waitingSince`), or the day it was written down where nobody said an earlier one. Tunde said the containers had waited on the ministry since
 * 23 December; Hajiya Fatima's morning read the row's own moment and told her "since 4 January". The lead's morning, her daily summary, Ask's
 * who-is-waiting answer, the place-wide list and its day counts, the person's own opening, the report's "what they could try" and the overnight
 * escalation each dated a wait by its row's `createdAt`. They read the owner now.
 *
 * This fails when a module that reads waits hands a wait's `createdAt` straight to something that says or counts a day. The one left is listed
 * with why. The list may only shrink: a new reader, or one more in a listed file, fails until it goes through the owner.
 */
import * as fs from 'fs';
import * as path from 'path';
import { whenAWaitBegan } from './when-a-wait-began';

const ROOT = path.join(__dirname, '..', '..');
const THE_OWNER = 'modules/grounds/when-a-wait-began.ts';
/* Test beds and harnesses stand in for the database in specs; they are not product modules. */
const NOT_A_MODULE = /(-bed|harness)\.ts$|\/__fixtures__\//;
/* A module that reads waits: the wait table, or one of the shapes a wait is handed round in. */
const READS_WAITS = /\bgroundDependency\b|\bAWaitOnRecord\b|\bOrgDependency\b|\bAHandoff\b|\bWaitingOn\b|\bAWaitRead\b/;
/* A wait's own moment, handed straight to something that says or counts a day, or kept as the day a reader later says ("since: d.createdAt",
   "at: d.createdAt"): the register stored a wait's day that way and Ask told Kamau's wait "since 12 January" against the board's 16 (D-08-R17-01). */
const A_WAIT_DATED_BY_ITS_ROW = new RegExp(
  String.raw`(?:\b(?:sinceADay|keyIn|theDay|theDayItBegan|theDayInWords|theDaySaid|whenItWas|aDayPeopleRead|daysWaiting|wholeDaysTo)\(|(?<![\w.])(?:at|since|began)\s*:)\s*(?:new Date\(\s*)?(?:w|d|dep|wait|dependency|blocker|handoff)\??\.createdAt\b`,
  'g',
);

/** Each wait dated by its row's moment outside the owner, counted by file. */
export function theWaitsDatedOutsideTheOwner(files: { file: string; source: string }[]): Record<string, number> {
  const out: Record<string, number> = {};
  for (const { file, source } of files) {
    if (file === THE_OWNER || NOT_A_MODULE.test(file) || !READS_WAITS.test(source)) continue;
    const n = (source.match(A_WAIT_DATED_BY_ITS_ROW) ?? []).length;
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

/* The ones left on 21 December, and why. Lower a count when one moves; never raise one. */
const COUNTS: Record<string, number> = {
  /* The overnight escalation counts how long a handoff has sat since Groundwork was told, so a wait said to have begun weeks earlier
     does not escalate on its first night: the notification cadence does not change (standards, 2 November). */
  'modules/webhooks/webhooks.cron.ts': 1,
};

describe('every reader of when a wait began goes through when-a-wait-began.ts', () => {
  it('dates no wait by its row outside the owner beyond those listed', () => {
    expect(theWaitsDatedOutsideTheOwner(everyModule(path.join(ROOT, 'modules')))).toEqual(COUNTS);
  });

  it('catches a reader that dates a wait by its row, and passes one that asks the owner', () => {
    const waits = 'const waits = await prisma.groundDependency.findMany({});\n';
    expect(theWaitsDatedOutsideTheOwner([
      { file: 'modules/new/a-since.ts', source: `${waits}const since = sinceADay(keyIn(new Date(w.createdAt), zone), today);` },
      { file: 'modules/new/a-count.ts', source: `${waits}const days = daysWaiting(d.createdAt, now);` },
      { file: 'modules/new/a-register.ts', source: `${waits}raws.push({ at: d.createdAt ?? new Date(0), updatedAt: d.updatedAt ?? d.createdAt });` },
      { file: 'modules/new/through-the-owner.ts', source: `${waits}const since = theDay(whenAWaitBegan(w)!);` },
      { file: 'modules/new/not-a-wait.ts', source: 'const said = whenItWas(new Date(line.createdAt), "weekdayAndDay");' },
      { file: 'modules/grounds/when-a-wait-began.ts', source: `${waits}keyIn(new Date(w.createdAt), zone);` },
    ])).toEqual({ 'modules/new/a-since.ts': 1, 'modules/new/a-count.ts': 1, 'modules/new/a-register.ts': 1 });
  });

  it('reads the day somebody said it began, and the row\'s day only where nobody said one', () => {
    const createdAt = new Date('2027-01-04T09:36:04Z');
    expect(whenAWaitBegan({ createdAt, waitingSince: new Date('2026-12-23T00:00:00Z') })?.toISOString()).toBe('2026-12-23T00:00:00.000Z');
    expect(whenAWaitBegan({ createdAt, waitingSince: null })?.toISOString()).toBe(createdAt.toISOString());
  });
});

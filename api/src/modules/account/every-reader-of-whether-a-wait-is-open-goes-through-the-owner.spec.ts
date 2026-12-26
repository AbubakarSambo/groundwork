/**
 * EVERY READER OF WHETHER A WAIT IS OPEN GOES THROUGH THE OWNER (one-source plan, step 1, 23 December 2026).
 *
 * Whether a wait is still open, and how and when it ended, is decided in one place, account/a-wait-is-open.ts: `aWaitIsStillWaitedFor` over
 * rows already read, `theOpenWaits` for a query, `whenAWaitEnded` and `theWaitsEndedBetween` for what ended. About twelve readers each had
 * their own rule (the status alone, the status and the day it was cleared, or the status and the item), so the morning said "No reply has
 * arrived" while the board said done.
 *
 * This fails when a module outside the owner decides it from the columns: the status compared with CLEARED, the open states asked for by
 * name, or the day a wait was cleared read or asked for. The ones left are listed with why: each writes a wait, or reads one moment of it
 * (the clearing itself), never whether it is open now. The list may only shrink.
 */
import * as fs from 'fs';
import * as path from 'path';
import { aWaitIsStillWaitedFor, theOpenWaits, whenAWaitEnded } from './a-wait-is-open';

const ROOT = path.join(__dirname, '..', '..');
const THE_OWNER = 'modules/account/a-wait-is-open.ts';
const NOT_A_MODULE = /(-bed|harness)\.ts$|\/__fixtures__\//;
/* A module that reads waits: the wait table, or one of the shapes a wait is handed round in. */
const READS_WAITS = /\bgroundDependency\b|\bAWaitOnRecord\b|\bOrgDependency\b|\bAHandoff\b|\bWaitingOn\b|\bAWaitRead\b|\bwaits\b|\bdependencies\b/;
/* The status set against CLEARED, the open states named in a query, or the day a wait was cleared read to say whether it stands. */
const A_WAIT_JUDGED_BY_ITS_COLUMNS = new RegExp([
  String.raw`\.status(?:\s*\?\?\s*'')?\)?(?:\.toUpperCase\(\))?\s*[!=]==?\s*(?:'CLEARED'|DependencyStatus\.CLEARED)`,
  String.raw`status:\s*\{\s*(?:not|notIn):\s*\[?\s*(?:'CLEARED'|DependencyStatus\.CLEARED)`,
  String.raw`status:\s*\{\s*in:\s*\[\s*(?:'WAITING'|'BLOCKING'|DependencyStatus\.(?:WAITING|BLOCKING))`,
  String.raw`(?<![\w.])!?\w+\.clearedAt\b(?!\s*:)`,
  String.raw`\.status\s*===\s*(?:DependencyStatus\.|')(?:BLOCKING|WAITING)'?\s*\|\|\s*\w+\.status\s*===\s*(?:DependencyStatus\.|')(?:BLOCKING|WAITING)`,
].join('|'), 'g');

/** Each judgement of a wait from its columns outside the owner, counted by file. */
export function theWaitsJudgedOutsideTheOwner(files: { file: string; source: string }[]): Record<string, number> {
  const out: Record<string, number> = {};
  for (const { file, source } of files) {
    if (file === THE_OWNER || NOT_A_MODULE.test(file) || !READS_WAITS.test(source)) continue;
    const n = (source.match(A_WAIT_JUDGED_BY_ITS_COLUMNS) ?? []).length;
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

/* The ones left on 23 December, and why. Lower a count when one moves; never raise one. */
const COUNTS: Record<string, number> = {
  /* The writer that ends a wait: it stamps the end on a row nobody has ended yet. */
  'modules/conversation/a-wait-is-over-from-what-it-means.ts': 1,
  /* A wait that has just ended confirms its line: the moment it moves to cleared, not whether it is open now. */
  'modules/conversation/confirmed-by-who-received-it.ts': 1,
  /* The writer of a conversation's waits: a reading's own state for a wait it writes, and the rows an earlier reading wrote and this one drops. */
  'modules/conversation/conversation.service.ts': 2,
  /* The assessment's own reading of what was said, before any wait is written. */
  'modules/conversation/the-assessment.ts': 1,
  /* The writer that ends a person's waits when they leave. */
  'modules/people/departure.service.ts': 1,
  /* A week's rows handed on with their days as dates, not read for whether they stand. */
  'modules/reports/the-weekly-report.service.ts': 2,
};

describe('every reader of whether a wait is open goes through a-wait-is-open.ts', () => {
  it('judges no wait by its columns outside the owner beyond those listed', () => {
    expect(theWaitsJudgedOutsideTheOwner(everyModule(path.join(ROOT, 'modules')))).toEqual(COUNTS);
  });

  it('catches a reader that judges a wait itself, and passes one that asks the owner', () => {
    const waits = 'const waits = await prisma.groundDependency.findMany({});\n';
    expect(theWaitsJudgedOutsideTheOwner([
      { file: 'modules/new/a-status.ts', source: `${waits}const open = waits.filter((w) => String(w.status).toUpperCase() !== 'CLEARED' && !w.clearedAt);` },
      { file: 'modules/new/a-query.ts', source: `${waits}await prisma.groundDependency.count({ where: { groundId, status: { not: 'CLEARED' } } });` },
      { file: 'modules/new/a-named-state.ts', source: `${waits}await prisma.groundDependency.findMany({ where: { status: { in: ['WAITING', 'BLOCKING'] }, clearedAt: null } });` },
      { file: 'modules/new/both-states.ts', source: `${waits}const open = d.status === DependencyStatus.BLOCKING || d.status === DependencyStatus.WAITING;` },
      { file: 'modules/new/through-the-owner.ts', source: `${waits}const open = waits.filter(aWaitIsStillWaitedFor); await prisma.groundDependency.count({ where: theOpenWaits({ groundId }) });` },
      { file: THE_OWNER, source: `${waits}d.status !== 'CLEARED' && !d.clearedAt` },
    ])).toEqual({ 'modules/new/a-status.ts': 2, 'modules/new/a-query.ts': 1, 'modules/new/a-named-state.ts': 1, 'modules/new/both-states.ts': 1 });
  });

  it('a wait is open while nobody ended it and its item is not done; ended, it says how and when', () => {
    expect(aWaitIsStillWaitedFor({ status: 'BLOCKING', workItem: null })).toBe(true);
    expect(aWaitIsStillWaitedFor({ status: 'WAITING', clearedAt: new Date() })).toBe(false);
    expect(aWaitIsStillWaitedFor({ status: 'WAITING', workItem: { stage: 'Done' } })).toBe(false);
    expect(whenAWaitEnded({ status: 'CLEARED', clearedAt: '2027-01-08T10:00:00Z' })).toEqual({ on: new Date('2027-01-08T10:00:00Z'), how: 'it was cleared' });
    expect(whenAWaitEnded({ status: 'WAITING', updatedAt: '2027-01-09T10:00:00Z', workItem: { stage: 'Done' } })?.how).toBe('its item was said to be done');
    expect(whenAWaitEnded({ status: 'WAITING', workItem: { stage: 'Started' } })).toBeNull();
  });

  it('a wait closed on the day its item was said done ended with the item, never "cleared" (the 21 December demo run, F4.E4)', () => {
    /* Tunde's wait on the ministry, as recording 9 kept it: closed at 07:15:07 on 8 January, the moment his "done" put the spare parts at Done. */
    expect(whenAWaitEnded({ status: 'CLEARED', clearedAt: '2027-01-08T07:15:07.183Z', workItem: { stage: 'Done' } }))
      .toEqual({ on: new Date('2027-01-08T07:15:07.183Z'), how: 'its item was said to be done' });
  });

  it('the query asks for the reader\'s own narrowing, the open states, and an item that is not done or has no stage', () => {
    const w: any = theOpenWaits({ groundId: 'g1', AND: [{ onParticipantId: 'p1' }] });
    expect(w.groundId).toBe('g1');
    expect(w.status).toEqual({ in: ['WAITING', 'BLOCKING'] });
    expect(w.clearedAt).toBeNull();
    expect(w.AND).toEqual([{ onParticipantId: 'p1' }, { OR: [{ workItemId: null }, { workItem: { is: { stage: null } } }, { workItem: { is: { stage: { not: 'Done' } } } }] }]);
  });
});

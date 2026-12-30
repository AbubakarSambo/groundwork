/**
 * EVERY READER OF WHERE EACH THING STANDS GOES THROUGH THE OWNER (one-source audit, 20 December, R3).
 *
 * Where each target stands, the count each round read, and what each promise came to are read in one place,
 * board/where-each-thing-stands-now.ts (`theTargetsNow`, `theCountsEachRoundRead`, `thePromisesNow`). Before R3 the morning, the weekly
 * report and letter, Ask, the engagement emails, My work, the register, the You board, the reviews and the to-dos each read the tables
 * themselves: Ask and the report quoted a count stored on the target where the board counts it from the deals, and some pages counted a
 * dropped promise as settled while others left it out.
 *
 * This fails when a module outside the owner reads the target, snapshot or promise tables, or reads targets or promises through a check-in
 * (`objectives: { select ... }`, `commitments: { ... }`). The reads left on 20 December are listed by file and count, each with why. The list
 * may only shrink: lower a count when a read moves to the owner; a new reader, or one more read in a listed file, fails until it goes through
 * the owner.
 */
import * as fs from 'fs';
import * as path from 'path';
import { thePromisesNow, theTargetsNow, EVERY_STATE_A_PROMISE_IS_IN } from './where-each-thing-stands-now';
import * as countedNow from './an-aim-is-counted-now';

const ROOT = path.join(__dirname, '..', '..');
const THE_OWNER = 'modules/board/where-each-thing-stands-now.ts';
/* Test beds and harnesses stand in for the database in specs; they are not product modules. */
const NOT_A_MODULE = /(-bed|harness)\.ts$|\/(__fixtures__|eval-bench)\//;

const A_READ_OF_WHERE_THINGS_STAND = new RegExp([
  String.raw`\b(?:groundObjective|groundObjectiveSnapshot|groundCommitment)\??\.(?:findMany|findFirst|findFirstOrThrow|findUnique|findUniqueOrThrow|count|aggregate|groupBy)\b`,
  String.raw`\b(?:objectives|objectiveSnapshots|commitments):\s*(?:true\b|\{\s*(?:select|where|include|orderBy)\b)`,
].join('|'), 'g');

/** Each read of targets, snapshots or promises outside the owner, counted by file. */
export function theReadsOfWhereThingsStandOutsideTheOwner(files: { file: string; source: string }[]): Record<string, number> {
  const out: Record<string, number> = {};
  for (const { file, source } of files) {
    if (file === THE_OWNER || NOT_A_MODULE.test(file)) continue;
    const n = (source.match(A_READ_OF_WHERE_THINGS_STAND) ?? []).length;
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

/* The reads outside the owner on 20 December, after R3, and why each is left. Lower a count when a read moves; never raise one. */
const READS: Record<string, number> = {
  /* Writers of the record: they set, change, settle or snapshot targets and promises, and read the rows they write. */
  'modules/board/board.listener.ts': 5, // reads the counts it writes, the round's snapshot, and the open promises it marks with what was said since (fix round 27: the read of what people said beside a target is the account's now)
  'modules/grounds/a-goal-changed-by-its-lead.ts': 1, // the lead's change to a goal, read before it is written
  'modules/assistant/a-goal-changed-in-ask.ts': 1, // the same change made in Ask
  'modules/direction/direction.service.ts': 3, // the organisation's direction and the goals it links, set and changed
  'modules/documents/write-a-documents-numbers.ts': 1, // targets a document's numbers would write, checked against those on record
  'modules/prisma/prisma.service.ts': 1, // which check-in a target belongs to, for the write guard
  'modules/resolution/resolution.service.ts': 2, // which targets exist, by id, when a check-in is resolved
  /* The board itself, which counts each target with theAimsCountedNow as the owner does, and its own set-up and edits. */
  'modules/board/board.service.ts': 5,
  /* The owner's own counter: the team's aims, by name, to tell what a person's unnamed target counts. */
  'modules/board/an-aim-is-counted-now.ts': 1,
  /* The lead's rule for proof on a sale, read from what each target assumes, never a figure or a state. */
  'modules/board/a-sale-counts-only-with-proof.ts': 1,
  'modules/engagement/a-question-her-own-rule-answers.ts': 1,
  /* Names and targets as the lead set them, given to a writer as what the check-in aims at; no count and no promise state. */
  'modules/conversation/what-the-record-holds.ts': 1,
  'modules/grounds/the-leads-words-about-someone.ts': 1,
  'modules/documents/documents.service.ts': 1,
  'modules/participants/participants.service.ts': 1,
  'modules/assistant/assistant.service.ts': 1, // the goals a goal change in Ask is read against
  'modules/reports/reports.service.ts': 2, // the cascade's target names, and the names and owners a report is checked against
  /*
   * The check-in's own conversation and its set-up, where they write: a promise or a target is matched against those on record before it is
   * written or changed, and a promise is settled by what was said or proved. Everything they serve, to a person or to the model that talks to
   * one, reads the owner.
   */
  'modules/conversation/conversation.service.ts': 10, // promises matched before writing (2), settled by proof (3), targets matched or changed before writing (5); settled by words reads the owner (retest 14)
  'modules/grounds/grounds.service.ts': 4, // a target's place in the order, targets and actions matched before a paste is written, and the one promise a person moves
};

describe('every reader of where each thing stands goes through where-each-thing-stands-now.ts', () => {
  it('reads no target, snapshot or promise outside the owner beyond the reads listed', () => {
    expect(theReadsOfWhereThingsStandOutsideTheOwner(everyModule(path.join(ROOT, 'modules')))).toEqual(READS);
  });

  it('catches a reader that reads the tables itself, and passes one that asks the owner', () => {
    expect(theReadsOfWhereThingsStandOutsideTheOwner([
      { file: 'modules/new/a-count.ts', source: "const n = await prisma.groundCommitment.count({ where: { groundId, status: 'DONE' } });" },
      { file: 'modules/new/a-target.ts', source: "await prisma.groundObjective?.findMany?.({ where: { groundId } }); await prisma.groundObjectiveSnapshot.findMany({ where: { groundId } });" },
      { file: 'modules/new/a-page.ts', source: "await prisma.ground.findUnique({ where: { id }, select: { objectives: { select: { count: true } }, commitments: { where: { status: 'UNKNOWN' } } } });" },
      { file: 'modules/new/through-the-owner.ts', source: "const open = await thePromisesNow(prisma, { groundId, status: 'UNKNOWN' }); const t = await theTargetsNow(prisma, { groundId });" },
      { file: THE_OWNER, source: 'prisma?.groundCommitment?.findMany?.({});' },
    ])).toEqual({ 'modules/new/a-count.ts': 1, 'modules/new/a-target.ts': 2, 'modules/new/a-page.ts': 2 });
  });

  it('a dropped promise is read only where a reader asks for it by name', async () => {
    const asked: any[] = [];
    const prisma = { groundCommitment: { findMany: async (a: any) => { asked.push(a.where.status); return []; } } };
    await thePromisesNow(prisma, { groundId: 'g' });
    await thePromisesNow(prisma, { groundId: 'g', status: 'DONE' });
    await thePromisesNow(prisma, { groundId: 'g', status: { in: EVERY_STATE_A_PROMISE_IS_IN } });
    expect(asked).toEqual([{ in: ['UNKNOWN', 'DONE', 'NOT_DONE'] }, 'DONE', { in: ['UNKNOWN', 'DONE', 'NOT_DONE', 'DROPPED'] }]);
  });

  it('a target the deals count is read at the count the board shows, with what was said kept beside it', async () => {
    const spy = jest.spyOn(countedNow, 'theAimsCountedNow').mockResolvedValue(new Map([['o1', { count: 7, counts: 'units' } as any]]));
    const prisma = {
      groundObjective: { findMany: async () => [{ id: 'o1', groundId: 'g', name: 'Sell 10 freezers', target: 10, count: 3, ownerParticipantId: 'p1' }] },
      ground: { findUnique: async () => ({ id: 'g', organizationId: 'o', kindOfWork: 'sales pipeline', workStages: null }) },
    };
    const [aim] = await theTargetsNow<any>(prisma, { groundId: 'g', ownerParticipantId: 'p1' }, { select: { id: true, name: true, target: true, count: true } });
    expect(aim).toMatchObject({ count: 7, countSaid: 3, target: 10 });
    expect(`${aim.count} of ${aim.target}.`).toBe('7 of 10.');
    spy.mockClear();
    const [named] = await theTargetsNow<any>(prisma, { groundId: 'g' }, { select: { name: true } });
    expect(named.count).toBe(3);
    expect(spy).not.toHaveBeenCalled();
    spy.mockRestore();
  });
});

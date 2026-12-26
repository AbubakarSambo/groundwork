/**
 * EVERY READER OF THE ROUND AND WHO HAS ANSWERED GOES THROUGH THE OWNER (one-source audit, 20 December, R4).
 *
 * Which session the team is on, who was asked in it, who has answered, who said no and whom the clock closed on are worked out in one place,
 * grounds/this-sessions-count.ts (`theSessionAndItsCount`, read from the database by `theRoundOn`). Several readers counted the rows
 * themselves: the morning's "what the team agrees on" counted a quiet close as an answer, the Context page's "what has changed" read the
 * highest session anybody finished in their own numbering, My work read its own rows to tell whether any check-in had been due, the anchor
 * board's nudge looked for the open round in the person's own numbering, and the "gone quiet" email took the newest session in each
 * person's own numbering. They read the owner now.
 *
 * This fails when a module outside the owner counts or aggregates check-ins, or takes the highest session number from rows. The ones left on
 * 20 December are listed by file and count, each with why. The list may only shrink: lower a count when a read moves to the owner; a new
 * reader, or one more in a listed file, fails until it goes through the owner.
 */
import * as fs from 'fs';
import * as path from 'path';
import { theRoundOn, whoGaveAnAccount, whoHasGivenAnAccount, theLatestRoundWithAnAccount } from './this-sessions-count';

const ROOT = path.join(__dirname, '..', '..');
/* The owner, and the pieces it is built from: the served count, the board's session clock and the team's numbering. */
const THE_OWNER = new Set([
  'modules/grounds/this-sessions-count.ts',
  'modules/reports/how-many-have-answered.ts',
  'modules/board/one-count-for-the-sessions.ts',
  'modules/board/which-round-is-open.ts',
]);
/* Test beds and harnesses stand in for the database in specs; they are not product modules. */
const NOT_A_MODULE = /(-bed|harness)\.ts$|\/__fixtures__\//;

const A_COUNT_OF_THE_ROUND = new RegExp([
  String.raw`\bcheckIns?\??\.(?:count|aggregate|groupBy)\b`,
  String.raw`_max:\s*\{\s*sessionNumber`,
  String.raw`Math\.max\([^;\n]*\.map\([^;\n]*\bsessionNumber\b`,
  String.raw`\.reduce\([^;\n]*Math\.max\([^;\n]*\bsessionNumber\b`,
].join('|'), 'g');

/** Each count of check-ins, or highest session taken from rows, outside the owner, counted by file. */
export function theCountsOfTheRoundOutsideTheOwner(files: { file: string; source: string }[]): Record<string, number> {
  const out: Record<string, number> = {};
  for (const { file, source } of files) {
    if (THE_OWNER.has(file) || NOT_A_MODULE.test(file)) continue;
    const n = (source.match(A_COUNT_OF_THE_ROUND) ?? []).length;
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

/* The counts outside the owner on 20 December, after R4, and why each is left. Lower a count when one moves; never raise one. */
const COUNTS: Record<string, number> = {
  /* Whether anybody has answered at all: a yes or no that opens or shuts a step, never a number or a name a person reads. */
  'modules/participants/participants.service.ts': 1, // whether this person has ever answered, for the invitation's wording
  'modules/conversation/their-role-in-the-first-check-in.ts': 1, // whether this is the person's first check-in anywhere, to ask their role once
  'modules/conversation/conversation.service.ts': 2, // whether another person has answered (the cross-reference gate), and their own last check-in's facts by their own rows
  /* Writers: they number, move or close rows, and read the numbers they write. */
  'modules/grounds/round-completion.ts': 2, // closing a round, by the database's count where nobody joined late (the team's numbering otherwise)
  'modules/grounds/check-in-yourself.ts': 4, // the number the lead's own extra check-in is written with
  'modules/entry/the-open-link.service.ts': 1, // renumbering a person's rows when two of their entries are joined
  'modules/grounds/grounds.service.ts': 6, // the lead's own answer before invitations go (1), the start date fixed once anybody answered (1), set-up already done (2), the session a baseline line is written at (2)
  /* The board's own reads, already in the team's numbering (inTheTeamsNumbering) or over the board's own served items. */
  'modules/board/board.service.ts': 3, // the board's change fingerprint (2) and the newest session of rows already in the team's numbering
  'modules/board/reads.ts': 2, // the newest session of the rows the board hands in, already the team's
  'modules/board/each-kind-gets-its-own-board.ts': 1, // the newest session among the board's own served items
  'modules/grounds/missed-check-ins.ts': 1, // one person's own misses, counted back over their own rows
  'modules/grounds/what-needs-you.ts': 1, // the open session of rows the list hands in
  'modules/whatsapp/the-anchor-weekly-insight.ts': 1, // a fallback where the person has no rows of their own
  'modules/reports/what-today-reads-from-the-record.ts': 1, // the round before, by completion times, for "since the last round"
  /* Change detectors and internal records nobody reads as a number: a fingerprint, the learning and outcome records, platform statistics. */
  'modules/intelligence/intelligence.service.ts': 3,
  'modules/learning/learning.service.ts': 2,
  'modules/prompts/prompts.service.ts': 8,
  'modules/ops/the-companies-that-signed-up.ts': 1,
  'modules/whatsapp/whatsapp.service.ts': 1, // who has two check-ins anywhere, for the platform's own WhatsApp choice
};

describe('every reader of the round goes through this-sessions-count.ts', () => {
  it('counts no check-ins and takes no highest session outside the owner beyond those listed', () => {
    expect(theCountsOfTheRoundOutsideTheOwner(everyModule(path.join(ROOT, 'modules')))).toEqual(COUNTS);
  });

  it('catches a reader that counts the rows itself, and passes one that asks the owner', () => {
    expect(theCountsOfTheRoundOutsideTheOwner([
      { file: 'modules/new/a-count.ts', source: "const n = await prisma.checkIn.count({ where: { groundId, status: 'COMPLETED' } });" },
      { file: 'modules/new/a-latest.ts', source: "await prisma.checkIn?.aggregate?.({ where: { groundId }, _max: { sessionNumber: true } });" },
      { file: 'modules/new/a-max.ts', source: 'const latest = Math.max(...rows.map((r) => r.sessionNumber));' },
      { file: 'modules/new/through-the-owner.ts', source: 'const round = await theRoundOn(prisma, groundId); const n = theLatestRoundWithAnAccount(round);' },
      { file: 'modules/grounds/this-sessions-count.ts', source: 'prisma.checkIn.count({});' },
    ])).toEqual({ 'modules/new/a-count.ts': 1, 'modules/new/a-latest.ts': 2, 'modules/new/a-max.ts': 1 });
  });

  it('reads a late joiner in the team\'s numbering, and a set-up, a decline or a quiet close as no account', async () => {
    const at = (d: number) => new Date(Date.UTC(2026, 10, d));
    const prisma = {
      ground: { findUnique: async () => ({
        organizationId: 'o', scenario: null, cadence: 'WEEKLY',
        participants: [{ id: 'lead', userId: 'u0', partyType: 'INITIATOR' }, { id: 'a', userId: 'ua', partyType: 'PARTICIPANT' }, { id: 'late', userId: 'ul', partyType: 'PARTICIPANT' }],
        checkIns: [
          { id: 's', participantId: 'lead', sessionNumber: 1, status: 'COMPLETED', isSetup: true, createdAt: at(1), completedAt: at(1), turns: [{ id: 't' }] },
          { id: 'a1', participantId: 'a', sessionNumber: 1, status: 'COMPLETED', createdAt: at(2), availableFrom: at(2), completedAt: at(3), turns: [{ id: 't' }] },
          { id: 'a2', participantId: 'a', sessionNumber: 2, status: 'DECLINED', createdAt: at(3), availableFrom: at(9), completedAt: at(9), turns: [] },
          { id: 'l1', participantId: 'late', sessionNumber: 1, status: 'COMPLETED', createdAt: at(10), availableFrom: at(10), completedAt: at(10), turns: [{ id: 't' }] },
        ],
      }) },
    };
    const round = (await theRoundOn(prisma, 'g', { now: at(11) }))!;
    expect(round.rows.find((r: any) => r.id === 'l1').sessionNumber).toBe(2);
    expect(whoGaveAnAccount(round.bySession[1])).toEqual(['a']);
    expect(whoGaveAnAccount(round.bySession[2])).toEqual(['late']);
    expect([...whoHasGivenAnAccount(round)].sort()).toEqual(['a', 'late']);
    expect(theLatestRoundWithAnAccount(round)).toBe(2);
  });
});

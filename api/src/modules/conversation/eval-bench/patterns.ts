/**
 * THE PATTERNS ALONE: saved chats from four of the 24 scenarios, read by the product's own PatternsService, with no chat played again.
 *
 *   npm run eval:patterns -- --name as-it-is
 *   npm run eval:patterns -- --name no-commonest --without-commonest
 *   npm run eval:patterns -- --name a-period-each --a-period-each
 *   npm run eval:patterns -- --name as-it-is --dry      calls no model: one stand-in pattern in every read, to try the run itself
 *   npm run eval:patterns -- <file.json…>               puts stored runs side by side
 *
 * GEMINI_MODEL names the model and GEMINI_THINKING_LEVEL its level, as in the product. Nothing here decides a pattern: the five reads, every
 * filter, the confirming question, the vote and the five more reads are analyzeCheckIn's own. Only the database is stood in for, in memory.
 *
 * pattern-chats.json holds the same four scenarios played twice, by gemini-2.5 (run 53063518348) and by gemini-3.8-flash (run 53165426289).
 * Everybody in it is invented. A scenario run saves the record's lines for the lead and for one other person only, so 18 of the 54 check-ins
 * are read from the chat alone.
 */
import * as fs from 'fs';
import * as path from 'path';
import { ConfigService } from '@nestjs/config';
import { AnthropicService } from '../anthropic.service';
import { PatternsService } from '../../patterns/patterns.service';
import { MARKS, type AMark } from './pattern-marks';

interface ASession { n: number; turns: ['G' | 'P', string][]; record: [string, string][] }
interface AChat { chats: string; scenario: string; cadence: string; timelineDays: number; people: { key: string; isLead: boolean; sessions: ASession[] }[] }
export interface AFinding { where: string; code: string; session: number; says: string; mark?: AMark }
export interface ARun {
  name: string; model: string; level: string; minutes: number; checkIns: number; notRead: string[];
  reads: number; emptyReads: number; signals: number; confirmed: { yes: number; no: number }; dropped: Record<string, number>; found: AFinding[];
}

const COMMONEST: { prompt: [string, string]; schema: [string, string] } = {
  prompt: ['That is a normal period and the commonest outcome.', 'That is a normal period.'],
  schema: ['Empty is a normal period and the commonest answer.', 'Empty is a normal period.'],
};
const swapped = (text: string, [from, to]: [string, string]) => {
  if (!text.includes(from)) throw new Error(`The words this run leaves out are no longer there: "${from}"`);
  return text.replace(from, to);
};

const A_DAY = 86_400_000;
const DAYS_IN_A_ROUND: Record<string, number> = { DAILY: 7, WEEKLY: 7, FORTNIGHTLY: 14, MONTHLY: 31 };

/** One person's check-ins as the service reads them, and the patterns kept about them, in memory. */
function theirDatabase(chat: AChat, person: AChat['people'][number], aPeriodEach: boolean) {
  const start = new Date('2026-10-05T08:00:00Z');
  const ground = { id: 'g', organizationId: 'o', cadence: chat.cadence, startsAt: start, createdAt: start, timelineDays: chat.timelineDays };
  const checkIns = person.sessions.map((s) => {
    /* The scenario run plays every session on one day, so they all fall in one period unless they are spread out here. */
    const day = new Date(+start + (aPeriodEach ? (s.n - 1) * (DAYS_IN_A_ROUND[chat.cadence] ?? 14) * A_DAY : (s.n - 1) * 60_000));
    const id = `s${s.n}`;
    const at = (i: number) => new Date(+day + i * 1000);
    const own = { id, groundId: 'g', participantId: 'p', sessionNumber: s.n, patternsAnalyzedAt: null as Date | null, specificityDimensions: null, sessionReport: null, availableFrom: day, startedAt: day, createdAt: day, completedAt: day, ground };
    return { ...own,
      turns: s.turns.map(([who, content], i) => ({ role: who === 'G' ? 'AI' : 'PERSON', content, createdAt: at(i) })),
      recordEntries: s.record.map(([type, text], i) => ({ type, text, createdAt: at(i), checkIn: own })) };
  });
  const rows: any[] = [];
  const theOne = (where: any) => rows.find((r) => r.id === where.id || r.code === where.participantId_code?.code) ?? null;
  const prisma: any = {
    checkIn: {
      findUnique: async ({ where }: any) => checkIns.find((c) => c.id === where.id) ?? null,
      findMany: async () => checkIns.filter((c) => c.patternsAnalyzedAt || c === checkIns.find((x) => !x.patternsAnalyzedAt)),
      update: async ({ where, data }: any) => Object.assign(checkIns.find((c) => c.id === where.id)!, data),
    },
    conversationTurn: { findMany: async ({ where }: any) => checkIns.find((c) => c.id === where.checkInId)!.turns },
    recordEntry: { findMany: async ({ where, orderBy, take }: any) => {
      const lines = checkIns
        .filter((c) => (where.checkInId ? c.id === where.checkInId : c.sessionNumber < where.checkIn.sessionNumber.lt))
        .flatMap((c) => c.recordEntries).filter((l) => !where.type || l.type === where.type);
      return (orderBy?.createdAt === 'desc' ? [...lines].reverse() : lines).slice(0, take);
    } },
    patternDetection: {
      findMany: async ({ where }: any) => rows.filter((r) => (!where.status || r.status === where.status)
        && (!where.lastPeriodNumber || (r.lastPeriodNumber >= where.lastPeriodNumber.gte && r.lastPeriodNumber <= where.lastPeriodNumber.lte))),
      findUnique: async ({ where }: any) => theOne(where),
      create: async ({ data }: any) => { const row = { id: `d${rows.length}`, ...data }; rows.push(row); return row; },
      update: async ({ where, data }: any) => Object.assign(theOne(where), data),
    },
    groundParticipant: { findUnique: async () => ({ id: 'p', email: null, userId: null, roleAsDescribed: null, ground }) },
    workMention: { findMany: async () => [] },
    detectorResult: { upsert: async () => null },
  };
  return { prisma, checkIns, rows };
}

/** Why the service let something go, in the words it logs. */
const WHY: [string, RegExp][] = [
  ['rests on a record nobody holds', /rests on a record this person's record does not hold/],
  ['borrowed from an earlier pattern', /its evidence is/],
  ['the cause was outside their control', /outside this person's control/],
  ['no goal it was delivered against', /M1 dropped/],
  ['nothing anybody could check', /nothing anybody could check/],
  ['let go after five more reads', /does not count for period/],
];

async function aRun(name: string, how: { withoutCommonest: boolean; aPeriodEach: boolean; dry: boolean }): Promise<ARun> {
  const chats: AChat[] = JSON.parse(fs.readFileSync(path.join(__dirname, 'pattern-chats.json'), 'utf8'));
  const people = new Set(chats.flatMap((c) => c.people.map((p) => `${c.chats}, ${c.scenario}, ${p.key}`)));
  const lost = Object.keys(MARKS).filter((k) => !people.has(k.slice(0, k.lastIndexOf(', '))));
  if (lost.length) throw new Error(`These marks are about nobody in the saved chats: ${lost.join('; ')}`);
  const started = Date.now();
  const run: ARun = { name, model: process.env.GEMINI_MODEL || 'gemini-2.5-pro', level: process.env.GEMINI_THINKING_LEVEL || 'the usual', minutes: 0, checkIns: 0, notRead: [], reads: 0, emptyReads: 0, signals: 0, confirmed: { yes: 0, no: 0 }, dropped: {}, found: [] };
  /* A service of its own for each scenario: each lets three background reads in at once, as the product does, and the scenarios run side by side. */
  await Promise.all(chats.map(async (chat) => {
    const model = how.dry ? null : new AnthropicService(new ConfigService({ gemini: { projectId: process.env.GEMINI_PROJECT_ID, model: run.model } }));
    const tapped: any = {
      extract: async (system: string, history: any, tool: any, options: any) => {
        const words = how.withoutCommonest ? swapped(system, COMMONEST.prompt) : system;
        const shape = how.withoutCommonest ? { ...tool, description: swapped(tool.description, COMMONEST.schema) } : tool;
        const read: any = model ? await model.extract(words, history, shape, options) : { detections: [{ code: 'K5', observation: 'A stand-in for the model.' }] };
        run.reads++;
        run.signals += read?.detections?.length ?? 0;
        if (!read?.detections?.length) run.emptyReads++;
        return read;
      },
      respond: async (system: string, history: any, options: any) => {
        const said = model ? await model.respond(system, history, options) : 'YES';
        run.confirmed[said.trim().toUpperCase().startsWith('YES') ? 'yes' : 'no']++;
        return said;
      },
    };
    await Promise.all(chat.people.map(async (person) => {
      const { prisma, checkIns, rows } = theirDatabase(chat, person, how.aPeriodEach);
      const patterns = new PatternsService(prisma, tapped);
      const heard = (line: string) => { for (const [why, words] of WHY) if (words.test(line)) run.dropped[why] = (run.dropped[why] ?? 0) + 1; };
      (patterns as any).logger = { log: heard, debug: () => undefined, warn: (l: string) => console.warn(l), error: (l: string) => console.error(l) };
      for (const c of checkIns) {
        const had = rows.length;
        const where = `${chat.chats}, ${chat.scenario}, ${person.key}`;
        run.checkIns++;
        try { await patterns.analyzeCheckIn(c.id); } catch (err: any) { console.error(`${where}, check-in ${c.sessionNumber}: ${err?.message ?? err}`); }
        if (!c.patternsAnalyzedAt) run.notRead.push(`${where}, check-in ${c.sessionNumber}`);
        for (const r of rows.slice(had)) run.found.push({ where, code: r.code, session: c.sessionNumber, says: r.observationText, mark: MARKS[`${where}, ${r.code}`] });
      }
    }));
  }));
  run.minutes = Math.round((Date.now() - started) / 6000) / 10;
  return run;
}

const SETS = ['2.5 chats', '3.8 chats'];
const marked = (r: ARun, set: string, verdict: AMark['verdict']) => r.found.filter((f) => f.where.startsWith(set) && f.mark?.verdict === verdict).length;

/** Runs side by side: how many were found, and how many of them the marks say are right. */
export function sideBySide(runs: ARun[]): string {
  const of = (set: string, verdict: AMark['verdict']) => Object.entries(MARKS).filter(([k, m]) => k.startsWith(set) && m.verdict === verdict).length;
  const rows: [string, (r: ARun) => string | number][] = [
    ['Model and thinking', (r) => `${r.model}, ${r.level}`],
    ['Minutes', (r) => r.minutes],
    ['Check-ins that could not be read', (r) => `${r.notRead.length} of ${r.checkIns}`],
    ['Reads that found nothing', (r) => `${r.emptyReads} of ${r.reads}`],
    ['Signals in all the reads', (r) => r.signals],
    ['Confirming questions answered yes, and no', (r) => `${r.confirmed.yes}, ${r.confirmed.no}`],
    ['Let go by our own checks', (r) => Object.entries(r.dropped).map(([why, n]) => `${n} ${why}`).join('; ') || 'none'],
    ...SETS.flatMap((set): [string, (r: ARun) => string | number][] => [
      [`**${set}**: patterns kept`, (r) => r.found.filter((f) => f.where.startsWith(set)).length],
      [`${set}: right ones found`, (r) => `${marked(r, set, 'right')} of ${of(set, 'right')}`],
      [`${set}: the same thing a second time`, (r) => marked(r, set, 'twice')],
      [`${set}: known wrong ones`, (r) => `${marked(r, set, 'wrong')} of ${of(set, 'wrong')}`],
      [`${set}: not marked yet, to be read`, (r) => r.found.filter((f) => f.where.startsWith(set) && !f.mark).length],
    ]),
  ];
  return ['# The patterns alone', '', `| | ${runs.map((r) => r.name).join(' | ')} |`, `| --- |${' --- |'.repeat(runs.length)}`,
    ...rows.map(([what, of]) => `| ${what} | ${runs.map(of).join(' | ')} |`)].join('\n');
}

const everyFinding = (r: ARun) => [`\n## What ${r.name} found`, '',
  ...r.found.sort((a, b) => a.where.localeCompare(b.where)).map((f) => `- ${f.mark ? `**${f.mark.verdict}**` : 'not marked'}: ${f.where}, check-in ${f.session}, ${f.code}. ${f.says}`),
  ...r.notRead.map((w) => `- COULD NOT BE READ: ${w}`)].join('\n');

async function main() {
  const args = process.argv.slice(2);
  const files = args.filter((a) => a.endsWith('.json'));
  if (files.length) { console.log(sideBySide(files.map((f) => JSON.parse(fs.readFileSync(f, 'utf8'))))); return; }
  const name = args[args.indexOf('--name') + 1];
  if (!args.includes('--name') || !name) throw new Error('Name the run: --name as-it-is');
  const run = await aRun(name, { withoutCommonest: args.includes('--without-commonest'), aPeriodEach: args.includes('--a-period-each'), dry: args.includes('--dry') });
  const out = path.join(__dirname, 'runs');
  fs.mkdirSync(out, { recursive: true });
  if (!args.includes('--dry')) fs.writeFileSync(path.join(out, `patterns-${name}.json`), JSON.stringify(run, null, 1));
  console.log(sideBySide([run]) + '\n' + everyFinding(run));
  /* A run that read only some of them is not a result. */
  if (run.notRead.length) process.exitCode = 1;
}

if (require.main === module) main().catch((err) => { console.error(err?.message ?? err); process.exit(1); });

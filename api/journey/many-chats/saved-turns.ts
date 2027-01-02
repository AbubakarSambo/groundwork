/**
 * THE SAME SAVED MOMENTS, PUT TO TWO OR MORE VERSIONS OF THE ONE CALL'S INSTRUCTIONS. A whole run takes an hour and every chat in it goes its own
 * way, so it cannot say what a change of words did. Here each version is given the same chat, the same record and the same list, at each of the
 * ninety moments in saved-turns.json, and nothing is played on from its answer.
 *
 *   npx ts-node -T journey/many-chats/saved-turns.ts
 *   AGAINST=f9913d8d6,dc7a32839,d234c97bf     the commits whose instructions it is held against, oldest first (these when it is not said)
 *   TIMES=3                          how many times each moment is put to each version
 *   DRY=1                            calls no model: one stand-in answer everywhere, to try the run itself
 *
 * It measures how often the call thinks, how long it takes, which question it chose, and whether it asked again, ended early or did not end. It
 * passes or fails nothing. The chats are eight of the one call's own, between invented people, from the run of 2 January 2027. What each question
 * asked, and what each person could not say, is marked by hand; what is still open is left for the call to find, as it writes that again each time.
 * Only what stands in the-lean-conversation.ts and one-call-hears-the-check-in.ts differs between the versions: the rest of the prompt is today's.
 */
import { NestFactory } from '@nestjs/core';
import { SchedulerRegistry } from '@nestjs/schedule';
import { AsyncLocalStorage } from 'async_hooks';
import { execFileSync } from 'child_process';
import * as fs from 'fs';
import * as path from 'path';
import { AppModule } from '../../src/app.module';
import { PrismaService } from '../../src/modules/prisma/prisma.service';
import { AnthropicService } from '../../src/modules/conversation/anthropic.service';
import { ConversationService } from '../../src/modules/conversation/conversation.service';
import { theConversationSoFar } from '../../src/modules/conversation/the-conversation-so-far';
import { inBatches } from '../../src/modules/conversation/eval-bench/results';
import { nothingYet } from '../../src/modules/conversation/what-we-have-so-far';
import * as today from '../../src/modules/conversation/one-call-hears-the-check-in';
import { THE_LEAN_CORE } from '../../src/modules/conversation/the-lean-conversation';
import { setUp } from './run';
import { SHEETS, SHEETS_WITH_A_RECORD } from './sheets';

interface ATurn { theySaid: string; about: string[]; theyCannotSay?: string; weSaid?: string; weAsked?: string; theyAreDone?: boolean }
interface ASavedChat { sheet: string; items: Record<string, string>; opening: string; turns: ATurn[] }
interface AMoment { sheet: string; n: number; theySaid: string; theyAreDone: boolean; system: string; history: any[]; soFar: any; mayAskAgain: boolean }
interface ACall { ms: number; thought: number; wrote: number }
export interface AnAnswer { version: string; sheet: string; n: number; theySaid: string; theyAreDone: boolean; calls: ACall[]; asks: string; askedAgain: boolean; ends: boolean; reply: string | null }

const OUT = process.env.OUT ?? 'journey/many-chats/out';
const TIMES = Number(process.env.TIMES ?? 3);
const AT_ONCE = Number(process.env.AT_ONCE ?? 16);
const AGAINST = (process.env.AGAINST ?? 'f9913d8d6,dc7a32839,d234c97bf').split(',').filter(Boolean);
const HERE = path.resolve(__dirname, '../../src/modules/conversation');

/** The two files as they were at a commit, put beside today's so that what they import is found, and taken away again. */
function asItWasAt(commit: string): { name: string; core: string; theOneTurn: typeof today.theOneTurn } {
  const load = (file: string) => {
    const as = path.join(HERE, `${file}.as-it-was-at-${commit}.ts`);
    fs.writeFileSync(as, execFileSync('git', ['show', `${commit}:api/src/modules/conversation/${file}.ts`]));
    try { return require(as); } finally { fs.unlinkSync(as); }
  };
  return { name: commit, core: load('the-lean-conversation').THE_LEAN_CORE, theOneTurn: load('one-call-hears-the-check-in').theOneTurn };
}

/** Each moment of one chat, with the prompt the product itself makes for it. */
async function theMomentsOf(chat: ASavedChat, at: number, prisma: any, service: any): Promise<AMoment[]> {
  const sheet = [...SHEETS, ...SHEETS_WITH_A_RECORD].find((s) => s.key === chat.sheet);
  if (!sheet) throw new Error(`There is no sheet called ${chat.sheet}.`);
  const { ground, participant } = await setUp(prisma, sheet, 0, `+23481${String(7_000_000 + at).padStart(8, '0')}`);
  const now = Date.now();
  const sessionNumber = sheet.onRecord?.said ? 2 : 1;
  const { id } = await prisma.checkIn.create({ data: { groundId: ground.id, participantId: participant.id, sessionNumber, status: 'IN_PROGRESS', availableFrom: new Date(now - 3_600_000), startedAt: new Date(now - 1_800_000), sessionReadyNotifiedAt: new Date(now), openedAnnouncedAt: new Date(now) } });
  const keep = (role: 'AI' | 'PERSON', content: string, n: number) => prisma.conversationTurn.create({ data: { checkInId: id, role, content, createdAt: new Date(now - 1_800_000 + n * 20_000) } });
  await keep('AI', chat.opening, 0);
  const soFar: any = { ...nothingYet(), items: [], put: [] };
  const moments: AMoment[] = [];
  for (const [n, t] of chat.turns.entries()) {
    await prisma.checkIn.update({ where: { id }, data: { whatWeHave: soFar } });
    const checkIn = await prisma.checkIn.findUnique({ where: { id }, include: { participant: { include: { user: { select: { firstName: true, lastName: true } } } } } });
    const turns = await prisma.conversationTurn.findMany({ where: { checkInId: id }, orderBy: { createdAt: 'asc' } });
    const composed = await service.composeSystemPrompt(checkIn, t.theySaid, { stampLater: [] });
    const about = await service.whatIsAboutThisMessage(checkIn, t.theySaid);
    moments.push({
      sheet: chat.sheet, n: n + 1, theySaid: t.theySaid, theyAreDone: !!t.theyAreDone, system: service.whatTheOneCallReads(composed, about),
      history: theConversationSoFar([...turns, { role: 'PERSON', content: t.theySaid }] as any), soFar: structuredClone(soFar), mayAskAgain: !!about.aboutTheirDeadline,
    });
    for (const item of t.about) {
      let one = soFar.items.find((i: any) => i.id === item);
      if (!one) soFar.items.push(one = { id: item, item: chat.items[item], notKnown: [], stillOpen: [] });
      if (t.theyCannotSay) one.notKnown.push(t.theyCannotSay);
      else soFar.claims.push({ id: `${item}-${n + 1}`, item, kind: 'FACT', said: t.theySaid, number: null, date: null, owner: null, session: sessionNumber });
    }
    soFar.answers = n + 1;
    await keep('PERSON', t.theySaid, 2 * n + 1);
    if (t.weSaid) {
      await keep('AI', t.weSaid, 2 * n + 2);
      const [item, asks] = (t.weAsked ?? '').split(' ');
      for (const a of asks.split(',')) soFar.put.push({ item: item === '-' ? '' : item, asks: a });
    }
  }
  return moments;
}

const at = (sorted: number[], share: number) => sorted[Math.min(sorted.length - 1, Math.floor(share * sorted.length))] ?? 0;
const seconds = (ms: number) => `${(ms / 1000).toFixed(1)} s`;
const share = (n: number, of: number) => `${n} of ${of} (${of ? Math.round((100 * n) / of) : 0}%)`;

export function theComparison(versions: { name: string; letters: number }[], answers: AnAnswer[]): string {
  const row = (what: string, of: (a: AnAnswer[], v: { letters: number }) => string) => `| ${what} | ${versions.map((v) => of(answers.filter((a) => a.version === v.name), v)).join(' | ')} |`;
  const calls = (a: AnAnswer[]) => a.flatMap((x) => x.calls);
  const inAll = (a: AnAnswer[]) => a.map((x) => x.calls.reduce((n, c) => n + c.ms, 0)).sort((x, y) => x - y);
  const going = (a: AnAnswer[]) => a.filter((x) => !x.theyAreDone && x.reply !== null);
  const done = (a: AnAnswer[]) => a.filter((x) => x.theyAreDone && x.reply !== null);
  const moments = [...new Map(answers.map((a) => [`${a.sheet} ${a.n}`, a])).values()].sort((a, b) => a.sheet.localeCompare(b.sheet) || a.n - b.n);
  return [
    '## The same saved moments, put to each version of the instructions', '',
    `| | ${versions.map((v) => v.name).join(' | ')} |`, `| --- | ${versions.map(() => '---').join(' | ')} |`,
    row('Letters in the instructions', (_, v) => String(v.letters)),
    row('Answers', (a) => String(a.length)),
    row('Gave no message', (a) => String(a.filter((x) => x.reply === null).length)),
    row('Calls that thought', (a) => share(calls(a).filter((c) => c.thought > 0).length, calls(a).length)),
    row('Thinking tokens in each call, on average', (a) => String(Math.round(calls(a).reduce((n, c) => n + c.thought, 0) / (calls(a).length || 1)))),
    row('Written tokens in each call, on average', (a) => String(Math.round(calls(a).reduce((n, c) => n + c.wrote, 0) / (calls(a).length || 1)))),
    row('Half the answers came within', (a) => seconds(at(inAll(a), 0.5))),
    row('95 in 100 came within', (a) => seconds(at(inAll(a), 0.95))),
    row('Asked for a second time', (a) => share(a.filter((x) => x.calls.length > 1).length, a.length)),
    row('Put a question again, by its own account', (a) => share(a.filter((x) => x.askedAgain).length, a.length)),
    row('Ended before they were done', (a) => share(going(a).filter((x) => x.ends).length, going(a).length)),
    row('Went on after they were done', (a) => share(done(a).filter((x) => !x.ends).length, done(a).length)),
    row('Asked "anything else?" before they were done', (a) => share(going(a).filter((x) => x.asks.includes('anything_else')).length, going(a).length)),
    '', 'The time is the model\'s own, without the time a call waited for its turn in this run.', '',
    '<details><summary>Every question chosen</summary>', '',
    ...moments.flatMap((m) => [
      `**${m.sheet}, message ${m.n}.** "${m.theySaid.replace(/\s+/g, ' ')}"`, '',
      ...versions.flatMap((v) => answers.filter((a) => a.version === v.name && a.sheet === m.sheet && a.n === m.n).map((a) => `- ${v.name}: ${a.reply?.replace(/\s+/g, ' ') ?? 'no message'} (${a.ends ? 'ends' : a.asks || 'asks nothing'}${a.askedAgain ? ', asked before' : ''})`)), '',
    ]), '</details>', '',
  ].join('\n');
}

async function main() {
  if (!/@(127\.0\.0\.1|localhost)[:/]/.test(process.env.DATABASE_URL ?? '')) throw new Error('This writes invented people, so it only runs on a database on this machine.');
  const versions = [...AGAINST.map(asItWasAt), { name: 'today', core: THE_LEAN_CORE, theOneTurn: today.theOneTurn }];
  const chats: ASavedChat[] = JSON.parse(fs.readFileSync(path.join(__dirname, 'saved-turns.json'), 'utf8'));
  const app = await NestFactory.createApplicationContext(AppModule, { logger: ['error', 'warn'] });
  for (const job of app.get(SchedulerRegistry).getCronJobs().values()) job.stop();
  const model: any = app.get(AnthropicService);
  if (process.env.DRY) {
    model.respond = async () => { throw new Error('A dry run calls no model.'); };
    model.extract = async (_s: string, _h: unknown, tool: any) => {
      if (tool?.name !== today.THE_ONE_TURN_SCHEMA.name) throw new Error('A dry run calls no model.');
      model.aCallTook(`extract(${tool.name})`, Date.now() - 5, undefined, { thoughtsTokenCount: 0, candidatesTokenCount: 50 });
      return { they_mean: '', items: [], now_known: [], not_answered: [], they_asked_you: false, corrected_you: false, pass_it_on: false, ends: 'no', next: { item: '', asks: ['anything_else'] }, reply: 'Is there anything else?' };
    };
  }
  const moments = (await inBatches(chats.map((c, i) => ({ c, i })), 8, ({ c, i }) => theMomentsOf(c, i, app.get(PrismaService), app.get(ConversationService)))).flat();
  for (const m of moments) if (!m.system.includes(THE_LEAN_CORE)) throw new Error(`The prompt for ${m.sheet}, message ${m.n}, does not hold the one call's instructions, so NEW_CONVERSATION_FOR is not set.`);
  console.log(`${moments.length} moments, ${versions.length} versions, ${TIMES} times each: ${moments.length * versions.length * TIMES} answers.`);

  /* What each call thought and wrote is said in one place in the product, for its log. It is read there, for the answer it belongs to. */
  const now = new AsyncLocalStorage<ACall[]>();
  const said = model.aCallTook.bind(model);
  model.aCallTook = (what: string, startedAt: number, letInAt: number = startedAt, used?: any) => {
    now.getStore()?.push({ ms: Date.now() - letInAt, thought: used?.thoughtsTokenCount ?? 0, wrote: used?.candidatesTokenCount ?? 0 });
    return said(what, startedAt, letInAt, used);
  };
  /* The versions take turns, so that a slow minute is shared by all of them. */
  const all = Array.from({ length: TIMES }, () => moments.flatMap((m) => versions.map((v) => ({ m, v })))).flat();
  const answers = await inBatches(all, AT_ONCE, async ({ m, v }): Promise<AnAnswer> => {
    const calls: ACall[] = [];
    const turn = await now.run(calls, () => v.theOneTurn(model, { system: m.system.replace(THE_LEAN_CORE, () => v.core), history: m.history, soFar: structuredClone(m.soFar), readBack: false, mayAskAgain: m.mayAskAgain })).catch(() => null);
    const put = turn?.put ?? [];
    return {
      version: v.name, sheet: m.sheet, n: m.n, theySaid: m.theySaid, theyAreDone: m.theyAreDone, calls, ends: !!turn?.ends, reply: turn?.raw ?? null,
      asks: put.map((p) => `${p.item} ${p.asks}`.trim()).join(', '),
      askedAgain: put.some((p) => p.item && m.soFar.put.some((b: any) => b.item === p.item && b.asks === p.asks && b.asks !== 'something_else_about_it')),
    };
  });
  fs.mkdirSync(OUT, { recursive: true });
  fs.writeFileSync(`${OUT}/saved-turns.json`, JSON.stringify(answers, null, 1));
  fs.writeFileSync(`${OUT}/saved-turns.md`, theComparison(versions.map((v) => ({ name: v.name, letters: v.core.length })), answers));
  console.log(`Written to ${OUT}/saved-turns.md.`);
  process.exit(answers.every((a) => a.reply === null) ? 1 : 0);
}
if (require.main === module) main().catch((e) => { console.error('THE COMPARISON FAILED:', e?.stack ?? e); process.exit(1); });

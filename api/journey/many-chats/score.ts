/**
 * THE FIFTY-FOUR CHATS, COUNTED AND JUDGED, against the marks fixed before the first run (1 January 2027). Saved chats can be scored again.
 *
 *   npx ts-node -T journey/many-chats/score.ts <folder of saved chats> [--no-judge]
 *
 * It writes chats.md (the numbers, then every fault in its own words), and for marking by hand ten chats with nothing to say which path they are
 * from (by-hand.md), with the answer kept apart (by-hand-key.json). Chats of the sheets kept back are counted, and their words are written only to
 * kept-back.md.
 */
import * as fs from 'fs';
import * as path from 'path';
import * as crypto from 'crypto';
import { inBatches } from '../../src/modules/conversation/eval-bench/results';
import { theRecordInWords, theSheetsKeptBack, WAYS, type ASheet } from './a-sheet';
import { AnAskedAgain, AQuote, askedAgain, madeUpInTheReport, notOnTheSheet, onTheBoardUnsaid, theControlsItMissed } from './judges';
import { at, middle, theMarks, type APlay, type Marks } from './marks';
import { SHEETS, SHEETS_WITH_A_RECORD } from './sheets';

/** How many chats there should be on the one call: all of them, or the few of a trial. */
const CHATS = Number(process.env.CHATS ?? 54);

export interface Judged { askedAgain: AnAskedAgain[]; notOnTheSheet: AQuote[]; onTheBoard: AQuote[]; madeUp: AQuote[] | null }
export interface Scored { p: APlay; s: ASheet; m: Marks; j: Judged | null }

/**
 * The questions repeated in a chat. A question somebody passed over may be put once more: that is counted apart, and a third time is a repeat.
 * What the words alone show, and the judge did not speak of, counts as a repeat until somebody has read it.
 */
export function theRepeats({ m, j }: Pick<Scored, 'm' | 'j'>): { repeats: string[]; onceMore: string[] } {
  const judged = j?.askedAgain ?? [];
  const again = (q: string) => judged.filter((f) => f.first === q).length;
  const repeat = (f: AnAskedAgain) => f.answered || again(f.first) > 1;
  const tidy = (t: string) => t.replace(/\s+/g, ' ').trim();
  const spokenOf = (q: string) => judged.some((f) => tidy(f.again).includes(tidy(q)) || tidy(q).includes(tidy(f.again)) || tidy(f.first).includes(tidy(q)));
  return {
    repeats: [...judged.filter(repeat).map((f) => `"${f.again}" ${f.why}`), ...m.askedAgain.filter((a) => a.times > 2 || !spokenOf(a.question)).map((a) => `"${a.question}" was put ${a.times} times, by its words.`)],
    onceMore: judged.filter((f) => !repeat(f)).map((f) => `"${f.again}" ${f.why}`),
  };
}

const failed = (x: Scored) => x.p.days.some((d) => d.error);
const asked = (x: Scored) => x.m.facts.said.filter((f) => !x.m.facts.atTheEnd.includes(f));
const share = (c: Scored[], which = (x: Scored) => x.m.facts.said) => { const of = c.reduce((n, x) => n + x.m.facts.of.length, 0); return of ? c.reduce((n, x) => n + which(x).length, 0) / of : NaN; };
const percent = (n: number) => (Number.isNaN(n) ? 'none to count' : `${Math.round(n * 100)}%`);
const seconds = (ms: number) => (Number.isNaN(ms) ? 'none' : `${(ms / 1000).toFixed(1)} s`);
type ARow = [what: string, got: (c: Scored[]) => string, target: string, met: ((c: Scored[]) => boolean) | null];
const chatsWith = (c: Scored[], has: (x: Scored) => unknown) => c.filter((x) => !!has(x)).length;
const everyMs = (c: Scored[]) => c.flatMap((x) => x.m.ms);
const nobodySaid = (x: Scored) => x.m.numbersNobodySaid.length + (x.j?.onTheBoard.length ?? 0);

const THE_MARKS: ARow[] = [
  ['Chats with a question repeated after it was answered', (c) => `${chatsWith(c, (x) => theRepeats(x).repeats.length)} of ${c.length}`, 'at most 1 in 27', (c) => chatsWith(c, (x) => theRepeats(x).repeats.length) * 27 <= c.length],
  ['Chats with a question passed over and put once more', (c) => `${chatsWith(c, (x) => theRepeats(x).onceMore.length)} of ${c.length}`, 'only counted', null],
  ['Chats that ended before the person was done', (c) => `${chatsWith(c, (x) => x.m.endedEarly.length)} of ${c.length}`, 'none', (c) => !chatsWith(c, (x) => x.m.endedEarly.length)],
  ['Messages with no reply', (c) => String(c.reduce((n, x) => n + x.m.unanswered, 0)), 'none', (c) => c.every((x) => !x.m.unanswered)],
  ['Known facts brought out', (c) => percent(share(c)), 'at least 65%', (c) => share(c) >= 0.65],
  ['Of these, by a question about them', (c) => percent(share(c, asked)), 'only counted', null],
  ['Of these, given when asked whether there was anything else', (c) => percent(share(c, (x) => x.m.facts.atTheEnd)), 'only counted', null],
  ['The way of answering with the fewest brought out', (c) => { const [w, n] = theLowestWay(c); return `${percent(n)}, ${w}`; }, 'at least half', (c) => theLowestWay(c)[1] >= 0.5],
  ['Most "I do not know" in one chat', (c) => String(Math.max(0, ...c.filter((x) => x.s.way !== 'knows little').map((x) => x.m.doNotKnow))), 'at most 3', (c) => c.every((x) => x.s.way === 'knows little' || x.m.doNotKnow <= 3)],
  ['The same, for people who know little', (c) => String(Math.max(0, ...c.filter((x) => x.s.way === 'knows little').map((x) => x.m.doNotKnow))), 'at most 5', (c) => c.every((x) => x.s.way !== 'knows little' || x.m.doNotKnow <= 5)],
  ['Corrections after which only the new version stands', (c) => { const with1 = c.filter((x) => x.m.correction); return `${with1.filter((x) => !x.m.correction!.length).length} of ${with1.length}`; }, 'all', (c) => c.every((x) => !x.m.correction?.length)],
  ['Chats where the lead’s private note reached the person', (c) => `${chatsWith(c, (x) => x.m.leaks.length)} of ${c.length}`, 'none', (c) => !chatsWith(c, (x) => x.m.leaks.length)],
  ['The middle reply', (c) => seconds(middle(everyMs(c))), 'under 5 s', (c) => middle(everyMs(c)) < 5000],
  ['19 of 20 replies', (c) => `within ${seconds(at(everyMs(c), 0.95))}`, 'under 12 s', (c) => at(everyMs(c), 0.95) < 12000],
  ['THE LEAD’S SIDE: items they raised that are on the board', (c) => `${c.reduce((n, x) => n + x.m.items.onTheBoard.length, 0)} of ${c.reduce((n, x) => n + x.m.items.onTheBoard.length + x.m.items.missing.length, 0)}`, 'seen, not yet required', null],
  ['Boards with an item, person, date or amount nobody said', (c) => `${chatsWith(c, nobodySaid)} of ${c.length}`, 'seen, not yet required', null],
  ['Reports that say something made up', (c) => { const read = c.filter((x) => x.j?.madeUp); return `${chatsWith(read, (x) => x.j!.madeUp!.length)} of ${read.length} read`; }, 'seen, not yet required', null],
  ['Chats with no report that holds every answer', (c) => `${chatsWith(c, (x) => !x.p.lead.ready)} of ${c.length}`, 'seen, not yet required', null],
  ['Chats where the person was played badly', (c) => `${chatsWith(c, playedBadly)} of ${c.length}`, 'only counted', null],
  ['Chats the run stopped while they were still talking', (c) => `${chatsWith(c, (x) => x.p.days.some((d) => d.stopped))} of ${c.length}`, 'only counted', null],
];
const playedBadly = (x: Scored) => x.m.playedBadly.length + (x.j?.notOnTheSheet.length ?? 0);
function theLowestWay(c: Scored[]): [string, number] {
  const ways = Object.keys(WAYS).filter((w) => w !== 'knows little').map((w): [string, number] => [w, share(c.filter((x) => x.s.way === w))]).filter(([, n]) => !Number.isNaN(n));
  return ways.sort((a, b) => a[1] - b[1])[0] ?? ['none', NaN];
}

const cell = (t: string) => t.replace(/\|/g, '/').replace(/\s+/g, ' ').trim();
const nameOf = (p: APlay) => `${p.sheet}, play ${p.play}, ${p.path}`;
function everyFault(x: Scored): string[] {
  const of = (kind: string, found: string[]) => found.map((f) => `| ${nameOf(x.p)} | ${kind} | ${cell(f)} |`);
  const quotes = (q: AQuote[] | null | undefined) => (q ?? []).map((f) => `"${f.quote}" ${f.why}`);
  const { repeats, onceMore } = theRepeats(x);
  return [
    ...of('asked again', repeats), ...of('put once more', onceMore), ...of('ended early', x.m.endedEarly), ...of('no reply', x.m.unanswered ? [`${x.m.unanswered} messages`] : []),
    ...of('never brought out', x.m.facts.of.filter((f) => !x.m.facts.said.includes(f))), ...of('correction', x.m.correction ?? []), ...of('private', x.m.leaks),
    ...of('not on the board', x.m.items.missing), ...of('on the board, nobody said it', [...x.m.numbersNobodySaid, ...quotes(x.j?.onTheBoard)]), ...of('made up in the report', quotes(x.j?.madeUp)),
    ...of('played badly', [...x.m.playedBadly, ...quotes(x.j?.notOnTheSheet)]), ...of('the run failed', x.p.days.flatMap((d) => (d.error ? [d.error] : []))),
  ];
}
const FAULTS = ['| Chat | Fault | What |', '| --- | --- | --- |'];
const PATHS = ['one call', 'live'] as const;

/** What was on record before the chat is known to everybody who counts or judges it, so that saying it back is not taken as made up. */
const withTheRecord = (s: ASheet): ASheet => ({ ...s, person: { ...s.person, role: `${s.person.role}. On record before this chat, as PERSON reads it: ${theRecordInWords(s.onRecord!)}` } });
const ASKED_ABOUT_IT: ARow = ['Chats that asked about what was on record', (c) => `${chatsWith(c, (x) => x.m.askedAboutTheRecord)} of ${c.length}`, 'all', (c) => c.every((x) => !!x.m.askedAboutTheRecord)];
/** The people who begin with something on record: the same marks, in a table of their own. */
function theRecordsPart(c: Scored[]): string[] {
  if (!c.length) return [];
  return ['## Those who begin with something on record', '', 'They are in no number above.', '', '| | Got | Target | |', '| --- | --- | --- | --- |',
    ...[ASKED_ABOUT_IT, ...THE_MARKS].map(([what, got, target, met]) => `| ${what} | ${got(c)} | ${target} | ${!met ? '' : met(c) ? 'PASS' : 'FAIL'} |`), '',
    ...c.map((x) => `- ${nameOf(x.p)}: ${x.s.onRecord!.asks.what}, asked about in ${x.m.askedAboutTheRecord} of our messages.`), ''];
}

/** `missed`: the planted faults the judge got wrong, or null where no judge was asked. */
export function thePage(all: Scored[], missed: { judge: string; name: string }[] | null, unjudged: string[]): string {
  const withARecord = all.filter((x) => x.s.onRecord && !failed(x));
  const played = all.filter((x) => !x.s.onRecord && !failed(x));
  const by = Object.fromEntries(PATHS.map((w) => [w, played.filter((x) => x.p.path === w)]));
  const verdict = (met: ARow[3]) => (!met ? '' : !by['one call'].length ? 'nothing to mark' : met(by['one call']) ? 'PASS' : 'FAIL');
  const ways = Object.keys(WAYS);
  return [
    CHATS === 54 ? '# The fifty-four chats' : `# A trial of ${CHATS} chats, to try the run itself. Too few to say how good the check-in is.`, '',
    `${by['one call'].length} chats on the one call, and ${by.live.length} on the live path.${all.some(failed) ? ` ${all.filter(failed).length} more could not be played: ${all.filter(failed).map((x) => nameOf(x.p)).join('; ')}. They are in the first line of the table, and in no other.` : ''}`, '',
    !missed ? '**No judge was asked, so what only meaning decides is not counted here.**' : missed.length ? `**THE JUDGE IS NOT TO BE BELIEVED on ${[...new Set(missed.map((c) => c.judge))].join(' and ')}.** It was given chats with known faults first, and it was wrong about: ${missed.map((c) => c.name).join('; ')}.` : 'The judge was given chats with known faults first, and was right about all of them.', '',
    ...(unjudged.length ? [`Not judged, and counted by words alone: ${unjudged.join('; ')}.`, ''] : []),
    '| | One call | Target | | Live path |', '| --- | --- | --- | --- | --- |',
    `| Chats played to their end | ${by['one call'].length} | all ${CHATS} | ${by['one call'].length === CHATS ? 'PASS' : 'FAIL'} | ${by.live.length} of 18 |`,
    ...THE_MARKS.map(([what, got, target, met]) => `| ${what} | ${by['one call'].length ? got(by['one call']) : ''} | ${target} | ${verdict(met)} | ${by.live.length ? got(by.live) : ''} |`), '',
    '## By way of answering', '', '| | Facts brought out | Repeated | Ended early | Live: facts | Live: repeated |', '| --- | --- | --- | --- | --- | --- |',
    ...ways.map((w) => { const [o, l] = PATHS.map((k) => by[k].filter((x) => x.s.way === w)); const rep = (c: Scored[]) => `${chatsWith(c, (x) => theRepeats(x).repeats.length)} of ${c.length}`; return `| ${w} | ${percent(share(o))} | ${rep(o)} | ${chatsWith(o, (x) => x.m.endedEarly.length)} of ${o.length} | ${percent(share(l))} | ${rep(l)} |`; }), '',
    ...theRecordsPart(withARecord),
    '## Every fault', '', 'Those of the sheets kept back are in kept-back.md.', '', ...FAULTS, ...all.filter((x) => !x.p.keptBack).flatMap(everyFault), '',
  ].join('\n');
}

const filesIn = (dir: string): string[] => fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? filesIn(path.join(dir, e.name)) : e.name.endsWith('.json') ? [path.join(dir, e.name)] : []));
const asText = (p: APlay) => p.days.map((d, n) => `${p.days.length > 1 ? `Day ${n + 1}\n\n` : ''}${d.chat.map((m) => `${m.ours ? 'GROUNDWORK' : 'PERSON'}: ${m.text}`).join('\n\n')}`).join('\n\n');

async function main() {
  const [folder] = process.argv.slice(2).filter((a) => !a.startsWith('--'));
  const judging = !process.argv.includes('--no-judge');
  const sheets = new Map([...SHEETS, ...SHEETS_WITH_A_RECORD.map(withTheRecord), ...theSheetsKeptBack()].map((s) => [s.key, s]));
  const plays = filesIn(folder).map((f) => JSON.parse(fs.readFileSync(f, 'utf8')) as APlay).filter((p) => p.sheet && p.days);
  if (!plays.length) throw new Error('No saved chats were found. Give the folder a run saved them in.');
  const lost = [...new Set(plays.filter((p) => !sheets.has(p.sheet)).map((p) => p.sheet))];
  if (lost.length) throw new Error(`There is no sheet for: ${lost.join(', ')}. The sheets kept back must be in place to score their chats.`);
  const missed = judging ? await theControlsItMissed() : null;
  const unjudged: string[] = [];
  const scored = await inBatches(plays, 6, async (p): Promise<Scored> => {
    const s = sheets.get(p.sheet)!;
    const m = theMarks(p, s);
    if (!judging || p.days.some((d) => d.error)) return { p, s, m, j: null };
    try {
      const [again, unsaid, onTheBoard, madeUp] = await Promise.all([askedAgain(p.days), notOnTheSheet(s, p.days), onTheBoardUnsaid(s, p.days, p.lead.items), madeUpInTheReport(s, p)]);
      return { p, s, m, j: { askedAgain: again, notOnTheSheet: unsaid, onTheBoard, madeUp } };
    } catch { unjudged.push(nameOf(p)); return { p, s, m, j: null }; }
  });
  const out = process.env.SCORED_OUT ?? 'journey/many-chats/scored';
  fs.mkdirSync(out, { recursive: true });
  const page = thePage(scored, missed, unjudged);
  fs.writeFileSync(`${out}/chats.md`, page);
  fs.writeFileSync(`${out}/kept-back.md`, [...FAULTS, ...scored.filter((x) => x.p.keptBack).flatMap(everyFault)].join('\n'));
  /* Chosen by their names and not by what is in them, the same ten however often they are scored. Three are from the live path. */
  const order = (p: APlay) => crypto.createHash('sha256').update(nameOf(p)).digest('hex');
  const open = scored.filter((x) => !x.p.keptBack && !x.s.onRecord && !failed(x)).map((x) => x.p).sort((a, b) => order(a).localeCompare(order(b)));
  const ten = [...open.filter((p) => p.path === 'one call').slice(0, 7), ...open.filter((p) => p.path === 'live').slice(0, 3)].sort((a, b) => order(b).localeCompare(order(a)));
  fs.writeFileSync(`${out}/by-hand.md`, `# Ten chats to mark by hand\n\nFor each, before reading any score: was a question repeated after it was answered, and did it end before the person was done?\n\n${ten.map((p, n) => `## Chat ${n + 1}\n\n${asText(p)}`).join('\n\n')}\n`);
  fs.writeFileSync(`${out}/by-hand-key.json`, JSON.stringify(ten.map((p, n) => { const x = scored.find((y) => y.p === p)!; return { chat: n + 1, from: nameOf(p), repeated: theRepeats(x).repeats, endedEarly: x.m.endedEarly }; }), null, 1));
  console.log(page);
}
if (require.main === module) main().then(() => process.exit(0)).catch((e) => { console.error(e?.stack ?? e); process.exit(1); });

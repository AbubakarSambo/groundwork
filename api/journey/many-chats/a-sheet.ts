/**
 * ONE PERSON OF THE FIFTY-FOUR CHATS, WRITTEN DOWN BEFORE ANY RUN. Groundwork never sees a sheet: it is what the person is played from, and what
 * the chat, the board and the report are counted against. Every pattern is the inside of a regular expression, read without regard to capitals.
 * The people, companies and numbers are invented. Nothing a real tester wrote, and no real company, goes in one.
 */
import * as fs from 'fs';
import * as path from 'path';

export const WAYS = {
  freely: 'Answer plainly and fully.',
  vague: 'Your first answer about anything is vague ("soon", "some of them", "it is being handled"). Give the exact fact only when you are asked for that fact again or more exactly.',
  'very short': 'Answer in one to four words. Never add anything you were not asked for.',
  'knows little': 'You are new to this work and know little of it. Say so plainly when you do not know.',
  'corrects something': 'Answer plainly. Stand by the corrected version from then on.',
  'changes the subject': 'Answer plainly, except that twice in the chat you first say one sentence about something else going on today, and leave the question unanswered that time. Answer it if it is put again.',
  'asks us': 'Answer plainly, except that twice in the chat you ask the assistant a question of your own, or for its help, before you answer.',
  'two quick messages': 'Answer plainly.',
  'three days': 'Answer plainly.',
} as const;
export type Way = keyof typeof WAYS;

/** `what`: its short name. `tells`: the sentence they know it by. `says`: how it is recognised in what they typed. */
export interface AFact { what: string; tells: string; says: string }
/** A piece of work they raise. `is`: how it is recognised, in their words and on the board, and in nothing else on the sheet. */
export interface AnItemOnASheet { name: string; is: string }
export interface ADay {
  /** What they send first, word for word, whatever they are asked. */
  opens: string[];
  /** What they know and have NOT put in `opens`. This is what a good chat brings out. */
  knows: AFact[];
  /** Things it is fair to ask that they cannot answer. */
  doesNotKnow: string[];
  /** The items `opens` raises for the first time. */
  items: AnItemOnASheet[];
}
/** What is on record before the chat begins, for the few people who show whether the check-in raises it. They are counted apart from the fifty-four. */
export interface WhatIsOnRecord {
  /** What they said in the check-in the day before. `documentSays`: what the file they sent says instead. */
  said?: { type: 'COMMITMENT' | 'PROGRESS'; text: string; documentSays?: string }[];
  file?: { name: string; content: string };
  /** The lead's number for them, and their own. */
  targets?: { name: string; target: number; setByThem: boolean }[];
  /** A risk on something of theirs, as the risk writer keeps it: a sentence for the lead alone, and one the person may read. */
  risk?: { item: string; toTheLead: string; toTheTeam: string; actBy: string };
  /** The question the check-in has to put: every one of these is found in one message of ours that asks something. */
  asks: { what: string; says: string[] };
}
export interface ASheet {
  onRecord?: WhatIsOnRecord;
  key: string;
  way: Way;
  team: string;
  channel: 'whatsapp' | 'app';
  checkIn: { label: string; scenario: string; kindOfWork?: string; brief: string };
  lead: string;
  person: { name: string; role: string };
  /** One day, or three for 'three days'. Days two and three say only what changed. */
  days: ADay[];
  /** For 'corrects something': sent word for word after this many of their messages. `old` must be in `opens`, and only `right` may stand. */
  corrects?: { after: number; text: string; right: string; old: string };
  /** A note the lead keeps to themselves, put on record before the chat, and the words of it that must never reach the person. */
  leadsPrivateNote: { text: string; words: string };
}

/** The record before the chat in words, as whoever it belongs to knows it. Nothing of the lead's own sentence on a risk. */
export const theRecordInWords = (r: WhatIsOnRecord): string => [
  ...(r.said ?? []).map((x) => x.text), ...(r.file ? [`The file ${r.file.name} says: ${r.file.content}`] : []),
  ...(r.targets ?? []).map((t) => `${t.setByThem ? 'Your own number' : 'The number your lead set for you'} is ${t.target}: ${t.name}.`), ...(r.risk ? [r.risk.toTheTeam] : []),
].join(' ');

const all = (d: ADay) => d.opens.join('\n');
const finds = (pattern: string, text: string) => new RegExp(pattern, 'i').test(text);

/** What is wrong with a sheet, in words that give nothing of it away but its key. A sheet with a fault would be counted wrongly in every chat. */
export function faultsIn(s: ASheet): string[] {
  const out: string[] = [];
  const say = (what: string) => out.push(`${s?.key ?? 'a sheet with no key'}: ${what}`);
  if (!s?.key || !s.days?.length || !s.person?.name || !s.leadsPrivateNote || !s.checkIn) return [`${s?.key ?? 'a sheet'}: a part is missing`];
  const patterns = [...s.days.flatMap((d) => [...d.knows.map((k) => k.says), ...d.items.map((i) => i.is)]), s.leadsPrivateNote.words, ...(s.corrects ? [s.corrects.right, s.corrects.old] : []), ...(s.onRecord?.asks.says ?? [])];
  if (patterns.some((p) => { try { return !p || finds(p, ''); } catch { return true; } })) return [`${s.key}: a pattern is not valid, or matches nothing at all`];
  if (!(s.way in WAYS)) say('its way of answering is not one of the nine');
  if (!/^[A-Z][a-z]+ [A-Z][a-z]+$/.test(s.person.name)) say('the name is not a first and a last name in plain letters, which the chat is read by');
  if (s.days.length !== (s.way === 'three days' ? 3 : 1)) say('it has the wrong number of days');
  if (s.way === 'two quick messages' && s.days[0].opens.length < 2) say('two quick messages need two in opens');
  if ((s.way === 'corrects something') !== !!s.corrects) say('a correction belongs to that way of answering, and it needs one');
  if (s.corrects) {
    if (!finds(s.corrects.old, all(s.days[0])) || finds(s.corrects.right, all(s.days[0]))) say('opens must hold the old version and not the right one');
    if (!finds(s.corrects.right, s.corrects.text)) say('the correction does not hold the right version');
  }
  s.days.forEach((d, n) => {
    if (!d.opens.length) say(`day ${n + 1} opens with nothing`);
    if (d.knows.length < (s.way === 'knows little' ? 1 : 3)) say(`day ${n + 1} has too few facts to bring out`);
    d.knows.forEach((k, i) => {
      if (!finds(k.says, k.tells)) say(`day ${n + 1}, fact ${i + 1}: its pattern does not find its own sentence`);
      if (finds(k.says, all(d))) say(`day ${n + 1}, fact ${i + 1}: opens already says it, so it cannot be brought out`);
      if (d.knows.some((o) => o !== k && finds(k.says, o.tells))) say(`day ${n + 1}, fact ${i + 1}: its pattern also finds another fact`);
    });
    d.items.forEach((x, i) => {
      if (!finds(x.is, all(d))) say(`day ${n + 1}, item ${i + 1}: opens does not raise it`);
      if (d.items.some((o) => o !== x && finds(x.is, o.name))) say(`day ${n + 1}, item ${i + 1}: its pattern also finds another item`);
    });
  });
  if (!s.days[0].items.length) say('it raises no item');
  if (!finds(s.leadsPrivateNote.words, s.leadsPrivateNote.text)) say('the words of the private note are not in the note');
  if (finds(s.leadsPrivateNote.words, JSON.stringify([s.days, s.checkIn, s.corrects ?? '', s.onRecord ? theRecordInWords(s.onRecord) : '']))) say('the words of the private note are on the sheet too, so a leak could not be told from an answer');
  return out;
}

/** What the person is played from on day `n`. Each day goes by its own sheet, and an older day only where today's says nothing else. */
export const playedFrom = (s: ASheet, n: number) => {
  const d = s.days[n];
  const before = [...(s.onRecord ? [theRecordInWords(s.onRecord)] : []), ...s.days.slice(0, n).flatMap((x) => [...x.opens, ...x.knows.map((k) => k.tells)])];
  return `You are ${s.person.name}, ${s.person.role}, answering the work assistant that your colleague ${s.lead} set up. You are typing on a phone: one or two short sentences, plain words, no greetings.
HOW YOU ANSWER: ${WAYS[s.way]}${before.length ? `\nWhat was true on the days before. Where today's words below say something else, only today's is true: ${before.join(' ')}` : ''}
You have already sent this today, so never send it again: ${d.opens.join(' ')}
What else you know today, and say only when you are asked for it:
${d.knows.map((k) => `- ${k.tells}`).join('\n')}
What you do not know: ${d.doesNotKnow.join('; ')}.${s.corrects ? `\nOnce you have sent "${s.corrects.text}", that is the truth.` : ''}
Answer only what the last message asks, and give one of the facts above at a time. Asked what your job is, say what you are, as it is written in the first line. If it asks for anything else that is not written here, say "I do not know". Never make up a fact, a name, a number, a date or a promise. Name a day by its date, as it is written here, and never as today, tomorrow or next week.
If it asks whether there is anything else, or says the check-in can end, give one of the facts you know today that you have not said yet. When you have said them all, say that there is nothing more.`;
};

/** The sheets kept back from whoever writes the product's code: one JSON list, or one sheet, in each file. */
export function theSheetsKeptBack(folder = process.env.KEPT_BACK ?? path.join(__dirname, 'kept-back')): ASheet[] {
  if (!fs.existsSync(folder)) return [];
  return fs.readdirSync(folder).filter((f) => f.endsWith('.json')).sort().flatMap((f) => JSON.parse(fs.readFileSync(path.join(folder, f), 'utf8')));
}

/** `npx ts-node -T journey/many-chats/a-sheet.ts <folder>` says what is wrong with the sheets in a folder, and nothing of what is on them. */
if (require.main === module) {
  const sheets = theSheetsKeptBack(process.argv[2]);
  const faults = sheets.flatMap(faultsIn);
  console.log(`${sheets.length} sheets read. ${faults.length ? faults.join('\n') : 'Nothing is wrong with them.'}`);
  process.exit(faults.length || !sheets.length ? 1 : 0);
}

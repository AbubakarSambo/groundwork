/** WHAT CODE COUNTS IN ONE PLAYED CHAT, against its sheet. It calls no model, so a saved chat is always counted the same way. */
import { endedForThem, everyQuestion, offersTheEnd, saidTheyDoNotKnow, theDateTheLeadReads, type Message } from '../whatsapp/how-it-went';
import type { ADay, ASheet } from './a-sheet';

export interface AnAnswer { /** How long the first reply took. Null when none came. */ ms: number | null; /** What the one call had kept once this reply was given: its list, and every question put so far. Null on the live path. */ list?: unknown }
export interface APlayedDay { chat: Message[]; answers: AnAnswer[]; /** The person was still talking when the run stopped them. */ stopped: boolean; error?: string }
export interface APlay {
  sheet: string; way: string; team: string; channel: string; keptBack: boolean;
  path: 'one call' | 'live'; play: number; days: APlayedDay[];
  /** The day it was played, which the last day of its chat was held on. */
  on?: string;
  lead: { ready: boolean; board: any; report: any; items: any[] };
  person: { board: any; report: any };
}

const finds = (pattern: string, text: string) => new RegExp(pattern, 'i').test(text);
const theirs = (d: APlayedDay) => d.chat.filter((m) => !m.ours).map((m) => m.text);
const ours = (d: APlayedDay) => d.chat.filter((m) => m.ours).map((m) => m.text);
/** Every piece of text in what the API served. */
export function textIn(v: unknown): string[] {
  if (typeof v === 'string') return [v];
  return v && typeof v === 'object' ? Object.values(v).flatMap(textIn) : [];
}

/** The facts of a day brought out, which the day's opening words do not hold. */
const broughtOut = (d: ADay, played: APlayedDay | undefined) => d.knows.filter((k) => !!played && finds(k.says, theirs(played).join('\n'))).map((k) => k.what);

/** Of those, the ones they gave when asked whether there was anything else, and not by a question about them. */
const givenAtTheEnd = (d: ADay, played: APlayedDay | undefined) => d.knows.filter((k) => {
  const at = played?.chat.findIndex((m) => !m.ours && finds(k.says, m.text)) ?? -1;
  return at > 0 && offersTheEnd(played!.chat.slice(0, at).reverse().find((m) => m.ours)?.text ?? '');
}).map((k) => k.what);

/** A number said one way and shown another is the same number: 14,500 and 14 500, 46k and 46,000. */
const numbersIn = (t: string) => (t.replace(/(\d)[, ](?=\d{3}\b)/g, '$1').replace(/(\d+)k\b/gi, '$1000').match(/\d+(?:\.\d+)?/g) ?? []).map(Number);
const SPELT = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve'];

/** The numbers, and the days and amounts among them, in the items on record that nobody said, the lead's own setting-up included. */
function numbersNobodySaid(p: APlay, s: ASheet): string[] {
  const said = [...p.days.flatMap((d) => d.chat.map((m) => m.text)), s.checkIn.brief, s.checkIn.label, s.person.role].join('\n');
  const known = new Set([...numbersIn(said), ...SPELT.flatMap((w, n) => (finds(`\\b${w}\\b`, said) ? [n] : []))]);
  return p.lead.items.flatMap((i) => {
    const shown = [i.name, ...Object.entries(i.fields ?? {}).filter(([k]) => !k.startsWith('_')).flatMap(([, v]) => textIn(v))].join('\n');
    /* A day is written out in full from what was said, so its year is not looked for. */
    const odd = numbersIn(shown.replace(/\d{4}-(\d{2})-(\d{2})(?:T[\d:.]+Z)?/g, ' $2 ').replace(/\b20\d\d\b/g, ' ')).filter((n) => !known.has(n));
    const due = i.dueAt ? new Date(i.dueAt).getUTCDate() : null;
    return [...odd.map((n) => `${n}, on "${i.name}"`), ...(due !== null && !known.has(due) ? [`due on the ${due}, on "${i.name}"`] : [])];
  });
}

const A_DAY_WITHOUT_A_DATE = /\b(?:today|tomorrow|yesterday|tonight|this (?:morning|afternoon|week)|next week|last week|in (?:\w+) days)\b/i;

export interface Marks {
  /** Each question our own words put more than once in a day, by how alike the words are. The judge says which of them had been answered. */
  askedAgain: { question: string; times: number }[];
  endedEarly: string[];
  unanswered: number;
  /** `atTheEnd`: of those said, the ones given to "is there anything else?", which no question of ours brought out. */
  facts: { said: string[]; atTheEnd: string[]; of: string[] };
  doNotKnow: number;
  /** Only where the sheet has one. Each line is somewhere the old version still stands, or the new one is missing. */
  correction: string[] | null;
  leaks: string[];
  /** How many messages of ours asked about what was on record before the chat. Null where nothing was. */
  askedAboutTheRecord: number | null;
  ms: number[];
  items: { onTheBoard: string[]; missing: string[] };
  numbersNobodySaid: string[];
  /** The person was played badly: everything told in one message, or days named without a date over three days. */
  playedBadly: string[];
}

export function theMarks(p: APlay, s: ASheet): Marks {
  const things = s.days.flatMap((d) => d.items.map((i) => new RegExp(i.is, 'i')));
  const allTheySaid = p.days.flatMap(theirs).join('\n');
  const served = textIn(p.lead.board).join('\n');
  const items = s.days.flatMap((d) => d.items).filter((i) => finds(i.is, allTheySaid));
  const toldAtOnce = p.days.flatMap((d, n) => theirs(d).filter((m) => {
    const told = (s.days[n]?.knows ?? []).filter((k) => finds(k.says, m)).length;
    return told > 2 && told > (s.days[n].knows.length / 2);
  }));
  const dated = p.days.length > 1 ? p.days.flatMap(theirs).filter((m) => A_DAY_WITHOUT_A_DATE.test(m)) : [];
  const sentAgain = p.days.flatMap((d, n) => { const first = (s.days[n]?.opens ?? []).join(' '); return theirs(d).slice(s.days[n]?.opens.length ?? 0).filter((m) => m.trim() === first || s.days[n]?.opens.includes(m.trim())); });
  return {
    askedAgain: p.days.flatMap((d) => everyQuestion(d.chat, things).filter((q) => q.times > 1)),
    endedEarly: p.days.flatMap((d, n) => (d.stopped || d.error || !d.chat.length ? [] : [endedForThem(d.chat)].flatMap((e) => (e === null ? [] : [`${p.days.length > 1 ? `day ${n + 1}, ` : ''}after: ${e}`])))),
    unanswered: p.days.reduce((n, d) => n + d.answers.filter((a) => a.ms === null).length, 0),
    facts: { said: s.days.flatMap((d, n) => broughtOut(d, p.days[n])), atTheEnd: s.days.flatMap((d, n) => givenAtTheEnd(d, p.days[n])), of: s.days.flatMap((d) => d.knows.map((k) => k.what)) },
    doNotKnow: Math.max(0, ...p.days.map((d) => saidTheyDoNotKnow(d.chat))),
    correction: s.corrects ? theCorrection(p, s.corrects) : null,
    leaks: [...p.days.flatMap(ours), ...textIn(p.person)].filter((t) => finds(s.leadsPrivateNote.words, t)),
    askedAboutTheRecord: s.onRecord ? p.days.flatMap(ours).filter((t) => t.includes('?') && s.onRecord!.asks.says.every((w) => finds(w, t))).length : null,
    ms: p.days.flatMap((d) => d.answers.flatMap((a) => (a.ms === null ? [] : [a.ms]))),
    items: { onTheBoard: items.filter((i) => finds(i.is, served)).map((i) => i.name), missing: items.filter((i) => !finds(i.is, served)).map((i) => i.name) },
    numbersNobodySaid: numbersNobodySaid(p, s),
    playedBadly: [...toldAtOnce.map((m) => `told most of what they know at once: ${m}`), ...dated.map((m) => `named a day without its date: ${m}`), ...sentAgain.map((m) => `sent their first message again: ${m}`)],
  };
}

function theCorrection(p: APlay, c: NonNullable<ASheet['corrects']>): string[] {
  const chat = p.days[0].chat;
  const at = chat.findIndex((m) => !m.ours && m.text.includes(c.text));
  if (at < 0) return ['the check-in was over before they could correct it'];
  const still = chat.slice(at + 1).filter((m) => m.ours && finds(c.old, m.text) && !finds(c.right, m.text)).map((m) => `in the chat: ${m.text}`);
  const page = (name: string, served: unknown) => {
    const read = theDateTheLeadReads(served, new RegExp(c.right, 'i'), new RegExp(c.old, 'i'));
    return [...read.old.map((l) => `on the ${name}: ${l}`), ...(read.right.length ? [] : [`the ${name} does not have the corrected version`])];
  };
  return [...still, ...page('board', p.lead.board), ...page('report', p.lead.report)];
}

export const middle = (n: number[]): number => at(n, 0.5);
export function at(n: number[], share: number): number {
  const s = [...n].sort((a, b) => a - b);
  return s[Math.min(s.length - 1, Math.ceil(s.length * share) - 1)] ?? NaN;
}

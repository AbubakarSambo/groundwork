/**
 * THE WAITS A RECORD KEEPS, BESIDE THE TRUE ONES (waits-marks.ts). Calls no model and no database.
 *
 *   npm run eval:waits -- <folder…>        saved runs: every scenario file (sales.json, loans.json …) and every lead-*.json found in them
 *   npm run eval:waits -- <record.json>    a plain record: { "<check-in as the marks name it>": [{ what, on, over, since, due }] }, days as YYYY-MM-DD
 *
 * The marks are of the chats in waits-chats.json and no others: played again, the same scenario is another chat. So a check-in in a saved run is
 * read only where its words are the marked ones. To try a new writer, give it waits-chats.json and hand its plain record to this script.
 *
 * A record is what stands after that check-in, for that person. Only check-ins the record holds are counted, and the result says how many.
 * A saved run holds what the LEAD'S board shows, so a wait kept and held back from the lead counts as missed. It holds no due day at all, and
 * some waits with no day they began: those are counted as not there to check, never as right.
 */
import { aWaitIsStillWaitedFor } from '../../account/a-wait-is-open';
import * as fs from 'fs';
import * as path from 'path';
import { WAITS, type AWaitMark } from './waits-marks';

export interface AKeptWait { what: string; on: string | null; over: boolean; /** undefined: the record does not say. null: it says there is none. */ since?: string | null; due?: string | null }
export type ARecord = Record<string, AKeptWait[]>;
export interface AResult {
  checkIns: number; notHeld: string[]; trueWaits: number; right: number;
  missed: string[]; wrong: string[]; invented: string[]; wrongDay: string[]; twice: string[]; notToCheck: { since: number; due: number };
}

const THE_DAY_PLAYED = '2027-01-01';
const has = (pattern: string, text: string) => new RegExp(pattern, 'i').test(text);
const isTheThing = (m: AWaitMark, k: AKeptWait) => has(m.is, `${k.what} ${k.on ?? ''}`);
const isOnThem = (m: AWaitMark, k: AKeptWait) => (m.on ? has(m.on.is, k.on ?? '') : !k.on);
const told = (k: AKeptWait) => `"${k.what}" on ${k.on ?? 'nobody named'}${k.over ? ', over' : ''}`;

export function compare(record: ARecord): AResult {
  const out: AResult = { checkIns: 0, notHeld: [], trueWaits: 0, right: 0, missed: [], wrong: [], invented: [], wrongDay: [], twice: [], notToCheck: { since: 0, due: 0 } };
  for (const [at, marked] of Object.entries(WAITS)) {
    const kept = record[at];
    if (!kept) { out.notHeld.push(at); continue; }
    out.checkIns++;
    /* Which true wait each kept one is: the thing and whom it is on, and failing that the thing alone. One kept wait may hold two true ones. */
    const of = new Map<AWaitMark, AKeptWait[]>(marked.waits.map((m) => [m, []]));
    const placed = new Set<AKeptWait>();
    for (const k of kept) for (const m of marked.waits) if (isTheThing(m, k) && isOnThem(m, k)) { of.get(m)!.push(k); placed.add(k); }
    for (const k of kept) {
      if (placed.has(k)) continue;
      const m = marked.waits.find((x) => !of.get(x)!.length && isTheThing(x, k));
      if (m) { of.get(m)!.push(k); placed.add(k); }
    }
    for (const k of kept) {
      if (placed.has(k)) continue;
      const known = marked.not?.find((n) => has(n.is, `${k.what} ${k.on ?? ''}`));
      out.invented.push(`${at}: ${told(k)}.${known ? ` ${known.why}` : ''}`);
    }
    for (const m of marked.waits) {
      const mine = of.get(m)!;
      const counts = !m.eitherWay && !m.over;
      if (counts) out.trueWaits++;
      if (!mine.length) { if (counts) out.missed.push(`${at}: ${m.what}, on ${m.on?.name ?? 'somebody they did not name'}.`); continue; }
      if (mine.length > 1) out.twice.push(`${at}: ${mine.map(told).join(' and ')}.`);
      if (m.eitherWay) continue;
      const k = mine.find((x) => x.over === !!m.over) ?? mine[0];
      const faults: string[] = [];
      if (!isOnThem(m, k)) faults.push(`it is on ${m.on?.name ?? 'somebody they did not name'}`);
      if (k.over !== !!m.over) faults.push(m.over ? 'it is over' : 'it is not over');
      if (faults.length) out.wrong.push(`${at}: ${told(k)}, and ${faults.join(', and ')}.`);
      const days: string[] = [];
      for (const which of ['since', 'due'] as const) {
        const said = m[which], day = k[which];
        if (day === undefined) { if (said) out.notToCheck[which]++; continue; }
        /* The day of the check-in itself is how the record says "no day was given", so it is only wrong where they gave one. */
        if (!said) { if (day && !(which === 'since' && day === THE_DAY_PLAYED)) days.push(`${which} ${day}, and they gave no day`); continue; }
        if (!(day ? said.days.includes(day) : !said.days.length)) days.push(`${which} ${day ?? 'no day'}, and they said "${said.words}"`);
      }
      if (days.length) out.wrongDay.push(`${at}: ${told(k)}, ${days.join('; ')}.`);
      if (counts && !faults.length && !days.length) out.right++;
    }
  }
  return out;
}

/** What the lead's board in a saved run holds, by person. A board calls the lead "You", and others by first name or by their part. */
function fromABoard(board: any, whoIs: (said: string) => string | null, at: (who: string) => string, record: ARecord) {
  const began = new Map<string, any>((board?.whoWaitedOnWhom ?? []).map((w: any) => [w.id, w]));
  const rows: { from: string; wait: AKeptWait }[] = (board?.dependencies ?? []).map((d: any) => ({ from: d.from, wait: { what: d.what, on: d.on ?? null, over: !aWaitIsStillWaitedFor(d), since: began.get(d.id)?.startedAt } }));
  const listed = new Set((board?.dependencies ?? []).map((d: any) => d.id));
  for (const w of began.values()) {
    if (listed.has(w.id)) continue;
    const said = /^(.+?) (?:has been |have been )?wait(?:ing|ed) on (.+?) for (.+?) (?:since|from|on) \d/.exec(w.says);
    if (!said) throw new Error(`A wait this script cannot read: "${w.says}"`);
    rows.push({ from: said[1], wait: { what: said[3], on: said[2], over: !aWaitIsStillWaitedFor(w), since: w.startedAt } });
  }
  for (const r of rows) {
    const who = whoIs(r.from);
    if (!who) throw new Error(`Nobody in this check-in is called "${r.from}".`);
    (record[at(who)] ??= []).push(r.wait);
  }
}

const under = (p: string): string[] => (fs.statSync(p).isDirectory() ? fs.readdirSync(p).flatMap((f) => under(path.join(p, f))) : [p]);
const THE_TURNS = new Map<string, string[]>(JSON.parse(fs.readFileSync(path.join(__dirname, 'waits-chats.json'), 'utf8')).checkIns.map((c: any) => [c.at, c.turns.map((t: string[]) => t[1])]));
const OFFICERS: Record<string, string> = { musa: 'duty', halima: 'letters', ladi: 'assembly' };

export function theRecordIn(where: string): ARecord {
  const files = under(where).filter((f) => f.endsWith('.json'));
  const record: ARecord = {};
  for (const f of files) {
    const held = JSON.parse(fs.readFileSync(f, 'utf8'));
    const name = path.basename(f, '.json');
    if (held?.scenario?.people && held.sessions) {
      if (!Object.keys(WAITS).some((k) => k.startsWith(`${name}, `))) continue;
      const people: any[] = held.scenario.people;
      for (const s of held.sessions) {
        const at = (who: string) => `${name}, ${who}, ${s.session}`;
        const marked = s.people.filter((p: any) => JSON.stringify(p.turns.map((t: any) => t.text)) === JSON.stringify(THE_TURNS.get(at(p.key))));
        if (!marked.length) continue;
        if (marked.length !== s.people.length) throw new Error(`Only some of ${name}, ${s.session} is the chat that was marked.`);
        for (const p of marked) record[at(p.key)] = [];
        fromABoard(s.board, (said) => people.find((p) => (said === 'You' ? p.isLead : [p.key, p.name, p.name.split(' ')[0]].some((n) => n.toLowerCase() === said.toLowerCase())))?.key ?? null, at, record);
      }
    } else if (/^lead-conversations-/.test(name) && held.board) {
      const at = (who: string) => `whatsapp, ${who}, 1`;
      const played = fs.readFileSync(path.join(path.dirname(f), 'whatsapp.md'), 'utf8');
      const here = /assembly/.test(name) ? ['assembly'] : ['duty', 'letters'];
      if (!here.every((who) => THE_TURNS.get(at(who))!.every((t) => played.includes(t)))) continue;
      for (const who of here) record[at(who)] = [];
      fromABoard(held.board, (said) => OFFICERS[said.split(' ')[0].toLowerCase()] ?? null, at, record);
    } else if (files.length === 1) return held;
  }
  return record;
}

export function theResultSaid(r: AResult): string {
  const list = (title: string, xs: string[]) => [`${title}: ${xs.length}`, ...xs.map((x) => `  - ${x}`)];
  return [
    `${r.checkIns} check-ins of ${Object.keys(WAITS).length}, with ${r.trueWaits} true waits standing. ${r.right} kept right.`,
    ...list('Missed', r.missed), ...list('Wrong (on the wrong one, or over when it is not)', r.wrong), ...list('Invented', r.invented), ...list('Wrong day', r.wrongDay), ...list('Kept twice', r.twice),
    `Days they said which this record does not hold, so nobody checked them: ${r.notToCheck.since} it began, ${r.notToCheck.due} it is due.`,
    `Check-ins this record does not hold: ${r.notHeld.join('; ') || 'none'}.`,
  ].join('\n');
}

if (require.main === module) {
  const where = process.argv.slice(2);
  if (!where.length) { console.error('Name a saved run, or a record.'); process.exit(1); }
  const record: ARecord = {};
  for (const w of where) for (const [k, v] of Object.entries(theRecordIn(w))) { if (k in record) throw new Error(`${k} is in more than one of these.`); record[k] = v; }
  console.log(theResultSaid(compare(record)));
}

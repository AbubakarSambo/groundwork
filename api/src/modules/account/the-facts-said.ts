import { theDayItEnded } from '../conversation/what-happened-to-what-they-said';
import { theDayInItsSentence, theDayOfAWait } from '../grounds/when-a-wait-began';
import { Logger } from '@nestjs/common';
import { aDayInItsZone } from '../board/a-day-said-in-full';
import { theDayZone } from '../../common/the-organisations-own-day';
import { andList } from '../reports/each-wait-under-whoever-holds-it';
import { aHolderSaidWithWhose, aThingInTheirOwnWords } from '../board/a-holder-in-their-own-words';
import { aPartyOutside } from '../board/a-thing-is-not-somebody';
import { everybodyTheLettersBelongTo, labelsForParties, namesVisibleTo, readsWithNamesOf, withNames, type LabelParty } from '../reports/party-labels';
import { theAccountOf, type TheAccount, type AnItemsAccount, type AWaitInTheAccount, type ADetail } from './the-account';
import { withoutBankDetails } from '../documents/bank-details-are-never-kept';
import { mayReadTheLine, EVERYBODY } from '../conversation/who-may-read-a-line';
import { todayIs } from '../conversation/each-earlier-thing-has-its-day';
import { cleanText } from '../reports/what-the-record-actually-holds';
import { whereItStandsInWords } from '../conversation/where-the-check-ins-work-stands';
import { theDaySaid } from '../reports/an-item-and-its-history';
import type { ALineSaid as ALineInTheAccount } from '../conversation/the-lines-said';
import { theAccountForThisReader, type AnAccountsReader } from './the-account-for-this-reader';

/**
 * WHAT A WRITER WROTE, AS EACH READER IS SERVED IT, AND THE ONE CHECK OF IT (one-source plan, step 4, 24 December 2026).
 *
 * Every writer reads one account of the check-in (anItemAsAWriterReadsIt, theItemsAsAWriterReadsThem), with Groundwork's own sentence for
 * each fact (theFactSaid, theItemSaid), so its words say a fact as the record does. Each sentence it writes lists the things it is about by
 * id. A sentence is served to a reader only where the account cut for them holds every one of those things (theSentenceSaid), and an admin
 * outside the check-in is served no writer's words at all, only what code says of its round and who answered. One check, with the quick
 * model, reads each sentence against the record and logs what it would refuse (whatTheRecordRefuses, theCheckLogged); it changes nothing
 * that is kept. A judgement whose things moved on the record
 * is written again when the record changes (the-record-changed.ts), so what is kept does not go stale. A field kept as a plain string, or
 * as parts with pointers before this, is served as it was.
 */

export { THE_FACTS, SAY_EACH_FACT_AS_THE_RECORD_DOES, A_SENTENCE_SCHEMA, SENTENCES_SCHEMA } from './a-fact-is-a-pointer';
export type { AFact, APart, ASaid, ASentenceKept, AFactPart } from './a-fact-is-a-pointer';
import type { APart, ASaid, AFactPart, ASentenceKept } from './a-fact-is-a-pointer';
import { THE_FACTS } from './a-fact-is-a-pointer';
import { THE_PROJECT_OF_A_DEAL } from '../board/raising-invoices-on-time';

/** Who each person is called, by participant id: their letter in a stored report (withNames fills the name), or their name. */
export type WhoIsWho = ReadonlyMap<string, string>;

export const isAFact = (p: APart | null | undefined): p is AFactPart => !!p && typeof (p as any).fact === 'string';

const log = new Logger('TheFactsSaid');
const aDay = (d: Date | null | undefined, a: TheAccount) => (d ? aDayInItsZone(new Date(d), theDayZone(), true, a.asOf) : null);
const itemIn = (a: TheAccount, id: string) => a.items.find((i) => i.id === id) ?? null;
const waitIn = (a: TheAccount, id: string) => a.waits.find((w) => w.id === id) ?? null;
const called = (who: WhoIsWho, pid: string | null | undefined) => (pid ? who.get(pid) ?? null : null);
/** Who somebody is called, by participant id. */
type Named = (pid: string | null | undefined) => string | null;

/*
 * ONE WAIT, ONE PLAIN SENTENCE: who waits, on whom, for what, and since when (Wanjiru's morning, 20 October; moved here from the morning so
 * every reader says a wait one way). A holder named in their own words is said as whose it is ("Rukia's direct reports"); a thing waited on
 * to be in a state is said once ("for the court's e-filing portal to be working", never "on the portal for the portal to be working"); and a
 * matter is waited on "about", not "for" ("about the Nyota Logistics fee dispute").
 */
const A_STATE = /^(.+?)(\s+to\s+(?:be|start|work|come|reflect|clear|arrive)\b.*)$/i;
export const A_VAGUE_HOLDER = /\b(?:unknown|someone|somebody|nobody|anyone|whoever|not sure)\b/i;
const A_MATTER = /\b(?:dispute|claim|case|matter|issue|situation)$/i;
const NO_PREPOSITION = /^(?:(?!\b(?:on|with|about|for|of|to|from|in|by|at)\b).)*$/i;
const wordsOf = (t: string) => String(t ?? '').toLowerCase().replace(/[^a-z0-9\s]/g, ' ').split(/\s+/).filter((x) => x.length > 2 && !['the', 'and', 'for', 'with', 'from'].includes(x));

/**
 * The sentence after a wait nobody gave a first day for: " Tunde said so on Monday 4 January." Empty where the day is in the wait's own words, or it has
 * ended. It is its own sentence, so it is said where the wait is one, and left out where the wait is part of a longer one or room is short (the morning).
 */
export function whenTheyToldUsOfTheWait(w: AWaitInTheAccount | null | undefined, a: TheAccount, name: Named): string {
  return w?.open ? theDayInItsSentence(theDayOfAWait(w, (d) => aDay(d, a)), name(w.fromParticipantId) ?? 'somebody').told : '';
}

function theWaitSaid(w: AWaitInTheAccount, a: TheAccount, name: Named): string {
  const from = name(w.fromParticipantId) ?? 'somebody';
  const you = /^you$/i.test(from);
  /* A holder nobody named ("an unknown source", "someone") is not said: "waiting for the leads", not "waiting on an unknown source for the leads".
     Nor is one that is a thing and not somebody ("a decision on who owns them"), by the rule the Blockers list says it by (aPartyOutside). */
  const named = w.onLabel?.trim() && !A_VAGUE_HOLDER.test(w.onLabel) && aPartyOutside(w) ? aHolderSaidWithWhose(w.onLabel.trim(), you ? null : from, you) : null;
  const holder = name(w.onParticipantId) ?? named;
  /* What they wait for is kept in their own words, so "I was approved for" is said from the reader's side too, as the holder is. */
  const what = String(aThingInTheirOwnWords(w.what, you)).replace(/[.\s]+$/, '');
  const state = A_STATE.exec(what);
  const thing = state ? wordsOf(state[1]) : [];
  const theHolder = new Set(wordsOf(holder ?? ''));
  const waited = !holder ? `for ${what}`
    : state && thing.length && thing.every((x) => theHolder.has(x)) ? `for ${holder}${state[2]}`
      : `on ${holder} ${A_MATTER.test(what) && NO_PREPOSITION.test(what) ? 'about' : 'for'} ${what}`;
  if (w.open) {
    const { since } = theDayOfAWait(w, (d) => aDay(d, a));
    return `${from} ${you ? 'are' : 'is'} waiting ${waited}${since ? `, since ${since}` : ''}`;
  }
  const on = aDay(w.ended?.on, a);
  const item = w.ended?.how === 'its item was said to be done' && w.workItemId ? itemIn(a, w.workItemId) : null;
  /* An end only somebody's word gives is said as theirs, on the day they said it, never as the holder's reply (recording 13, F2.8). */
  const whose = item && item.known === 'their word' ? name(item.whose) : null;
  if (item && whose) return `${from} ${you ? 'were' : 'was'} waiting ${waited}, until ${whose} said${on ? ` on ${on}` : ''} that it was ${whereItStandsForThisReader(item, name).replace(/^(?:last )?said to be /, '')}${whatIsFiledSaid(item)}`;
  const past = `${from} ${you ? 'were' : 'was'} waiting ${waited}`;
  if (item) return `${past}; that ended${on ? ` on ${on}` : ''}, when the item was ${theStandSaid(item, name)}`;
  /* What ended it is said in the words that ended it (29 December 2026). "It was cleared" sounded like an approval where the ministry had only
     answered that it wanted the drawings. Where no line this reader may read holds it, only the end is said. */
  const line = a.lines.find((l) => l.id === (w as { endedByLineId?: string | null }).endedByLineId && everybody(a)(l));
  const by = line ? name(line.participantId) : null;
  const words = line ? withoutBankDetails(cleanText(line.text)).replace(/\s+/g, ' ').trim().replace(/[.\s]+$/, '').replace(/"/g, "'") : '';
  return by && words ? `${past}, until ${by} said${on ? ` on ${on}` : ''}: "${words}"` : `${past}; that ended${on ? ` on ${on}` : ''}`;
}

/** Who gave a detail's value, with its verb, for "Ministry of Trade, as the letter from the Ministry of Trade says, though Kevin said Ministry of Finance": a file by its name where this reader may read it, else by who sent it, a person, or the lead. */
function whoSaidIt(from: ADetail['from'], a: TheAccount, name: Named): string | null {
  if (from?.kind === 'the lead') return 'the lead said';
  const by = name(from?.by);
  if (from?.kind === 'a file') return `${a.documents.find((d) => d.id === from.documentId)?.name ?? (by ? `the file ${by} sent` : 'a file')} says`;
  return by && `${by} said`;
}

/** Where it stands, and what that rests on: the file that proves it, the lead, or what somebody said, whatever else is filed on it. */
/** Where it stands as this reader reads it: the account's stand (standsSaid), with who last spoke of it named where they may read the name. */
function whereItStandsForThisReader(i: AnItemsAccount, name: Named): string {
  return whereItStandsInWords(i.stage, i.lastSaidOn ?? null, name(i.saidSince?.[i.saidSince.length - 1]?.participantId), (name(i.waitsFor?.participantId) ?? i.waitsFor?.label ?? null)?.replace(/^You$/, 'you') ?? null);
}

function theStandSaid(i: AnItemsAccount, name: Named): string {
  const stands = whereItStandsForThisReader(i, name);
  /* What shows it is named from the one owner of proof, a file or a line proved without one. With nothing to name, "the record shows it" named
     nothing, and Ngozi read that the sugar bill "is still only written down, as the record shows" (recording 18, F4.E1): it is then said as any
     other item is, with what is filed on it. */
  const shows = i.known === 'shown by a file' ? i.files.find((f) => f.isProof)?.name ?? i.proof.find((p) => p.name)?.name : null;
  if (shows) return `${stands}, and ${shows} shows it`;
  if (i.known === 'settled by the lead') return `${stands}, as the lead set it`;
  /* "done, as you said": a stage is somebody's word, said as theirs; being written down is nobody's claim. */
  /* Whose word the stage is: whoever said the line that put it there, else whoever's record it is. The first line of Sani's certificate was in
     a spreadsheet Daniel added, so it read "under way, as Daniel said" beside a board that had it as Sani's (31 December). */
  const putThereBy = i.stood?.[i.stood.length - 1]?.from;
  const whose = name([i.cameFrom, ...(i.saidSince ?? [])].find((l) => l && l.id === putThereBy)?.participantId ?? i.whose);
  const claim = /^(last )?said to be (.+)$/.exec(stands);
  /* Said one way and then the other, both are said, each with its day, and nobody is told which to believe (1 January 2027, Femi's two facilities). */
  const [before, now] = (i.stood ?? []).slice(-2);
  const first = whose && now?.tookBack ? /^(?:last )?said to be (.+)$/.exec(whereItStandsInWords(before.stage))?.[1] : null;
  if (first) return `${claim?.[2] ?? stands}, as ${whose} said on ${aDayInItsZone(new Date(now.on), theDayZone())}, after saying on ${aDayInItsZone(new Date(before.on), theDayZone())} that it was ${first}${whatIsFiledSaid(i)}`;
  return `${whose && claim ? `${claim[2]}, as ${whose} ${claim[1] ? 'last said' : 'said'}` : stands}${whatIsFiledSaid(i)}`;
}

/* What is filed is named. That nothing is, is its own fact beside the item (`proven`, and one sentence in `said`), never part of where it stands: put
   on every item, a list of eight said it eight times, and the writer says it once for the reply (31 December 2026). What each file
   shows is the account's one reading of it (the `shows` fact), never judged here against the stage: "the inspection checklist filed on it
   does not show that yet" was said of a checklist that showed Chemka 1 had passed (D-12-R29-06). */
function whatIsFiledSaid(i: AnItemsAccount): string {
  if (!i.files.length) return '';
  return `, and ${andList(i.files.map((f) => f.name))} ${i.files.length === 1 ? 'is' : 'are'} filed on it`;
}

/** A person the account names: somebody in the check-in, its lead, or somebody in one of its waits. */
const aPersonIn = (a: TheAccount, ref: string) => a.people.some((p) => p.participantId === ref) || ref === a.wall.theLeadsParticipantId || a.waits.some((w) => w.fromParticipantId === ref || w.onParticipantId === ref);

/**
 * WHAT HAS ENDED, AS THE ACCOUNT SAYS IT, FOR EVERY WRITER THAT READS WHAT WAS SAID (fix round 26, cause K: D-17-R26-01, D-12-R25-01). A writer
 * handed the lines reads "Mr Rotich has not answered two letters" and "I will send the minute book photo" as they were said. Each wait that
 * has ended and each promise that has ended is said beside them, from the account, so the report, the report on request and the week never
 * ask for what was called off or say a wait is still owed. `who` names a person as the writer names them (a letter in a stored report).
 */
export function whatHasEndedSaid(a: TheAccount, who: Named, words: (t: string) => string = (t) => t): string {
  const waits = a.waits.filter((w) => !w.open).map((w) => theFactSaid({ fact: 'wait', ref: w.id }, a, who)).filter(Boolean).map((x) => `- ${ended(capital(x!))}`);
  const promises = a.promises.filter((p) => p.status !== 'UNKNOWN').map((p) => {
    const day = theDayItEnded(p.settledAt);
    const on = day ? ` on ${theDaySaid(day)}` : '';
    const end = p.status === 'DONE' ? `It was done${on}.` : p.status === 'DROPPED' ? `It was called off${on}, so nobody failed it.` : `It was not done${on}.`;
    return `[${who(p.participantId) ?? 'a party'}] promised "${words(p.text).trim().replace(/[.\s]+$/, '')}". ${end}`;
  });
  return [
    waits.length ? `WAITS THAT HAVE ENDED (from the record; nobody waits for these now, so never say one is still owed, and never ask for it):\n${waits.join('\n')}` : '',
    promises.length ? `HOW EACH PROMISE THAT HAS ENDED ENDED (from the record; a promise that has ended is never still owed, and nobody is asked about it again):\n${promises.join('\n')}` : '',
  ].filter(Boolean).join('\n\n');
}

/** The one renderer: a fact as the account says it to this reader, or null where the account cut for them does not hold it. */
export function theFactSaid(part: AFactPart, a: TheAccount, who: WhoIsWho | Named = new Map()): string | null {
  const { fact, ref, label } = part;
  const name: Named = typeof who === 'function' ? who : (pid) => called(who, pid);
  const item = itemIn(a, ref);
  switch (fact) {
    case 'name': return item?.name ?? a.targets.find((t) => t.id === ref)?.name ?? a.documents.find((d) => d.id === ref)?.name ?? waitIn(a, ref)?.what ?? null;
    case 'stands': return item ? theStandSaid(item, name) : null;
    case 'due': return item ? item.dueSaid : null;
    case 'files': {
      if (!item) return a.documents.find((d) => d.id === ref)?.[label === 'shows' ? 'shows' : 'name'] ?? null;
      const files = item.files;
      if (label === 'shows') return files.map((f) => f.shows).filter(Boolean).join(' ') || null;
      return files.length ? andList(files.map((f) => f.name)) : 'nothing filed';
    }
    case 'detail': {
      const d = item?.details.find((x) => x.label === label);
      if (!d) return null;
      /* A day kept in figures is said in words, as every day is. */
      const inWords = (v: string) => v.replace(/\b\d{4}-\d{2}-\d{2}\b/g, (x) => aDay(new Date(`${x}T12:00:00Z`), a) ?? x);
      const by = whoSaidIt(d.from, a, name);
      const others = d.alsoSaid.flatMap((x) => { const b = whoSaidIt(x.from, a, name); return b ? [`${b} ${inWords(x.value)}`] : []; });
      return `${inWords(d.value)}${by ? `, as ${by}` : ''}${others.length ? `, though ${andList(others)}` : ''}`;
    }
    case 'wait': { const w = waitIn(a, ref); return w ? theWaitSaid(w, a, name) : null; }
    case 'person': return aPersonIn(a, ref) ? name(ref) : null;
    case 'said': { const l = a.lines.find((x) => x.id === ref); return l ? aDay(l.createdAt, a) : null; }
    case 'count': { const n = (a.checkIn.counts as Record<string, number>)[ref]; return typeof n === 'number' ? String(n) : null; }
    case 'round': return a.checkIn.round?.says ?? null;
    case 'answered': { const names = a.checkIn.answered.map((p) => name(p)).filter((n): n is string => !!n); return names.length ? andList(names) : 'nobody yet'; }
    case 'onTime': {
      const c = a.people.find((p) => p.participantId === ref)?.checkIns;
      if (!c || !c.due) return null;
      return `answered ${c.made} of ${c.due} check-ins, ${c.onTime} of them on time${c.onTimeInARow > 1 ? `, the last ${c.onTimeInARow} in a row` : ''}`;
    }
    case 'nextOpens': return aDay(a.checkIn.nextOpens, a);
    /* Stock is the organisation's, not one check-in's: its last move joins the account in a later part (map §6, F3.7). */
    case 'lastMove': return null;
  }
  return null;
}

/** Two pieces of a sentence, with a space between a word and the next where the writer left none ("7 Januarythe"). */
const joined = (s: string, t: string) => (/[\w.,;:!?)]$/.test(s) && /^[\w(]/.test(t) ? `${s} ${t}` : s + t);
const capital = (s: string) => `${s.charAt(0).toUpperCase()}${s.slice(1)}`;
const ended = (s: string) => { const t = s.trim(); return !t || /[.!?]["”’)]?$/.test(t) ? t : `${t}.`; };
export const isASaid = (x: unknown): x is ASaid => !!x && typeof x === 'object' && typeof (x as ASaid).says === 'string' && Array.isArray((x as ASaid).about);

/** Whether anything but somebody's word shows where it stands. */
const isProven = (i: AnItemsAccount): boolean => i.known === 'shown by a file' || i.known === 'settled by the lead';
/** What nobody has sent proof of, said once for everything it is true of. */
export const whatHasNoProofSaid = (items: readonly AnItemsAccount[]): string | null => {
  const names = items.filter((i) => !i.files.length && !isProven(i)).map((i) => i.name);
  return names.length ? `Nobody has sent proof yet for ${andList(names)}` : null;
};
/** An item's facts as Groundwork says them, each a whole sentence: what a writer says them with, and what the check reads them against. */
export function theItemSaid(i: AnItemsAccount, a: TheAccount, who: WhoIsWho | Named): string[] {
  /* Said from this item as it is given, cut for its reader, never from the same item in a whole account. */
  const it = { ...a, items: [i], waits: i.waits };
  const one = (fact: AFactPart['fact'], label?: string) => theFactSaid({ fact, ref: i.id, ...(label ? { label } : {}) }, it, who);
  const files = one('files');
  return [
    `${i.name} is ${one('stands')}`, one('due'),
    /* A deal whose signed contract became a project (a-contract-in-the-set-up.ts). A board update said "no signed contract on file" for the contract that had set the project up. */
    i.record?.fields?.[THE_PROJECT_OF_A_DEAL] ? `the signed contract for ${i.name} is on file, and its project was set up from it` : null,
    files !== 'nothing filed' ? `${i.name} has ${files} filed on it` : whatHasNoProofSaid([i]), one('files', 'shows'),
    /* "Export permit application's ministry is ...", the label said as a word ("Vessel" is "vessel", and "ETA" stays "ETA"). */
    ...i.details.map((d) => `${i.name}'${/s$/i.test(i.name) ? '' : 's'} ${d.label.replace(/^(?![A-Z]{2,}\b)./, (c) => c.toLowerCase())} is ${one('detail', d.label)}`),
    ...i.waits.map((w) => theFactSaid({ fact: 'wait', ref: w.id }, it, who)),
  ].filter((x): x is string => !!x).map((x) => ended(capital(x)));
}

/**
 * WHAT A LINE IS ABOUT, AND WHERE EACH OF THOSE ITEMS STANDS NOW (the 21 December demo run: the report said "On 7 January, Joseph Mwangi said
 * the packaging approval from the Ministry of Finance came in" with nothing beside it, while the record held the acknowledgement, not the
 * approval). The record ties a line to the item it made and the items it named since (the account's cameFrom and saidSince); each comes
 * with the record's own sentences for it now (theItemSaid). Every writer that reads somebody's words reads them with this beside them.
 */
export function whatALineIsAbout(lineId: string, a: TheAccount, who: WhoIsWho | Named): { id: string; standsNow: string[] }[] {
  return theItemsTiedToALine(lineId, a).map((i) => ({ id: i.id, standsNow: theItemSaid(i, a, who) }));
}

/** The items the record ties a line to: the one it made and the ones it named since. */
export function theItemsTiedToALine(lineId: string, a: Pick<TheAccount, 'items'>): TheAccount['items'] {
  return a.items.filter((i) => i.cameFrom?.id === lineId || i.saidSince.some((l) => l.id === lineId));
}

/** The same, said beside a line a writer reads as text: empty where the record ties the line to no item. */
export function whatALineIsAboutSaid(lineId: string, a: TheAccount, who: WhoIsWho | Named): string {
  const about = whatALineIsAbout(lineId, a, who);
  return about.length ? ` [line ${lineId}, about ${about.map((x) => `[${x.id}], which the record says stands now as follows: ${x.standsNow.join(' ')}`).join(' And about ')}]` : '';
}

/**
 * THE LINE A FACT OF AN ASSESSMENT CAME FROM, WHERE THE RECORD TIES IT TO AN ITEM (recording 15, F2.8). A report on request read Tunde's "Done."
 * as an assessment's fact, with the assessment's own reading beside it ("the reply ... has come in"), and the item, from the account, as
 * "done, as Tunde said"; it wrote that he gave no outcome while Ask and the snapshot said done. The fact's line is the one in the same
 * check-in whose words hold the fact's words, among the lines the record ties to an item; null where none is tied.
 */
export function theItemsLineForAFact(f: { checkInId: string | null; words: string }, a: TheAccount): string | null {
  const same = (t: unknown) => String(t ?? '').toLowerCase().replace(/[.!?\s]+$/, '').replace(/\s+/g, ' ').trim();
  const words = same(f.words);
  if (!words) return null;
  const tied = a.items.flatMap((i) => [i.cameFrom, ...i.saidSince]).filter((l): l is NonNullable<typeof l> => !!l && l.checkInId === f.checkInId);
  return tied.find((l) => same(l.text) === words)?.id ?? tied.find((l) => same(l.text).includes(words))?.id ?? null;
}

/**
 * WHAT IS STILL OPEN, AS THE ACCOUNT SAYS IT (one-source plan, step 4; the 21 December demo run, E). The report kept a still-open list its
 * model wrote, and it said "nobody has named the other two National Assembly bills" while the board and the account held all three. What is
 * still open is the account's (checkIn.stillOpen): each item not done, each wait still waited for and each promise not settled, in this
 * reader's cut, each said by the one renderer.
 */
export function whatIsStillOpenSaid(a: TheAccount, who: WhoIsWho | Named): { ref: string; says: string }[] {
  const name: Named = typeof who === 'function' ? who : (pid) => called(who, pid);
  const said = (ref: string, s: string | null) => (s ? [{ ref, says: ended(capital(s)) }] : []);
  return [
    ...a.checkIn.stillOpen.items.flatMap((id) => { const i = itemIn(a, id); return i ? said(id, `${i.name} is ${theFactSaid({ fact: 'stands', ref: id }, a, name)}`) : []; }),
    ...a.checkIn.stillOpen.waits.flatMap((id) => said(id, theFactSaid({ fact: 'wait', ref: id }, a, name)).map((x) => ({ ...x, says: `${x.says}${whenTheyToldUsOfTheWait(waitIn(a, id), a, name)}` }))),
    ...a.checkIn.stillOpen.promises.flatMap((id) => {
      const p = a.promises.find((x) => x.id === id);
      const by = name(p?.participantId) ?? 'Somebody';
      return p ? said(id, `${by} promised "${p.text.trim().replace(/[.\s]+$/, '')}" on ${aDay(p.createdAt, a)}, and nothing says it is done yet`) : [];
    }),
  ];
}

/** Whether this reader's account holds a thing a sentence is about: its item, wait, person, target, line or document, a file whose content it may read, or a figure of the check-in. */
export const holds = (a: TheAccount, p: AFactPart): boolean => !!itemIn(a, p.ref) || !!waitIn(a, p.ref) || aPersonIn(a, p.ref) || [...a.targets, ...a.lines, ...a.documents].some((x) => x.id === p.ref)
  || a.items.some((i) => i.files.some((f) => f.id === p.ref && f.shows != null)) || theFactSaid(p, a) != null;

/**
 * SEVERAL CHECK-INS READ TOGETHER, for a sentence about more than one of them ("Jabali signed Mavuno for 180,000 dollars, and its four
 * milestones are done": the deal is in one check-in and the milestones in another). Each is already cut for this reader, so together they
 * hold nothing the reader may not read. The check-in's own facts (its round, who answered) are the first one's.
 */
export function theAccountsReadTogether([first, ...rest]: readonly TheAccount[]): TheAccount {
  if (!rest.length) return first;
  const all = <T>(of: (a: TheAccount) => readonly T[]): T[] => [first, ...rest].flatMap((a) => [...of(a)]);
  return { ...first, items: all((a) => a.items), waits: all((a) => a.waits), targets: all((a) => a.targets), promises: all((a) => a.promises), people: all((a) => a.people), lines: all((a) => a.lines), documents: all((a) => a.documents) };
}

/**
 * THE ONE RENDERER OF A SENTENCE: the writer's words, served only to a reader whose account holds every thing the sentence is about. Null,
 * never part of a sentence, where it does not. A line break at its end is kept, so a paragraph stays one.
 */
export function theSentenceSaid(s: ASaid, a: TheAccount): string | null {
  if (a.readByAnAdminOutside || !s.about.every((p) => holds(a, p))) return null;
  return `${ended(s.says.trim())}${/\n+$/.exec(s.says)?.[0] ?? ''}`;
}

/** What the rounds of a check-in are, said once, so a writer never counts them from what was said. */
export const HOW_THE_ROUNDS_STAND = 'How many things the lead wants found out, and each time it was held (check-in 1, check-in 2 and so on), when it opened and who answered it, from the record\'s own count. Groundwork asks about them as a check-in goes, and may not have put one to anybody: never write that one was asked, or that nobody has answered it. Where nothing has come in for it, say that nothing is on record about it yet.';

/**
 * EVERY ROUND OF THE CHECK-IN, AS THE ACCOUNT COUNTS IT (DIL Abuja recording 24, F2.1A and F4.E4A). A report on request was given each check-in
 * as prose, and wrote "nobody has answered the five check-in questions" of a check-in with two questions that Ngozi had answered, and "nobody has
 * answered check-in 2" when Tunde and Ngozi both had. These are the record's own facts, said once: how many things the lead wants found out, and for each
 * round when it opened and who answered it, from checkIn.sessions, among the people this reader's cut holds. `name` null says who answered as a
 * count, for a reader who may know that people answered and not who (a manager outside the check-in).
 */
export function theRoundsSaid(a: TheAccount, name: Named | null, asks: readonly string[] = []): string[] {
  const shown = new Set(a.people.map((p) => p.participantId));
  const rounds = [...a.checkIn.sessions].sort((x, y) => x.number - y.number).map((s) => {
    const people = s.people.filter((p) => shown.has(p.participantId) && p.checkIns.length);
    if (!people.length) return null;
    const opened = people.flatMap((p) => p.checkIns.map((c) => c.opensOn)).filter((d): d is Date => !!d).sort((x, y) => x.getTime() - y.getTime())[0] ?? null;
    const answeredOn = (p: (typeof people)[number]) => p.checkIns.map((c) => c.answeredOn).filter((d): d is Date => !!d).sort((x, y) => x.getTime() - y.getTime())[0] ?? null;
    const did = people.filter((p) => answeredOn(p));
    const notYet = people.filter((p) => !answeredOn(p));
    const head = `Check-in ${s.number}${opened ? ` opened on ${aDay(opened, a)}` : ''}.`;
    if (!name) return `${head} ${did.length} of the ${people.length} ${people.length === 1 ? 'person' : 'people'} asked answered it.`;
    const answered = did.map((p) => `${capital(name(p.participantId) ?? 'Somebody')} answered it on ${aDay(answeredOn(p), a)}.`);
    const waiting = notYet.map((p) => name(p.participantId) ?? 'Somebody');
    return [head, ...answered, waiting.length ? `${capital(andList(waiting))} ${waiting.length === 1 && waiting[0] !== 'you' ? 'has' : 'have'} not answered it.` : ''].filter(Boolean).join(' ');
  }).filter((x): x is string => !!x);
  const questions = asks.map((q) => String(q ?? '').trim()).filter(Boolean);
  const count = questions.length ? [`The lead wants to find out ${questions.length === 1 ? 'one thing' : `${questions.length} things`}. ${questions.map((q) => ended(q)).join(' ')}`] : [];
  return [...count, ...rounds];
}

/** What is kept, as one string: sentences through the one renderer; parts or a string kept before as they were, a missing pointer taking its sentence. */
export function theFactsFilledIn(parts: ASentenceKept | readonly APart[] | readonly ASaid[] | null | undefined, a: TheAccount, who: WhoIsWho = new Map()): string {
  if (parts == null) return '';
  if (typeof parts === 'string') return parts;
  /* An admin outside the check-in reads, in place of a writer's words, its rounds and who answered, as code says them (theRoundsSaid). */
  if (parts.some(isASaid) && a.readByAnAdminOutside) return theRoundsSaid(a, (pid) => called(who, pid)).join(' ');
  if (parts.some(isASaid)) return (parts as readonly ASaid[]).map((s) => theSentenceSaid(s, a) ?? '').reduce((x, y) => (!y ? x : !x || /\s$/.test(x) || /^\s/.test(y) ? x + y : `${x} ${y}`), '').trim();
  const kept: string[] = [];
  let sentence = '';
  let cut = false;
  const ends = () => { if (!cut) kept.push(sentence); sentence = ''; cut = false; };
  for (const p of parts as readonly APart[]) {
    if (isAFact(p)) {
      const said = theFactSaid(p, a, who);
      if (said == null) log.warn(`A sentence was left out, because this reader's account does not hold its ${p.fact} ${p.ref}.`);
      if (said == null) cut = true; else sentence = joined(sentence, sentence.trim() ? said : capital(said));
      continue;
    }
    const text = String((p as { text?: string })?.text ?? '');
    let at = 0;
    for (const m of text.matchAll(/[.!?]+["”’)]*(?:\s+|$)/g)) { sentence += text.slice(at, m.index! + m[0].length); at = m.index! + m[0].length; ends(); }
    sentence = joined(sentence, text.slice(at));
  }
  if (sentence.trim()) ends();
  /* A writer's own "the" before a name the account already says with its own is said once. */
  return kept.reduce(joined, '').replace(/[ \t]{2,}/g, ' ').replace(/ +([,.;:!?])/g, '$1').replace(/\b(the) the\b/gi, '$1').trim();
}

/** What a model gave for a prose field, as sentences: a plain string is one sentence of its own words, checked like any other. */
/** `inThe`: the whole account the writer was given. A ref it does not hold is one the writer made up ("lead"), so it is dropped, never the sentence with it. */
export function theSentencesGiven(x: unknown, inThe?: TheAccount): ASaid[] | null {
  if (typeof x === 'string') return x.trim() ? [{ about: [], says: x }] : null;
  if (!Array.isArray(x)) return null;
  const sentences = x.flatMap((s: any): ASaid[] => {
    if (!s || typeof s !== 'object' || typeof s.says !== 'string') return [];
    const about = (Array.isArray(s.about) ? s.about : []).flatMap((p: any): AFactPart[] => (p && (THE_FACTS as readonly string[]).includes(p.fact) && typeof p.ref === 'string' && p.ref
      /* A person as the writer was given them, "[p-1] Participant A", points at p-1. A figure of the whole check-in is about no one thing. */
      ? [{ fact: p.fact, ref: ['round', 'answered', 'nextOpens'].includes(p.fact) ? p.fact : /^\[([^\]]+)\]/.exec(p.ref)?.[1] ?? p.ref, ...(typeof p.label === 'string' && p.label ? { label: p.label } : {}) }] : []));
    const held = inThe ? about.filter((p: AFactPart) => holds(inThe, p)) : about;
    return held.length || s.says.trim() ? [{ about: held, says: s.says }] : [];
  });
  return sentences.length ? sentences : null;
}

/** The model a writer reads with, which its check reads with too (Gemini, through the project's one client). */
export type AModel = { extract: <R>(system: string, messages: any[], schema: any, options?: any) => Promise<R | null> };

/**
 * THE ONE CHECK, LOGGED ONLY (one-source plan, step 4, 24 December 2026). Every writer hands what it wrote here, each sentence with the
 * reader's record it was written against. The check never holds, drops or asks again: on the live demo run it refused 13 to 23 of 59
 * sentences, most of them true, on every model option, and a dropped sentence left orphans and blank paragraphs. Each refusal is logged as
 * `[sentence-refused] {writer, refs, reason}`, so a run can count them. Never throws.
 */
export async function theCheckLogged(writer: string, written: readonly { cut: TheAccount | null | undefined; sentences: readonly ASaid[] }[], model: AModel, who: WhoIsWho): Promise<void> {
  const byCut = new Map<TheAccount, ASaid[]>();
  for (const w of written) if (w.cut && w.sentences.length) byCut.set(w.cut, [...(byCut.get(w.cut) ?? []), ...w.sentences]);
  await Promise.all([...byCut].map(async ([a, said]) => {
    const found = await whatTheRecordRefuses(said.map((x, n) => ({ id: String(n), said: x })), a, model, { who, writer });
    for (const [n, reason] of found) log.warn(`[sentence-refused] ${JSON.stringify({ writer, refs: said[Number(n)]?.about.map((p) => p.ref) ?? [], reason })}`);
  })).catch((err) => log.warn(`[sentence-check-could-not-run] ${JSON.stringify({ writer, why: err?.message ?? String(err) })}`));
}

/** The most lines, and the most characters of them, the writer is given on a big check-in: the newest are kept. */
const LINES_READ = 200;
const CHARACTERS_READ = 15_000;

/**
 * THE CHECK-IN'S ACCOUNT AS THE WRITER READS IT, as JSON with each thing's id and Groundwork's own sentences for its facts (`said`), so a
 * writer says each fact in the record's words and lists what each sentence is about (one-source plan, step 4; the 21 December demo run,
 * F4.E1: the risk said "only written down" beside a filed acknowledgement). The risk writer, the patterns, Ask and the report read it.
 */
type HowAWriterReads = { day: (d: Date | null | undefined) => string | null; who: (pid: string | null | undefined) => string | null; inWords: (t: string) => string };
/* A line read on its own, not under its item, carries what it is about and where each of those stands now (whatALineIsAbout). */
const aLine = (l: ALineInTheAccount | null, o: HowAWriterReads, a?: TheAccount) => {
  if (!l) return null;
  const about = a ? whatALineIsAbout(l.id, a, theirName(o)) : [];
  return { id: l.id, by: o.who(l.participantId), on: o.day(l.createdAt), said: withoutBankDetails(cleanText(l.text)).replace(/\s+/g, ' ').trim(), ...(about.length ? { about } : {}) };
};
/** Who somebody is called in Groundwork's sentences: their name, without the id the writer is given it with. */
const theirName = (o: HowAWriterReads): Named => (pid) => o.who(pid)?.replace(/^\[[^\]]*\]\s*/, '') ?? null;
/* When a wait began and how it ended are said only in its `said`, the one renderer's sentence. Handed as bare fields beside it, "ended: its
   item was said to be done" lost whose word that was: Ask told Fatima Tunde's wait "ended on Friday 8 January", as a fact (recording 10, F4). */
const aWait = (w: AWaitInTheAccount, a: TheAccount, o: HowAWriterReads) => ({
  id: w.id, waiting: o.who(w.fromParticipantId), on: o.who(w.onParticipantId) ?? w.onLabel, for: w.what, ...(String(w.then ?? '').trim() ? { onceItComes: String(w.then).trim() } : {}),
  open: w.open, said: `${ended(capital(theWaitSaid(w, a, theirName(o))))}${whenTheyToldUsOfTheWait(w, a, theirName(o))}`,
});
const everybody = (a: TheAccount) => (l: ALineInTheAccount) => mayReadTheLine(l as any, EVERYBODY, a.wall.whoSeesTargets);
/** One item as every writer reads it (the risk writer, the patterns and Ask), each fact with the id to point at it by. */
export const anItemAsAWriterReadsIt = (i: AnItemsAccount, a: TheAccount, o: HowAWriterReads) => ({
  id: i.id, name: i.name, kind: i.kind, owner: o.who(i.ownerParticipantId),
  /* Where it stands and what that rests on, in the one sentence the `stands` fact is said in: never the bare stage words and a label (`known`)
     beside it, which the writer pasted as "while it is still written down, and last spoken of on Thursday 7 January, as shown by a file" (recording 13, F4). */
  stands: theStandSaid(i, theirName(o)), stoodBefore: [...new Set(i.stood.slice(0, -1).map((x) => whereItStandsInWords(x.stage)))].filter((x) => x !== i.standsSaid),
  proven: isProven(i), due: i.dueSaid, ...(i.due?.fromTarget ? { dueIsTheTargets: true } : {}),
  details: i.details.map((d) => ({ label: d.label, value: o.inWords(d.value), ...(d.alsoSaid.length ? { alsoSaid: d.alsoSaid.map((x) => o.inWords(x.value)) } : {}) })),
  files: i.files.map((f) => ({ id: f.id, name: f.name, ...(f.shows ? { shows: f.shows } : {}), filedBy: o.who(f.filedBy), on: o.day(f.on) })),
  waits: i.waits.map((w) => aWait(w, a, o)),
  cameFrom: i.cameFrom && everybody(a)(i.cameFrom) ? aLine(i.cameFrom, o) : null,
  saidSince: i.saidSince.filter(everybody(a)).map((l) => aLine(l, o)),
  said: theItemSaid(i, a, theirName(o)),
});

/** The lead's reading also holds the waits on no item, and what `also` adds to each item. */
export function theAccountAsAWriterReadsIt(a: TheAccount, items: readonly AnItemsAccount[], o: HowAWriterReads & { forTheLead: boolean; also?: (i: AnItemsAccount) => Record<string, unknown> }): string {
  const lines: ReturnType<typeof aLine>[] = [];
  let length = 0;
  for (const l of a.lines.filter(everybody(a)).sort((x, y) => y.createdAt.getTime() - x.createdAt.getTime()).slice(0, LINES_READ)) {
    length += l.text.length;
    if (lines.length && length > CHARACTERS_READ) break;
    lines.unshift(aLine(l, o, a));
  }
  return JSON.stringify({
    items: items.map((i) => ({ ...anItemAsAWriterReadsIt(i, a, o), ...(o.forTheLead ? o.also?.(i) : {}) })),
    ...(o.forTheLead ? { waitsOnNoItem: a.waits.filter((w) => !w.workItemId).map((w) => aWait(w, a, o)) } : {}),
    said: lines,
  });
}

/** The items, the waits on no item and the targets as every writer reads them, each person as [id] and what they are called. */
export function theItemsAsAWriterReadsThem(a: TheAccount, who: WhoIsWho): string {
  const o: HowAWriterReads = {
    day: (d) => aDay(d, a), who: (pid) => (pid ? `[${pid}] ${called(who, pid) ?? 'somebody'}` : null),
    inWords: (t) => t.replace(/\b\d{4}-\d{2}-\d{2}\b/g, (x) => aDay(new Date(`${x}T12:00:00Z`), a) ?? x),
  };
  return JSON.stringify({
    items: a.items.map((i) => anItemAsAWriterReadsIt(i, a, o)), waitsOnNoItem: a.waits.filter((w) => !w.workItemId).map((w) => aWait(w, a, o)),
    /* Each target with its id, so a sentence about one lists it by id, never by its name. */
    targets: a.targets.map((t) => ({ id: t.id, name: t.name, ...(t.target != null ? { target: t.target } : {}), ...(t.count != null ? { count: t.count } : {}) })),
  });
}

/** One sentence the check reads: its id and the sentence. */
export interface ASentenceChecked { id: string; said: ASaid }

/** What the record says of each thing a sentence is about, in Groundwork's own sentences: what the check reads the sentence against. */
function whatTheRecordSaysOf(about: readonly AFactPart[], a: TheAccount, who: WhoIsWho) {
  return [...new Set(about.map((p) => p.ref))].map((ref) => {
    const item = itemIn(a, ref);
    if (item) return { id: ref, said: theItemSaid(item, a, who) };
    const line = a.lines.find((l) => l.id === ref);
    if (line) return { id: ref, said: [aLineSaid(line, a, who)] };
    const file = [...a.documents, ...a.items.flatMap((i) => i.files)].find((f) => f.id === ref);
    if (file) return { id: ref, said: [file.name, ...(file.shows ? [file.shows] : [])] };
    return { id: ref, said: about.filter((p) => p.ref === ref).map((p) => theFactSaid(p, a, who)).filter(Boolean) };
  });
}

/** A line as the record says it: who said it, on which day, in their words. */
const aLineSaid = (l: ALineInTheAccount, a: TheAccount, who: WhoIsWho) => `On ${aDay(l.createdAt, a)}, ${called(who, l.participantId) ?? 'somebody'} said "${withoutBankDetails(cleanText(l.text))}".`;

/** The whole record in Groundwork's own sentences: each item's facts, each wait, and each line with its day. What a check reads a writer's words against. */
export function theRecordInSentences(a: TheAccount, who: WhoIsWho): string[] {
  return [...a.items.flatMap((i) => theItemSaid(i, a, who)), ...a.waits.map((w) => `${ended(capital(theWaitSaid(w, a, (pid) => called(who, pid))))}${whenTheyToldUsOfTheWait(w, a, (pid) => called(who, pid))}`), ...a.lines.map((l) => aLineSaid(l, a, who))];
}

/** Everything in the record by id, so the check can see a thing a sentence speaks of without listing it. */
const everythingInTheRecord = (a: TheAccount, who: WhoIsWho) => [
  ...a.items.map((i) => `[${i.id}] ${i.name}`), ...a.waits.map((w) => `[${w.id}] ${theWaitSaid(w, a, (pid) => called(who, pid))}`),
  ...[...new Set([...a.people.map((p) => p.participantId), ...a.waits.flatMap((w) => [w.fromParticipantId, w.onParticipantId])])].flatMap((pid) => (pid && called(who, pid) ? [`[${pid}] ${called(who, pid)}`] : [])),
  ...[...new Map([...a.documents, ...a.items.flatMap((i) => i.files)].map((f) => [f.id, `[${f.id}] ${f.name}`])).values()],
];

export const THE_WRITERS_CHECK_PROMPT = `You check sentences a writer wrote for people to read, before they are kept. Each sentence comes with the ids it lists and what the record says about each of them. Everything in the record is listed by id, with today's date.

Refuse a sentence only for one of these two reasons, and only with its evidence:
- contradicts: it says something that a sentence of the record says differently, such as a thing being done, received, approved, paid, sent or signed where the record says it is under way, not done or not an approval, an acknowledgement called an approval, or a different day, figure, holder or place. Give that sentence of the record, copied word for word, in record_says.
- not_listed: it says a fact about an item, a wait or a file in the record whose id is not in its lists. A sentence whose lists are empty and that says how any item, wait or file stands, when it is due, who is waiting on what, or what was filed, is this. Give that thing's id in id. A person is never this reason.

Everything else is kept. Saying what the record says in other words is kept. Naming a thing by its name is kept: "the packaging approval" is the item's name and says nothing about whether it was approved. Saying that something is not yet approved, not on record, or only somebody's word is kept. Saying what somebody said, with the day they said it, is kept, as long as it is told as what they said. What follows from the facts, why it matters, what to do, and questions are kept.

Give no finding where there is none. Most sentences have none.`;

export const THE_WRITERS_CHECK_SCHEMA = {
  name: 'the_writers_check',
  description: 'Each sentence refused, with its evidence.',
  input_schema: {
    type: 'object',
    properties: {
      found: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            sentence: { type: 'integer', description: 'The number of the sentence.' },
            reason: { type: 'string', enum: ['contradicts', 'not_listed'] },
            record_says: { type: 'string', description: 'For contradicts: the sentence of the record it contradicts, word for word.' },
            id: { type: 'string', description: 'For not_listed: the id of the thing it says a fact about without listing it.' },
            says: { type: 'string', description: 'One plain sentence: what the record says instead, or which thing it speaks of without listing it.' },
          },
          required: ['sentence', 'reason', 'says'],
        },
      },
    },
    required: ['found'],
  },
} as const;

/**
 * THE ONE CHECK, for every writer (one-source plan, step 4; the 21 December demo run: "the packaging approval from the Ministry of Finance
 * has been received", where the record was corrected to acknowledged). Code refuses a sentence about a thing this reader's record does not
 * hold. The model reads the rest, all at once, on the quick model with no thinking, each sentence against what the record says of the things
 * it lists, and refuses only what the record contradicts or a fact about a thing it does not list, each with its evidence. A finding is kept
 * only where its evidence is there: the record's sentence it cites is one the check was given, or the thing it names is in the record and
 * neither listed nor filed or waited for on something listed. The record is read as corrected, so a correction is one of its facts already.
 * Returns each refused sentence's id with its reason. Where the model gave no answer it logs that the check could not run, and refuses
 * only what code refused.
 */
export async function whatTheRecordRefuses(sentences: readonly ASentenceChecked[], a: TheAccount, model: AModel, o: { who?: WhoIsWho; writer?: string } = {}): Promise<Map<string, string>> {
  const who = o.who ?? new Map();
  const why = new Map<string, string>();
  for (const x of sentences) {
    const out = x.said.about.filter((p) => !holds(a, p)).map((p) => p.ref);
    if (out.length) why.set(x.id, `It lists ${andList(out)}, which this reader's record does not hold.`);
  }
  const read = sentences.filter((x) => !why.has(x.id) && x.said.says.trim());
  if (!read.length) return why;
  const given = read.map((x, n) => ({ sentence: n + 1, says: x.said.says.trim(), lists: [...new Set(x.said.about.map((p) => p.ref))], about: whatTheRecordSaysOf(x.said.about, a, who) }));
  const everything = everythingInTheRecord(a, who);
  const content = `${todayIs(a.asOf, theDayZone())}\n\nEVERYTHING IN THE RECORD, by id:\n${everything.join('\n')}\n\nTHE SENTENCES:\n${JSON.stringify(given)}`;
  let found: { found?: { sentence?: unknown; reason?: unknown; record_says?: unknown; id?: unknown; says?: unknown }[] } | null;
  let failed = 'the model gave no answer';
  found = await Promise.resolve().then(() => model.extract<typeof found>(THE_WRITERS_CHECK_PROMPT, [{ role: 'user', content }], THE_WRITERS_CHECK_SCHEMA, { fast: true, thinkingBudget: 0 }))
    .catch((err: any) => { failed = err?.message ?? failed; return null; });
  if (!found || !Array.isArray(found.found)) {
    log.warn(`[sentence-check-could-not-run] ${JSON.stringify({ writer: o.writer ?? 'A writer', why: failed })}`);
    return why;
  }
  const things = new Set([...a.items.map((i) => i.id), ...a.waits.map((w) => w.id), ...a.documents.map((d) => d.id), ...a.items.flatMap((i) => i.files.map((f) => f.id))]);
  const listed = (x: ASentenceChecked) => new Set(x.said.about.flatMap((p) => { const i = itemIn(a, p.ref); return [p.ref, ...(i ? [...i.files.map((f) => f.id), ...i.waits.map((w) => w.id)] : [])]; }));
  const plain = (t: string) => t.replace(/\s+/g, ' ').trim().replace(/[.\s]+$/, '');
  const theRecordsWords = plain([...everything, ...given.flatMap((g) => g.about.flatMap((t) => t.said))].join(' '));
  for (const f of found.found) {
    const x = read[Number(f?.sentence) - 1];
    if (!x) continue;
    const shown = f?.reason === 'contradicts' ? !!f.record_says && theRecordsWords.includes(plain(String(f.record_says))) : things.has(String(f?.id)) && !listed(x).has(String(f?.id));
    if (shown) why.set(x.id, String(f?.says ?? '').trim() || 'The record does not hold what it says.');
  }
  return why;
}

/**
 * THE ONE WRAPPER FOR WHAT IS SERVED OR SENT: the check-in's account built now, cut for each reader, its pointers filled in with each
 * person's letter, and the names this reader may read put in for the letters (withNames, the wrapper that already did this for reports).
 * theFillerFor builds the account once, for a page that serves several things from one check-in.
 */
export async function theFillerFor(prisma: any, groundId: string, now: Date = new Date()): Promise<(reader: AnAccountsReader, stored: ASentenceKept | null | undefined) => string> {
  return (await theAccountAndItsFiller(prisma, groundId, now)).fill;
}

/** The same, with the account it fills from, for a reader that also reads the account itself (a numbered thing's stage history); `read` is that account, where the reader has it already. */
export async function theAccountAndItsFiller(prisma: any, groundId: string, now: Date = new Date(), asOf: Date | null = null, read: TheAccount | null = null): Promise<{ account: TheAccount; fill: (reader: AnAccountsReader, stored: ASentenceKept | null | undefined) => string; stillOpen: (reader: AnAccountsReader) => string[] }> {
  const [account, ground, parties] = await Promise.all([
    read ?? theAccountOf(prisma, groundId, now, asOf ? { asOf } : {}),
    Promise.resolve(prisma?.ground?.findUnique?.({ where: { id: groundId }, select: { peersVisibleToEachOther: true } })).catch(() => null),
    Promise.resolve(prisma?.groundParticipant?.findMany?.({ where: { groundId }, ...everybodyTheLettersBelongTo() })).catch(() => []),
  ]);
  const everybody = (parties ?? []) as LabelParty[];
  const labels = labelsForParties(everybody);
  const named = (reader: AnAccountsReader, filled: string) => {
    const viewer = readsWithNamesOf({ viewerIsLead: reader.runsIt, viewerParticipantId: reader.participantId, parties: everybody });
    return withNames(filled, namesVisibleTo(viewer, everybody, ground?.peersVisibleToEachOther ?? undefined), labels.values());
  };
  const fill = (reader: AnAccountsReader, stored: ASentenceKept | null | undefined) => (stored == null ? '' : named(reader, theFactsFilledIn(stored, theAccountForThisReader(account, reader), labels)));
  /* What is still open, said to this reader, with the names they may read. */
  const stillOpen = (reader: AnAccountsReader) => whatIsStillOpenSaid(theAccountForThisReader(account, reader), labels).map((o) => named(reader, o.says));
  return { account, fill, stillOpen };
}

/**
 * THE REPORT'S SHARED PICTURE, ITS FACTS FILLED FOR THIS READER (one-source plan, step 4, part 6): the one filler every page, list and mail
 * that serves a stored picture reads it through. A picture kept as parts is filled from the check-in's account as this reader's cut holds
 * it, as the check-in stood on the day the picture was taken (asOf, a round's takenAt) or as it stands now; each person stays their letter,
 * which the wrapper that serves it turns into the name this reader may read. A picture kept as words is served as it was. The parts are
 * never served.
 */
export async function thePictureFilledFor<T extends Record<string, any> | null | undefined>(prisma: any, groundId: string, row: T, reader: AnAccountsReader, asOf?: Date | null, parties?: readonly LabelParty[]): Promise<T> {
  if (!row || typeof row !== 'object') return row;
  const { sharedPictureParts, ...rest } = row as Record<string, any>;
  const fills = Array.isArray(sharedPictureParts) && sharedPictureParts.length > 0;
  const network = rest.networkPicture && typeof rest.networkPicture === 'object' ? rest.networkPicture : null;
  const differences = Array.isArray(rest.divergences) && rest.divergences.some(citesLines) ? rest.divergences : null;
  if (!fills && !network && !differences) return ('sharedPictureParts' in row ? rest : row) as T;
  const [account, everybody] = await Promise.all([
    theAccountOf(prisma, groundId, new Date(), asOf ? { asOf: new Date(asOf) } : {}),
    parties ?? Promise.resolve(prisma?.groundParticipant?.findMany?.({ where: { groundId }, ...everybodyTheLettersBelongTo() })).catch(() => []),
  ]);
  const cut = theAccountForThisReader(account, reader);
  const held = differences ? theDifferencesHeld(differences, cut) : Array.isArray(rest.divergences) ? rest.divergences : null;
  return {
    ...rest,
    ...(fills ? { sharedPicture: theFactsFilledIn(sharedPictureParts as ASentenceKept, cut, labelsForParties((everybody ?? []) as LabelParty[])) } : {}),
    /* And the network picture and the differences, held to the same account in the same pass (D-02-R32-01, D-02-R31-03). */
    ...(network ? { networkPicture: { ...theNetworkPictureHeld(network, cut), ...(held ? { whereTheyWantDifferentThings: theDifferencesAsTheNetworkSaysThem(held) } : {}) } } : {}),
    ...(differences ? { divergences: held } : {}),
  } as unknown as T;
}

/*
 * A DIFFERENCE IS SERVED ONLY WHILE THE RECORD HOLDS THE LINES ITS SIDES CITE (retest 31, D-02-R31-03). Each side of a difference is the
 * lines it cites (each-side-is-the-lines-it-cites), and a line its person put right or took back is no longer on the record. Achieng took
 * back "the certificate itself landed yesterday afternoon, Friday", and round 1 still set it against Musa's "the broker has not released the
 * PDF yet", as a round is kept once and never written again. By the rule every sentence is served by (holds), as the account stands for the
 * round's day with every later correction in it. A side kept before sides cited their lines is served as it was.
 */
/*
 * WHERE PEOPLE DIFFER HAS ONE OWNER: THE REPORT'S DIFFERENCES (retest 34, D-02-R31-02, D-02-R34-01). The network read wrote a list of its
 * own, from a second model read with no check on its sides, and the board's "Where they want different things" served it: Achieng's board
 * set her Friday signing against Kevin's Wednesday "not signed", and her taken-back "Musa has the PDF" against Musa, beside the quick read's
 * "Nobody sees anything differently", which reads the report's differences. The list is now the report's differences, each side its own
 * person's lines and held to the record, said in the network picture's shape.
 */
export function theDifferencesAsTheNetworkSaysThem(divergences: readonly any[]): { topic: string; onePosition: string; theOther: string; whyItMatters: string | null }[] {
  const viewOf = (p: any) => String(p?.view ?? p?.position ?? p?.says ?? '').trim();
  return divergences.filter((d) => d && typeof d === 'object').map((d) => {
    const sides = (Array.isArray(d.positions) ? d.positions : Array.isArray(d.perspectives) ? d.perspectives : []).map(viewOf).filter(Boolean);
    return { topic: String(d.topic ?? '').trim(), onePosition: sides[0] ?? '', theOther: sides.slice(1).join(' '), whyItMatters: String(d.atStake ?? d.whyItMatters ?? '').trim() || null };
  }).filter((d) => d.topic && d.onePosition && d.theOther);
}

const citesLines = (d: any): boolean => (Array.isArray(d?.positions) ? d.positions : []).some((p: any) => Array.isArray(p?.lines) && p.lines.length);
export function theDifferencesHeld<D>(divergences: readonly D[], a: TheAccount): D[] {
  return divergences.filter((d: any) => (Array.isArray(d?.positions) ? d.positions : [])
    .every((p: any) => (Array.isArray(p?.lines) ? p.lines : []).every((id: unknown) => typeof id !== 'string' || holds(a, A_LINE(id)))));
}

export async function servedTo(prisma: any, reader: AnAccountsReader, groundId: string, stored: ASentenceKept | null | undefined, now: Date = new Date()): Promise<string> {
  return stored == null ? '' : (await theFillerFor(prisma, groundId, now))(reader, stored);
}

/*
 * THE NETWORK PICTURE RESTS ON THE RECORD'S LINES, AND IS SERVED ONLY WHERE THE RECORD STILL HOLDS THEM (retest 32, D-02-R32-01).
 *
 * The network picture was kept as words with nothing pointing at the record, so a line put right or taken back after it was written was
 * still said until the next write landed: Wairimu put the plug heads right to Wednesday, and for the ten minutes the report's write took,
 * and longer on a busy day, the report and the board's read of the answers still said "the following Thursday". The shared picture had
 * no such gap, as each of its sentences lists what it is about and is served only where the account holds it (theSentenceSaid). The
 * network read now lists, for each sentence of its picture and each entry, the lines it is read from; they are kept as `about`, and served
 * by the same rule (holds): a sentence or an entry resting on a line the record no longer holds is not served.
 */
const A_LINE = (ref: string): AFactPart => ({ fact: 'said', ref });
const theLinesOf = (x: any, inThe: TheAccount): AFactPart[] => (Array.isArray(x?.lines) ? x.lines : [])
  .filter((id: unknown): id is string => typeof id === 'string' && !!id.trim()).map((id: string) => A_LINE(id.trim())).filter((p: AFactPart) => holds(inThe, p));

/** As the network read is kept: its picture as sentences beside the words, and each entry with the lines it rests on, those the record holds. */
export function theNetworkPictureAsKept(read: any, inThe: TheAccount): any {
  if (!read || typeof read !== 'object') return read;
  const kept: any = {};
  for (const [k, v] of Object.entries(read)) {
    if (k === 'thePicture' && Array.isArray(v)) {
      const sentences: ASaid[] = v.filter((s: any) => typeof s?.says === 'string' && s.says.trim()).map((s: any) => ({ about: theLinesOf(s, inThe), says: s.says.trim() }));
      kept.thePicture = sentences.map((s) => ended(s.says)).join(' ');
      kept.thePictureSentences = sentences;
    } else if (Array.isArray(v)) {
      kept[k] = v.map((e: any) => {
        if (!e || typeof e !== 'object') return e;
        const { lines: _lines, ...rest } = e;
        return Array.isArray(_lines) ? { ...rest, about: theLinesOf(e, inThe) } : rest;
      });
    } else kept[k] = v;
  }
  return kept;
}

/** The network picture as this reader's account holds it: a sentence or an entry resting on a line it no longer holds is left out. */
export function theNetworkPictureHeld(kept: any, a: TheAccount): any {
  if (!kept || typeof kept !== 'object') return kept;
  const stands = (about: unknown) => !Array.isArray(about) || (about as AFactPart[]).every((p) => holds(a, p));
  const served: any = {};
  for (const [k, v] of Object.entries(kept)) {
    if (k === 'thePictureSentences') continue;
    if (k === 'thePicture' && Array.isArray(kept.thePictureSentences)) {
      served.thePicture = (kept.thePictureSentences as ASaid[]).filter((s) => stands(s?.about)).map((s) => ended(String(s.says ?? ''))).filter(Boolean).join(' ');
    } else if (Array.isArray(v)) {
      served[k] = v.filter((e: any) => !e || typeof e !== 'object' || stands(e.about)).map((e: any) => (e && typeof e === 'object' && 'about' in e ? (({ about: _about, ...rest }) => rest)(e) : e));
    } else served[k] = v;
  }
  return served;
}

/*
 * WHAT A CHECK CHANGED KEEPS WHAT ITS SENTENCES WERE ABOUT (retest 31, D-02-R31-03). The checks that run after a writer (the quotes, the
 * numbers, a correction's figures, the reader's side) change words in the picture. Where one did, the picture was kept as the words it was
 * left in, with no pointer at the record: 50 of the 84 reports and 13 of the 41 rounds on the 20-day bed, round 1 of D2U2 among them, so a
 * line taken back after was still said there, as nothing tied the sentence to it. Now each sentence the checks left as written is kept as
 * written, and the words a check changed are kept as one sentence about everything the sentences they came from were about, so they are
 * served only while the record holds all of it. A sentence a check took out, with nothing in its place, goes. Where no sentence of the
 * writer's is left as written, the picture is no longer theirs, and null says it is kept as words.
 */
export function theSentencesKeptIn(final: string, written: readonly ASaid[], a: TheAccount): ASaid[] | null {
  const kept: ASaid[] = [];
  let at = 0;
  let matched = 0;
  let changed: AFactPart[] = [];
  /* The words between two sentences left as written, with the space around them kept as its own part, so a paragraph stays one. */
  const between = (text: string) => {
    const [, before, words, after] = /^(\s*)([\s\S]*?)(\s*)$/.exec(text) ?? ['', '', text, ''];
    if (before) kept.push({ about: [], says: before });
    if (words) kept.push({ about: [...new Map(changed.map((p) => [JSON.stringify(p), p])).values()], says: words });
    if (after && words) kept.push({ about: [], says: after });
    changed = [];
  };
  for (const s of written) {
    if (!s.says.trim()) continue;
    const said = theSentenceSaid(s, a);
    const core = said?.trimEnd() ?? '';
    const found = core ? final.indexOf(core, at) : -1;
    if (found < 0) { changed.push(...s.about); continue; }
    between(final.slice(at, found));
    kept.push({ about: s.about, says: core });
    at = found + core.length;
    matched += 1;
  }
  between(final.slice(at));
  return matched ? kept : null;
}

import { runsItForAPattern } from '../patterns/who-reads-a-pattern';
import { theSentencesWithTheSpaceAfter } from '../../common/sentences';
import { whatEachPersonSaidInOurWords, theSectionsInOurWords } from './colleagues-exact-words-stay-with-the-manager';
import { THEIR_OWN_WORDS_ON_THE_BOARD, THEIR_OWN_WORDS_IN_A_REPORT, type APath } from '../board/their-own-words-stay';
import { theRecordAQuoteMayComeFromByParticipant } from './a-quote-built-at-the-read';
import { saidWithoutTheirWords } from '../board/what-each-person-said-is-in-their-name';

/**
 * WHO READS PEOPLE'S EXACT WORDS, AND WHAT EVERYBODY ELSE READS (Hafsah's decision, 22 November 2026: an admin outside a check-in gets a
 * summary, never a member's exact words).
 *
 * The rule lived on the session report alone (reports.service.ts, `readsInOurWords`), while the board let every admin of the organisation
 * read everything and the report read an admin as the lead. Amina, an admin who is not on the check-in and did not set it up, read people's
 * exact words, the coaching for each person and each person's history on /board and /report. This is the one rule, and the one change it
 * makes, for every page that serves a check-in: the board, the report and the session report.
 *
 * WHO READS THEIR EXACT WORDS: the people in the check-in, the person who runs it, and the admin who set it up for them (they run it, as
 * decision 60 point 4 and decision 58 say). Nobody else, however senior: an admin or a manager outside it reads Groundwork's own words.
 * Nothing here narrows what the lead or the people in the check-in read.
 */
export interface ACheckInsDoor {
  initiatorId: string | null;
  createdByUserId?: string | null;
  participants?: readonly { userId?: string | null; leftAt?: Date | string | null }[] | null;
}

export function readsTheirExactWords(ground: ACheckInsDoor | null | undefined, userId: string | null | undefined): boolean {
  if (!ground || !userId) return false;
  if (runsItForAPattern(ground as any, userId)) return true;
  return (ground.participants ?? []).some((p) => !!p?.userId && p.userId === userId && !p.leftAt);
}

/**
 * WHAT A READER OUTSIDE THE CHECK-IN IS NOT SERVED. Each person's coaching and history, and what Groundwork says to try next with them,
 * are about one person, from their words: the summary does not hold them.
 */
const ABOUT_ONE_PERSON = ['coaching', 'personHistory', 'couldTry', 'mySoftSpots', 'myRows', 'probes', 'theJudgement'] as const;

/** Every field that is a person's own words, on a board and in a report. */
const THEIR_OWN_WORDS: readonly APath[] = [...THEIR_OWN_WORDS_ON_THE_BOARD, ...THEIR_OWN_WORDS_IN_A_REPORT];

function withoutThe(value: any, path: APath): any {
  if (value === null || typeof value !== 'object') return value;
  const [step, ...rest] = path;
  if (step === '*') return Array.isArray(value) ? (rest.length ? value.map((v) => withoutThe(v, rest)) : []) : value;
  if (Array.isArray(value) || !(step in value)) return value;
  if (!rest.length) { const { [step]: _gone, ...kept } = value; return kept; }
  return { ...value, [step]: withoutThe(value[step], rest) };
}

/** Where people disagree, who and about what stays; what each side said in their own words does not. */
function theSidesWithoutTheirWords(divergence: any): any {
  if (!divergence || typeof divergence !== 'object' || !Array.isArray(divergence.items)) return divergence;
  const side = (s: any) => { if (!s || typeof s !== 'object') return s; const { view: _v, position: _p, quote: _q, ...kept } = s; return kept; };
  return { ...divergence, items: divergence.items.map((d: any) => ({ ...d, ...(Array.isArray(d?.positions) ? { positions: d.positions.map(side) } : {}), ...(Array.isArray(d?.perspectives) ? { perspectives: d.perspectives.map(side) } : {}) })) };
}

/**
 * A SERVED PAGE IN GROUNDWORK'S OWN WORDS, for a reader who does not read people's exact words. The facts, the counts, the risks and what
 * needs deciding stay; every line that is somebody's own words goes, every quotation inside Groundwork's sentences goes, and what is about
 * one person (their coaching, their history) is not served. The same for a board, a report and a session report.
 */
/*
 * AND A LINE OF THEIRS WITH ITS QUOTATION MARKS TAKEN OFF IS STILL THEIR WORDS. A summary can carry a person's line word for word with no
 * marks round it ("Rukia said The price list went out to all four shops on Monday."), where no quotation can be found. Every sentence that
 * holds a line of the record word for word is left out for this reader. A fixed rule, because it is about what is seen (fix rule 4).
 */
const asWords = (t: string) => t.toLowerCase().replace(/[“”"'‘’]/g, '').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
const NOT_PROSE = /^(label|participantLabel|who|on|from|fieldId|code|status|type|band|tone)$|Id$|Ids$/;
/*
 * A QUOTATION IS TAKEN OUT WITH WHAT IT WAS PART OF. One set between commas goes with its commas ("Has Femi Okonkwo's commitment, "I will
 * call them again", happened" reads "Has Femi Okonkwo's commitment happened"); any other takes its whole sentence with it, so what is left
 * is a finished sentence of Groundwork's own and never a stand-in such as "A colleague described this differently.". A quotation is three
 * words or more inside quotation marks; a two-word title in marks is not anybody's line.
 */
const A_QUOTATION = /“[^”]*”|"[^"]*"|‘[^’]*’/g;
const isALine = (q: string) => q.slice(1, -1).trim().split(/\s+/).filter(Boolean).length >= 3;
function withoutQuotations(text: string): string {
  if (!A_QUOTATION.test(text)) return text;
  A_QUOTATION.lastIndex = 0;
  const held: string[] = [];
  const marked = text
    .replace(new RegExp(`,\\s*(?:${A_QUOTATION.source})\\s*,\\s*`, 'g'), (m) => (isALine(m.slice(m.search(/[“"‘]/), m.search(/[”"’]\s*,\s*$/) + 1)) ? ' ' : m))
    /* A quotation that ends its own sentence ("... went out.") ends the sentence it sits in. */
    .replace(A_QUOTATION, (q) => (isALine(q) ? `\u0000${held.push(q) - 1}\u0000${/[.!?]$/.test(q.slice(1, -1).trim()) ? '.' : ''}` : q));
  if (!held.length) return marked.replace(/ {2,}/g, ' ');
  return (marked.match(/[^.!?\u0000]*(?:\u0000\d+\u0000[^.!?\u0000]*)*[.!?]*\s*/g) ?? [marked])
    .filter((piece) => !piece.includes('\u0000'))
    .join('').replace(/ {2,}/g, ' ').trim();
}

function withoutSentencesHolding(value: any, lines: readonly string[]): any {
  const walk = (v: any): any => {
    if (typeof v === 'string') {
      const said = withoutQuotations(v);
      if (!lines.some((l) => asWords(said).includes(l))) return said;
      /* Whole sentences, by the one splitter, so a sentence is never cut at a question mark inside a quotation (N2: D-02-R11-01). */
      return theSentencesWithTheSpaceAfter(said).filter((s) => !lines.some((l) => asWords(s).includes(l))).join('').trim();
    }
    if (v === null || v === undefined || v instanceof Date) return v;
    /* A line of a list that was nothing but their words goes with them: the list is not left holding an empty line. */
    if (Array.isArray(v)) return v.map(walk).filter((x, i) => !(typeof x === 'string' && !x.trim() && typeof v[i] === 'string' && v[i].trim()));
    if (typeof v === 'object') return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, NOT_PROSE.test(k) ? x : walk(x)]));
    return v;
  };
  return walk(value);
}

/** The same, with every line of the check-in's record read first, for a page served from a route. */
export async function inOurWordsOn<T>(prisma: any, groundId: string, served: T): Promise<T> {
  const record = await theRecordAQuoteMayComeFromByParticipant(prisma, groundId).catch(() => new Map<string, string[]>());
  return inOurWords(served, [...record.values()].flat());
}

export function inOurWords<T>(served: T, theirLines: readonly string[] = []): T {
  if (!served || typeof served !== 'object' || Array.isArray(served)) return served;
  let out: any = { ...(served as any) };
  for (const k of ABOUT_ONE_PERSON) delete out[k];
  for (const path of THEIR_OWN_WORDS) if (path[0] !== 'whoOwnsWhat') out = withoutThe(out, path);
  /* Each line under "Who owns what" says what kind of thing the person said, in Groundwork's words (saidWithoutTheirWords), once each:
     a line of theirs is never served with its words gone and nothing in their place. The line says its kind, so the board does not say it
     again under it (`itsKindIsSaid`, as what-each-person-said-is-in-their-name.ts marks it): "Musa Kiprono has reported progress." once,
     never with "This is progress Musa Kiprono reported." under it (D-238). */
  if (Array.isArray(out.whoOwnsWhat)) out.whoOwnsWhat = out.whoOwnsWhat.map((row: any) => (row && Array.isArray(row.items) ? {
    ...row,
    /* With what it was about, in Groundwork's words, where the record keeps a summary of it (D-238): never their words. */
    /* A line with no summary is said only where it is all the record holds of that kind for them: beside a line of the same kind that says
       what it was about, a bare "Musa Kiprono has reported progress." tells the reader nothing more (D-238, D-354W, retest 10). */
    items: row.items.filter((it: any) => !it || typeof it !== 'object' || String(it.summary ?? '').trim()
      || !row.items.some((x: any) => x && x !== it && x.type === it.type && String(x.summary ?? '').trim())).map((it: any) => {
      if (!it || typeof it !== 'object') return it;
      const { summary, ...line } = it;
      const about = String(summary ?? '').trim().replace(/[.\s]+$/, '');
      /* The read writes the summary as one whole sentence (the assessment's `areas.item`), so it is said as written, after the kind
         (D-354W, retest 9): putting "It is about" in front of it broke names ("mV Simba", "johannesburg") and clauses. */
      return { ...line, text: `${saidWithoutTheirWords(String(row.name ?? '').trim() || 'A colleague', it.type)}${about ? ` ${about.charAt(0).toUpperCase()}${about.slice(1)}.` : ''}`, itsKindIsSaid: true };
    })
      .filter((it: any, i: number, all: any[]) => !it || typeof it !== 'object' || all.findIndex((x: any) => x?.text === it.text) === i),
  } : row));
  /* The session report's "What each person said" and its themed sections, the same way the session report always said them. */
  if (Array.isArray(out.whatEachPersonSaid)) {
    out.whatEachPersonSaid = whatEachPersonSaidInOurWords(out.whatEachPersonSaid);
    if (Array.isArray(out.sections)) out.sections = theSectionsInOurWords(out.sections);
  }
  if (out.divergence) out.divergence = theSidesWithoutTheirWords(out.divergence);
  const lines = [...new Set(theirLines.map((l) => asWords(String(l ?? ''))).filter((l) => l.length >= 16))];
  return withoutSentencesHolding(out, lines) as T;
}

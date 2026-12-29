/**
 * THE YEAR-END FILES, WRITTEN FROM THE ONE CONTENT (Ebele, increment 4).
 *
 *   report            editable DOCX, and a PDF of the same words
 *   presentation      editable PPTX
 *   register          editable XLSX (with the evidence index as its second sheet), and a short readable DOCX and PDF
 *   evidence index    its own DOCX, so it can be sent on its own
 *
 * Each writer only lays out what `the-year-end-content.ts` already says, so a line that is in one file is in the others. Nothing here
 * adds a claim. Each kind of file is built by the one builder for it (files/one-builder-per-format.ts), which a report on request uses too.
 */
import { aDocumentsName } from '../documents/a-documents-name';
import { aNumberInWords } from '../engagement/a-number-in-words';
import { DECK_ID, theMonthsForTheDeck, theSlideFor } from './the-year-end-deck';
import { theSentencesOf } from '../../common/sentences';
import {
  dayWords, EMPTY_SECTION, MONTHS, plain, sourceWords, STATUS_PLAIN, STATUS_WORDS, theSourceLine, theSourceName,
  type Claim, type RegisterLine, type YearEndContent,
} from './the-year-end-content';
import { THE_FLAG, theMonthAsAParagraph, theOpeningAsAParagraph } from './the-year-end-narrative';
import type { AnAttachment } from '../email/attachments';
import { aChartOfTheCounts, theCountsOf, type AChart } from '../files/a-chart';
import { docxOf, pdfOf, pptxOf, aRegisterWorkbookOf, DOCX_TYPE, PDF_TYPE, PPTX_TYPE, XLSX_TYPE, type ASlide, type Block } from '../files/one-builder-per-format';

export interface TheVersion { version: number; status: string }

const oneLine = (s: string) => String(s ?? '').replace(/\s+/g, ' ').trim();

const STATUS_SAID: Record<string, string> = { draft: 'a first draft', revised: 'a revised draft', approved: 'approved', final: 'final' };
const theStatus = (v: TheVersion) => STATUS_SAID[v.status] ?? v.status;

/* ------------------------------------------------------------------ what each document says */

const listOf = (xs: string[]) => (xs.length <= 1 ? xs.join('') : `${xs.slice(0, -1).join(', ')} and ${xs[xs.length - 1]}`);
const many = (n: number, one: string, more: string) => `${n} ${n === 1 ? one : more}`;
/** A count said in words at the start of a sentence: "Three things were achieved". */
const Counted = (n: number, one: string, more: string) => { const w = aNumberInWords(n); return `${w.charAt(0).toUpperCase()}${w.slice(1)} ${n === 1 ? one : more}`; };

/**
 * EVERY HEADING SAYS ITS POINT (the report style, D-045): "Four things were achieved and shown with proof", never "What was achieved". Said
 * from what the part holds, so it is true whatever the record holds. The one owner of the year-end's headings, for the report, the register,
 * the evidence index, the slides and the spreadsheet.
 */
/**
 * THE MATTERS STILL OPEN, ONE COUNT (YE-OPEN-COUNT, 29 December). The opening said three matters were still open and the heading above them said four:
 * the heading counted every line not completed or cancelled, which also takes in those waiting for a decision and those said to be done. Still open
 * is the open part of the report, the lines the register puts there, and every count of it reads from here.
 */
export function theOpenMatters(c: YearEndContent): RegisterLine[] {
  const keys = new Set(claimsIn(c, 'open').map((cl) => cl.rowKey));
  return c.register.filter((r) => keys.has(r.key));
}
const isOutstanding = (r: RegisterLine) => r.status !== 'completed' && r.status !== 'cancelled';

export function theYearEndHeadings(c: YearEndContent) {
  const open = theOpenMatters(c);
  const outstanding = c.register.filter(isOutstanding).length;
  const carried = open.filter((r) => r.carryForward).length;
  const n = (id: string) => claimsIn(c, id).length;
  return {
    achieved: (k: number) => (k ? Counted(k, 'thing was achieved and shown with proof', 'things were achieved and shown with proof') : 'Nothing is shown as achieved with proof yet'),
    disputed: (k: number) => `${Counted(k, 'claim is', 'claims are')} disputed, so ${k === 1 ? 'it is' : 'they are'} not counted`,
    unverified: (k: number) => `${Counted(k, 'thing is', 'things are')} said to be done but not yet shown`,
    decision: (k: number) => (k ? `${Counted(k, 'matter waits', 'matters wait')} for a decision from ${c.principalFirstName}` : `Nothing waits for a decision from ${c.principalFirstName}`),
    open: `${open.length ? Counted(open.length, 'matter is', 'matters are') : 'No matter is'} still open${carried ? `, and ${carried === open.length ? (open.length === 1 ? 'it carries' : 'all of them carry') : `${aNumberInWords(carried)} ${carried === 1 ? 'carries' : 'carry'}`} into ${c.year + 1}` : ''}`,
    corrections: `${c.principalFirstName} corrected ${n('corrections') === 1 ? 'one thing' : `${aNumberInWords(n('corrections'))} things`} in the record`,
    months: `Month by month, the notes tell the year as below, with no separate proof shown for it`,
    record: `${Counted(n('record'), 'report or other document was', 'reports and other documents were')} kept`,
    gaps: `The record does not cover ${n('gaps') === 1 ? 'one thing' : `${aNumberInWords(n('gaps'))} things`}`,
    outstanding: `${outstanding ? Counted(outstanding, 'matter is', 'matters are') : 'No matter is'} not yet completed`,
    completed: (k: number) => (k ? `${Counted(k, 'matter is', 'matters are')} completed with proof` : 'No matter is completed with proof yet'),
    statements: (k: number) => `${Counted(k, 'statement in the report rests', 'statements in the report rest')} on the sources below`,
    sources: `${Counted(c.evidence.length, 'source was', 'sources were')} read, in the order ${c.evidence.length === 1 ? 'it' : 'they'} arrived`,
    payments: (k: number) => `${Counted(k, 'payment is', 'payments are')} still open`,
  };
}
const claimsIn = (c: YearEndContent, id: string) => c.sections.find((x) => x.id === id)?.claims ?? [];
const monthSections = (c: YearEndContent) => c.sections.filter((x) => x.id.startsWith('month:') && x.claims.length);

/**
 * WHAT MATTERS MOST, IN A PARAGRAPH AT THE TOP (Ebele round 6; Hafsah's judgement: a short first thing to read before the long report). Written by code from the
 * same content the files are made from: only counts and months the content holds, in plain sentences, with her name, and nothing about any person.
 */
export function whatMattersMost(c: YearEndContent): string {
  const first = c.principalFirstName;
  const decide = claimsIn(c, 'decision').length;
  const said = claimsIn(c, 'unverified').length;
  const done = claimsIn(c, 'achieved').length;
  const open = claimsIn(c, 'open').length;
  const missing = [...new Set([...(c.noteGaps ?? []), ...c.gaps])].sort().map((g) => MONTHS[Number(g.slice(5)) - 1]);
  /* The months with a monthly note, not the months that have a section: a month she asked to add, an email about a month and a payments tracker do not make a month covered by a note. */
  const months = (c.noteMonths ?? monthSections(c).map((x) => x.id.slice(6))).map((m) => MONTHS[Number(m.slice(5)) - 1]).filter((m) => !missing.includes(m));
  const out: string[] = [];
  /* The whole organisation's year is read from its check-ins, so with no notes there is nothing to say about notes. */
  if (months.length || !c.wholeOrganisation) out.push(months.length ? `The monthly notes cover ${months.length === 1 ? 'one month' : `${months.length} months`} of ${c.year}${missing.length ? `, and no note covers ${listOf(missing)}` : ''}.` : `No monthly notes have been forwarded yet, so this report has little to say about the year.`);
  out.push(done ? `${many(done, 'matter is', 'matters are')} settled with proof.` : 'Nothing is settled with proof yet, so nothing is claimed as achieved.');
  if (said) out.push(`${many(said, 'matter was', 'matters were')} said to be done, with nothing yet to show it.`);
  if (decide) out.push(`${many(decide, 'matter waits', 'matters wait')} for ${first}'s decision.`);
  if (open) out.push(`${many(open, 'matter is', 'matters are')} still open.`);
  return out.join(' ');
}

/**
 * WHETHER A DRAFT HAS ANYTHING TO SAY (release test of 21 November, bug 92). Halima was sent her year-end draft one minute after her introduction, and
 * it said only "Nothing has been promised, paid or approved on Halima's record for 2026 yet" and "Nothing has been forwarded for January, February ...".
 * A draft says something when the record holds a matter (settled, said, open or waiting for a decision) or a monthly note. The same counts the draft's
 * own first sentences are written from (theYearInWords), so the two cannot disagree.
 */
export function aDraftHasSomethingToSay(c: YearEndContent): boolean {
  const matters = ['achieved', 'unverified', 'open', 'decision'].some((id) => claimsIn(c, id).length > 0);
  return matters || (c.noteMonths ?? []).length > 0 || monthSections(c).length > 0;
}

/** Whose year this is: hers, or the whole organisation's; and who it is prepared for, which every file says at its top. */
const whoseRecord = (c: YearEndContent): string => c.wholeOrganisation ?? c.principalFirstName;
const preparedFor = (c: YearEndContent): string => `Prepared for ${c.principalName}${c.wholeOrganisation ? `, about the whole of ${c.wholeOrganisation}` : ''}`;

/** The record's counts in one sentence short enough for a slide, naming only the kinds that hold something. The first number carries the noun. */
const theCounts = (c: YearEndContent, done: number, said: number, open: number, decide: number) => {
  const parts = ([[done, 'proven'], [said, 'said to be done but not shown'], [open, 'still open'], [decide, 'waiting for a decision']] as const).filter(([n]) => n > 0);
  return `In ${c.year}, ${whoseRecord(c)}'s record shows ${listOf(parts.map(([n, what], i) => (i === 0 ? `${many(n, 'matter', 'matters')} ${what}` : `${n} ${what}`)))}.`;
};

/** The year in two or three sentences, from what the content holds. Both the report and the presentation say it. */
export function theYearInWords(c: YearEndContent): string[] {
  const done = claimsIn(c, 'achieved').length;
  const said = claimsIn(c, 'unverified').length;
  const open = claimsIn(c, 'open').length;
  const decide = claimsIn(c, 'decision').length;
  const months = (c.noteMonths ?? monthSections(c).map((x) => x.id.slice(6))).map((m) => MONTHS[Number(m.slice(5)) - 1]);
  const carried = theOpenMatters(c).filter((r) => r.carryForward).length;
  const out = [
    done + said + open + decide === 0 ? `Nothing has been promised, paid or approved on ${whoseRecord(c)}'s record for ${c.year} yet${c.wholeOrganisation ? '' : ', so what follows is what the notes say'}.` : theCounts(c, done, said, open, decide),
    months.length ? `Monthly notes were forwarded for ${listOf(months)}, and what they say is set out month by month.` : 'No monthly notes have been forwarded yet, so there is no month-by-month account.',
  ];
  /* When the narrative was written, the opening paragraph says what the notes say, so the line that only counts the months is not needed. */
  if (c.narrative?.opening.length || (c.wholeOrganisation && !months.length)) out.splice(1, 1);
  if (carried) out.push(`${many(carried, 'open matter is', 'open matters are')} marked to carry into ${c.year + 1}.`);
  if (c.gaps.length) out.push(`${c.wholeOrganisation ? 'Nothing is on the record' : 'Nothing has been forwarded'} for ${listOf(c.gaps.map((g) => MONTHS[Number(g.slice(5)) - 1]))}.`);
  return out;
}

/**
 * The year in one slide: the counts, then the first of the verified sentences the opening paragraph is made of, each as the writer wrote it
 * short for a slide (the-year-end-deck.ts), else whole, with where it comes from in a few words. Nothing is cut.
 */
export function theYearOnASlide(c: YearEndContent): string[] {
  const words = theYearInWords(c);
  const o = c.narrative?.opening ?? [];
  if (!o.length) return words.slice(0, 5);
  const from = (ref: string) => { const e = c.evidence.find((x) => x.ref === ref); return e ? ` (${e.label}, ${dayWords(e.at)})` : ''; };
  const said = (text: string, i: number) => (theSlideFor(c, DECK_ID.opening(i)) ?? oneLine(text)).replace(/[.!?]+$/, '');
  return [words[0], ...o.slice(0, 3).map((x, i) => `${said(x.text, i)}${from(x.ref)}.${x.flagged ? ` ${THE_FLAG}` : ''}`), ...words.slice(1, 2)].slice(0, 5);
}

/** The proven lines with the outcomes first, in the order the model gave them, then the rest as they were. With no outcomes picked, the lines as they were. */
export function theAchievedLines(c: YearEndContent): { outcomes: Claim[]; routine: Claim[] } {
  const all = claimsIn(c, 'achieved');
  const ids = c.outcomes?.ids ?? [];
  if (!ids.length) return { outcomes: all, routine: [] };
  const outcomes = ids.map((id) => all.find((cl) => cl.id === id)).filter((cl): cl is Claim => !!cl);
  return { outcomes, routine: all.filter((cl) => !ids.includes(cl.id)) };
}

/** A line the register marks as not backed up. */
const isDisputed = (c: YearEndContent, cl: Claim) => cl.status === 'disputed' || (!!cl.rowKey && !!c.register.find((r) => r.key === cl.rowKey)?.disputed);

/** How many lines of each part the briefing reads out. The rest are counted, and every line is in the register and the evidence index. */
const IN_THE_BRIEFING: Record<string, number> = { achieved: 12, disputed: 8, unverified: 8, decision: 8, open: 12, corrections: 20, record: 3, gaps: 6 };
const A_MONTH_IN_THE_BRIEFING = 3;

/**
 * THE REPORT IS A BRIEFING (Halden stress test, D9: 68,559 words, every forwarded note month by month). Outcomes first, then each claim by its standing: proven, said
 * and not shown, disputed, waiting for a decision, still open. Then the year month by month, a few lines each. Each part reads out its first lines and counts the
 * rest; the full evidence, every statement with its source, is the evidence index that goes with it.
 */
/**
 * THE REGISTER BY STATUS, AS A CHART: the same counts the spreadsheet's "How many, by status" sheet makes by formula, read from the one
 * register, with its point as the sentence above it. None where every matter has one status, since one bar shows nothing.
 */
export function theRegisterByStatus(c: YearEndContent): AChart | null {
  const rows = c.register.map((r) => [STATUS_PLAIN[r.status] ?? r.status]);
  const counts = theCountsOf(rows, 0, { one: 'matter', many: 'matters', of: 'on the register' });
  return aChartOfTheCounts(counts.point, counts.values, 'Matters');
}
const theStatusChart = (c: YearEndContent): Block[] => { const chart = theRegisterByStatus(c); return chart ? [{ t: 'chart', text: '', chart }] : []; };

export function reportBlocks(c: YearEndContent, v: TheVersion): Block[] {
  const out: Block[] = [
    { t: 'h1', text: `${c.year} year-end report` },
    /* The answer first, under the title, with no heading of its own. */
    { t: 'p', text: whatMattersMost(c) },
    { t: 'p', text: `${preparedFor(c)}. This is version ${v.version}, ${theStatus(v)}, built on ${dayWords(c.builtAt)}.` },
    ...(v.status === 'draft' || v.status === 'revised' ? [{ t: 'p' as const, text: `This is a draft. It is not final until ${c.principalFirstName} approves it.` }] : []),
    { t: 'p', text: 'Each statement says where it comes from, and whether it is proven, only said, or disputed. Nothing is counted as achieved without proof. Every statement and its source is in the evidence index that comes with this report.' },
    ...(theOpeningAsAParagraph(c) ? [{ t: 'p' as const, text: theOpeningAsAParagraph(c)! }] : []),
    ...theYearInWords(c).slice(1).map((text) => ({ t: 'p' as const, text })),
    ...theStatusChart(c),
  ];
  const h = theYearEndHeadings(c);
  const part = (title: (k: number) => string, claims: Claim[], most: number, empty: string | null) => {
    if (!claims.length && !empty) return;
    out.push({ t: 'h2', text: title(claims.length) });
    if (!claims.length) { out.push({ t: 'p', text: empty! }); return; }
    const n = c.shortened.includes('all') ? Math.min(3, most) : most;
    for (const cl of claims.slice(0, n)) out.push({ t: 'li', text: oneLine(`${cl.text} ${theSourceLine(c, cl)}${cl.note ? ` ${cl.note}` : ''}`) });
    if (claims.length > n) out.push({ t: 'p', text: `${claims.length - n} more ${claims.length - n === 1 ? 'line is' : 'lines are'} in the register and the evidence index.` });
  };
  const { outcomes, routine } = theAchievedLines(c);
  part(h.achieved, outcomes, IN_THE_BRIEFING.achieved, EMPTY_SECTION('achieved'));
  if (routine.length) out.push({ t: 'p', text: `${many(routine.length, 'routine task was', 'routine tasks were')} also done and shown, such as ${listOf(routine.slice(0, 2).map((cl) => `"${firstSentence(cl.text).replace(/[.!?]+$/, '')}"`))}. ${routine.length === 1 ? 'It is' : 'They are'} in the register.` });
  const unverified = claimsIn(c, 'unverified');
  part(h.disputed, unverified.filter((cl) => isDisputed(c, cl)), IN_THE_BRIEFING.disputed, null);
  part(h.unverified, unverified.filter((cl) => !isDisputed(c, cl)), IN_THE_BRIEFING.unverified, null);
  part(h.decision, claimsIn(c, 'decision'), IN_THE_BRIEFING.decision, null);
  part(() => h.open, claimsIn(c, 'open'), IN_THE_BRIEFING.open, EMPTY_SECTION('open'));
  part(() => h.corrections, claimsIn(c, 'corrections'), IN_THE_BRIEFING.corrections, null);
  const months = monthSections(c);
  if (months.length) {
    out.push({ t: 'h2', text: h.months });
    out.push({ t: 'p', text: 'Each month below is what that month\'s notes and messages say. No separate proof has been shown for it, except where a line says otherwise.' });
    for (const s of months) {
      out.push({ t: 'h3', text: s.title });
      const prose = theMonthAsAParagraph(c, s.id.slice(6), sourceWords, A_MONTH_IN_THE_BRIEFING, true);
      if (prose) out.push({ t: 'p', text: oneLine(prose) });
      const lines = s.claims.filter((x) => !(prose && x.id.startsWith('nn:')));
      const n = prose ? Math.min(1, lines.length) : A_MONTH_IN_THE_BRIEFING;
      /* The count of the month's messages is always said; the notes it has are read out first. */
      const shown = [...lines.filter((x) => !x.id.startsWith('msg:')).slice(0, n), ...lines.filter((x) => x.id.startsWith('msg:'))];
      for (const cl of shown) out.push({ t: 'li', text: oneLine(`${cl.text}${cl.id.startsWith('msg:') ? '' : ` ${theSourceLine(c, cl)}`}`) });
      const left = lines.length - shown.length;
      if (left > 0) out.push({ t: 'p', text: `${left} more ${left === 1 ? 'line' : 'lines'} for ${s.title} ${left === 1 ? 'is' : 'are'} in the evidence index.` });
    }
  }
  part(() => h.record, claimsIn(c, 'record'), IN_THE_BRIEFING.record, null);
  part(() => h.gaps, claimsIn(c, 'gaps'), IN_THE_BRIEFING.gaps, null);
  return out;
}

const dueWords = (r: RegisterLine) => (r.dueOn ? `It is due ${dayWords(r.dueOn)}${r.dueInferred ? ' (a day worked out from the words, not given)' : ''}.` : 'No date was given.');
const ownerWords = (r: RegisterLine, first: string) => (r.owner === 'unconfirmed' ? 'Nobody has confirmed who owns it' : r.owner === 'you' ? `${first} has it` : `${r.owner} has it`);

export function registerBlocks(c: YearEndContent, v: TheVersion): Block[] {
  const open = c.register.filter(isOutstanding);
  const out: Block[] = [
    { t: 'h1', text: `${c.year} outstanding matters and ${c.year + 1} carry-forward register` },
    { t: 'p', text: `${preparedFor(c)}. This is version ${v.version}, ${theStatus(v)}, built on ${dayWords(c.builtAt)}. There ${open.length === 1 ? 'is' : 'are'} ${open.length} ${open.length === 1 ? 'matter' : 'matters'} not yet completed and ${c.register.length - open.length} completed or cancelled.` },
    { t: 'p', text: 'Each matter says which record it is taken from, or that it is unverified. The full table with every column is in the spreadsheet.' },
    ...theStatusChart(c),
    { t: 'h2', text: theYearEndHeadings(c).outstanding },
  ];
  if (!open.length) out.push({ t: 'p', text: 'Nothing is open on the record.' });
  for (const r of open) {
    out.push({ t: 'li', text: oneLine(`${r.item.replace(/[.!?]+$/, '')}. ${ownerWords(r, c.principalFirstName)}. ${dueWords(r)} ${r.dependency && (r.status === 'awaiting external party' || r.status === 'blocked') ? `${r.dependency}.` : `${STATUS_WORDS[r.status] ?? r.status}.${r.dependency ? ` ${r.dependency}.` : ''}`}${r.decision ? ` The decision needed is ${r.decision}` : ''} Next, ${r.nextFollowUp}.${r.carryForward ? ' It carries into the next year.' : ''}${r.note ? ` ${r.note}` : ''} ${sourceWords(c, r.refs)}`) });
  }
  const done = c.register.filter((r) => r.status === 'completed');
  out.push({ t: 'h2', text: theYearEndHeadings(c).completed(done.length) });
  if (!done.length) out.push({ t: 'p', text: 'Nothing on the record is settled with proof yet.' });
  for (const r of done) out.push({ t: 'li', text: oneLine(`${r.item.replace(/[.!?]+$/, '')}. ${r.resolution ?? ''} ${sourceWords(c, r.refs)}`) });
  return out;
}

const firstSentence = (t: string) => theSentencesOf(oneLine(t))[0] ?? oneLine(t);

/**
 * ONE NAME FOR A DOCUMENT, AND WHAT IT SAYS IN WHOLE SENTENCES (Halden round 3, group 15 review; R82). The index named a file by a second rule
 * ("The file is called activity-2026-03-March.txt.") and joined what it says on with "It says:", cut at 400 characters in the middle of a
 * sentence. A document is named by aDocumentsName, the one name a person reads everywhere, and what it says is its first whole sentences.
 */
/** A document's one name (aDocumentsName), from what the year-end calls it, such as the note "Abuja office activity note, March 2026". Never its file name. */
const aDocumentIn = (e: YearEndContent['evidence'][number]): string => aDocumentsName({ fileName: e.fileName, called: e.label, sentOn: e.at });
/* Each source in "the order they arrived" says the day it arrived, named as the first part names it (theSourceName), so the two parts read
   the same. Since R9-33 aDocumentsName drops the day from a name that names a month, which left "the note \"... March 2026\"" with no day. */
const theSourceSaid = (e: YearEndContent['evidence'][number]): string => `This is ${theSourceName(e)}.`;
/** What a source says, in its own first whole sentences, up to about `most` characters, and never a sentence cut in two. */
function whatASourceSays(e: YearEndContent['evidence'][number], most = 400): string {
  const all = theSentencesOf(plain(e.said));
  const kept: string[] = [];
  for (const x of all) { if (kept.length && [...kept, x].join(' ').length > most) break; kept.push(x); }
  if (!kept.length) return 'Nothing in it could be read as a sentence.';
  const words = kept.join(' ');
  return `In its own words, "${words}"${/[.!?]["”]?$/.test(words) ? '' : '.'}${kept.length < all.length ? ' It says more than this, and all of it is on the record.' : ''}`;
}

/** Every statement in the report, with the source it rests on and the day that source arrived; then each source once, with what it says. */
export function indexBlocks(c: YearEndContent, v: TheVersion): Block[] {
  const out: Block[] = [
    { t: 'h1', text: `${c.year} evidence index` },
    { t: 'p', text: `${preparedFor(c)}. This is version ${v.version}, ${theStatus(v)}. The first part lists each statement in the report and the source it rests on, with the day the source arrived. The second part lists each source once and what it says.` },
  ];
  const statements = (c.narrative?.opening ?? []).length + c.sections.reduce((k, s) => k + s.claims.length, 0);
  out.push({ t: 'h2', text: theYearEndHeadings(c).statements(statements) });
  for (const o of c.narrative?.opening ?? []) out.push({ t: 'li', text: oneLine(`${firstSentence(o.text)} ${sourceWords(c, [o.ref])}`) });
  for (const s of c.sections) for (const cl of s.claims) out.push({ t: 'li', text: oneLine(`${firstSentence(cl.text)} ${theSourceLine(c, cl)}`) });
  out.push({ t: 'h2', text: theYearEndHeadings(c).sources });
  for (const e of c.evidence) out.push({ t: 'li', text: oneLine(`${theSourceSaid(e)} ${whatASourceSays(e)}`) });
  if (!c.evidence.length) out.push({ t: 'p', text: 'No record has been added yet, so nothing is listed.' });
  return out;
}

/* ------------------------------------------------------------------ XLSX */

const REGISTER_HEAD = ['Item', 'Workstream or institution', 'Owner', 'Action needed', 'Status', 'Priority', 'Due', 'Due date worked out from words', 'Dependency or blocker', 'Decision needed from you', 'Source', 'Last verified', 'Next follow-up', 'Carry into next year', 'Resolution', 'What was said about it'];

export function registerXlsx(c: YearEndContent, v: TheVersion): Buffer {
  const sourcesOf = (refs: string[]) => (refs.length ? refs.map((r) => c.evidence.find((e) => e.ref === r)).filter(Boolean).map((e) => theSourceName(e!)).join('; ') || 'unverified' : 'unverified');
  const rows = c.register.map((r) => [
    r.item, r.workstream ?? 'not stated', r.owner === 'you' ? c.principalFirstName : r.owner, r.actionNeeded, STATUS_PLAIN[r.status] ?? r.status, r.priority, r.dueOn ? dayWords(r.dueOn) : 'no date given', r.dueInferred ? 'yes' : 'no',
    r.dependency ?? 'none stated', r.decision ?? 'none', sourcesOf(r.refs), dayWords(r.lastVerifiedAt), r.nextFollowUp, r.carryForward ? 'yes' : 'not decided', r.resolution ?? 'not resolved', r.note ?? '',
  ]);
  const KIND: Record<string, string> = { document: 'Document or note', report: 'Report' };
  /*
   * IN THE ONE REGISTER LAYOUT (files/one-builder-per-format.ts, aRegisterWorkbookOf; Halden round 3, group 15, R82). The register had no
   * formula in it, and its evidence index printed stored file names ("image-wamid..."). The register is now counted by its status on a sheet
   * of its own, each count a COUNTIF over the register, and each document is named by what it is (a-documents-name.ts).
   */
  return aRegisterWorkbookOf({
    before: [{
      name: 'About this file', head: false, widths: [120], rows: [
        [`${c.year} outstanding matters and ${c.year + 1} carry-forward register`],
        [preparedFor(c)],
        [`Version ${v.version}, ${theStatus(v)}, built on ${dayWords(c.builtAt)}`],
        ['Every row names the record it is taken from, or says unverified. An owner nobody confirmed is shown as unconfirmed. A due date worked out from words is marked. The sheet "How many, by status" counts the register by formula.'],
      ],
    }],
    register: { name: 'Register', title: `${Counted(rows.length, 'matter is', 'matters are')} on the register. ${theYearEndHeadings(c).outstanding}.`, head: REGISTER_HEAD, rows, countBy: REGISTER_HEAD.indexOf('Status'), widths: REGISTER_HEAD.map((h, i) => [40, 24, 18, 40, 22, 12, 18, 14, 28, 36, 48, 16, 28, 12, 36, 40][i] ?? h.length + 4) },
    after: [
      { name: 'Evidence index', title: theYearEndHeadings(c).sources, widths: [60, 16, 22, 40, 90], rows: [['Source', 'Date', 'Kind', 'Document', 'What it says'], ...c.evidence.map((e) => [theSourceName(e), dayWords(e.at), e.kind === 'principal' ? `${c.principalFirstName}'s own words` : KIND[e.kind] ?? 'Check-in or agreement', e.fileName ? aDocumentIn(e) : '', plain(e.said)])] },
    ],
  });
}

/* ------------------------------------------------------------------ PPTX */

/**
 * What the slide says of one line: the writer's short sentence for it (the-year-end-deck.ts), else its first sentence whole, with where it
 * comes from in a few words. `whole` is the line said in full where the writer gave nothing, such as a decision and its question.
 */
const slideLine = (c: YearEndContent, cl: Claim, whole: string = firstSentence(cl.text)): string => {
  const e = cl.refs.map((r) => c.evidence.find((x) => x.ref === r)).find(Boolean);
  const from = cl.status === 'recollection' || !e ? 'unverified' : `${e.label}, ${dayWords(e.at)}`;
  return `${(theSlideFor(c, DECK_ID.claim(cl)) ?? oneLine(whole)).replace(/[.!?]+$/, '')} (${from}).`;
};
/** A line with no source said on the slide: the writer's short sentence, else the first sentence whole. */
const aLineOn = (c: YearEndContent, id: string, text: string): string => theSlideFor(c, id) ?? firstSentence(text);

/**
 * THE LEADERSHIP PRESENTATION, SIZED TO THE MATERIAL (Halden stress test, D8: seven slides for a whole year, "What was achieved" led by routine tasks, and five small
 * payments as "What needs a decision"). It follows the brief's executive briefing: the year in one slide, the outcomes, the year quarter by quarter, the payments, what
 * is only said or disputed, what the record does not cover, what is open and carried into the next year, and what needs a decision. A part with more than a slide
 * holds goes on over more slides, up to a few, so a full year reads in about 15 to 20 slides and a small record in a few. Only proven outcomes are on "What was
 * achieved"; nothing unproven and no routine task is. Each slide carries at most five lines, and the full lists stay in the report and the register.
 */
const MOST_SLIDES = 20;
const LINES_ON_A_SLIDE = 5;
export function slidesOf(c: YearEndContent, v: TheVersion): ASlide[] {
  const shortened = c.shortened.includes('all');
  const countIn = (id: string) => claimsIn(c, id).length;
  const open = theOpenMatters(c);
  const carried = open.filter((r) => r.carryForward);
  const noOwner = open.filter((r) => r.owner === 'unconfirmed').length;
  const more = (shown: number, total: number) => (total > shown ? [`${total - shown} more ${total - shown === 1 ? 'is' : 'are'} in the report.`] : []);
  /** A part over as many slides as it needs, up to `most`, five lines each, and how many more are in the report. */
  const over = (title: string, lines: string[], most: number): ASlide[] => {
    const pages = Math.max(1, Math.min(shortened ? 1 : most, Math.ceil(lines.length / LINES_ON_A_SLIDE)));
    const out: ASlide[] = [];
    for (let i = 0; i < pages; i += 1) out.push({ title: i === 0 ? title : `${title}, continued`, lines: lines.slice(i * LINES_ON_A_SLIDE, (i + 1) * LINES_ON_A_SLIDE) });
    const shown = pages * LINES_ON_A_SLIDE;
    if (lines.length > shown) out[out.length - 1].lines.push(...more(shown, lines.length));
    return out;
  };
  const head: ASlide[] = [
    { title: `${c.year} year-end review`, lines: [preparedFor(c), `Version ${v.version}, ${theStatus(v)}, built on ${dayWords(c.builtAt)}`] },
    /* The year's first sentence, its counts, is the slide's title, and the rest of the year sits under it. */
    ((year) => ({ title: year[0] ?? `${c.year} in one slide`, lines: year.slice(1), chart: theRegisterByStatus(c) }))(theYearOnASlide(c)),
  ];
  const h = theYearEndHeadings(c);
  const body: ASlide[] = [];
  const { outcomes } = theAchievedLines(c);
  body.push(...(outcomes.length ? over(h.achieved(outcomes.length), outcomes.map((cl) => slideLine(c, cl)), 3) : [{ title: h.achieved(0), lines: [EMPTY_SECTION('achieved')] }]));
  /*
   * The year, by quarter: each month in one line, the writer's short sentence for it, which names the month (the-year-end-deck.ts). Where
   * the writer gave none, the month's first checked sentence whole, or the note's own first sentence, quoted whole in a sentence that says
   * whose words they are. Never "March:" and a cut.
   */
  const byMonth = theMonthsForTheDeck(c);
  if (byMonth.length) {
    const theNotesOwn = (m: (typeof byMonth)[number]) => {
      const said = /^The (note|email) for \w+ says: (.*?)(?: This is what the (?:note|email) says.*)?$/.exec(oneLine(m.text));
      return said ? `The ${said[1]} for ${m.month} says, "${firstSentence(said[2])}"` : firstSentence(m.text);
    };
    const lineOf = (m: (typeof byMonth)[number]) => theSlideFor(c, DECK_ID.month(m.key)) ?? (m.told ? firstSentence(m.text) : theNotesOwn(m));
    if (byMonth.length <= LINES_ON_A_SLIDE || shortened) body.push({ title: 'What the monthly notes report, not yet proven', lines: [...byMonth.slice(0, LINES_ON_A_SLIDE).map(lineOf), ...more(Math.min(LINES_ON_A_SLIDE, byMonth.length), byMonth.length)] });
    else for (let q = 0; q < 4; q += 1) {
      const these = byMonth.filter((m) => Math.floor((Number(m.key.slice(5)) - 1) / 3) === q);
      if (these.length) body.push({ title: `What the notes report for ${['January to March', 'April to June', 'July to September', 'October to December'][q]}, not yet proven`, lines: these.map(lineOf) });
    }
  }
  /* A month she asked to be added is in the presentation too, whatever the record holds for it. */
  for (const m of c.sections.filter((x) => x.id.startsWith('month:') && x.claims.some((cl) => cl.status !== 'noted' && !cl.id.startsWith('msg:')))) {
    body.push({ title: `${m.title}, added at ${c.principalFirstName}'s request`, lines: m.claims.filter((cl) => !cl.id.startsWith('msg:')).slice(0, 5).map((cl) => (cl.status === 'noted' ? slideLine(c, cl) : oneLine(`${firstSentence(cl.text)}${cl.status === 'recollection' ? ' (unverified)' : ''}`))) });
  }
  const payments = c.register.filter((r) => isOutstanding(r) && r.workstream === 'Payments');
  if (payments.length) body.push(...over(h.payments(payments.length), payments.map((r) => aLineOn(c, DECK_ID.row(r.key), r.item)), 1));
  const unverified = claimsIn(c, 'unverified');
  const disputed = unverified.filter((cl) => isDisputed(c, cl));
  const said = unverified.filter((cl) => !isDisputed(c, cl));
  if (said.length) body.push(...over(h.unverified(said.length), said.map((cl) => slideLine(c, cl)), 2));
  if (disputed.length) body.push(...over(h.disputed(disputed.length), disputed.map((cl) => slideLine(c, cl)), 1));
  const gaps = claimsIn(c, 'gaps');
  if (gaps.length && !shortened) body.push(...over(h.gaps, gaps.map((cl) => aLineOn(c, DECK_ID.claim(cl), cl.text)), 1));
  const stillOpen = claimsIn(c, 'open').map((cl) => slideLine(c, cl));
  const openLead = open.length === 0 ? 'Nothing is open on the record.' : `${carried.length ? `${carried.length} of the ${open.length} open ${open.length === 1 ? 'matter is' : 'matters are'} marked to carry into ${c.year + 1}.` : `None of the ${open.length} open ${open.length === 1 ? 'matter is' : 'matters are'} marked yet to carry into ${c.year + 1}.`} ${noOwner ? `${noOwner} ${noOwner === 1 ? 'has' : 'have'} no confirmed owner.` : 'Each has an owner.'}`;
  const openSlides = over(h.open, [openLead, ...stillOpen], 2);
  /* The decision itself is the line: the matter and the question she must answer, not the matter's first sentence alone (Batch E, N7). */
  const decisions = claimsIn(c, 'decision').map((cl) => slideLine(c, cl, cl.text));
  /* Only what the record says waits on her decision (Halden rerun, N7: the slide filled itself with "is X the same thing as Y?" questions for Maryam). */
  const decide: ASlide = { title: h.decision(countIn('decision')), lines: decisions.length ? [...decisions.slice(0, LINES_ON_A_SLIDE), ...more(Math.min(LINES_ON_A_SLIDE, decisions.length), countIn('decision'))] : [`Nothing is waiting for a decision from ${c.principalFirstName}.`] };
  /* The head, then the body as far as it fits, and always what is open and what needs a decision last. */
  const room = MOST_SLIDES - head.length - openSlides.length - 1;
  return [...head, ...body.slice(0, Math.max(0, room)), ...openSlides, decide];
}

export const presentationPptx = (c: YearEndContent, v: TheVersion): Promise<Buffer> => pptxOf(slidesOf(c, v));

/* ------------------------------------------------------------------ the set */

export type AFileKind = 'report_docx' | 'report_pdf' | 'presentation' | 'register_xlsx' | 'register_docx' | 'register_pdf' | 'evidence_index';

/** What the files are called: the year, what it is, the version, and whether it is a draft. Nothing in a name is from a person's words. */
export function fileNameFor(kind: AFileKind, c: YearEndContent, v: TheVersion): string {
  const stage = v.status === 'final' || v.status === 'approved' ? 'final' : 'draft';
  const base = `${c.year}-${{ report_docx: 'year-end-report', report_pdf: 'year-end-report', presentation: 'leadership-presentation', register_xlsx: 'outstanding-register', register_docx: 'outstanding-summary', register_pdf: 'outstanding-summary', evidence_index: 'evidence-index' }[kind]}-v${v.version}-${stage}`;
  return `${base}.${{ report_docx: 'docx', report_pdf: 'pdf', presentation: 'pptx', register_xlsx: 'xlsx', register_docx: 'docx', register_pdf: 'pdf', evidence_index: 'docx' }[kind]}`;
}

export async function oneFile(kind: AFileKind, c: YearEndContent, v: TheVersion): Promise<AnAttachment> {
  const filename = fileNameFor(kind, c, v);
  const title = filename.replace(/\.\w+$/, '');
  switch (kind) {
    case 'report_docx': return { filename, contentType: DOCX_TYPE, content: await docxOf(reportBlocks(c, v), title) };
    case 'report_pdf': return { filename, contentType: PDF_TYPE, content: await pdfOf(reportBlocks(c, v), title) };
    case 'presentation': return { filename, contentType: PPTX_TYPE, content: await presentationPptx(c, v) };
    case 'register_xlsx': return { filename, contentType: XLSX_TYPE, content: registerXlsx(c, v) };
    case 'register_docx': return { filename, contentType: DOCX_TYPE, content: await docxOf(registerBlocks(c, v), title) };
    case 'register_pdf': return { filename, contentType: PDF_TYPE, content: await pdfOf(registerBlocks(c, v), title) };
    case 'evidence_index': return { filename, contentType: DOCX_TYPE, content: await docxOf(indexBlocks(c, v), title) };
  }
}

/** Both drafts, as the draft-ready mail carries them: the report and the presentation, the register and its summary, and the evidence index. */
export const THE_DRAFT_SET: AFileKind[] = ['report_docx', 'report_pdf', 'presentation', 'register_xlsx', 'register_pdf', 'evidence_index'];
export const THE_FINAL_SET: AFileKind[] = ['report_docx', 'report_pdf', 'presentation', 'register_xlsx', 'register_docx', 'register_pdf', 'evidence_index'];

export const theFiles = (kinds: AFileKind[], c: YearEndContent, v: TheVersion): Promise<AnAttachment[]> => Promise.all(kinds.map((k) => oneFile(k, c, v)));

/**
 * THE REPORT, LAID OUT (the documents test of 24 November 2026).
 *
 * One written record (`TheWrittenReport`), laid out in the chat and in each kind of file they asked for, so they cannot disagree:
 *   - the chat: what to read first, in the place they asked: the summary, what they are least likely to know, the decisions waiting, the gaps the
 *     team must close before a final version, and an offer to ask the people who can close them;
 *   - Word and PDF: the whole report, with its tables, each part naming the documents it rests on;
 *   - PowerPoint: the same report as slides, a few lines and at most one table to a slide;
 *   - Excel: every table of the report as its own sheet, with totals and differences as formulas, then the actions register, the gaps, the
 *     evidence index (every worked-out figure with where it sits and how it was worked out), and the list of documents read.
 * A line no document backs is said to be unverified, in every layout. Every file is made by the one builder for its kind (files/one-builder-per-format.ts).
 */
import { facts, headline, inParagraphs, list, quoted, sayAll, section } from '../email/the-email-parts';
import { aChartOfATable, theChartColumns, theChartSaysAllOf } from '../files/a-chart';
import { docxOf, pdfOf, pptxOf, aRegisterWorkbookOf, cutAtAWholeWord, TYPE_OF, type AFormat, type ASheet, type ASlide, type Block } from '../files/one-builder-per-format';
import { aNameAMachineMade } from '../documents/a-documents-name';
import { theReconciliationAsSheets } from '../alignment/a-statement-and-a-cash-book-are-reconciled';
import type { AnAttachment } from '../email/attachments';
import type { ALine, ATable, TheWrittenReport, AGapWritten } from './writing-the-report';
import type { ASource, TheChannel } from './the-report-on-request';
import { aList, aFew } from './the-report-on-request';
import { aNumberInWords } from '../engagement/a-number-in-words';

/**
 * EVERY HEADING THE LAYOUT ADDS SAYS ITS POINT, as every heading the writer writes does (the report style, D-045): "Five actions are still
 * open, two of them high priority", never "Outstanding actions". Said from what the report holds, so it is true whatever was written. The
 * one owner of these headings, read by the Word and PDF layout, the slides and the Excel file alike.
 */
const counted = (n: number, one: string, many: string) => `${aNumberInWords(n).replace(/^./, (c) => c.toUpperCase())} ${n === 1 ? one : many}`;
export function theHeadingsOf(w: TheWrittenReport) {
  const high = w.register.filter((r) => /^\s*(high|urgent|critical)/i.test(r.priority ?? '')).length;
  const beforeFinal = w.gaps.filter((g) => g.beforeFinal).length;
  return {
    knowFirst: counted(w.knowFirst.length, 'thing matters most, before the rest of this report', 'things matter most, before the rest of this report'),
    patterns: counted(w.patterns.length, 'pattern keeps coming back on the record', 'patterns keep coming back on the record'),
    decisions: counted(w.decisions.length, 'decision is needed from leadership', 'decisions are needed from leadership'),
    gaps: `The sources could not support ${aNumberInWords(w.gaps.length)} ${w.gaps.length === 1 ? 'point' : 'points'}${beforeFinal ? `, and ${beforeFinal === w.gaps.length ? (w.gaps.length === 1 ? 'it needs' : 'all of them need') : `${aNumberInWords(beforeFinal)} ${beforeFinal === 1 ? 'needs' : 'need'}`} closing before the final report` : ''}`,
    actions: `${counted(w.register.length, 'action is still open', 'actions are still open')}${high ? `, ${w.register.length === 1 ? 'and it is' : `${aNumberInWords(high)} of them`} high priority` : ''}`,
    sources: `This report rests on ${w.sources.length === 1 ? 'one source' : `${aNumberInWords(w.sources.length)} sources`}`,
  };
}

export const UNVERIFIED = 'I could not find this in any of the documents, so treat it as unverified.';

const sentence = (s: string) => { const t = String(s ?? '').trim(); return !t ? '' : /[.!?]["”)]?$/.test(t) ? t : `${t}.`; };
/**
 * A document by its name; a check-in or the Desk as a sentence says it ("the check-in \"Warehouse daily\""). A name a machine made
 * ("image-wamid...") is never printed (R82, the evidence index): the document is named by what its reading says it is.
 */
export const nameOf = (s: Pick<ASource, 'kind' | 'name' | 'label'> & { reading?: ASource['reading'] }): string => {
  if (s.kind !== 'material') return s.label;
  const name = String(s.name ?? '').trim();
  if (name && !aNameAMachineMade(name)) return name;
  const what = String(s.reading?.whatItIs ?? '').trim().replace(/[.]+$/, '');
  return what ? `the document that is ${what.charAt(0).toLowerCase()}${what.slice(1)}` : 'a document you added';
};
const fromWords = (sources: ASource[]) => (sources.length ? `From ${aList(sources.map(nameOf))}.` : UNVERIFIED);
const aLineSaid = (l: ALine) => (l.sources.length ? sentence(l.text) : `${sentence(l.text)} ${UNVERIFIED}`);
/** A finding with the documents it rests on: up to three by name, the rest counted. */
const withItsSources = (text: string, sources: ASource[]) => {
  if (!sources.length) return `${sentence(text)} ${UNVERIFIED}`;
  return `${sentence(text)} This is from ${aFew(sources.map(nameOf), 'other documents')}.`;
};

/* ------------------------------------------------------------------ a report for somebody else */

/**
 * THE DOCUMENT ITSELF, WHEN SOMEBODY ELSE READS IT (31 December 2026). A client's report holds the summary and the sections. What is for the person who
 * asked is not in it, and neither is a line nothing on record backs, nor the names of the organisation's own check-ins it rests on. Every
 * document is laid out from this; what it leaves out is said to the person who asked (beforeYouShareIt).
 */
function theDocumentOf(w: TheWrittenReport): TheWrittenReport {
  if (!w.readBy) return w;
  const backed = (x: { sources: ASource[] } | undefined) => !!x?.sources.length;
  return {
    ...w, knowFirst: [], patterns: [], decisions: [], gaps: [], register: [], sources: [], recordStarts: null,
    summary: w.summary.filter(backed),
    sections: w.sections.map((s) => ({ ...s, blocks: s.blocks.filter((b) => backed(b.line ?? b.table)) })).filter((s) => s.blocks.length),
  };
}

/** What the person who asked reads before they pass the report on, and nobody else does: said in the chat, in the email and on WhatsApp alike. */
export function beforeYouShareIt(w: TheWrittenReport, formats: AFormat[]): { heading: string; lines: string[] }[] {
  if (!w.readBy) return [];
  const unbacked = [...w.summary, ...w.sections.flatMap((s) => s.blocks.map((b) => b.line ?? { text: `The table "${b.table!.title || s.heading}"`, sources: b.table!.sources }))].filter((l) => !l.sources.length);
  return [
    { heading: 'What you should know first.', lines: w.knowFirst.map((l) => aLineSaid(l)) },
    { heading: 'What keeps coming back.', lines: w.patterns.map((l) => aLineSaid(l)) },
    { heading: 'What needs a decision.', lines: w.decisions.map((d) => `${sentence(d.text)} ${whenItIsNeeded(d)}`) },
    { heading: 'What is not proven or not known yet.', lines: w.gaps.map(aGapSaid) },
    { heading: 'What I left out of the report because nothing on record backs it.', lines: unbacked.map((l) => sentence(l.text)) },
    { heading: 'The Excel file is for you only.', lines: formats.includes('xlsx') ? ['It has the outstanding actions and the gaps, so do not send it on with the report.'] : [] },
  ].filter((p) => p.lines.length);
}
const SHARE_IT_AFTER = (w: TheWrittenReport) => `Before you share it with ${w.readBy}, please read this. It is for you, and it is not in the report.`;
const aGapSaid = (g: AGapWritten) => `${sentence(g.gap)} ${sentence(g.who ? `${g.who} can supply ${asWritten(g.recordsNeeded)}` : `It needs ${asWritten(g.recordsNeeded)}`)}`;
const beforeYouShareItSaid = (w: TheWrittenReport, formats: AFormat[]): string[] => {
  const parts = beforeYouShareIt(w, formats);
  return parts.length ? [SHARE_IT_AFTER(w), ...parts.map((p) => `${p.heading}\n${p.lines.map((l, i) => (p.lines.length === 1 ? l : `${i + 1}. ${l}`)).join('\n')}`)] : [];
};

/* ------------------------------------------------------------------ the chat */

/** The gaps the team must close before the final report, each with who can close it. */
export const beforeTheFinal = (w: TheWrittenReport): AGapWritten[] => w.gaps.filter((g) => g.beforeFinal);

/* ------------------------------------------------------------------ the files, said */

/** What each kind of file is called in a sentence. */
const NAME_OF: Record<AFormat, string> = { docx: 'Word', pdf: 'PDF', pptx: 'PowerPoint', xlsx: 'Excel' };
/** "the PowerPoint file", "the Word and Excel files". */
export const theFilesSaid = (formats: AFormat[]) => (formats.length === 1 ? `the ${NAME_OF[formats[0]]} file` : `the ${aList(formats.map((f) => NAME_OF[f]))} files`);
const itOrThem = (n: number) => (n === 1 ? 'it' : n === 2 ? 'both' : 'them all');

/** What each file holds, in one sentence. */
function whatTheFilesHold(w: TheWrittenReport, formats: AFormat[]): string {
  const holds: Record<AFormat, string> = {
    docx: 'the Word file has the full report, with its tables',
    pdf: 'the PDF file has the full report, with its tables',
    pptx: 'the PowerPoint file has the report as slides',
    xlsx: `the Excel file has ${w.sections.some((s) => s.blocks.some((b) => b.table)) ? 'every table, with its totals worked out by formula, and ' : ''}${w.register.length === 1 ? 'the one outstanding action' : `the ${w.register.length} outstanding actions`}, the gaps and the evidence behind every figure`,
  };
  const said = aList(formats.map((f) => holds[f]));
  return `${said[0].toUpperCase()}${said.slice(1)}.`;
}

/** Where the files went, only as far as each send really went: the address they were emailed to, the ones sent on WhatsApp, or attached to this mail. */
export interface WhereTheFilesWent { emailedTo: string | null; sentHere: AFormat[]; attached?: boolean }

export function whereTheFilesWentSaid(formats: AFormat[], went: WhereTheFilesWent, channel: TheChannel): string {
  const n = formats.length;
  const them = n === 1 ? 'it' : 'them';
  if (went.attached) return n === 1 ? 'It is attached to this email.' : `${n === 2 ? 'Both are' : 'They are all'} attached to this email.`;
  const here = formats.filter((f) => went.sentHere.includes(f));
  const notHere = formats.filter((f) => !went.sentHere.includes(f));
  const parts: string[] = [];
  if (here.length === n) parts.push(`I have sent ${itOrThem(n)} to you here.`);
  else if (here.length) parts.push(`I have sent ${theFilesSaid(here)} to you here, but I could not send ${theFilesSaid(notHere)}.`);
  else if (channel === 'whatsapp') parts.push(`I could not send ${n === 1 ? 'the file' : 'the files'} to you here.`);
  if (went.emailedTo) parts.push(`I have emailed ${here.length || channel === 'whatsapp' ? them : itOrThem(n)} to ${went.emailedTo}.`);
  else if (channel === 'whatsapp' && here.length < n) parts.push(`I could not email ${them} to you either. The report is kept, so ask me for ${them} again.`);
  else if (channel !== 'whatsapp') parts.push(`Ask me to email ${them} to you.`);
  return parts.join(' ');
}

/** The one line sent with the file on WhatsApp, saying what it is. */
export const theFileOnWhatsApp = (w: TheWrittenReport, f: AFormat) => `Your report "${w.title}", as ${f === 'xlsx' ? 'an Excel file' : f === 'pdf' ? 'a PDF' : `a ${NAME_OF[f]} file`}.`;

/**
 * THE OFFER OF CHECK-INS FOR THE GAPS, said wherever the report is said, because a yes is read against it on every channel (offerTheCheckIns).
 * On WhatsApp the gaps are not listed above it, so it says how many there are and points to the people the report names (20-day run, D-092:
 * the offer waited for her answer on WhatsApp, where it was never said). Empty when the report names nothing to close before the final version.
 */
export function theOfferOfCheckIns(w: TheWrittenReport, gapsListedAbove: boolean): string {
  const before = beforeTheFinal(w).length;
  if (!before) return '';
  const [gaps, them] = gapsListedAbove ? ['', 'these gaps'] : before === 1 ? ['The report lists one gap your team should close before the final version. ', 'it'] : [`The report lists ${before} gaps your team should close before the final version. `, 'them'];
  return `${gaps}If you want, I can set up check-ins to ask the people who can close ${them} for the updates. Tell me who should be asked, or say yes and I will start with the people named ${gapsListedAbove ? 'above' : 'in the report'}.`;
}

/** On WhatsApp, after the files: what was made, where it went, and the offer of check-ins for its gaps. Never says a file went when it did not. */
export function theReportOnWhatsApp(w: TheWrittenReport, formats: AFormat[], went: WhereTheFilesWent): string {
  return [[`Your report "${w.title}" is ready, as ${theFilesSaid(formats)}.`, whereTheFilesWentSaid(formats, went, 'whatsapp'), 'I have kept this report, so you can ask me for it again at any time.'].join(' '), ...beforeYouShareItSaid(w, formats), theOfferOfCheckIns(w, !!w.readBy)].filter(Boolean).join('\n\n');
}

/**
 * WHEN A DECISION IS NEEDED, SAID ONCE (20-day run, D-062). The model was asked for "when" and, with no date in the record, wrote
 * "no date recorded", which was put after "This is needed" and read "This is needed no date recorded." The model now leaves it out when
 * there is no date, and this one function says it in a full sentence, for the chat and for every file's table alike.
 */
export function whenItIsNeeded(d: { when: string }): string {
  return d.when ? sentence(`This is needed ${asWritten(d.when)}`) : 'No date for this is on record.';
}

export function theReportInTheChat(w: TheWrittenReport, a: { on: Date; documents: number; channel: TheChannel; formats?: AFormat[]; went: WhereTheFilesWent }): string {
  const parts: string[] = [];
  const formats = a.formats?.length ? a.formats : THE_USUAL_FILES;
  const day = a.on.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
  /* Written from the documents she gave, or from the record alone (her check-ins and the Desk): said as it was. */
  const from = a.documents ? `${a.documents === 1 ? 'the one document' : a.documents === 2 ? 'both documents' : `all ${a.documents} documents`} you gave me` : aFew(w.sources.map(nameOf), 'other sources') || 'the record';
  parts.push([`Here is ${w.readBy ? `the report for ${w.readBy}` : 'your report'}, "${w.title}", written on ${day} from ${from}.`, w.recordStarts].filter(Boolean).join(' '));
  const theFilesName = w.readBy ? '' : `${formats.length === 1 ? 'The file names' : 'The files name'} the sources behind every line.`;
  const summary = theDocumentOf(w).summary;
  if (summary.length) parts.push((w.summaryAsBullets ? `${summary.map((l) => `- ${aLineSaid(l)}`).join('\n')}\n\n${theFilesName}` : `${summary.map(aLineSaid).join(' ')} ${theFilesName}`).trim());
  parts.push(...beforeYouShareItSaid(w, formats));
  if (!w.readBy && w.knowFirst.length) parts.push(`What you should know first.\n${w.knowFirst.map((l, i) => `${i + 1}. ${withItsSources(l.text, l.sources)}`).join('\n')}`);
  if (!w.readBy && w.decisions.length) parts.push(`What needs a decision.\n${w.decisions.map((d, i) => `${i + 1}. ${sentence(d.text)} ${whenItIsNeeded(d)}${d.sources.length ? '' : ` ${UNVERIFIED}`}`).join('\n')}`);
  const before = beforeTheFinal(w);
  if (!w.readBy && before.length) parts.push(`What your team should close before the final report.\n${before.map((g, i) => `${i + 1}. ${aGapSaid(g)}`).join('\n')}`);
  parts.push(`${whatTheFilesHold(w, formats)} ${whereTheFilesWentSaid(formats, a.went, a.channel)}`);
  if (before.length) parts.push(theOfferOfCheckIns(w, true));
  parts.push('I have kept this report, so you can ask me for it again at any time.');
  return parts.join('\n\n');
}

/** THE EMAIL THE FILES GO WITH: the title, the report in short, what it is made from, and what to do next. The rest is in the files. */
export function theReportByEmail(w: TheWrittenReport, a: { documents: number; lead: string | null; formats?: AFormat[]; /** Where it comes every month because of a duty they hold. */ byDuty?: 'finance' | 'chief executive' | null; month?: string | null }): { subject: string; html: string } {
  const from = a.documents ? `${a.documents} ${a.documents === 1 ? 'document' : 'documents'} you gave me` : aFew(w.sources.map(nameOf), 'other sources') || 'the record';
  if (a.byDuty) {
    const top = `Your cash flow${a.month ? ` for ${a.month}` : ''}`;
    const table = (title: string) => w.sections.flatMap((x) => x.blocks).find((x) => x.table?.title === title)?.table;
    /* The amount where every line is in one currency, otherwise how many. */
    const said = (title: string): string => {
      const x = table(title);
      if (!x) return '0';
      const [cur, amt] = [x.columns.indexOf('Currency'), x.columns.indexOf('Amount')];
      const sums = x.rows.map((r) => ({ currency: String(r[cur] ?? ''), amount: Number(String(r[amt] ?? '').replace(/,/g, '')) }));
      const one = new Set(sums.map((y) => y.currency)).size === 1 && !!sums[0]?.currency && sums.every((y) => Number.isFinite(y.amount));
      return one ? `${sums[0].currency} ${sums.reduce((n, y) => n + y.amount, 0).toLocaleString('en-US')}` : String(x.rows.length);
    };
    return {
      subject: top,
      html: headline(top) + facts([['Payments expected', said('Each payment expected')], ['Payments at risk', said('Payments at risk')], ['Likely new deals', said('Likely deals')]])
        + sayAll('What was spent, and the dates, are in the attached report.', `You get this every month because you ${a.byDuty === 'finance' ? 'look after finance' : 'are the chief executive'}. To change it or stop it, tell me in Ask or on WhatsApp.`),
    };
  }
  const before = beforeTheFinal(w);
  const forThem = beforeYouShareIt(w, a.formats?.length ? a.formats : THE_USUAL_FILES);
  const summary = theDocumentOf(w).summary;
  return {
    subject: `Your report: ${w.title}`,
    html: headline(w.title) + (a.lead ? inParagraphs(a.lead) : '')
      + (summary.length ? (w.summaryAsBullets ? section('The report in short') + list(summary.map(aLineSaid)) : quoted(summary.map(aLineSaid).join(' '), 'The report in short')) : '')
      + (forThem.length ? inParagraphs(SHARE_IT_AFTER(w)) + forThem.map((p) => section(p.heading) + list(p.lines)).join('') : '')
      + sayAll(`It’s made from ${from}. The files are attached.`, w.recordStarts, before.length > 0 && theOfferOfCheckIns(w, true)),
  };
}

/* The records continue "Ngozi Eze can supply ...", and the model writes them to follow it (RECORDS_NEEDED in writing-the-report.ts): a first
   word put in lower case here turned "October" into "october" (the 21 December demo run, F2.8). */
const asWritten = (s: string) => String(s ?? '').trim();

/* ------------------------------------------------------------------ the Word file */

export function theReportAsBlocks(written: TheWrittenReport, on: Date): Block[] {
  const w = theDocumentOf(written);
  const out: Block[] = [];
  const day = on.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
  out.push({ t: 'h1', text: w.title });
  /* When and from what, never by whom: the assistant is Ask and the organisation's name, never "Groundwork", and the file says what it rests
     on, not who wrote it (the 21 December demo run, F5.E7; the slides below the same). */
  out.push({ t: 'small', text: [w.readBy ? `Written on ${day}.` : `Written on ${day} from ${w.sources.length === 1 ? 'one document' : `${w.sources.length} documents`}. Every part names the documents it rests on.`, w.recordStarts].filter(Boolean).join(' ') });
  /* What each part rests on is said once, at the end of the part: a grey source line after every paragraph broke the reading (recording 21,
     F2.8A). A line with nothing behind it still says so where it stands. */
  const restsOn = (all: ASource[][]) => {
    if (w.readBy) return;
    const seen = new Map<string, ASource>();
    for (const s of all.flat()) if (!seen.has(nameOf(s))) seen.set(nameOf(s), s);
    if (seen.size) out.push({ t: 'small', text: fromWords([...seen.values()]) });
  };
  const lines = (heading: string, xs: ALine[], numbered = false, bulleted = false) => {
    if (!xs.length) return;
    out.push({ t: 'h2', text: heading });
    xs.forEach((l, i) => out.push({ t: bulleted ? 'li' : 'p', text: numbered ? `${i + 1}. ${aLineSaid(l)}` : aLineSaid(l) }));
    restsOn(xs.map((l) => l.sources));
  };
  const h = theHeadingsOf(w);
  /* The summary is the answer, so it opens the report under its title, with no heading of its own. */
  w.summary.forEach((l) => out.push({ t: w.summaryAsBullets === true ? 'li' : 'p', text: aLineSaid(l) }));
  if (w.summary.length) restsOn(w.summary.map((l) => l.sources));
  lines(h.knowFirst, w.knowFirst, true);
  lines(h.patterns, w.patterns, true);
  for (const s of w.sections) {
    out.push({ t: 'h2', text: s.heading });
    for (const b of s.blocks) {
      if (b.line) out.push({ t: 'p', text: aLineSaid(b.line) });
      if (b.table) {
        if (b.table.title) out.push({ t: 'h3', text: b.table.title });
        /* A table of figures is shown as its chart first, the way a consulting report shows a point, and the table stays under it. */
        const chart = aChartOfATable('', b.table.columns, b.table.rows);
        if (chart) out.push({ t: 'chart', text: '', chart });
        out.push({ t: 'table', text: '', columns: b.table.columns, rows: b.table.rows });
        if (!b.table.sources.length) out.push({ t: 'small', text: UNVERIFIED });
      }
    }
    restsOn(s.blocks.map((b) => [...(b.line?.sources ?? []), ...(b.table?.sources ?? [])]));
  }
  if (w.decisions.length) {
    out.push({ t: 'h2', text: h.decisions });
    out.push({ t: 'table', text: '', columns: ['Decision', 'When'], rows: w.decisions.map((d) => [sentence(d.text), whenItIsNeeded(d)]) });
  }
  if (w.gaps.length) {
    out.push({ t: 'h2', text: h.gaps });
    out.push({ t: 'table', text: '', columns: ['Gap', 'What it limits', 'Records needed', 'Who should supply them', 'Before the final report'], rows: w.gaps.map((g) => [g.gap, g.limits, g.recordsNeeded, g.who, g.beforeFinal ? 'Yes' : 'No']) });
  }
  if (w.register.length) {
    out.push({ t: 'h2', text: h.actions });
    out.push({ t: 'p', text: `${w.register.length === 1 ? 'It is' : 'Each is'} in the Excel file with its evidence.` });
    out.push({ t: 'table', text: '', columns: ['', 'Action', 'Owner', 'Due', 'Priority'], rows: w.register.map((r) => [r.id, r.action, r.owner, r.due, r.priority]) });
  }
  if (!w.readBy) out.push({ t: 'h2', text: h.sources });
  for (const s of w.sources) out.push({ t: 'li', text: nameOf(s) });
  return out;
}

/* ------------------------------------------------------------------ the slides */

const ON_A_SLIDE = 5;
const ROWS_ON_A_SLIDE = 8;

/** The report as slides: the title, the summary, what to know first, the patterns, each section, the decisions, the gaps, the actions and the documents. */
export function theReportAsSlides(written: TheWrittenReport, on: Date): ASlide[] {
  const w = theDocumentOf(written);
  const day = on.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
  const out: ASlide[] = [{ title: w.title, lines: w.readBy ? [`Written on ${day}.`] : [`Written on ${day} from ${w.sources.length === 1 ? 'one source' : `${w.sources.length} sources`}.`, ...(w.recordStarts ? [w.recordStarts] : []), 'A line with nothing behind it is marked unverified.'] }];
  /* The short form the writer's schema holds for a slide (writing-the-report.ts, at most 90 characters), else the line itself. */
  const said = (l: ALine) => { const t = sentence(l.slide || l.text); return l.sources.length ? t : `${t} (unverified)`; };
  const over = (title: string, lines: string[]) => {
    for (let i = 0; i < lines.length; i += ON_A_SLIDE) out.push({ title: i ? `${title}, continued` : title, lines: lines.slice(i, i + ON_A_SLIDE) });
  };
  const table = (title: string, t: { columns: string[]; rows: string[][] }, lines: string[] = []) => {
    for (let i = 0; i < Math.max(1, t.rows.length); i += ROWS_ON_A_SLIDE) out.push({ title: i ? `${title}, continued` : title, lines: i ? [] : lines, table: { columns: t.columns, rows: t.rows.slice(i, i + ROWS_ON_A_SLIDE) } });
  };
  const h = theHeadingsOf(w);
  /* The summary's first line is the answer, so it is the slide's title, and the rest of the summary sits under it. */
  if (w.summary.length) {
    const [answer, ...rest] = w.summary.map(said);
    over(answer, rest.length ? rest : ['The rest of these slides give the reasons and the evidence.']);
  }
  over(h.knowFirst, w.knowFirst.map(said));
  over(h.patterns, w.patterns.map(said));
  for (const s of w.sections) {
    over(s.heading, s.blocks.filter((b) => b.line).map((b) => said(b.line!)));
    /* A slide with a table says in a line what it rests on, so it is never a title with nothing written under it. */
    for (const b of s.blocks.filter((x) => x.table)) {
      const k = b.table!.sources.length;
      const from = w.readBy ? [] : [k ? `This is from ${k === 1 ? 'one source' : `${k} sources`}, named on the last slide.` : 'Nothing in the sources backs this table, so treat it as unverified.'];
      const title = b.table!.title || s.heading;
      /* A table of figures is its chart on the slide. Where the table holds more than the chart shows, its slides follow the chart's. */
      const chart = aChartOfATable('', b.table!.columns, b.table!.rows);
      if (chart) out.push({ title, lines: from, chart });
      if (!chart || !theChartSaysAllOf(b.table!.columns, b.table!.rows)) table(chart ? `${title}, in full` : title, b.table!, chart ? [] : from);
    }
  }
  /* A decision and its day, and a gap and who can close it, are each two things: a table of two columns, never one long line (R82). */
  const n = (k: number, one: string, many: string) => (k === 1 ? one : many.replace('#', String(k)));
  if (w.decisions.length) table(h.decisions, { columns: ['Decision', 'When'], rows: w.decisions.map((d) => [sentence(d.text), whenItIsNeeded(d)]) }, [n(w.decisions.length, 'It is below, with when it is needed.', 'Each is below, with when it is needed.')]);
  if (w.gaps.length) table(h.gaps, { columns: ['What is missing', 'Who can supply what is needed'], rows: w.gaps.map((g) => [sentence(g.gap), g.who ? sentence(`${g.who} can supply ${asWritten(g.recordsNeeded)}`) : sentence(`It needs ${asWritten(g.recordsNeeded)}`)]) }, [n(w.gaps.length, 'It is below, with who can supply what is needed.', 'Each is below, with who can supply what is needed.')]);
  if (w.register.length) table(h.actions, { columns: ['Action', 'Owner', 'Due', 'Priority'], rows: w.register.map((r) => [r.action, r.owner, r.due, r.priority]) }, [n(w.register.length, 'It is below, with its owner and when it is due.', 'Each is below, with its owner and when it is due.')]);
  over(h.sources, w.sources.map(nameOf));
  return out;
}

/* ------------------------------------------------------------------ the Excel file */

/** A table of the report as a sheet: its figures as numbers, its totals and its difference as formulas over the rows they come from. */
const aTableAsASheet = (t: ATable, heading: string): ASheet => {
  const at = (c: string) => t.columns.indexOf(c);
  const into = t.difference ? at(t.difference.heading) : -1;
  return {
    /* A tab is a short name: the table's own title where it fits a tab whole, else its section's name, never the table's sentence cut at 31
       characters: "Two 2026 IDEC applications have" named a sheet of three (recording 22, F2.8A). Two of one name are told apart by number (aSheetName). */
    name: t.title && t.title.trim().length <= 31 ? t.title.trim() : heading || t.title,
    title: t.title || heading,
    rows: [t.columns, ...t.rows],
    totals: (t.totals ?? []).map(at).filter((i) => i >= 0),
    chart: ((cols) => (cols ? { ...cols, rows: t.rows.length } : null))(theChartColumns(t.columns, t.rows)),
    difference: t.difference ? { of: at(t.difference.of), less: at(t.difference.less), into: into >= 0 ? into : null, heading: t.difference.heading } : null,
  };
};

/** The report's workbook, in the one register layout (aRegisterWorkbookOf): its amounts as figures and its actions counted by priority, by formula. */
export function theRegisterAsAWorkbook(w: TheWrittenReport): Buffer {
  const h = theHeadingsOf(w);
  return aRegisterWorkbookOf({
    before: [
      /* The cash book against the bank statement, from the Difference rows: each difference a formula over its own lines, and a check of nought. */
      ...(w.reconciliations ?? []).flatMap(theReconciliationAsSheets),
      ...w.sections.flatMap((s) => s.blocks.filter((b) => b.table).map((b) => aTableAsASheet(b.table!, s.heading))),
    ],
    register: {
      /* No total under Amount: an action's amount is what its item has at stake, so two actions on one item counted it twice, and the annual
         register's 1,242,500,000 added the same ₦185,000,000 and ₦92,500,000 over and over (recording 22, F2.8A). */
      name: 'Actions register', title: h.actions, widths: [6, 60, 16, 28, 14, 10, 14, 40, 40], amount: 6, noTotal: true, countBy: 5,
      head: ['ID', 'Action', 'Area', 'Owner', 'Due', 'Priority', 'Amount', 'Evidence', 'Documents'],
      rows: w.register.map((r) => [r.id, r.action, r.area, r.owner, r.due, r.priority, r.amount, r.evidence, r.sources.map(nameOf).join('; ') || 'Unverified']),
    },
    after: [
      {
        name: 'Gaps', title: h.gaps, widths: [40, 40, 40, 28, 12, 40],
        rows: [['Gap', 'What it limits', 'Records needed', 'Who should supply them', 'Before the final report', 'Documents'], ...w.gaps.map((g) => [g.gap, g.limits, g.recordsNeeded, g.who, g.beforeFinal ? 'Yes' : 'No', g.sources.map(nameOf).join('; ')])],
      },
      { name: 'Evidence index', title: `${w.evidence.length === 1 ? 'One figure in this report is' : `${aNumberInWords(w.evidence.length).replace(/^./, (c) => c.toUpperCase())} figures in this report are`} worked out from the sources, ${w.evidence.length === 1 ? 'shown' : 'each shown'} with where it is and how it was worked out`, widths: [40, 18, 30, 60, 40], rows: [['Figure', 'Value', 'Where it is', 'How it was worked out', 'Document'], ...w.evidence.map((e) => [e.figure, e.value, e.where, e.working, e.source])] },
      { name: 'Documents read', title: h.sources, widths: [70], rows: [['Document'], ...w.sources.map((s) => [nameOf(s)])] },
    ],
  });
}

/**
 * THE ONE OWNER OF A REPORT FILE'S NAME (month run 13, R13-17). The title was cut at 80 characters, so Amani's files were named
 * "Tumaini Water Services January 2027 Operations Report (1 to 31 January 2027) and.docx". The name is the title without its period in
 * brackets (the report says the period inside), and when it is still long it ends at the last whole word that fits, never on a joining word.
 */
const LONGEST_NAME = 70;
export function aReportFileName(title: string): string {
  const clean = String(title ?? '').replace(/\([^)]*(?:\)|$)/g, ' ').replace(/[\\/:*?"<>|]+/g, ' ').replace(/\s+/g, ' ').trim();
  /* The period goes last, after the title's last comma (theTitleWithItsPeriod), and is never cut: "October to December 2026" was cut to
     "October" (DIL recording 24, F4.E6A). The topic before it is what gets shortened. */
  const at = clean.lastIndexOf(', ');
  const period = at > 0 ? clean.slice(at + 2) : '';
  if (!period || period.length > LONGEST_NAME / 2) return cutAtAWholeWord(clean, LONGEST_NAME) || 'Report';
  const topic = cutAtAWholeWord(clean.slice(0, at), LONGEST_NAME - period.length - 2);
  return topic ? `${topic}, ${period}` : period;
}

/** What a report is made as when they named no kind of file: the Word file to read, and the Excel file to work from. */
export const THE_USUAL_FILES: AFormat[] = ['docx', 'xlsx'];
/**
 * AND ON A PHONE, A PDF (the 19 December demo recording, 18 December 2026). A report asked for on WhatsApp is read on the phone it was asked on, which opens a
 * PDF as it is and a Word or Excel file only with another app. Asked for anywhere else, the usual files.
 */
export const theUsualFilesFor = (goesTo: string | null | undefined): AFormat[] => (goesTo === 'whatsapp' ? ['pdf'] : THE_USUAL_FILES);

/** The report as each kind of file they asked for, each made by the one builder for its kind. */
export async function theReportFiles(w: TheWrittenReport, on: Date, formats: AFormat[] = THE_USUAL_FILES): Promise<AnAttachment[]> {
  const name = aReportFileName(w.title);
  const asked = formats.length ? formats : THE_USUAL_FILES;
  const make: Record<AFormat, () => Promise<Buffer> | Buffer> = {
    docx: () => docxOf(theReportAsBlocks(w, on), w.title),
    pdf: () => pdfOf(theReportAsBlocks(w, on), w.title),
    pptx: () => pptxOf(theReportAsSlides(w, on)),
    xlsx: () => theRegisterAsAWorkbook(w),
  };
  /* The Excel file beside a written report is its register; asked for on its own, it is the report. */
  const filename = (f: AFormat) => (f === 'xlsx' && asked.length > 1 ? `${name} - actions register and evidence.xlsx` : `${name}.${f}`);
  return Promise.all(asked.map(async (f) => ({ filename: filename(f), contentType: TYPE_OF[f], content: await make[f]() })));
}

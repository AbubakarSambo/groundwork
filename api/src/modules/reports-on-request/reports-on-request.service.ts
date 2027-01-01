/**
 * A REPORT ON REQUEST: ONE CONVERSATION, THREE DOORS (Batch S, S8).
 *
 * Ask on the web, a mail to the assistant's address and WhatsApp all come here with the person's words, and the same steps answer them:
 * start (say what it can draw on, ask for emails and documents), keep what they add, send an outline, change it in their words, and on their
 * yes write the report from only the sources on the outline. The report goes back where they asked, and is kept so they can ask for it again.
 *
 * In Ask the waiting step is a parked proposal (kind `report_on_request`), resolved like the others in resolveParked. The request itself is
 * its own row, so a mail with documents that comes in two days later still finds it, and moving on to another question in Ask does not lose it.
 *
 * Built on what exists: the assistant's address and the inbound mail (email/), the documents pipeline's reader (DocumentsService.textOutOf),
 * the Desk's own read, and the one rule for who may read a check-in. The year-end draft's versions and approval were not reused: they are
 * keyed to one principal and one year, carry files and a register, and approve a draft that is sent on; this approves an outline that only
 * the person who asked ever reads.
 */
import { whatWasSaidJustBefore, ANSWERED_LATER, ownAskTurns } from '../assistant/a-persons-own-ask-turns';
import { whatWasDone } from '../assistant/what-was-done';
import * as crypto from 'crypto';
import { theReconciliationsForTheFile } from '../alignment/the-reconciliation-runs';
import { Inject, Injectable, Logger, Optional } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { PrismaService } from '../prisma/prisma.service';
import { DocumentsService } from '../documents/documents.service';
import { AnthropicService } from '../conversation/anthropic.service';
import { PromptsService } from '../prompts/prompts.service';
import { GroundsService } from '../grounds/grounds.service';
import { theAssistantsAddress } from '../email/the-assistants-address';
import { inTheirLanguage } from '../public-api/the-language-they-write-in';
import {
  ADD_IT_HERE, COULD_NOT_CHANGE_THE_OUTLINE, couldNotStartItSaid, COULD_NOT_WRITE_IT, NOTHING_TO_WRITE_FROM, NO_REPORT_KEPT, STOPPED, aFileTheySentSaid, theirFileSaid, type AFileTheySent, THE_OUTLINE_KEY, THE_OUTLINE_PROMPT, THE_OUTLINE_SCHEMA,
  READ_THEIR_WORDS_KEY, READ_THEIR_WORDS_PROMPT, THE_OUTLINE_WAITS_KEY, THE_OUTLINE_WAITS_PROMPT, aReplyWhileTheOutlineWaits, aMaterialLabel, anOutlineMadeSafe, howToAddMore, theChosenSources, whatCameSinceTheOutline, whatTheOutlineSaw, theOpening,
  aFew, theOutlineAsked, theOutlineSaid, whatTheyMeanNow, whatWasAddedSaid, theAskWithItsPeriod, thePeriodOf, thePeriodToKeep, theTitleWithItsPeriod, theRecordStartsSaid,
  aReportWrittenSaid, aRepeatSaid, whatItIsOf, aRequestWaitingSaid, aPeriodFrom, theRepeatChangedSaid, theFirstPeriod, thePeriodAfter, theDayItIsWritten, theRepeatSaid, type HowOften,
  type APeriod, type AMaterialVia, type WhatWasAdded, type ASection, type ASource, type AnExtractor, type TheChannel, type TheStage, type TheirWordsRead,
} from './the-report-on-request';
import { theSourcesThisReaderMayUse, type TheReader } from './the-sources-this-reader-may-use';
import { theFileAsItCame } from '../documents/a-file-as-it-came';
import { theQuietHoursNow } from '../../common/the-clock';
import { readsTheOrganisationByDuty } from '../suites/who-holds-each-duty';
import { THE_CASHFLOW_ASKED, THE_CASHFLOW_IS, WHY_THE_CASHFLOW_CAME, whichDutyTheyHold, theirCashflowMayBeSetUpAgain, whoseCashflowToSetUp } from './the-cashflow-each-month';
import { theirReportIsTheYearEndDraft } from '../year-end/her-year-end-record';
import { EmailService } from '../email/email.service';
import {
  READ_A_DOCUMENT_KEY, READ_A_DOCUMENT_PROMPT, READ_A_DOCUMENT_SCHEMA, WORK_A_WORKBOOK_OUT_KEY, WORK_A_WORKBOOK_OUT_PROMPT,
  aReadingForTheModel, aReadingMadeSafe, isAWorkbook, theReadingAsked, theSizeSaid, theWorkbookAsFiles, type TheReading,
} from './reading-a-document';
import {
  READ_ACROSS_KEY, READ_ACROSS_PROMPT, READ_ACROSS_SCHEMA, WRITE_A_SECTION_KEY, WRITE_A_SECTION_PROMPT, WRITE_A_SECTION_SCHEMA, FRAME_THE_REPORT_KEY, FRAME_THE_REPORT_PROMPT, FRAME_THE_REPORT_SCHEMA,
  aWrittenReportFromTheReadings, shortIdsFor, theAcrossAsked, theAcrossMadeSafe, aSectionAsked, theFrameAsked, theReportPutTogether, type TheWrittenReport,
} from './writing-the-report';
import { beforeTheFinal, nameOf, theFileOnWhatsApp, theFilesSaid, theReportByEmail, theReportFiles, theReportInTheChat, theReportOnWhatsApp, THE_USUAL_FILES, theUsualFilesFor, type WhereTheFilesWent } from './the-report-files';
import { FORMATS, type AFormat } from '../files/one-builder-per-format';
import { WhatsAppService } from '../whatsapp/whatsapp.service';
import { BoardService } from '../board/board.service';
import { dayWords } from '../year-end/the-year-end-content';
import { whyTheseCannotGo, type AnAttachment } from '../email/attachments';
import { INBOUND_MAIL_CLIENT, ResendInboundMailClient, type InboundMailClient } from '../email/inbound-mail-client';
import type { TheWrittenReport as AWrittenReport } from './writing-the-report';


/** A report that could not be written, said from the failed write (assistant/what-was-done.ts). */
const theReportNotWritten = () => whatWasDone({ kind: 'not written', why: COULD_NOT_WRITE_IT });

export const REPORT_ON_REQUEST_KIND = 'report_on_request';
/** After a report: the offer to set up check-ins that ask the right people for what would close its gaps. */
export const REPORT_GAPS_KIND = 'report_gaps_check_ins';

/** Said while documents are still being read: the outline is planned from whole readings, so it waits. */
export const STILL_WRITING = 'I am still writing the report you asked for. I will send it to you as soon as it is ready.';

export const theyAreStillBeingRead = (left: number, total: number) =>
  `I am still reading ${left === 1 ? 'one' : left} of the ${total} documents you gave me. I plan the outline from all of each document, so ask me for it again in a few minutes.`;

/**
 * Said at once on their yes: the report takes minutes, and where the files they asked for will come. Its sources are not recited here: Amani
 * read the check-in's long name twice in one line (channels month, run 11, R11-26); the report itself names what it was written from. One
 * document is not read "together" (Wairimu, run 14, R14-11).
 */
export const writingItNow = (documents: number, channel: TheChannel, formats: AFormat[] = THE_USUAL_FILES) => {
  const reading = documents
    ? `I am writing the report from ${documents === 1 ? 'your document' : documents === 2 ? 'both your documents' : `all ${documents} of your documents`} now.`
    : 'I am writing the report now.';
  const where = channel === 'chat' ? `I will put it here and email you ${theFilesSaid(formats)} when it is ready.`
    : channel === 'whatsapp' ? `I will send you ${theFilesSaid(formats)} here when it is ready.`
      : `I will email it to you, with ${theFilesSaid(formats)}, when it is ready.`;
  return `Thank you. ${reading} ${where}`;
};
/** What changed in a report written again: the sections added and taken out, by name (R11-27). */
export function theChangeSaid(title: string, before: ASection[], after: ASection[]): string {
  const norm = (h: string) => h.trim().toLowerCase().replace(/[.!?]+$/, '');
  const had = new Set(before.map((s) => norm(s.heading)));
  const has = new Set(after.map((s) => norm(s.heading)));
  const added = after.filter((s) => !had.has(norm(s.heading))).map((s) => `"${s.heading.replace(/[.!?"“”]+$/g, '').replace(/["“”]/g, '')}"`);
  const dropped = before.filter((s) => !has.has(norm(s.heading))).map((s) => `"${s.heading.replace(/[.!?"“”]+$/g, '').replace(/["“”]/g, '')}"`);
  const name = `"${title.replace(/["“”]/g, '')}"`;
  const pages = (xs: string[]) => (xs.length === 1 ? `a new page, ${xs[0]}` : `${xs.length} new pages, ${aFew(xs, 'others')}`);
  if (added.length && dropped.length) return `This is your report ${name} again, with ${pages(added)}, and without ${aFew(dropped, 'others')}.`;
  if (added.length) return `This is your report ${name} again, with ${pages(added)}.`;
  if (dropped.length) return `This is your report ${name} again, without ${aFew(dropped, 'others')}.`;
  return `This is your report ${name} again, changed the way you asked.`;
}

/** Said at once when a report is written again: what changes, and that it comes again the way it went before. */
export const aRevisionSaid = (revised: string, channel: TheChannel, formats: AFormat[] = THE_USUAL_FILES) => {
  const what = revised.replace(/^This is your report (.+) again, /, 'I am writing your report $1 again, ').replace(/\.$/, '');
  const where = channel === 'chat' ? `I will put it here and email you ${theFilesSaid(formats)} again when it is ready.`
    : channel === 'whatsapp' ? `I will send you ${theFilesSaid(formats)} here again when it is ready.`
      : `I will email it to you again, with ${theFilesSaid(formats)}, when it is ready.`;
  return `Thank you. ${what}, from the same record. ${where}`;
};

/** Said when they change or stop a report that comes again and none is set up. */
export const NO_REPEAT = 'You have no report set up to come again, so there is nothing to change or stop. Ask me for one whenever you want it, and say how often.';

const OPEN: TheStage[] = ['gathering', 'outline', 'writing'];
/** A request still waiting on her: what a new request closes. One being written finishes and is delivered. */
const WAITING_ON_HER: TheStage[] = ['gathering', 'outline'];
const A_DAY_MS = 24 * 60 * 60 * 1000;

/** Where the report goes back: the number she wrote from, or the address she mailed from and the subject, so the reply is in that thread. */
/** `language`: the language they asked in, read with their message, so its lines on WhatsApp come out in it (run 6, R6-27). */
/** `sendBy`: where their words asked for the report to go, whichever door they asked on (channels month, run 11, R11-26). */
export interface WhereToReply { phone?: string | null; email?: string | null; subject?: string | null; language?: string | null; sendBy?: TheChannel | null }

/** Where they asked it to go, read from their words, kept with where to reply. */
const withWhereTheyAsked = (replyTo: WhereToReply | null | undefined, sendBy: TheChannel | null | undefined, before?: WhereToReply | null): WhereToReply | null => {
  const by = sendBy ?? before?.sendBy ?? null;
  return replyTo || by ? { ...(replyTo ?? {}), ...(by ? { sendBy: by } : {}) } : null;
};

/** The kinds of file a request was asked for; none named is the usual Word and Excel files. */
const formatsOf = (row: any, goesTo: TheChannel | null = row?.channel ?? null): AFormat[] => { const f = (Array.isArray(row?.formats) ? row.formats : []).filter((x: any) => FORMATS.includes(x)); return f.length ? f : theUsualFilesFor(goesTo); };

export interface WhatWasSaid {
  said: string;
  /** Ask on the web opens the file picker for the report. */
  upload?: boolean;
  /**
   * The report is being written now, and is said in this chat when it is ready, so Ask on the web looks for it (the 19 December demo run,
   * issue 10). It is the id this line is kept under in Ask, and the report's own turn answers that id, so it is said under this line.
   */
  comesLater?: string;
}
export interface AFileToRead { name: string; mimeType: string; bytes: Buffer | null }

/**
 * `about`: the report they ask for, as their words were read (whatItIs), said back on a report that comes again. `every`: on a report set up to
 * come again and again, how often (R11-28). `revised`: on a report
 * written again with a change they asked for, the line that says what changed, said with it once and then cleared (R11-27).
 */
/** `answer`: Groundwork's answer the report is made from, whole, so the report keeps its period and figures (D-128). */
/** `seen`: the sources there were when the outline was made, so a source that came after it is still read when the report is written. */
interface TheOutlineKept { about: string | null; said: string[]; sections: ASection[] | null; /** Who the report is for when it is not the person who asked (WHO_READS_THE_REPORT). */ readBy?: string | null; every?: HowOften; revised?: string | null; lastSent?: string | null; answer?: string | null; seen?: string[]; /** Set up by Groundwork for a duty, and not asked for (the-cashflow-each-month.ts). */ byDuty?: boolean }

/** A file the person sent Groundwork, newest first, with how to get its bytes back: kept with a report, or fetched again from the mail it came in. */
interface AFileOfTheirs { file: AFileTheySent; mimeType: string; key: string; bytes: () => Promise<Buffer | null> }

@Injectable()
export class ReportsOnRequestService {
  private readonly logger = new Logger(ReportsOnRequestService.name);

  constructor(
    private readonly prisma: PrismaService,
    @Optional() private readonly documents?: DocumentsService,
    @Optional() private readonly engine?: AnthropicService,
    @Optional() private readonly prompts?: PromptsService,
    @Optional() private readonly grounds?: GroundsService,
    @Optional() private readonly email?: EmailService,
    @Optional() private readonly whatsapp?: WhatsAppService,
    /* Where an emailed file's bytes are fetched again, to send a person back a file they sent. Last and optional, so what builds this positionally still compiles. */
    @Optional() @Inject(INBOUND_MAIL_CLIENT) mail?: InboundMailClient,
    /* The sales boards, for the likely deals in a cashflow report (the-money-ahead.ts). */
    @Optional() private readonly board?: BoardService,
  ) {
    this.mail = mail ?? new ResendInboundMailClient();
  }
  private readonly mail: InboundMailClient;

  /* ------------------------------------------------------------------ reading each document whole, once */

  /** Readings under way, so a document is never read twice at once and the outline can wait for them. At most three run together. */
  private readonly reading = new Map<string, Promise<void>>();
  private readonly waiting: (() => void)[] = [];
  private running = 0;
  private static readonly AT_ONCE = 3;
  /** How long an outline waits for documents still being read: a document is read in under a minute; a large workbook can take longer. */
  static WAIT_FOR_READING_MS = 90_000;
  /** How long a report whose writing failed waits before it is written once more (write). */
  static TRY_AGAIN_AFTER_MS = 30_000;
  private async aSlot(): Promise<void> {
    if (this.running >= ReportsOnRequestService.AT_ONCE) await new Promise<void>((go) => this.waiting.push(go));
    this.running++;
  }
  private letTheNextOneIn(): void { this.running--; this.waiting.shift()?.(); }

  /**
   * Read it as soon as there is room. Resolves when it has been read, or could not be. A reading that came back with nothing (most often
   * the provider saying "not this second") is tried again a minute later, up to three times, rather than waiting for a restart or for the
   * person to write again (fix plan for reading documents, item 10).
   */
  readSoon(materialId: string, tries = 1): Promise<void> {
    const had = this.reading.get(materialId);
    if (had) return had;
    const done = this.aSlot()
      .then(() => this.readOne(materialId))
      .then((reading) => { if (!reading && tries < 3) setTimeout(() => void this.readSoon(materialId, tries + 1), 60_000).unref?.(); })
      .catch((err: any) => { this.logger.warn(`A document for a report could not be read: ${err?.message}`); })
      .finally(() => { this.letTheNextOneIn(); this.reading.delete(materialId); });
    this.reading.set(materialId, done);
    return done;
  }

  /** Every document added to this request that has not been read yet. */
  private async unread(requestId: string): Promise<string[]> {
    const rows: any[] = (await this.db.reportMaterial.findMany({ where: { requestId, readAt: null }, select: { id: true } }).catch(() => [])) ?? [];
    return rows.map((r) => r.id);
  }

  /**
   * ONE DOCUMENT, READ WHOLE. A workbook is first worked out with code over its sheets, its formulas and its numbers stored as text; then the
   * model records everything in the document a report could need, with where it sits. The reading is kept, and every later step uses it.
   */
  async readOne(materialId: string): Promise<TheReading | null> {
    const m: any = await this.db.reportMaterial.findUnique({ where: { id: materialId } }).catch(() => null);
    if (!m || m.readAt) return (m?.reading as TheReading) ?? null;
    const extract = this.extractor();
    if (!extract) return null;
    const request: any = await this.db.reportOnRequest.findUnique({ where: { id: m.requestId }, select: { asked: true } }).catch(() => null);
    let workedOut: { said: string; workings: string[] } | null = null;
    let size = theSizeSaid({ words: m.text });
    let words: string = m.text;
    if (m.bytes && isAWorkbook(m.name, m.mimeType) && (this.engine as any)?.workItOut) {
      const book = await theWorkbookAsFiles(Buffer.from(m.bytes), m.name);
      size = theSizeSaid({ sheets: book.sheets });
      const p = await this.prompt(WORK_A_WORKBOOK_OUT_KEY, WORK_A_WORKBOOK_OUT_PROMPT);
      const question = `Load every attached file with pandas and work this workbook out with code before you answer.\nThe workbook: ${m.name}\nThe files, in order:\n${book.guide}\nWhat the person asked for: ${request?.asked ?? ''}`;
      /* The reading reads the workbook as the same compact sheets, not its raw words: a stock count's raw words were too large to send. */
      words = book.files.map((f) => `--- ${f.name.replace(/\.csv$/, '')} ---\n${f.text}`).join('\n\n');
      const workItOut = () => (this.engine as any).workItOut(p.content, question, book.files).catch((err: any) => { this.logger.warn(`A workbook could not be worked out: ${err?.message}`); return null; });
      workedOut = await workItOut();
      /* A figure the model only read is a guess: when no code ran, it is asked once more. */
      if (!workedOut?.workings.length) workedOut = (await workItOut()) ?? workedOut;
    }
    const p = await this.prompt(READ_A_DOCUMENT_KEY, READ_A_DOCUMENT_PROMPT);
    const raw = await extract(p.content, [{ role: 'user', content: theReadingAsked({ asked: request?.asked ?? '', name: m.name, words, workedOut }) }], READ_A_DOCUMENT_SCHEMA, { long: true }).catch(() => null);
    const reading = aReadingMadeSafe(raw, size, workedOut?.workings);
    this.logger.log(`Read "${m.name}": ${size}${workedOut ? `, worked out with ${workedOut.workings.length} steps of code` : ''}${reading ? '' : ', and nothing could be kept'}.`);
    if (!reading) return null;
    await this.db.reportMaterial.update({ where: { id: materialId }, data: { reading: reading as any, readAt: new Date() } });
    return reading;
  }

  /** On a restart, what was waiting to be read is read. */
  async onApplicationBootstrap(): Promise<void> {
    await this.writeAgainWhatWasBeingWritten().catch((err: any) => this.logger.warn(`The reports that were being written could not be started again: ${err?.message ?? err}`));
    const rows: any[] = (await this.db.reportMaterial.findMany({ where: { readAt: null }, select: { id: true, requestId: true } }).catch(() => [])) ?? [];
    if (!rows.length) return;
    const open: any[] = (await this.db.reportOnRequest.findMany({ where: { id: { in: [...new Set(rows.map((r) => r.requestId))] }, status: { in: OPEN } }, select: { id: true } }).catch(() => [])) ?? [];
    const ids = new Set(open.map((o) => o.id));
    for (const r of rows) if (ids.has(r.requestId)) void this.readSoon(r.id);
  }

  private get db(): any { return this.prisma as any; }
  private extractor(): AnExtractor | null { return this.engine ? (s, h, t, o) => (this.engine as any).extract(s, h, t, o) : null; }
  private async prompt(key: string, fallback: string): Promise<{ content: string; id: string | null }> {
    const v: any = await this.prompts?.getActive(key).catch(() => null);
    return v?.content ? { content: v.content, id: v.id ?? null } : { content: fallback, id: null };
  }

  /** The open request, if any. A senior person's report is her year-end draft (Batch D, R1), so for her, and whoever acts for her, none is ever open. */
  async openRequestOf(organizationId: string, userId: string): Promise<any | null> {
    if (await theirReportIsTheYearEndDraft(this.db, organizationId, userId).catch(() => false)) return null;
    return this.db.reportOnRequest.findFirst({ where: { organizationId, userId, status: { in: OPEN } }, orderBy: { createdAt: 'desc' } }).catch(() => null);
  }

  private async reader(organizationId: string, userId: string): Promise<TheReader> {
    const u: any = await this.db.user.findUnique({ where: { id: userId }, select: { role: true, email: true } }).catch(() => null);
    return { userId, organizationId, role: u?.role ?? null, email: u?.email ?? null };
  }

  /** What this reader may draw on, held to the period kept on the request row, when it names one. */
  private async sources(organizationId: string, userId: string, requestId: string | null, channel: TheChannel, period: APeriod | null, waitForTheStock?: number): Promise<ASource[]> {
    return theSourcesThisReaderMayUse(this.db, this.grounds, await this.reader(organizationId, userId), { requestId, channel, period, waitForTheStock, board: this.board });
  }

  private async address(organizationId: string): Promise<string | null> {
    const org: any = await this.db.organization.findUnique({ where: { id: organizationId }, select: { slug: true } }).catch(() => null);
    return org?.slug ? theAssistantsAddress({ slug: org.slug }) : null;
  }

  /** The waiting step in Ask, so their next words there come back here. One per request. */
  private async park(organizationId: string, userId: string, requestId: string, summary: string): Promise<void> {
    const person: any = await this.db.person.findFirst({ where: { organizationId, linkedUserId: userId }, select: { externalId: true } }).catch(() => null);
    if (!person?.externalId) return;
    const waiting: any = await this.db.assistantProposal.findFirst({ where: { organizationId, personExternalId: person.externalId, state: 'PARKED' }, orderBy: { createdAt: 'desc' } }).catch(() => null);
    if (waiting?.kind === REPORT_ON_REQUEST_KIND && (waiting.payload as any)?.requestId === requestId) return;
    await this.db.assistantProposal.create({ data: { organizationId, personExternalId: person.externalId, kind: REPORT_ON_REQUEST_KIND, summary: summary.slice(0, 2000), payload: { requestId } } }).catch(() => undefined);
  }

  private async unpark(organizationId: string, requestId: string, state: 'ACCEPTED' | 'DECLINED'): Promise<void> {
    const rows: any[] = (await this.db.assistantProposal.findMany({ where: { organizationId, kind: REPORT_ON_REQUEST_KIND, state: 'PARKED' } }).catch(() => [])) ?? [];
    for (const r of rows.filter((x) => (x.payload as any)?.requestId === requestId)) await this.db.assistantProposal.update({ where: { id: r.id }, data: { state, resolvedAt: new Date() } }).catch(() => undefined);
  }

  /* ------------------------------------------------------------------ the start */

  /**
   * They asked for a report, so a new one starts, with the kinds of file they asked for (Halden quarter test, round 2, change C: one request of
   * 10 November waited at its outline and every later request was added to it). One still waiting on her is closed, with a line saying so. A
   * report already written is sent again when that is what they mean, as another kind of file if they asked. Asked for outright, with what it
   * should cover, it is written straight away from what she may read. Null for a senior person: her report is the year-end draft (Batch D, R1).
   */
  async start(a: { organizationId: string; userId: string; message: string; channel: TheChannel; about?: string | null; replyTo?: WhereToReply | null }): Promise<WhatWasSaid | null> {
    /* ONE DOOR (channels month, run 6, R6-31). With one open, its own reading decides: Wairimu's answer to her outline was read as not about it,
       so every door then called start, which closed her outline and began again from nothing. A new report replaces it only when that reading
       says it is a different one (hear, `new`). */
    if (await this.openRequestOf(a.organizationId, a.userId)) return this.hear(a);
    return this.begin(a);
  }

  private async begin(a: { organizationId: string; userId: string; message: string; channel: TheChannel; about?: string | null; replyTo?: WhereToReply | null }): Promise<WhatWasSaid | null> {
    if (await theirReportIsTheYearEndDraft(this.db, a.organizationId, a.userId).catch(() => false)) return null;
    const built: any[] = (await this.db.reportOnRequest.findMany({ where: { organizationId: a.organizationId, userId: a.userId, status: 'built' }, orderBy: { builtAt: 'desc' }, take: 5 }).catch(() => [])) ?? [];
    const theirs = await this.theFilesTheySent(a.userId);
    /* The reports set up to come again, so they can be stopped or changed by saying so (R11-28). */
    const repeats: any[] = (await this.db.reportOnRequest.findMany({ where: { organizationId: a.organizationId, userId: a.userId, status: 'scheduled' }, orderBy: { createdAt: 'desc' }, take: 5 }).catch(() => [])) ?? [];
    const p = await this.prompt(READ_THEIR_WORDS_KEY, READ_THEIR_WORDS_PROMPT);
    /* Each report already written, with where it went and as which files, so a change to one is read as that (R11-27). */
    /* What they and Ask said just before, read here for every door, so "make that into a proper report" is read with the answer it points at (D-093). */
    const before = await whatWasSaidJustBefore(this.db, a.organizationId, { userId: a.userId });
    const read = await whatTheyMeanNow({ stage: 'new', message: a.message, before, written: built.map((b) => aReportWrittenSaid(b, theFilesSaid(formatsOf(b)))), repeating: repeats.map(aRepeatSaid), theirFiles: theirs.map((f) => aFileTheySentSaid(f.file)), extract: this.extractor(), prompt: p.content, today: theQuietHoursNow() });
    if (read.means === 'theirs') return { said: await this.theirFileBack(read, theirs, a) };
    if (read.means === 'again' && built.length) return { said: await this.again(built[0], read, a) };
    if (repeats.length && (read.means === 'repeating' || (read.every && read.means !== 'new'))) return { said: await this.changeTheRepeat(repeats[0], read, a) };
    if (read.means === 'repeating' && !read.every) return { said: NO_REPEAT };
    if (read.every) return { said: await this.repeat(read, a) };
    if (read.means === 'revise' && built.length) return this.saidWhileWriting(built[0], await this.revise(built[0], read, a));
    const closed = await this.closeWhatWaits(a.organizationId, a.userId);
    /* "Yes, write it." after asking for an update on the last four weeks is that request: their words are kept, and the reading of them with
       what was said just before goes beside them (D-064). */
    const answer = read.fromTheAnswer ? [...before].reverse().find((b) => b.from === 'groundwork')?.said ?? null : null;
    const kept: TheOutlineKept = { about: read.whatItIs ?? a.about ?? null, said: [], sections: null, ...(answer ? { answer } : {}) };
    const row = await this.db.reportOnRequest.create({ data: { organizationId: a.organizationId, userId: a.userId, status: 'gathering', channel: a.channel, asked: String(a.message).slice(0, 2000), formats: read.formats, ...(read.period ? thePeriodToKeep(read.period) : {}), replyTo: withWhereTheyAsked(a.replyTo, read.sendBy) as any, outline: kept as any } });
    const sources = await this.sources(a.organizationId, a.userId, null, a.channel, thePeriodOf(row));
    const said = await this.theFirstStep(row, kept, sources, read, a);
    return { said: [closed, said].filter(Boolean).join('\n\n') };
  }

  private async theFirstStep(row: any, kept: TheOutlineKept, sources: ASource[], read: TheirWordsRead, a: { organizationId: string; userId: string; message: string; channel: TheChannel }): Promise<string> {
    const address = await this.address(a.organizationId);
    /* OUTLINE FIRST, ALWAYS (D-17-01). Asked for outright ("Prepare our annual report for the board by Friday"), the first ask was taken as the
       outline's yes and the report was written in the same request, from a check-in with no answers in it, while she read "It will be ready in
       a few minutes" and nothing came. Asked outright or asked for the outline, she gets the outline now, with how to add more, and it is
       written on her yes.
       ON EVERY DOOR, HOWEVER THE ASK WAS READ (the 20 December demo run, F5.E7). "Send me the report for October to December." went to the
       outline on the web and WhatsApp, and by email, asked again beside the outline it had already sent, was read as "send again" a report
       never written, which fell through to "tell me who will read it". Asking for a report itself, sent again or changed when none was written
       yet, is asking for it outright; only words that say too little to write from, or that documents are coming first, open with what it can
       draw on. */
    if (['writeNow', 'ready', 'change', 'again', 'revise'].includes(read.means)) return (await this.anOutline(row, kept, sources, a.message, a.userId, address)).said;
    const said = theOpening(this.whatItCanDrawOn(sources), a.channel, address, thePeriodOf(row));
    await this.park(a.organizationId, a.userId, row.id, said);
    return said;
  }

  /**
   * WHAT A NEW REQUEST CLOSES: only an outline left unanswered for two days or more, in one line that says how long it waited.
   *
   * A NEWER ASK NEVER CLOSES ONE SHE IS STILL ON (the 19 December demo run, issue 10). Every request closed the one before, so asking for a
   * quarterly report closed the annual outline she was about to answer, and the office that asked by email lost its outline the same way. A
   * request she is still on now waits beside the new one, and her words are read against both (hear, `which`).
   */
  private async closeWhatWaits(organizationId: string, userId: string): Promise<string | null> {
    const stale = Date.now() - 2 * A_DAY_MS;
    const waiting: any[] = ((await this.db.reportOnRequest.findMany({ where: { organizationId, userId, status: { in: WAITING_ON_HER } } }).catch(() => [])) ?? [])
      .filter((w: any) => new Date(w.updatedAt ?? w.createdAt).getTime() <= stale);
    if (!waiting.length) return null;
    const last = [...waiting].sort((x, y) => new Date(y.createdAt).getTime() - new Date(x.createdAt).getTime())[0];
    const days = Math.floor((Date.now() - new Date(last.updatedAt ?? last.createdAt).getTime()) / A_DAY_MS);
    /* Said closed only when the write closed it (assistant/what-was-done.ts). */
    let closed = 0;
    for (const w of waiting) {
      const done = await this.db.reportOnRequest.update({ where: { id: w.id }, data: { status: 'stopped' } }).then(() => true).catch(() => false);
      if (!done) continue;
      closed += 1;
      await this.unpark(organizationId, w.id, 'DECLINED');
    }
    if (!closed) return null;
    return `The outline for the report you asked for on ${dayWords(last.createdAt)} waited ${days} days without an answer, so I have closed it and started on this one.`;
  }

  /** A report already written, sent again: as it was, or as the kinds of file they ask for now, made from the one record kept. */
  private async again(row: any, read: TheirWordsRead, a: { channel: TheChannel; replyTo?: WhereToReply | null }): Promise<string> {
    const written = row.written as AWrittenReport | null;
    if (!read.formats.length || !written) return row.report ?? NO_REPORT_KEPT;
    const on = new Date(row.builtAt ?? Date.now());
    const replyTo = a.replyTo ?? row.replyTo ?? null;
    await this.db.reportOnRequest.update({ where: { id: row.id }, data: { formats: read.formats, replyTo: replyTo as any } }).catch(() => undefined);
    const files = await theReportFiles(written, on, read.formats);
    const documents = written.sources.filter((s) => s.kind === 'material').length;
    const went = await this.deliver({ ...row, replyTo }, written, files, read.formats, a.channel, on, documents);
    return a.channel === 'whatsapp' ? theReportOnWhatsApp(written, read.formats, went) : theReportInTheChat(written, { on, documents, channel: a.channel, formats: read.formats, went });
  }

  /**
   * A CHANGE TO A REPORT ALREADY WRITTEN (channels month, run 11, R11-27). Amani's January report was emailed; "Add a page on what we should
   * fix in February" began a new report from a first outline. The report's own request is changed in his words, from its own outline and
   * sources, written again from the record, and sent the way it went before, saying plainly what changed.
   */
  private async revise(row: any, read: TheirWordsRead, a: { organizationId: string; userId: string; message: string; channel: TheChannel; replyTo?: WhereToReply | null }): Promise<string> {
    const kept = (row.outline ?? { about: null, said: [], sections: null }) as TheOutlineKept;
    const sources = await this.sources(a.organizationId, a.userId, row.id, row.channel, thePeriodOf(row));
    const said = [...(kept.said ?? []), String(a.message).slice(0, 600)].slice(-12);
    const before = kept.sections ?? [];
    const outlined = await this.outline(theAskWithItsPeriod(row, thePeriodOf(row)), said, before.length ? before : null, kept.readBy ?? null, sources);
    if (!outlined) return whatWasDone({ kind: 'not written', why: couldNotStartItSaid() });
    const { sections, readBy } = outlined;
    const title = String((row.written as AWrittenReport | null)?.title ?? row.asked);
    const revised = theChangeSaid(title, before, sections);
    /* It goes the way it went before: the same door and the same address, with anything their words ask now. */
    const replyTo = withWhereTheyAsked({ ...(row.replyTo ?? {}), ...(a.replyTo ?? {}) }, read.sendBy, row.replyTo);
    const seen = sources.map(whatTheOutlineSaw);
    const changed = { status: 'outline', outline: { ...kept, said, sections, readBy, revised, seen } as any, replyTo: replyTo as any, ...(read.formats.length ? { formats: read.formats } : {}) };
    await this.db.reportOnRequest.update({ where: { id: row.id }, data: changed });
    return this.write({ ...row, ...changed }, { ...kept, said, sections, readBy, revised, seen }, row.channel, (documents, channel, formats) => aRevisionSaid(revised, channel, formats));
  }

  /**
   * A REPORT AGAIN AND AGAIN (channels month, run 11, R11-28). "They want a short report every quarter from now on, starting with January to
   * March" began a report once and asked who would read it. The request is kept as scheduled, with the first period and how often; the hourly
   * pass below writes each one when its period has ended, the same way a report asked for outright is written.
   */
  private async repeat(read: TheirWordsRead, a: { organizationId: string; userId: string; message: string; channel: TheChannel; replyTo?: WhereToReply | null }): Promise<string> {
    const every = read.every!;
    const first = theFirstPeriod(every, read.period, theQuietHoursNow());
    const kept: TheOutlineKept = { about: read.whatItIs ?? null, said: [], sections: null, every };
    const row = await this.db.reportOnRequest.create({ data: { organizationId: a.organizationId, userId: a.userId, status: 'scheduled', channel: a.channel, asked: String(a.message).slice(0, 2000), formats: read.formats, ...thePeriodToKeep(first), replyTo: withWhereTheyAsked(a.replyTo, read.sendBy) as any, outline: kept as any } });
    const where = await this.whereItGoes(row, a.channel);
    const who: any = where === 'email' && !row.replyTo?.email ? await this.db.user.findUnique({ where: { id: a.userId }, select: { email: true } }).catch(() => null) : null;
    return theRepeatSaid({ whatItIs: read.whatItIs ?? null, every, first, where, email: row.replyTo?.email ?? who?.email ?? null });
  }

  /**
   * A REPORT THAT COMES AGAIN, STOPPED OR CHANGED BY SAYING SO: how often (from the period it is on now), where it goes, or stopped. What is said
   * is made from what was written. Anybody else is never added: every report on request goes only to the person who asked.
   */
  private async changeTheRepeat(row: any, read: TheirWordsRead, a: { organizationId: string; userId: string; channel: TheChannel; replyTo?: WhereToReply | null }): Promise<string> {
    const kept = (row.outline ?? {}) as TheOutlineKept;
    const whatItIs = String(kept.about ?? '').replace(/^(?:a|an|the)\s+/i, '') || 'report';
    const wrote = (data: any) => this.db.reportOnRequest.update({ where: { id: row.id }, data }).then(() => true).catch(() => false);
    if (read.stopIt) return (await wrote({ status: 'stopped' })) ? theRepeatChangedSaid({ whatItIs, stopped: true }) : theReportNotWritten();
    const now = thePeriodOf(row);
    const every = read.every && read.every !== kept.every && now ? read.every : null;
    const next = every ? aPeriodFrom(now!.from, every) : null;
    const where = read.sendBy && read.sendBy !== (row.replyTo?.sendBy ?? row.channel) ? read.sendBy : null;
    const data = { ...(next ? thePeriodToKeep(next) : {}), ...(every ? { outline: { ...kept, every } } : {}), ...(where ? { replyTo: { ...(row.replyTo ?? {}), ...(a.replyTo ?? {}), sendBy: where } } : {}) };
    if (Object.keys(data).length && !(await wrote(data))) return theReportNotWritten();
    const whereSaid = where ? (where === 'email' ? 'by email' : where === 'whatsapp' ? 'on WhatsApp' : 'here in the chat') : null;
    return theRepeatChangedSaid({ whatItIs, every, next, where: whereSaid, alsoTo: read.alsoTo ?? null });
  }

  /**
   * EACH REPORT THAT IS DUE, every hour: a scheduled request whose period has ended gets one report, on a row of its own, outlined and written
   * from what this person may read in that period, and sent where they asked. The schedule moves on to the next period first, so a pass that
   * fails never writes the same report twice.
   */
  @Cron('25 * * * *', { timeZone: 'UTC' })
  async theReportsThatAreDue(now: Date = theQuietHoursNow()): Promise<number> {
    const today = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
    await this.setUpTheCashflowEachMonth(now).catch((err: any) => this.logger.warn(`The monthly cashflow reports could not be set up: ${err?.message ?? err}`));
    const due: any[] = (await this.db.reportOnRequest.findMany({ where: { status: 'scheduled', periodTo: { lt: today } } }).catch(() => [])) ?? [];
    let written = 0;
    for (const s of due) {
      const kept = (s.outline ?? {}) as TheOutlineKept;
      const period = thePeriodOf(s);
      if (!period || !kept.every || theDayItIsWritten(period).getTime() > today.getTime()) continue;
      if (kept.byDuty && !(await readsTheOrganisationByDuty(this.db, s.userId, s.organizationId))) {
        await this.db.reportOnRequest.update({ where: { id: s.id }, data: { status: 'stopped' } }).catch(() => undefined);
        await theirCashflowMayBeSetUpAgain(this.db, s);
        continue;
      }
      const moved = await this.db.reportOnRequest.update({ where: { id: s.id }, data: thePeriodToKeep(thePeriodAfter(period, kept.every)) }).then(() => true).catch(() => false);
      if (!moved) continue;
      if (!kept.byDuty && (await theirReportIsTheYearEndDraft(this.db, s.organizationId, s.userId).catch(() => false))) continue;
      const one: TheOutlineKept = { about: kept.about ?? null, said: [], sections: null, ...(kept.byDuty ? { byDuty: true } : {}) };
      const row = await this.db.reportOnRequest.create({ data: { organizationId: s.organizationId, userId: s.userId, status: 'gathering', channel: s.channel, asked: s.asked, formats: s.formats ?? [], ...thePeriodToKeep(period), replyTo: s.replyTo ? { ...s.replyTo, subject: null } : null, outline: one as any } });
      const sources = await this.sources(s.organizationId, s.userId, row.id, s.channel, period);
      const outlined = await this.anOutline(row, one, sources, s.asked, s.userId);
      /* Nobody is waiting at the other end of this one, so they are told where they asked for it, and the row is closed. */
      if (outlined.couldNot) {
        await this.db.reportOnRequest.update({ where: { id: row.id }, data: { status: 'stopped' } }).catch(() => undefined);
        await this.sayWhereTheyAsked(row, s.channel, whatWasDone({ kind: 'not written', why: couldNotStartItSaid(s, period) }));
        continue;
      }
      const now2: any = await this.db.reportOnRequest.findUnique({ where: { id: row.id } }).catch(() => null);
      const after = (now2?.outline ?? null) as TheOutlineKept | null;
      if (now2?.status === 'outline' && after?.sections?.length) { await this.write(now2, after, s.channel); written += 1; }
    }
    return written;
  }

  /** Whoever holds the money's duties has the cashflow report set up once, this month's first (the-cashflow-each-month.ts). It goes by email, with its files. */
  private async setUpTheCashflowEachMonth(now: Date): Promise<void> {
    for (const who of await whoseCashflowToSetUp(this.db, now)) {
      const kept: TheOutlineKept = { about: THE_CASHFLOW_IS, said: [], sections: null, every: 'month', byDuty: true };
      await this.db.reportOnRequest.create({ data: { ...who, status: 'scheduled', channel: 'email', asked: THE_CASHFLOW_ASKED, formats: [], ...thePeriodToKeep(theFirstPeriod('month', null, now)), replyTo: null, outline: kept as any } })
        .catch(async (err: any) => { this.logger.warn(`A monthly cashflow report could not be set up: ${err?.message ?? err}`); await theirCashflowMayBeSetUpAgain(this.db, who); });
    }
  }

  private whatItCanDrawOn(sources: ASource[]) {
    return {
      checkIns: [...new Set(sources.filter((s) => s.kind === 'check_in').map((s) => s.name))],
      desk: sources.some((s) => s.kind === 'desk'),
      references: sources.some((s) => s.kind === 'references'),
      documents: sources.filter((s) => s.kind === 'document').map((s) => s.name),
      added: sources.filter((s) => s.kind === 'material').map((s) => s.label),
      messagesFrom: sources.filter((s) => s.kind === 'message' && s.id !== 'message:yours').map((s) => s.name),
      stock: sources.some((s) => s.kind === 'stock'),
      money: sources.some((s) => s.kind === 'money'),
    };
  }

  /* ------------------------------------------------------------------ their words at each step */

  /**
   * Their words, while a request is open. Null when the words are not about it, so whoever asked carries on as before. A request for a
   * different report starts its own (start). Kinds of file they name change only what was asked for.
   */
  /** `which`: the request their words were read as answering, when it is not the newest (below). */
  async hear(a: { organizationId: string; userId: string; message: string; channel: TheChannel; replyTo?: WhereToReply | null }, which?: any): Promise<WhatWasSaid | null> {
    const open = which ?? await this.openRequestOf(a.organizationId, a.userId);
    if (!open) return null;
    const kept = (open.outline ?? { about: null, said: [], sections: null }) as TheOutlineKept;
    let sources = await this.sources(a.organizationId, a.userId, open.id, a.channel, thePeriodOf(open));
    const theirs = await this.theFilesTheySent(a.userId);
    const p = await this.prompt(READ_THEIR_WORDS_KEY, READ_THEIR_WORDS_PROMPT);
    /* The other requests still waiting on her, so a yes to the annual outline is read as that, while a newer request is open too (issue 10). */
    const others: any[] = which ? [] : ((await this.db.reportOnRequest.findMany({ where: { organizationId: a.organizationId, userId: a.userId, status: { in: WAITING_ON_HER }, id: { not: open.id } }, orderBy: { createdAt: 'desc' }, take: 5 }).catch(() => [])) ?? []);
    const read = await whatTheyMeanNow({ stage: open.status, message: a.message, outline: kept.sections, sources, theirFiles: theirs.map((f) => aFileTheySentSaid(f.file)), waiting: others.map(aRequestWaitingSaid), extract: this.extractor(), prompt: p.content, today: theQuietHoursNow() });
    if (read.which != null && others[read.which]) return this.hear(a, others[read.which]);
    const { means, formats, period } = read;
    if (means === 'new') return this.begin(a);
    if (means === 'theirs') return { said: await this.theirFileBack(read, theirs, a) };
    /* Words about something else are answered as themselves at every step, the writing included (the 20 December demo run, F5.I5: "How much
       printer paper do we have?", sent while her quarterly report was being written, was told "I am still writing the report you asked for"). */
    if (means === 'other') return null;
    if (open.status === 'writing') {
      /* A kind of file or a door asked for while it is written is added to it, and the report goes there too, as the one write sends it
         (recording 21, F3.12: "pls send me where the office stands now as pdf", on WhatsApp, was told it would be sent, and no PDF and
         nothing on WhatsApp ever came). */
      const sendBy = read.sendBy ?? (a.channel !== open.channel && a.channel !== 'chat' ? a.channel : null);
      if (formats.length || sendBy) {
        const asked = { formats: [...new Set([...formatsOf(open), ...formats])], ...(sendBy ? { replyTo: withWhereTheyAsked({ ...(open.replyTo ?? {}), ...(a.replyTo ?? {}) }, sendBy, open.replyTo) as any } : {}) };
        await this.db.reportOnRequest.update({ where: { id: open.id }, data: asked }).catch(() => undefined);
        Object.assign(open, asked);
      }
      const writing = this.writing.has(open.id) || (await this.writeAgainIfNothingIsWriting(open));
      return { said: writing ? STILL_WRITING : theReportNotWritten() };
    }
    if (means === 'again') {
      const built: any = await this.db.reportOnRequest.findFirst({ where: { organizationId: a.organizationId, userId: a.userId, status: 'built' }, orderBy: { builtAt: 'desc' } }).catch(() => null);
      return built ? { said: await this.again(built, read, a) } : null;
    }
    if (formats.length || period || a.replyTo || read.sendBy) {
      const replyTo = a.replyTo || read.sendBy ? withWhereTheyAsked(a.replyTo ?? open.replyTo, read.sendBy, open.replyTo) : null;
      const changed = { ...(formats.length ? { formats } : {}), ...(period ? thePeriodToKeep(period) : {}), ...(replyTo ? { replyTo: replyTo as any } : {}) };
      await this.db.reportOnRequest.update({ where: { id: open.id }, data: changed });
      Object.assign(open, changed);
      /* A period named now holds what the outline is made from to it, from the row. */
      if (period) sources = await this.sources(a.organizationId, a.userId, open.id, a.channel, thePeriodOf(open));
    }
    if (means === 'stop') {
      await this.db.reportOnRequest.update({ where: { id: open.id }, data: { status: 'stopped' } });
      await this.unpark(a.organizationId, open.id, 'DECLINED');
      return { said: STOPPED };
    }
    if (means === 'add') return a.channel === 'chat' ? { said: ADD_IT_HERE, upload: true } : { said: howToAddMore(a.channel, await this.address(a.organizationId)) };
    /* Asked where it stands: an outline sent and not yet answered is said again, as it waits for them (R11-16). At gathering, asking for it moves it on to its outline, below. */
    /* Their question is answered from where it stands and what they wrote, never the same message sent again (R13-13). */
    if (means === 'where' && open.status === 'outline' && kept.sections?.length) {
      const w = await this.prompt(THE_OUTLINE_WAITS_KEY, THE_OUTLINE_WAITS_PROMPT);
      const said = await aReplyWhileTheOutlineWaits({ message: a.message, outline: kept.sections, lastSent: kept.lastSent, today: theQuietHoursNow(), extract: this.extractor(), prompt: w.content });
      await this.db.reportOnRequest.update({ where: { id: open.id }, data: { outline: { ...kept, lastSent: said } as any } }).catch(() => undefined);
      return { said };
    }
    if ((means === 'approve' || means === 'writeNow') && open.status === 'outline' && kept.sections?.length) return this.saidWhileWriting(open, await this.write(open, kept, a.channel));
    /* A change and a go-ahead in one message: the outline is changed in their words, then written from it. */
    if (means === 'changeThenWrite' && open.status === 'outline') {
      const changed = await this.anOutline(open, kept, sources, a.message, a.userId);
      if (!changed.made) return { said: changed.said };
      const now = await this.openRequestOf(a.organizationId, a.userId);
      const after = (now?.outline ?? null) as TheOutlineKept | null;
      return now?.status === 'outline' && after?.sections?.length ? this.saidWhileWriting(now, await this.write(now, after, a.channel)) : { said: changed.said };
    }
    /* Ready, a change, or a yes before there is an outline: the outline is made, or changed, in their words. */
    return { said: (await this.anOutline(open, kept, sources, a.message, a.userId)).said };
  }

  /** The outline made, or changed, in their words, kept, and parked for their answer in Ask. It is planned from whole readings, so it waits for them. */
  /** `made`: a new outline is kept, so it may be written from. `couldNot`: the outline step could not say what the report is made from. */
  /** `andHowToAdd`: the assistant's address, when the outline is the first answer to their ask, so it says once how to add more. */
  private async anOutline(open: any, kept: TheOutlineKept, sources: ASource[], message: string, userId: string, andHowToAdd?: string | null): Promise<{ said: string; made: boolean; couldNot?: boolean }> {
    /* What is being read now is waited for, a while, so a go-ahead sent with a document gets its outline in the same reply (R11-16). */
    const reading = (await this.unread(open.id)).map((id) => this.readSoon(id));
    if (reading.length) await Promise.race([Promise.all(reading), new Promise((done) => setTimeout(done, ReportsOnRequestService.WAIT_FOR_READING_MS).unref?.())]);
    const unread = reading.length ? await this.unread(open.id) : [];
    if (unread.length) {
      const total = sources.filter((s) => s.kind === 'material').length;
      return { said: theyAreStillBeingRead(unread.length, total), made: false };
    }
    const first = open.status !== 'outline';
    const said = [...kept.said, String(message).slice(0, 600)].slice(-12);
    /* Nothing to write from makes no outline: it is never kept or sent (run 6, R6-31: "It has 0 sections."). They are told what to send. */
    if (!sources.length) return { made: false, said: [NOTHING_TO_WRITE_FROM, howToAddMore(open.channel ?? 'chat', await this.address(open.organizationId)), "When you have sent them, tell me, and I'll send you a first outline to check."].join('\n\n') };
    const outlined = await this.outline(theAskWithItsPeriod({ ...open, outline: kept }, thePeriodOf(open)), said, first ? null : kept.sections, first ? null : kept.readBy ?? null, sources);
    if (!outlined) return { made: false, couldNot: true, said: whatWasDone({ kind: 'not written', why: first ? couldNotStartItSaid() : COULD_NOT_CHANGE_THE_OUTLINE }) };
    const { sections, readBy } = outlined;
    const text = theOutlineSaid(sections, first);
    await this.db.reportOnRequest.update({ where: { id: open.id }, data: { status: 'outline', outline: { ...kept, said, sections, readBy, lastSent: text, seen: sources.map(whatTheOutlineSaw) } as any } });
    await this.park(open.organizationId, userId, open.id, text);
    /* Said once: the line for nothing to write from already says it (the 19 December demo recording: it was said twice in one email). */
    return { made: true, said: andHowToAdd === undefined ? text : `${text}\n\n${howToAddMore(open.channel ?? 'chat', andHowToAdd)}` };
  }

  /** The outline, once it names what the report is made from. Asked a second time where it did not or the call failed, and null where it still does not. */
  private async outline(asked: string, said: string[], before: ASection[] | null, readBefore: string | null, sources: ASource[]): Promise<{ sections: ASection[]; readBy: string | null } | null> {
    const extract = this.extractor();
    if (!extract || !sources.length) return null;
    const p = await this.prompt(THE_OUTLINE_KEY, THE_OUTLINE_PROMPT);
    for (let n = 0; n < 2; n += 1) {
      const raw: any = await extract(p.content, [{ role: 'user', content: theOutlineAsked({ asked, said, outline: before, readBy: readBefore, sources }) }], THE_OUTLINE_SCHEMA, { fast: true }).catch(() => null);
      const sections = anOutlineMadeSafe(raw, sources);
      if (sections?.some((x) => x.sourceIds.length)) return { sections, readBy: String(raw.readBy ?? '').trim().slice(0, 80) || null };
    }
    return null;
  }

  /** The outline they approved, with a section for what came in since that belongs to what they asked for, as the outline step says. Nothing said, nothing added. */
  private async theOutlineWithWhatBelongs(open: any, kept: TheOutlineKept, since: ASource[]): Promise<ASection[]> {
    const approved = kept.sections!;
    if (!since.length) return approved;
    const p = await this.prompt(THE_OUTLINE_KEY, THE_OUTLINE_PROMPT);
    const asked = theOutlineAsked({ asked: theAskWithItsPeriod({ ...open, outline: kept }, thePeriodOf(open)), said: kept.said ?? [], outline: approved, readBy: kept.readBy, sources: since, since: true });
    const raw = await this.extractor()!(p.content, [{ role: 'user', content: asked }], THE_OUTLINE_SCHEMA, { fast: true }).catch(() => null);
    return [...approved, ...(anOutlineMadeSafe(raw, since) ?? []).filter((s) => s.sourceIds.length)];
  }

  /**
   * THE YES WRITES IT, FROM THE READINGS. Who may read what is asked again now, not trusted from when the outline was made: a source they can no
   * longer read is not used. The report is written in the background, because reading a whole set together and writing from it takes minutes:
   * they are told so at once, and the report comes back where they asked, as the kinds of file they asked for, to them only.
   */
  private async write(open: any, kept: TheOutlineKept, door: TheChannel, say: (documents: number, channel: TheChannel, formats: AFormat[]) => string = writingItNow): Promise<string> {
    const now = await this.sources(open.organizationId, open.userId, open.id, door, thePeriodOf(open));
    /* What came in after the outline was made is read too, where it belongs (the 21 December demo run, F3.7: every report was outlined before the stock list existed). */
    const since = whatCameSinceTheOutline(kept.sections!, kept.seen, now);
    if (!this.extractor() || !(since.length || theChosenSources(kept.sections!, now).length)) return theReportNotWritten();
    const channel = await this.whereItGoes(open, door);
    /* The kinds of file are settled here, by where it goes, and kept, so everything after reads what it went as (formatsOf). */
    const formats = formatsOf(open, channel);
    open = { ...open, formats };
    await this.db.reportOnRequest.update({ where: { id: open.id }, data: { status: 'writing', formats } });
    await this.unpark(open.organizationId, open.id, 'ACCEPTED');
    /*
     * A WRITE THAT FAILS IS TRIED AGAIN BEFORE ANYBODY IS TOLD (the 19 December demo recording, 18 December 2026). Hajiya Fatima's quarterly report came
     * back "I could not write the report just now" on her yes, and the same yes a minute later wrote it: the failure was the model's moment,
     * not the record. One more try, after a short wait, and only a second failure is said.
     */
    const once = async () => {
      const whole = { ...kept, sections: await this.theOutlineWithWhatBelongs(open, kept, since) };
      return this.writeItNow(open, whole, theChosenSources(whole.sections, now), channel);
    };
    const writing = once().catch(async (err: any) => {
      this.logger.warn(`A report on request could not be written (${err?.message}); trying once more.`);
      await new Promise((go) => setTimeout(go, ReportsOnRequestService.TRY_AGAIN_AFTER_MS));
      return once();
    }).catch(async (err: any) => {
      this.logger.error(`A report on request could not be written: ${err?.message}`);
      await this.db.reportOnRequest.update({ where: { id: open.id }, data: { status: 'outline' } }).catch(() => undefined);
      /* Said where she asked, from the failed write: on WhatsApp too, where nobody was told before. */
      await this.sayWhereTheyAsked(open, channel, theReportNotWritten());
      return null;
    });
    this.writing.set(open.id, writing);
    void writing.finally(() => this.writing.delete(open.id));
    const documents = [...theChosenSources(kept.sections!, now), ...since].filter((s) => s.kind === 'material').length;
    return say(documents, channel, formats);
  }

  /**
   * WHERE THE REPORT GOES: where their words asked, whichever door they asked on, else that door (channels month, run 11, R11-26). Amani asked
   * on WhatsApp "Email is better for that" and was told the files would come there on WhatsApp: delivery read only the door. By email only
   * when an address is on record for them, or the report would go nowhere.
   */
  private async whereItGoes(open: any, door: TheChannel): Promise<TheChannel> {
    const asked = open.replyTo?.sendBy as TheChannel | undefined;
    if (!asked || asked === door) return door;
    if (asked !== 'email') return asked;
    const who: any = open.replyTo?.email ? null : await this.db.user.findUnique({ where: { id: open.userId }, select: { email: true } }).catch(() => null);
    return open.replyTo?.email || who?.email ? 'email' : door;
  }

  /**
   * A REPORT BEING WRITTEN IS NEVER LEFT AT "WRITING" (fix round 2, C1: D-17-01). The writing runs in this process, so a restart while it ran
   * left the request at "writing" for good: Lilian's and Peter's annual reports were still "writing" 45 minutes on, nothing was delivered, and
   * every message they sent was told "I am still writing the report you asked for". A request at "writing" with no writing under way is
   * written again from its outline, when the app starts and when they ask about it. A request that has nothing to write from is told so.
   */
  async writeAgainWhatWasBeingWritten(): Promise<number> {
    const rows: any[] = (await this.db.reportOnRequest.findMany({ where: { status: 'writing' } }).catch(() => [])) ?? [];
    let again = 0;
    for (const row of rows) if (await this.writeAgainIfNothingIsWriting(row)) again += 1;
    if (again) this.logger.log(`Started writing ${again} report(s) on request again that had been left at writing.`);
    return again;
  }

  private async writeAgainIfNothingIsWriting(open: any): Promise<boolean> {
    if (open?.status !== 'writing' || this.writing.has(open.id)) return false;
    const kept = (open.outline ?? null) as TheOutlineKept | null;
    if (!kept?.sections?.length) {
      await this.db.reportOnRequest.update({ where: { id: open.id }, data: { status: 'gathering' } }).catch(() => undefined);
      return false;
    }
    await this.write(open, kept, (open.channel ?? 'chat') as TheChannel);
    if (this.writing.has(open.id)) return true;
    /* Nothing it could write from: back at its outline, so their next word changes it or asks again, never "still writing". */
    await this.db.reportOnRequest.update({ where: { id: open.id }, data: { status: 'outline' } }).catch(() => undefined);
    return false;
  }

  /**
   * What is said as the writing starts: the report comes later, here, only when it is being written. The line's own turn id is kept with the
   * request, so the report answers this line by id, in the chat and in its history after a reload (recording 15, F2.8).
   */
  private async saidWhileWriting(open: any, said: string): Promise<WhatWasSaid> {
    if (!this.writing.has(open.id)) return { said };
    const comesLater = crypto.randomUUID();
    await this.db.reportOnRequest.update({ where: { id: open.id }, data: { writingTurnId: comesLater } }).catch(() => undefined);
    return { said, comesLater };
  }

  /** Reports being written now, by request, so a test or a restart can wait for one. */
  private readonly writing = new Map<string, Promise<TheWrittenReport | null>>();
  whenWritten(requestId: string): Promise<TheWrittenReport | null> { return this.writing.get(requestId) ?? Promise.resolve(null); }

  /** Read across the set, write the report, keep it, and hand it back. */
  async writeItNow(open: any, kept: TheOutlineKept, chosen: ASource[], channel: TheChannel): Promise<TheWrittenReport | null> {
    const extract = this.extractor()!;
    /* What they said since they asked goes to the writer with the ask, so their answers to the outline reach the report, not only its headings (R6-31). */
    const since = (kept.said ?? []).filter((x) => x && x !== open.asked);
    /* The organisation's name and the day it began, from its own row: a title that names it says it whole (the 21 December demo run, F2.8 and
       F4.E6: "Abuja Government Liaison Office report" for Halden Abuja, a name the model took from a letter), and what came before its first day
       is where the record starts, not a gap (theAskWithItsPeriod). */
    const org: any = await Promise.resolve().then(() => this.db.organization.findUnique({ where: { id: open.organizationId }, select: { name: true, createdAt: true } })).catch(() => null);
    const organisation = String(org?.name ?? '').trim() || null;
    /* Who asked, so the report, or what is kept for them beside it, is written to them as "you" (writing-the-report.ts, whoAskedSaid). */
    const asker: any = await Promise.resolve().then(() => this.db.user.findUnique({ where: { id: open.userId }, select: { firstName: true, lastName: true, jobTitle: true } })).catch(() => null);
    const who = [[asker?.firstName, asker?.lastName].filter(Boolean).join(' ').trim(), String(asker?.jobTitle ?? '').trim()].filter(Boolean).join(', ') || null;
    const asked = theAskWithItsPeriod({ ...open, outline: kept }, thePeriodOf(open), since, org?.createdAt ? new Date(org.createdAt) : null);
    const atTheYes = shortIdsFor(chosen);
    const readingOf = ({ short, source }: (typeof atTheYes)[number]) => (source.reading ? aReadingForTheModel(short, source.name, source.reading) : `SOURCE ${short}: ${source.label}\n${source.text}`);
    const today = theQuietHoursNow();
    const pa = await this.prompt(READ_ACROSS_KEY, READ_ACROSS_PROMPT);
    const across = theAcrossMadeSafe(await extract(pa.content, [{ role: 'user', content: theAcrossAsked({ asked, readings: atTheYes.map(readingOf) }) }], READ_ACROSS_SCHEMA, { long: true }).catch(() => null), atTheYes);
    /*
     * THE SECTIONS READ THE RECORD AS IT STANDS WHEN THEY ARE WRITTEN (the 21 December demo run, F4.E6). The sources were read at her yes, and the
     * reading across them took minutes; Comfort filled the stock list in between, and the report still said her list had no item counts. Each
     * source the outline chose is read again here, under the same name, so what the sections and the frame say is the record as it is now.
     * Nobody waits on this read, so a stock sheet being read is waited for until it is read: the report said "Office stock counts are not
     * ready yet because I am still reading the stock sheet Comfort Adaji sent", and her list was set up seven minutes before it went
     * (recording 10, F4.E6).
     */
    const asItStandsNow = async () => new Map(((await this.sources(open.organizationId, open.userId, open.id, (open.channel ?? channel) as TheChannel, thePeriodOf(open), Infinity).catch(() => [])) ?? []).map((s) => [s.id, s]));
    const asItStands = await asItStandsNow();
    let index = atTheYes.map((x) => ({ ...x, source: asItStands.get(x.source.id) ?? x.source }));
    /*
     * Each section from the readings of its own documents, all at once, then the frame. One after another, the annual report's six sections
     * took most of half an hour to reach her (the 19 December demo run, issue 10); each is its own call and none reads another.
     */
    const ps = await this.prompt(WRITE_A_SECTION_KEY, WRITE_A_SECTION_PROMPT);
    const aSection = async (section: ASection) => {
      const own = index.filter((x) => section.sourceIds.includes(x.source.id));
      const ask = aSectionAsked({ today, who, readBy: kept.readBy, asked, outline: kept.sections!, heading: section.heading, readings: (own.length ? own : index).map(readingOf), across, index });
      return { heading: section.heading, raw: await extract(ps.content, [{ role: 'user', content: ask }], WRITE_A_SECTION_SCHEMA, { long: true }).catch(() => null) };
    };
    let sections: { heading: string; raw: any }[] = await Promise.all(kept.sections!.map(aSection));
    const p = await this.prompt(FRAME_THE_REPORT_KEY, FRAME_THE_REPORT_PROMPT);
    const theFrame = () => extract(p.content, [{ role: 'user', content: theFrameAsked({ today, organisation, who, readBy: kept.readBy, asked, sections, across, index }) }], FRAME_THE_REPORT_SCHEMA, { long: true }).catch(() => null);
    let frame = await theFrame();
    /*
     * A REPORT READS THE RECORD AS AT ITS PUTTING TOGETHER (recording 18, F4.E6). The sections took seven minutes, and Comfort changed the toner
     * and the paper while they were written: the PDF built at 8:40 said 3 toner and 12 paper, "last changed 8:32am", when the record held 6 and
     * 17, and Ask had said 17 a minute before. The sources are read once more before it is put together, and each section whose own sources
     * moved is written again from them, with the frame, so a report never says a count older than its own time.
     */
    const again = await asItStandsNow();
    const asRead = (x: ASource) => JSON.stringify([x.text, x.reading ?? null]);
    const moved = new Set(index.filter((x) => again.has(x.source.id) && asRead(again.get(x.source.id)!) !== asRead(x.source)).map((x) => x.source.id));
    if (moved.size) {
      index = index.map((x) => (moved.has(x.source.id) ? { ...x, source: again.get(x.source.id)! } : x));
      const readsAMovedOne = (section: ASection) => { const own = section.sourceIds.filter((id) => index.some((x) => x.source.id === id)); return !own.length || own.some((id) => moved.has(id)); };
      sections = await Promise.all(kept.sections!.map((section, n) => (readsAMovedOne(section) ? aSection(section) : sections[n])));
      frame = await theFrame();
    }
    const raw = theReportPutTogether(frame, sections);
    const evidence = index.flatMap(({ source }) => (source.reading?.figures ?? []).filter((f) => f.working).map((f) => ({ figure: f.what, value: f.value, where: f.where, working: f.working ?? '', source: nameOf(source) })));
    const written = aWrittenReportFromTheReadings(raw, index, evidence);
    if (!written) throw new Error('the model wrote nothing that could be kept');
    written.readBy = kept.readBy ?? null;
    written.title = theTitleWithItsPeriod(written.title, thePeriodOf(open), organisation, written.readBy);
    written.recordStarts = theRecordStartsSaid(thePeriodOf(open), org?.createdAt ? new Date(org.createdAt) : null);
    /* The Excel file's reconciliation comes from the Difference rows of the check-ins it draws on, already walled for this reader. */
    const reconciled = chosen.filter((x) => x.id.startsWith('recon:')).map((x) => ({ id: x.id.slice('recon:'.length), name: x.name }));
    if (reconciled.length) written.reconciliations = await theReconciliationsForTheFile(this.db, reconciled).catch(() => []);
    const on = new Date();
    /* Where it goes and as what are the request's, as they stand now: something asked for while it was written is kept there (hear). */
    const asNow: any = await this.db.reportOnRequest.findUnique({ where: { id: open.id }, select: { formats: true, replyTo: true } }).catch(() => null);
    if (asNow) { open = { ...open, ...asNow }; channel = await this.whereItGoes(open, channel); }
    const formats = formatsOf(open);
    const files = await theReportFiles(written, on, formats);
    const documents = chosen.filter((s) => s.kind === 'material').length;
    /* A report written again with a change says first what changed, wherever it goes (R11-27); the line is said once, then cleared. */
    const lead = kept.revised ?? null;
    const went = await this.deliver(open, written, files, formats, channel, on, documents, lead);
    const text = [lead, theReportInTheChat(written, { on, documents, channel, formats, went })].filter(Boolean).join('\n\n');
    await this.db.reportOnRequest.update({ where: { id: open.id }, data: { status: 'built', report: text, written: written as any, builtAt: on, promptVersionId: p.id, sources: written.sources.map((s) => ({ id: s.id, kind: s.kind, label: s.label })) as any, ...(lead ? { outline: { ...kept, revised: null } as any } : {}) } });
    /* Said where it was asked too (the 19 December demo run, issue 10): asked in the app and sent by email, the chat she asked in never had it. */
    if (channel === 'chat' || open.channel === 'chat') await this.sayInTheChat(open, text, { notIntoAQuestion: true });
    if (channel === 'whatsapp') await this.sayOnWhatsApp(open, [lead, theReportOnWhatsApp(written, formats, went)].filter(Boolean).join('\n\n'));
    if (beforeTheFinal(written).length && !open.outline?.byDuty) await this.offerTheCheckIns(open, written).catch(() => undefined);
    return written;
  }

  /** The number she writes from: the one she asked on, else the one on her roster entry or her sign-in. */
  private async herNumber(open: any): Promise<string | null> {
    if (open.replyTo?.phone) return String(open.replyTo.phone);
    const person: any = await this.db.person.findFirst({ where: { organizationId: open.organizationId, linkedUserId: open.userId }, select: { phone: true } }).catch(() => null);
    if (person?.phone) return person.phone;
    const user: any = await this.db.user.findUnique({ where: { id: open.userId }, select: { phoneNumber: true } }).catch(() => null);
    return user?.phoneNumber ?? null;
  }

  /**
   * THE FILES GO BACK WHERE SHE ASKED, AND TO HER ONLY. Asked on WhatsApp, each file is sent there as a document with one line saying what it
   * is; and they are emailed to her too, when she has an address: asked by email, as the reply in that thread. What is said afterwards is only
   * what really went (a false "sent" is the worst answer there is).
   */
  private async deliver(open: any, written: AWrittenReport, files: AnAttachment[], formats: AFormat[], channel: TheChannel, on: Date, documents: number, lead: string | null = null): Promise<WhereTheFilesWent> {
    const went: WhereTheFilesWent = { emailedTo: null, sentHere: [] };
    if (channel === 'whatsapp' && this.whatsapp) {
      const phone = await this.herNumber(open);
      if (phone) {
        const via = (await this.whatsapp.lastWroteTo(open.organizationId, phone).catch(() => null)) ?? 'theirs';
        for (const [i, f] of files.entries()) {
          const r = await this.whatsapp.sendFileOn(via, open.organizationId, phone, f, theFileOnWhatsApp(written, formats[i]), { kind: 'report-on-request', answering: `${open.id}:${on.getTime()}` }).catch(() => null);
          if (r?.sent) went.sentHere.push(formats[i]);
          else this.logger.warn(`A report file could not be sent on WhatsApp (status ${r?.status ?? 'none'}); the WhatsApp service records why.`);
        }
      }
    }
    const who: any = await this.db.user.findUnique({ where: { id: open.userId }, select: { email: true } }).catch(() => null);
    const to = open.replyTo?.email ?? who?.email ?? null;
    if (to && this.email) {
      const byDuty = open.outline?.byDuty ? await whichDutyTheyHold(this.db, open.organizationId, open.userId) : null;
      const mail = theReportByEmail(written, { documents, lead, formats, byDuty, month: byDuty ? on.toLocaleDateString('en-GB', { month: 'long', timeZone: 'UTC' }) : null });
      const subject = channel === 'email' && open.replyTo?.subject ? String(open.replyTo.subject) : mail.subject;
      const body = [lead, theReportInTheChat(written, { on, documents, channel: 'email', formats, went: { emailedTo: null, sentHere: [], attached: true } })].filter(Boolean).join('\n\n');
      const key = `report-on-request:${open.id}:${formats.join('-')}:${on.getTime()}`;
      const replyTo = (await this.address(open.organizationId)) ?? undefined;
      /* Nobody asked for one set up by duty, so it is one of the day's messages and waits for its turn, as any other does (one-routine-message-a-day.ts). */
      const outcome = open.outline?.byDuty
        ? await this.email.sendTheCashflowReport(to, subject, `${body}\n\n${WHY_THE_CASHFLOW_CAME}`, files, key, replyTo, mail.html).catch(() => null)
        : await this.email.sendTheYearEndFiles(to, subject, body, files, key, replyTo, true, mail.html).catch(() => null);
      if (outcome === 'sent' || outcome === 'held') went.emailedTo = to;
    }
    return went;
  }

  /** A line that something could not be done: in their chat, and by the way the report itself was to go, so nobody waits on an email that never comes. */
  private async sayWhereTheyAsked(open: any, channel: TheChannel, text: string): Promise<void> {
    await this.sayInTheChat(open, text).catch(() => undefined);
    if (channel === 'whatsapp') await this.sayOnWhatsApp(open, text).catch(() => undefined);
    if (channel !== 'email' || !this.email) return;
    const who: any = await this.db.user.findUnique({ where: { id: open.userId }, select: { email: true } }).catch(() => null);
    const to = open.replyTo?.email ?? who?.email ?? null;
    if (!to) return;
    const subject = String(open.replyTo?.subject ?? `Your ${whatItIsOf(open)}`);
    const rest = [`report-on-request:${open.id}:not-written:${Date.now()}`, (await this.address(open.organizationId)) ?? undefined] as const;
    await (open.outline?.byDuty ? this.email.sendTheCashflowReport(to, subject, text, [], ...rest) : this.email.sendTheYearEndFiles(to, subject, text, [], ...rest, true)).catch(() => null);
  }

  /** One line on WhatsApp after the files, on the number she wrote to. */
  private async sayOnWhatsApp(open: any, text: string): Promise<void> {
    const phone = this.whatsapp ? await this.herNumber(open) : null;
    if (!phone || !this.whatsapp) return;
    const via = (await this.whatsapp.lastWroteTo(open.organizationId, phone).catch(() => null)) ?? 'theirs';
    const said = await inTheirLanguage(this.engine?.respond?.bind(this.engine), text, open.replyTo?.language);
    await this.whatsapp.sendOn(via, open.organizationId, phone, said, { kind: 'report-on-request', answering: `${open.id}:said` }).catch(() => undefined);
  }

  /** The offer at the end of the report waits for their answer in Ask, so a yes starts the set-up (assistant.service.ts). */
  private async offerTheCheckIns(open: any, written: TheWrittenReport): Promise<void> {
    const person: any = await this.db.person.findFirst({ where: { organizationId: open.organizationId, linkedUserId: open.userId }, select: { externalId: true } }).catch(() => null);
    if (!person?.externalId) return;
    await this.db.assistantProposal.create({ data: { organizationId: open.organizationId, personExternalId: person.externalId, kind: REPORT_GAPS_KIND, summary: `Shall I set up check-ins to ask the people who can close the gaps in "${written.title}" for the updates?`, payload: { requestId: open.id } } });
  }

  /**
   * WHAT THE CHECK-INS ARE FOR, in her words to the set-up: each gap to close before the final report and who can close it, as the report
   * said. The set-up by talking reads it like anything she types, and asks only for what is missing, such as how to reach each person.
   */
  async whatTheCheckInsAreFor(requestId: string): Promise<string | null> {
    const r: any = await this.db.reportOnRequest.findUnique({ where: { id: requestId }, select: { written: true } }).catch(() => null);
    const w = r?.written as TheWrittenReport | null;
    const gaps = w ? beforeTheFinal(w) : [];
    if (!gaps.length) return null;
    return `I want updates that close the gaps in my report "${w!.title}" before the final version. ${gaps.map((g) => `From ${g.who.replace(/^The /, 'the ') || 'whoever holds it'}, ${g.recordsNeeded.replace(/\.$/, '')}.`).join(' ')}`;
  }

  /**
   * A turn of Ask's own, added to their conversation there, so the report is waiting in the chat when they look.
   *
   * A FINISHED REPORT NEVER CUTS INTO A QUESTION WAITING FOR THEIR ANSWER (recording 21, F2.9). Fatima's report landed between Ask's question
   * and her answer, so her answer was read under the report. When Ask's last turn to them is a question they have not answered, the report
   * is said once they have answered it (sayWhatWaitedForTheirAnswer, after Ask keeps their answer); otherwise it is said at once. Said once.
   */
  private async sayInTheChat(open: any, text: string, o: { notIntoAQuestion?: boolean } = {}): Promise<void> {
    const person: any = await this.db.person.findFirst({ where: { organizationId: open.organizationId, linkedUserId: open.userId }, select: { externalId: true } }).catch(() => null);
    if (!person?.externalId) return;
    if (o.notIntoAQuestion) {
      const turns = (k: object): Promise<any[]> => Promise.resolve().then(() => ownAskTurns(this.db as any, open.organizationId, person.externalId, { select: { role: true, content: true, lane: true }, take: 1, ...k })).then((r) => r ?? [], () => []);
      const [last]: any[] = await turns({});
      if (last?.role === 'assistant' && last.lane !== ANSWERED_LATER && /\?\s*$/.test(String(last.content ?? ''))) return;
      if ((await turns({ role: 'assistant', saying: text.slice(0, 200) })).length) return;
    }
    const asked: any = await this.db.reportOnRequest.findUnique({ where: { id: open.id }, select: { writingTurnId: true } }).catch(() => null);
    await this.db.assistantTurn.create({ data: { organizationId: open.organizationId, personExternalId: person.externalId, role: 'assistant', content: text, lane: ANSWERED_LATER, composedBy: 'model', answersTurnId: asked?.writingTurnId ?? null } });
  }

  /** Once they have answered Ask, a report finished while Ask's question waited for them is said in the chat, under that answer. */
  async sayWhatWaitedForTheirAnswer(organizationId: string, personExternalId: string): Promise<void> {
    const me: any = await this.db.person.findFirst({ where: { organizationId, externalId: personExternalId }, select: { linkedUserId: true } }).catch(() => null);
    if (!me?.linkedUserId) return;
    const built: any[] = (await this.db.reportOnRequest.findMany({ where: { organizationId, userId: me.linkedUserId, channel: 'chat', status: 'built', report: { not: null }, builtAt: { gte: new Date(Date.now() - 24 * 60 * 60 * 1000) } }, orderBy: { builtAt: 'asc' }, take: 3 }).catch(() => [])) ?? [];
    for (const r of built) await this.sayInTheChat(r, String(r.report), { notIntoAQuestion: true }).catch(() => undefined);
  }

  /* ------------------------------------------------------------------ a file they sent, sent back (run 6, R6-30) */

  /**
   * THE FILES THIS PERSON SENT GROUNDWORK, newest first: what they mailed to the assistant (InboundForward, by their sign-in or their address),
   * and what they sent for a report (ReportMaterial). Only their own, in any organisation they wrote to, since it goes back only to them.
   */
  private async theFilesTheySent(userId: string): Promise<AFileOfTheirs[]> {
    const me: any = await this.db.user.findUnique({ where: { id: userId }, select: { email: true } }).catch(() => null);
    const mailed: any[] = (await Promise.resolve(this.db.inboundForward?.findMany?.({ where: { OR: [{ userId }, ...(me?.email ? [{ fromAddress: { equals: me.email, mode: 'insensitive' } }] : [])] }, orderBy: { receivedAt: 'desc' }, take: 20, select: { id: true, providerId: true, toAddress: true, subject: true, attachments: true, receivedAt: true, documentIds: true } })).catch(() => [])) ?? [];
    const kept: any[] = (await Promise.resolve(this.db.reportMaterial?.findMany?.({ where: { userId, via: { in: ['email-file', 'whatsapp'] } }, orderBy: { receivedAt: 'desc' }, take: 20, select: { id: true, via: true, name: true, mimeType: true, receivedAt: true } })).catch(() => [])) ?? [];
    /* What they sent in their check-ins, by email, on WhatsApp or in the app, kept as it came (R9-31). Only their own: the participant row is theirs. A file a mail above carried is listed as that mail's, with these bytes. */
    const carried = new Set(mailed.flatMap((m) => (Array.isArray(m.documentIds) ? m.documentIds : [])));
    const filed: any[] = (await Promise.resolve(this.db.groundDocument?.findMany?.({ where: { participant: { userId }, keptFileId: { not: null }, isConversation: false }, orderBy: { createdAt: 'desc' }, take: 20, select: { id: true, fileName: true, mimeType: true, createdAt: true, keptFileId: true } })).catch(() => [])) ?? [];
    const out: AFileOfTheirs[] = [];
    for (const m of mailed) {
      for (const at of Array.isArray(m.attachments) ? m.attachments : []) {
        if (!at?.fileName) continue;
        out.push({ file: { name: String(at.fileName), via: m.toAddress === 'whatsapp' ? 'whatsapp' : 'email', on: new Date(m.receivedAt), subject: m.subject ? String(m.subject).replace(/^\s*(?:(?:re|fwd?|fw)\s*:\s*)+/i, '').trim() || null : null }, mimeType: at.mimeType ?? 'application/octet-stream', key: `mail:${m.id}:${at.fileName}`,
          /* Kept as it came first; the mail provider only for a file kept before that. */
          bytes: async () => (await theFileAsItCame(this.db, at.keptFileId ?? filed.find((d) => (m.documentIds ?? []).includes(d.id) && d.fileName === at.fileName)?.keptFileId)) ?? this.mail.attachment(m.providerId ?? null, { id: at.id ?? null, fileName: at.fileName, mimeType: at.mimeType ?? 'application/octet-stream', size: null }) });
      }
    }
    for (const d of filed.filter((x) => !carried.has(x.id))) {
      out.push({ file: { name: String(d.fileName), via: 'sent', on: new Date(d.createdAt), subject: null }, mimeType: d.mimeType ?? 'application/octet-stream', key: `document:${d.id}`, bytes: () => theFileAsItCame(this.db, d.keptFileId) });
    }
    for (const k of kept) {
      out.push({ file: { name: String(k.name), via: k.via === 'whatsapp' ? 'whatsapp' : 'email', on: new Date(k.receivedAt), subject: null }, mimeType: k.mimeType ?? 'application/octet-stream', key: `material:${k.id}`,
        bytes: async () => ((await this.db.reportMaterial.findUnique({ where: { id: k.id }, select: { bytes: true } }).catch(() => null))?.bytes ?? null) as Buffer | null });
    }
    /* The same file kept twice the same day (mailed for a report) is one file to them; its mail is tried first. */
    const seen = new Set<string>();
    return out.sort((x, y) => y.file.on.getTime() - x.file.on.getTime()).filter((f) => { const k = `${f.file.name}|${dayWords(f.file.on)}`; if (seen.has(k)) return false; seen.add(k); return true; }).slice(0, 12);
  }

  /** Their own file, sent back where they asked: on WhatsApp there, otherwise by email. What is said is only what really went. */
  private async theirFileBack(read: TheirWordsRead, theirs: AFileOfTheirs[], a: { organizationId: string; userId: string; channel: TheChannel; replyTo?: WhereToReply | null }): Promise<string> {
    const list = theirs.map((f) => f.file);
    const pick = read.file !== null ? theirs[read.file] ?? null : null;
    if (!pick) return theirFileSaid({ found: null, sentTo: null, theirFiles: list });
    const bytes = await pick.bytes().catch(() => null);
    const notSent = theirFileSaid({ found: pick.file, sentTo: null, theirFiles: list });
    if (!bytes) return notSent;
    const file: AnAttachment = { filename: pick.file.name, contentType: pick.mimeType, content: bytes };
    if (a.channel === 'whatsapp' && this.whatsapp) {
      const phone = await this.herNumber({ organizationId: a.organizationId, userId: a.userId, replyTo: a.replyTo ?? null });
      if (phone) {
        const via = (await this.whatsapp.lastWroteTo(a.organizationId, phone).catch(() => null)) ?? 'theirs';
        const r = await this.whatsapp.sendFileOn(via, a.organizationId, phone, file, pick.file.name, { kind: 'their-own-file', answering: `${pick.key}:${Date.now()}` }).catch(() => null);
        if (r?.sent) return theirFileSaid({ found: pick.file, sentTo: 'here', theirFiles: list });
      }
    }
    const who: any = await this.db.user.findUnique({ where: { id: a.userId }, select: { email: true } }).catch(() => null);
    const to = a.replyTo?.email ?? who?.email ?? null;
    if (!to || !this.email || whyTheseCannotGo([file])) return notSent;
    const subject = a.channel === 'email' && a.replyTo?.subject ? String(a.replyTo.subject) : pick.file.name;
    const outcome = await this.email.sendTheYearEndFiles(to, subject, `Here is ${aFileTheySentSaid(pick.file)}.`, [file], `their-own-file:${pick.key}:${Date.now()}`, (await this.address(a.organizationId)) ?? undefined, true).catch(() => null);
    return outcome === 'sent' ? theirFileSaid({ found: pick.file, sentTo: 'email', email: to, theirFiles: list }) : notSent;
  }

  /* ------------------------------------------------------------------ what they add */

  /** Files and emails for the open request. Each is read once; the same thing sent twice is said to be had already. Null when no request is open. */
  async add(a: { organizationId: string; userId: string; via: AMaterialVia; files: AFileToRead[]; words?: { name: string; text: string } | null; channel: TheChannel }): Promise<WhatWasSaid | null> {
    const open = await this.openRequestOf(a.organizationId, a.userId);
    if (!open) return null;
    return { said: whatWasAddedSaid(await this.keepWhatCame(open, a), a.channel) };
  }

  /** What came, kept against the open request, each read once. */
  private async keepWhatCame(open: any, a: { organizationId: string; userId: string; via: AMaterialVia; files: AFileToRead[]; words?: { name: string; text: string } | null }): Promise<WhatWasAdded> {
    const w: WhatWasAdded = { read: [], already: [], couldNotOpen: [] };
    /* The whole document is kept, and the file itself, so it can be read whole (reading-a-document.ts). Its reading starts now. */
    const keep = async (via: AMaterialVia, name: string, text: string, file?: AFileToRead) => {
      const contentHash = crypto.createHash('sha256').update(text.replace(/\s+/g, ' ').trim()).digest('hex');
      const label = aMaterialLabel(via, name);
      const had = await this.db.reportMaterial.findUnique({ where: { requestId_contentHash: { requestId: open.id, contentHash } } }).catch(() => null);
      if (had) { w.already.push(label); return; }
      const row = await this.db.reportMaterial.create({ data: { requestId: open.id, organizationId: a.organizationId, userId: a.userId, via, name: name.slice(0, 300), text, contentHash, bytes: file?.bytes ?? null, mimeType: file?.mimeType ?? null }, select: { id: true } });
      void this.readSoon(row.id);
      w.read.push(label);
    };
    if (a.words?.text?.trim()) await keep('email', a.words.name || 'with no subject', a.words.text);
    for (const f of a.files) {
      let text = '';
      try {
        if (f.bytes && this.documents) text = await this.documents.textOutOf({ originalname: f.name, mimetype: f.mimeType, buffer: f.bytes, size: f.bytes.length } as any);
      } catch (err: any) {
        this.logger.warn(`A file for a report could not be read: ${err?.message}`);
      }
      if (text.trim()) await keep(a.via === 'email' ? 'email-file' : a.via, f.name, text, f);
      else w.couldNotOpen.push(f.name);
    }
    await this.db.reportOnRequest.update({ where: { id: open.id }, data: { updatedAt: new Date() } }).catch(() => undefined);
    return w;
  }

  /* ------------------------------------------------------------------ the doors */

  /**
   * A MAIL TO THE ASSISTANT. With a request open, a forward or anything attached is material for it, and their own words are heard as in the
   * chat; at the first step, words that are not an instruction are kept too, since that is what they were asked to send. Null when it is none of
   * these, and the mail goes on to the one reading, which starts a report when that is what they asked for.
   */
  async byEmail(a: { organizationId: string; userId: string; subject: string | null; newWords: string; wholeBody: string | null; hasFiles: boolean; files: () => Promise<AFileToRead[]>; replyTo?: WhereToReply | null }): Promise<string | null> {
    const open = await this.openRequestOf(a.organizationId, a.userId);
    const forwarded = /^\s*(?:fwd?|fw)\s*:/i.test(a.subject ?? '') || /-{2,}\s*Forwarded message/i.test(a.wholeBody ?? '');
    const subject = String(a.subject ?? '').replace(/^\s*(?:(?:re|fwd?|fw)\s*:\s*)+/i, '').trim();
    const wordsOnly = !a.hasFiles && !forwarded && !!a.newWords.trim();
    if (open && wordsOnly) {
      const heard = await this.hear({ organizationId: a.organizationId, userId: a.userId, message: a.newWords, channel: 'email', replyTo: a.replyTo });
      if (heard) return heard.said;
    }
    /* What they forward or attach while one is open is material for it. Their own words are for it only when the reading above says so: words it
       read as about something else went in as material (channels month, run 2: Wairimu's "Yes, please open it. Fridays are fine." went into her
       annual report, and her Friday check-in never opened). */
    /* Her own words with what she attached are heard too, after the files are kept, so "Please go ahead" with her document is her go-ahead, and
       is not kept as an email she forwarded (channels month, run 11, R11-16: she was asked to reply again when she was ready for the outline).
       Words the reading says are not about the report are kept as material, as before. */
    if (open && !wordsOnly) {
      const mail = (words: string | null) => (words?.trim() ? { name: subject, text: `Subject ${subject || 'none'}\n\n${words}` } : null);
      const base = { organizationId: a.organizationId, userId: a.userId, via: 'email' as const };
      const hers = forwarded ? '' : a.newWords.trim();
      const w = await this.keepWhatCame(open, { ...base, files: await a.files(), words: forwarded ? mail(a.wholeBody) : null });
      const heard = hers ? await this.hear({ organizationId: a.organizationId, userId: a.userId, message: hers, channel: 'email', replyTo: a.replyTo }) : null;
      if (hers && !heard) {
        const kept = await this.keepWhatCame(open, { ...base, files: [], words: mail(hers) });
        (Object.keys(w) as (keyof WhatWasAdded)[]).forEach((k) => w[k].push(...kept[k]));
      }
      return whatWasAddedSaid(w, 'email', heard?.said ?? null);
    }
    /* A report asked for by mail with none open is decided by the one reading of the mail (assistant/who-a-message-is-for.ts), which starts it here (start). */
    return null;
  }

  /** WHATSAPP. A document sent while a request is open is material for it; words are heard as in the chat. Null when no request is open, or the words are about something else. */
  async onWhatsApp(a: { organizationId: string; userId: string; arrived: any; fetchMedia: (id: string) => Promise<{ buffer: Buffer; mimeType: string } | null>; from?: string | null }): Promise<string | null> {
    const open = await this.openRequestOf(a.organizationId, a.userId);
    if (!open) return null;
    if (a.arrived?.kind === 'media' && a.arrived.what !== 'recording') {
      const fetched = await a.fetchMedia(a.arrived.mediaId).catch(() => null);
      const name = String(a.arrived.fileName ?? 'the document');
      const added = await this.add({ organizationId: a.organizationId, userId: a.userId, via: 'whatsapp', files: [{ name, mimeType: fetched?.mimeType ?? a.arrived.mimeType ?? 'application/octet-stream', bytes: fetched?.buffer ?? null }], channel: 'whatsapp' });
      return added?.said ?? null;
    }
    if (a.arrived?.kind === 'text') return (await this.hear({ organizationId: a.organizationId, userId: a.userId, message: a.arrived.text, channel: 'whatsapp', replyTo: a.from ? { phone: a.from } : null }))?.said ?? null;
    return null;
  }
}

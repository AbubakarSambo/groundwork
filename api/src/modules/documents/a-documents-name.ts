import { whenItWas } from '../../common/a-date-reads-the-same-everywhere';

/**
 * A DOCUMENT'S READABLE NAME, ONE FOR EVERY PLACE A PERSON READS IT (Halden round 3, group 8; R20, R72, R93, M20).
 *
 * A file was named to people by the name it was stored under. A photo sent on WhatsApp has none, so it was stored as
 * "image-wamid.in.f377295b3b194180.jpeg", and people read "Here is what I took from image-wamid..." (56 sends), "Musa Bello sent a
 * file named image-wamid...", and Baraka was told of "image-wamid...jpeg" in Ask. A document is now named when it is read, from what
 * the reading says it is (`called`, a few words such as "photo of the 029 certificate"), who sent it and the day: "Musa's photo of the
 * 029 certificate, 3 November", or "your photo of the 029 certificate, 3 November" to Musa himself. The stored file name stays only for
 * downloading the file.
 */
export interface ADocumentToName {
  /** The name its sender gave the file, kept for downloading; said only where nothing has been read of what it is. */
  fileName?: string | null;
  /** What the reading says it is, in a few words, starting with the kind of thing it is. */
  called?: string | null;
  /** Who sent it, as the people in the check-in are called. */
  sentBy?: { participantId?: string | null; name?: string | null } | null;
  /** The day it came in. */
  sentOn?: string | Date | null;
}

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

/**
 * "3 November", in the organisation's own day (whenItWas, the one owner of a date a person reads), unless a zone is given. It was counted in
 * UTC where no zone was given, so Mercy's bank letter, sent at midnight in Nairobi on 16 January, was called "15 January" in the email that
 * answered her while Ask and WhatsApp said 16 January (20-day run, retest 6, D-12-R6-02).
 */
export function theDayItCame(on: string | Date | null | undefined, timeZone?: string): string | null {
  return whenItWas(on, 'dayAndMonthLong', timeZone) || null;
}

/** What it is, said as words in a sentence: exactly as the reading wrote it, its leading article left off (the name is said with "the"), and no full stop. Its case is the reading's, never guessed from its shape. */
function whatItIsCalled(called: string | null | undefined): string | null {
  return String(called ?? '').replace(/\s+/g, ' ').trim().replace(/[.;:,]+$/, '').replace(/^(?:a|an|the)\s+/i, '') || null;
}

/**
 * The name a person reads, in the middle of a sentence. `reader` is whoever reads it: their own file is "your ...". Where nothing has been
 * read of what it is, it is the name its sender gave it ("matter-list.pdf"), which is never one a machine made: a photo or a recording
 * sent on WhatsApp with no name is stored as "photo sent on 3 November.jpg" (public-api/a-whatsapp-message-is-routed.ts, whatArrived).
 * With neither, "Musa's file, 3 November".
 */
/**
 * A NAME A MACHINE MADE IS NOT A NAME (Halden round 3, group 15; R82). Files stored before group 8 keep names made from WhatsApp's message
 * number ("image-wamid.in.f377295b3b194180.jpeg") or an id, and the evidence index printed them. Read by its shape: a WhatsApp message
 * number, or a run of twelve or more hexadecimal characters with both letters and digits in it (an id, never a date or an invoice number).
 */
export const aNameAMachineMade = (name: string): boolean =>
  /wamid/i.test(name) || (name.replace(/-/g, '').match(/[0-9a-f]{12,}/gi) ?? []).some((run) => /[a-f]/i.test(run) && /\d/.test(run));

/**
 * THE PARTS OF A DOCUMENT'S NAME: what it is, and who sent it as this reader may know ("you", a first name, or nobody). The one owner of both,
 * for the name a person reads (aDocumentsName, below) and for the model, which is told the parts and says them in its own words ("her aged
 * debtors list"), never a name already built with the sender in it (month run 13, R13-12: "Halima Said sent Halima's spreadsheet of aged
 * debtors, 1 February"). `given` is a name its sender gave the file, said as it is, where nothing has been read of what it is.
 */
/*
 * `said` is what it is as it stands in a sentence, with its "the": "the letter from the Ministry of Finance about the spare parts", or "the file
 * "matter-list.pdf"" for a name its sender gave. The model was handed the bare words in quotation marks, as if they were a title, and wrote
 * them out as one: "The file Tunde sent, called letter from the Ministry of Finance about the sugar refinery spare parts IDEC, is..." and
 * "shown in IDEC application for packaging machinery" (the 21 December demo run, F5.E5, F5.E6, F2.7).
 */
export function aDocumentsParts(d: ADocumentToName | null | undefined, reader?: { participantId?: string | null } | null): { what: string; said: string; given: boolean; sentBy: string | null; theirs: boolean } {
  const called = whatItIsCalled(d?.called);
  const stored = String(d?.fileName ?? '').trim();
  const given = !called && !!stored && !aNameAMachineMade(stored);
  const theirs = !!reader?.participantId && d?.sentBy?.participantId === reader.participantId;
  const first = String(d?.sentBy?.name ?? '').trim().split(/\s+/)[0];
  const what = called ?? (given ? stored : 'file');
  return { what, said: called ? `the ${called}` : given ? `the file "${stored}"` : 'a file', given, sentBy: theirs ? 'you' : first || null, theirs };
}

/**
 * THE ONE NAME OF A FILE FILED ON AN ITEM (one-source plan, step 1, 23 December 2026). A filed file had three names: what the reading of the
 * document called it (`holds.called`), what the filing read it as (`ItemEvidence.readAs`), and the name it was stored under. The risk writer
 * said the first, Ask and the patterns the second, and the kept documents the third, so one acknowledgement letter was "the approval" in one
 * place and "the acknowledgement" in another (F5.E6). Every sentence that names a filed file says this: the document's reading, else what the
 * filing read it as, else the name its sender gave it, with its "the" (aDocumentsParts). `readAs` stays only as the board's label for the
 * kind of thing it is.
 */
export function aFilesName(f: { readAs?: string | null; fileName?: string | null; holds?: unknown; document?: { fileName?: string | null; holds?: unknown } | null } | null | undefined): string {
  const holds = (f?.document?.holds ?? f?.holds ?? null) as { called?: string | null } | null;
  return aDocumentsParts({ called: (holds && typeof holds === 'object' ? holds.called : null) || f?.readAs || null, fileName: f?.document?.fileName ?? f?.fileName ?? null }).said;
}

/** The same name at the start of a sentence or a label. */
export const aFilesNameToStart = (f: Parameters<typeof aFilesName>[0]): string => { const n = aFilesName(f); return `${n.charAt(0).toUpperCase()}${n.slice(1)}`; };

export function aDocumentsName(d: ADocumentToName | null | undefined, reader?: { participantId?: string | null } | null, timeZone?: string): string {
  const { what, given, sentBy, theirs } = aDocumentsParts(d, reader);
  if (given) return what;
  const whose = theirs ? 'your' : sentBy ? `${sentBy}'s` : 'the';
  /* A name that already says its own dates ("spend sheet for 8 to 12 February 2027") is not given the day it came as well (month run 9, R9-33:
     "your spend sheet for 8 to 12 February 2027, 12 February"). */
  const day = MONTHS.some((m) => what.includes(m)) ? null : theDayItCame(d?.sentOn ?? null, timeZone);
  return `${whose} ${what}${day ? `, ${day}` : ''}`;
}

/** The same name at the start of a sentence. */
export function aDocumentsNameToStart(d: ADocumentToName | null | undefined, reader?: { participantId?: string | null } | null, timeZone?: string): string {
  const n = aDocumentsName(d, reader, timeZone);
  return `${n.charAt(0).toUpperCase()}${n.slice(1)}`;
}

/** Whoever reads a document's name: their own place in the check-in, and whether they run it. */
export interface ADocumentsReader {
  participantId?: string | null;
  isLead: boolean;
}

/**
 * A STORED DOCUMENT, AS THIS READER MAY NAME IT (Halden round 3, review of group 8). The one rule for whose name goes on a shared file: the
 * sender is named only to whoever runs the check-in and to the sender. Anybody else reads it without a name ("the bill of lading for the
 * girth gear, 5 November"), so a shared file in a check-in where people do not see each other names nobody. Ask's documents and the
 * question a difference asks ("Which is right?") both name a file through this.
 */
export function theDocumentAsThisReaderMayNameIt(
  d: { fileName?: string | null; holds?: any; participantId?: string | null; createdAt?: string | Date | null } | null | undefined,
  reader: ADocumentsReader,
): ADocumentToName {
  const holds = d?.holds && typeof d.holds === 'object' ? d.holds : {};
  const theirs = !!reader.participantId && d?.participantId === reader.participantId;
  const sentBy = reader.isLead || theirs ? (holds.sentBy ?? { participantId: d?.participantId ?? null }) : { participantId: d?.participantId ?? null };
  return { fileName: d?.fileName ?? null, ...holds, sentBy, sentOn: holds.sentOn ?? d?.createdAt ?? null };
}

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

/** "3 November", in the day the organisation sees (Africa/Lagos for Halden; UTC where none is given). */
export function theDayItCame(on: string | Date | null | undefined, timeZone = 'UTC'): string | null {
  if (!on) return null;
  const d = new Date(on);
  if (isNaN(d.getTime())) return null;
  const parts = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'numeric', timeZone }).formatToParts(d);
  const day = Number(parts.find((p) => p.type === 'day')?.value);
  const month = Number(parts.find((p) => p.type === 'month')?.value);
  return Number.isFinite(day) && month >= 1 ? `${day} ${MONTHS[month - 1]}` : null;
}

/** What it is, said as words in a sentence: a small first letter unless it is a name or an acronym, and no full stop. */
function whatItIsCalled(called: string | null | undefined): string | null {
  const c = String(called ?? '').replace(/\s+/g, ' ').trim().replace(/[.;:,]+$/, '').replace(/^(?:a|an|the)\s+/i, '');
  if (!c) return null;
  /* Only an ordinary word is made small ("Photo of ..."): a name, an acronym or a code ("Q4", "IDEC", "HB") keeps its capital. */
  return /^[A-Z][a-z]+$/.test(c.split(' ')[0]) ? `${c.charAt(0).toLowerCase()}${c.slice(1)}` : c;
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

export function aDocumentsName(d: ADocumentToName | null | undefined, reader?: { participantId?: string | null } | null, timeZone?: string): string {
  const called = whatItIsCalled(d?.called);
  const stored = String(d?.fileName ?? '').trim();
  const given = aNameAMachineMade(stored) ? '' : stored;
  if (!called && given) return given;
  const what = called ?? 'file';
  const theirs = !!reader?.participantId && d?.sentBy?.participantId === reader.participantId;
  const first = String(d?.sentBy?.name ?? '').trim().split(/\s+/)[0];
  const whose = theirs ? 'your' : first ? `${first}'s` : 'the';
  const day = theDayItCame(d?.sentOn ?? null, timeZone);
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

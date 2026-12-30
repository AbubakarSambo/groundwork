/**
 * A DOCUMENT THAT READS DIFFERENTLY FROM THE RECORD IS ASKED ABOUT ONCE (week 14, request 6c).
 *
 * Anchoring notes when a document the person can see says something differently from a line of
 * theirs (`RecordEntry.documentSays`). The check-in then put it to them - and "do not raise it
 * twice" was only a sentence in the prompt. The rows it read were every such line, every turn, in
 * every check-in after, so nothing in the code stopped it being asked again and again.
 *
 * Now the turn that raises it is stamped, on the field every AI turn already has for saying what it
 * asked (`ConversationTurn.askedFor`), as "reads differently:" and the line's id. A line with a
 * stamp is never put to the model again, in this check-in or any later one. The person's answer is
 * their next turn, kept like every other answer; their line keeps their own words, and the document
 * is never ruled right.
 *
 * WHETHER A REPLY RAISED IT is read from the reply, not assumed from the prompt: the reply has to
 * put the document's words to them - its number, where it has one, or its words - and ask.
 */
import { theNumbersIn } from './yes-but-a-new-number';
import { aDocumentsNameToStart, theDayItCame, theDocumentAsThisReaderMayNameIt, type ADocumentsReader } from '../documents/a-documents-name';

/**
 * THE QUESTION, WRITTEN ONCE, FROM WHAT THE RECORD HOLDS (Halden round 3, group 8; scoring-a: "Which date is right?" said which date
 * nowhere). The model was told to "put the two side by side" and wrote "Which date is right?" on its own. The question is now written here
 * from the line, the day it was said and the document's own words and name, and the conversation asks it in these words: "On 3 November
 * you said "the ship arrives on 12 November". The bill of lading for the girth gear, 5 November, says "ETA 15 November". Which is right?"
 * The document is named through the one rule Ask names it by (theDocumentAsThisReaderMayNameIt): the sender's name only to whoever runs
 * the check-in or to the sender, so Musa never reads "Ebele's bill of lading".
 */
export function theQuestionADifferenceAsks(
  line: { text: string; documentSays: string | null; createdAt?: Date | string | null },
  document: { fileName?: string | null; holds?: any; participantId?: string | null; createdAt?: Date | string | null } | null,
  reader: ADocumentsReader,
): string | null {
  const said = String(line.text ?? '').replace(/^\[VERIFIABILITY:\w+\] /, '').replace(/\s+/g, ' ').trim().replace(/"/g, "'").replace(/[.]+$/, '');
  const doc = String(line.documentSays ?? '').replace(/\s+/g, ' ').trim().replace(/"/g, "'").replace(/[.]+$/, '');
  if (!said || !doc) return null;
  const day = theDayItCame(line.createdAt ?? null);
  const name = aDocumentsNameToStart(theDocumentAsThisReaderMayNameIt(document, reader), reader);
  /* A name that ends on its day is closed with a comma before the verb: "..., 5 November, says". */
  const subject = /, \d{1,2} [A-Z][a-z]+$/.test(name) ? `${name},` : name;
  return `${day ? `On ${day} you said` : 'You said'} "${said}". ${subject} says "${doc}". Which is right?`;
}

export const READS_DIFFERENTLY = 'reads differently:';

export interface ALineADocumentReadsDifferently {
  id: string;
  text: string;
  documentSays: string | null;
}

/** The lines already put to this person, from the stamps on the turns that asked them. */
export function alreadyAsked(stamps: (string | null | undefined)[]): Set<string> {
  return new Set(stamps.filter((s): s is string => !!s && s.startsWith(READS_DIFFERENTLY)).map((s) => s.slice(READS_DIFFERENTLY.length)));
}

/**
 * Whether this reply put the document's side of this line to them as a question.
 *
 * A DIFFERENCE IS ITS TWO SIDES (R9-19). Every number in the document's words had to be in the reply, so a sheet that lists seven items
 * and their total was never counted as asked: Zawadi was asked whether her KES 187,950 or her sheet's KES 193,450 was right, the seven item
 * amounts were not repeated, and she was asked again a week later. The reply raised it when it carries a number of the document's that
 * her line does not have, and one of hers the document does not have, where there is one: both sides of the difference.
 */
export function thisReplyRaisesIt(reply: string, line: ALineADocumentReadsDifferently): boolean {
  const said = reply ?? '';
  const doc = (line.documentSays ?? '').trim();
  if (!doc || !said.includes('?')) return false;
  const theirs = new Set(theNumbersIn(String(line.text ?? '')));
  const docOnly = theNumbersIn(doc).filter((n) => !theirs.has(n));
  if (docOnly.length) {
    const inReply = new Set(theNumbersIn(said));
    const docNumbers = new Set(theNumbersIn(doc));
    const theirsOnly = [...theirs].filter((n) => !docNumbers.has(n));
    return docOnly.some((n) => inReply.has(n)) && (!theirsOnly.length || theirsOnly.some((n) => inReply.has(n)));
  }
  const lower = said.toLowerCase();
  return lower.includes(doc.toLowerCase().slice(0, 40));
}

/** The stamp for the first of these lines this reply raised, or null. */
export function theStampForWhatItRaised(reply: string, lines: ALineADocumentReadsDifferently[]): string | null {
  const hit = lines.find((l) => thisReplyRaisesIt(reply, l));
  return hit ? `${READS_DIFFERENTLY}${hit.id}` : null;
}

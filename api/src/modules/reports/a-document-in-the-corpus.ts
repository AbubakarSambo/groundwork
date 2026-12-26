/**
 * A DOCUMENT THE WHOLE CHECK-IN CAN SEE, NAMED IN THE CORPUS.
 *
 * Sixteen documents were attached across a hundred audited journeys and one report of a hundred and
 * forty-five mentioned a document at all. The reason is in the assembly: the synthesis prompt is
 * handed `docStatus.total`, a COUNT, and nothing else. Claims extracted from a document do reach
 * the corpus as record entries, so the content is not invisible — but nothing says which document
 * anything came from, so the report cannot refer to one, and somebody who attached a contract and
 * answered questions about it reads a record that never acknowledges it exists.
 *
 * ONLY OPEN DOCUMENTS ARE NAMED HERE, and that is the whole of the privacy reasoning:
 *
 * The corpus produces ONE shared picture that every party reads. A document with OWN visibility is
 * a party's own evidence for their own account — naming it in the shared record would disclose to
 * the other side that it exists and what it is called, which is a decision they did not make when
 * they attached it. `what-this-record-rests-on.ts` handles their own view of their own files, per
 * reader, through `canSeeDocument`. An OPEN document is different by definition: it was attached so
 * that everybody on the check-in works from it.
 *
 * AND WHAT A PERSON'S OWN DOCUMENT STATES, THEY HAVE STATED (Msingi round 5, R5-3). The section called a document "NOT their own
 * words", so the report told Baraka that Fatuma "has not stated the remaining November budget" and "has not stated whether KES 286,950
 * is the total so far", when her own sheet, read here as "KES 1,313,050 remaining", states both. A sheet she prepared and sent is part
 * of her account. It is still what she wrote down, not proof, and still never quoted as her speaking.
 *
 * AND WHAT IS SAID ABOUT IT IS THE ENGINE'S READING, NOT THE DOCUMENT. The assessment is what was
 * taken from the file when it arrived, and it is labelled as such, so the model weighs it as
 * evidence somebody supplied rather than as a party's own words — the same rule as lead-supplied
 * context.
 */

export interface AnOpenDocument {
  fileName: string;
  /** The label of the party who attached it, from the report's own naming map. */
  attachedBy: string;
  /** What the engine read from it when it arrived, if anything. */
  suggests?: string[];
  /** What the person said as they attached it, in their own words. */
  uploaderNote?: string | null;
  /** The day it came in, said as the day it came, never as part of its name. */
  cameOn?: string | null;
  /** Whoever sent it took back what they said with it (theDocumentsTakenBack, the one owner): it shows nothing (retest 22, D-12-R20-01). */
  takenBack?: boolean;
}

/** What every writer is told of a document taken back (theDocumentsTakenBack, the one owner): the report, the facts about each person and the risks. */
export const A_DOCUMENT_TAKEN_BACK = 'Whoever sent it has taken back what they said with it, so it shows nothing and backs nothing: never read it as showing anything happened.';

export function documentsSection(docs: readonly AnOpenDocument[]): string {
  if (!docs.length) return '';
  const lines = docs.map((d) => {
    const read = d.suggests?.length ? ` What was read from it: ${d.suggests.join('; ')}.` : ' Nothing was read from it.';
    const said = d.uploaderNote?.trim() ? ` They said as they attached it: "${d.uploaderNote.trim()}".` : '';
    /* The day it came is said as the day it came. Inside its name ("the letter ..., 16 January") it was read as the letter's own date, and
       the report called a letter dated 13 January "dated 16 January" (20-day run, retest 7, D-12-R7-02). A date the letter carries is
       in what was read from it. */
    /* The same sentence the risk writer reads of a document taken back, so the report and What needs you say one thing of it. */
    const withdrawn = d.takenBack ? ` ${A_DOCUMENT_TAKEN_BACK}` : '';
    return `- "${d.fileName}", attached by ${d.attachedBy}${d.cameOn ? `, which came in on ${d.cameOn}` : ''}.${withdrawn}${read}${said}`;
  });
  return (
    'DOCUMENTS EVERYBODY ON THIS CHECK-IN CAN SEE (evidence the parties supplied. You may refer to ' +
    'a document by name where it bears on what somebody said. Never quote it as a party speaking, ' +
    'and never treat what a document asserts as established fact - a document is what somebody ' +
    'wrote down, which is exactly what the accounts are being weighed against. But a document a ' +
    'person sent is part of what they told us: what their own sheet, log or note states, they have ' +
    'stated, and it is never something they have not said or not given):\n' +
    lines.join('\n') +
    '\n\n'
  );
}

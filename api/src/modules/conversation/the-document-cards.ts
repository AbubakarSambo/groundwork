import { theFileIsStillBeingAnswered } from '../documents/what-a-document-says';

/**
 * THE DOCUMENT CARD IS SERVED FROM THE RECORD (recording 11, F1.10). It was shown only by the page that uploaded the file, so a reload lost
 * it. It comes with the owner's transcript, from the reading on the document, for their own files in this session, after the file's own reply.
 * And whether a file of theirs is still being answered, its reply or its card (recording 17, F1.9): the page reads it again until both are there.
 */
export type ADocumentCard = { docId: string; docName: string; assessment: { suggests: string[]; willDo: string[] }; afterTurnId: string | null };

export function theDocumentCards(
  docs: { id: string; fileName: string; createdAt: Date; assessment: unknown }[],
  turns: { id: string; role: string; createdAt: Date }[],
): { documentCards: ADocumentCard[]; cardsStillComing: boolean } {
  const read = (d: { assessment: unknown }) => Array.isArray((d.assessment as any)?.suggests) && (d.assessment as any).suggests.length > 0;
  const documentCards = docs
    .filter(read)
    .map((d) => {
      const at = new Date(d.createdAt).getTime();
      const reply = turns.find((t) => t.role === 'AI' && new Date(t.createdAt).getTime() >= at);
      return { docId: d.id, docName: d.fileName, assessment: { suggests: (d.assessment as any).suggests, willDo: (d.assessment as any).willDo ?? [] }, afterTurnId: reply?.id ?? turns[turns.length - 1]?.id ?? null };
    });
  return { documentCards, cardsStillComing: docs.some((d) => theFileIsStillBeingAnswered(d.id)) };
}

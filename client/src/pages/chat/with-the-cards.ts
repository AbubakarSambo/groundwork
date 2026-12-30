import type { TranscriptResponse } from '@/api/conversation'
import type { DocumentAssessment } from '@/api/documents'

type AMessage = { id: string; role: 'AI' | 'PERSON'; content: string; docAssessment?: { docId: string; docName: string; assessment: DocumentAssessment } }

/** Each card served with the conversation, from the document's reading on record, after the turn it follows (the-document-cards on the server). */
export function withTheCards<M extends AMessage>(messages: M[], cards: TranscriptResponse['documentCards']): M[] {
  const out = [...messages]
  for (const c of cards ?? []) {
    if (out.some(m => m.id === `doc-assess-${c.docId}`)) continue
    const card = { id: `doc-assess-${c.docId}`, role: 'AI', content: '', docAssessment: { docId: c.docId, docName: c.docName, assessment: c.assessment } } as M
    const after = out.findIndex(m => m.id === c.afterTurnId)
    out.splice(after < 0 ? out.length : after + 1, 0, card)
  }
  return out
}

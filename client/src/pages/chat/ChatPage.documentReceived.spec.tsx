import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'

/**
 * A FILE'S REPLY IS THE SERVER'S, SHOWN FROM THE CHECK-IN (the 21 December demo run, F1.9, F1.10).
 *
 * This spec once required the page to ask for the reply itself (POST /check-ins/:id/document-received) after the upload came back.
 * That was the fault: Ngozi's upload was slow, the page had closed, and her file was never answered. The server now writes the reply
 * when the file is stored (documents.service upload, with the check-in's id), and the page reads it from the transcript.
 * What she reads is checked in the-check-in-as-a-person-reads-it.spec.tsx; this keeps the page from asking for a second reply.
 */
const src = readFileSync(join(dirname(fileURLToPath(import.meta.url)), 'ChatPage.tsx'), 'utf8')

describe('ChatPage: the reply to a file comes from the check-in, never from a call of the page', () => {
  it('sends the check-in with the file, and never asks for the reply itself', () => {
    expect(src).toMatch(/documentsApi\.upload\(groundId, file, false, ctx, checkInId \? \{ checkInId \} : \{\}\)/)
    expect(src).not.toMatch(/documentReceived|document-received/)
  })
})

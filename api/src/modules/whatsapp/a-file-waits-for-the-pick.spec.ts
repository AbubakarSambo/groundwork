import { anInboundHarness } from './a-whatsapp-inbound-harness';

/**
 * A FILE WAITS FOR THE PICK, AND GOES ON THE CHECK-IN THEY CHOOSE (the 19 December demo recording, F1.9 and F4.D4). Fatima, in two check-ins, sent the
 * hearing invitation as a PDF and was asked "Which is this for?". She answered "2", read "Carry on where you left off.", and the document
 * was never kept: only words waited for a pick. A file now waits as it came, and goes on the check-in she picks.
 */
const DAY = 86_400_000;
const FEDERAL = { id: 'ci-federal', label: 'Federal liaison', status: 'IN_PROGRESS' as const, createdAt: new Date(Date.now() - 2 * DAY) };
const ASSEMBLY = { id: 'ci-assembly', label: 'National Assembly', status: 'IN_PROGRESS' as const, createdAt: new Date(Date.now() - 1 * DAY) };
const aPdf = (from = '2348012345678') => ({ entry: [{ changes: [{ value: { messages: [{ id: `wamid.${Math.random()}`, from, type: 'document', document: { id: 'media-1', mime_type: 'application/pdf', filename: 'hearing-invitation.pdf' } }] } }] }] });

describe('Fatima sends a document while two check-ins are open', () => {
  it('is told it is kept while she chooses, and the file waits on the thread', async () => {
    const h = anInboundHarness({ open: [FEDERAL, ASSEMBLY] });
    await h.service.handle('org-1', aPdf(), 'ours');
    expect(h.said[0]).toMatch(/^I have kept your document, and it goes on the check-in you choose\. You have more than one check-in open\./);
    expect(h.thread()?.requestKind).toBe('which');
    expect(JSON.parse(String(h.thread()?.requestWords))).toMatchObject({ kind: 'media', mediaId: 'media-1', fileName: 'hearing-invitation.pdf' });
  });

  it('her pick takes the file into that check-in, never "Carry on where you left off"', async () => {
    const h = anInboundHarness({ open: [FEDERAL, ASSEMBLY] });
    await h.service.handle('org-1', aPdf(), 'ours');
    const fetched: string[] = [];
    h.whatsapp.fetchMediaOn.mockImplementation(async (_via: string, _org: string, id: string) => { fetched.push(id); return null; });
    await h.service.handle('org-1', h.message('2'), 'ours');
    expect(fetched).toEqual(['media-1']);
    expect(h.said.join('\n')).not.toMatch(/Carry on where you left off/);
    expect(h.thread()?.requestWords ?? null).toBeNull();
  });
});

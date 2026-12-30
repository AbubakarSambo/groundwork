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

/* A PHOTO SENT STRAIGHT AFTER THEIR ANSWER BELONGS WITH THAT ANSWER (the Busara brief: people confirm, they do not fill in). */
describe('Fatima sends a photo in the middle of a conversation, with two check-ins open', () => {
  const aPhoto = (caption?: string) => ({ entry: [{ changes: [{ value: { messages: [{ id: `wamid.${Math.random()}`, from: '2348012345678', type: 'image', image: { id: 'media-9', mime_type: 'image/jpeg', ...(caption ? { caption } : {}) } }] } }] }] });
  const ago = (minutes: number) => new Date(Date.now() - minutes * 60_000);
  const inTheMiddleOf = (theirs: { checkInId: string; createdAt: Date }[], lastSaidAbout: string | null = 'ci-assembly') => {
    const h = anInboundHarness({ open: [FEDERAL, ASSEMBLY], sends: [{ checkInId: lastSaidAbout, kind: 'reply', createdAt: ago(2) }] });
    h.prisma.conversationTurn.findMany = jest.fn(async () => theirs);
    return h;
  };
  const asked = (h: any) => h.said.some((s: string) => /You have more than one check-in open\./.test(s));

  it('is not asked which one it is for: it goes with the answer she just gave', async () => {
    const h = inTheMiddleOf([{ checkInId: 'ci-assembly', createdAt: ago(3) }, { checkInId: 'ci-federal', createdAt: ago(50) }]);
    await h.service.handle('org-1', aPhoto(), 'ours');
    expect(asked(h)).toBe(false);
    expect(h.whatsapp.fetchMediaOn).toHaveBeenCalledWith('ours', 'org-1', 'media-9');
    expect(h.sent[h.sent.length - 1].context).toMatchObject({ checkInId: 'ci-assembly' });
  });

  it.each([
    ['her last answer was split between the two', [{ checkInId: 'ci-assembly', createdAt: ago(3) }, { checkInId: 'ci-federal', createdAt: ago(3.5) }], 'ci-assembly'],
    ['the last thing said to her was about the other one', [{ checkInId: 'ci-assembly', createdAt: ago(3) }], 'ci-federal'],
    ['the last thing said to her was about no check-in', [{ checkInId: 'ci-assembly', createdAt: ago(3) }], null],
    ['she has answered nothing in the last hour', [], 'ci-assembly'],
  ])('is asked when %s', async (_why, theirs, lastSaidAbout) => {
    const h = inTheMiddleOf(theirs as any, lastSaidAbout as any);
    await h.service.handle('org-1', aPhoto(), 'ours');
    expect(asked(h)).toBe(true);
  });

  it('what she writes with it comes first, where it names the other one', async () => {
    const h = inTheMiddleOf([{ checkInId: 'ci-assembly', createdAt: ago(3) }]);
    h.assistant.whatTheMessageIs.mockImplementation(async () => ({ is: 'answer', checkInId: 'ci-federal', stops: false }));
    await h.service.handle('org-1', aPhoto('The federal circular'), 'ours');
    expect(asked(h)).toBe(false);
    expect(h.sent[h.sent.length - 1].context).toMatchObject({ checkInId: 'ci-federal' });
  });
});

/* WHAT A FILE IS FOR COMES BEFORE WHICH CHECK-IN (Busara demo, B5.1): Amani's request for transport money, sent with a photo of the quote while two
   check-ins were open, was asked "Which is it for?" and no request was made. */
describe('Fatima sends a file with two check-ins open, and what it is for is decided first', () => {
  const aQuote = () => ({ entry: [{ changes: [{ value: { messages: [{ id: `wamid.${Math.random()}`, from: '2348012345678', type: 'image', image: { id: 'media-9', mime_type: 'image/jpeg', caption: 'I need 420 dollars for transport' } }] } }] }] });
  const decidedAs = (decided: any) => {
    const h = anInboundHarness({ open: [{ ...FEDERAL, groundId: 'g-federal' } as any, { ...ASSEMBLY, groundId: 'g-assembly' } as any] });
    h.whatsapp.fetchMediaOn.mockImplementation(async () => ({ buffer: Buffer.from('a photo'), mimeType: 'image/jpeg' }));
    (h.assistant as any).aFileArrived = jest.fn(async () => decided);
    (h.service as any).documents.textOutOf = jest.fn(async () => '');
    (h.service as any).keepWhatTheySentHere = jest.fn(async () => undefined);
    return h;
  };
  const asked = (h: any) => h.said.some((s: string) => /You have more than one check-in open\./.test(s));

  it('a request for money is said back at once, and nobody is asked which check-in it is for', async () => {
    const h = decidedAs({ for: 'spending', reply: { intent: 'ask_to_spend', blocks: [{ type: 'text', body: 'Shall I send your request to spend 420 dollars?' }] } });
    await h.service.handle('org-1', aQuote(), 'ours');
    expect(h.said.join('\n')).toContain('Shall I send your request to spend 420 dollars?');
    expect(asked(h)).toBe(false);
  });

  it('a file about one of them goes on that one', async () => {
    const h = decidedAs({ for: 'check-in', reply: null, into: { groundId: 'g-assembly', label: 'National Assembly' } });
    await h.service.handle('org-1', aQuote(), 'ours');
    expect(asked(h)).toBe(false);
    expect(h.sent[h.sent.length - 1].context).toMatchObject({ checkInId: 'ci-assembly' });
  });

  it('one whose place is not clear is still asked about, and waits for the pick', async () => {
    const h = decidedAs({ for: 'unclear', reply: null });
    await h.service.handle('org-1', aQuote(), 'ours');
    expect(asked(h)).toBe(true);
    expect(h.thread()?.requestKind).toBe('which');
  });
});

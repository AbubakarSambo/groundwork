import { anInboundHarness } from '../whatsapp/a-whatsapp-inbound-harness';

/**
 * WHAT A PERSON READS WHEN THEY WRITE BETWEEN CHECK-INS (Halden round 3, group 4; Msingi round 2, M7 and M8).
 *
 * Lerato wrote "Kisumu stock count done and loaded" on Monday 9 November, five days after she finished that week's stock check-in. She was
 * either told "You have no check-in open right now" or her next session was opened that minute, which used up a week. Now her words go into
 * her session for this period (grounds/the-session-for-a-day.ts), which takes words for the rest of its period, and she reads the reply any
 * answer gets. These read what she is sent, word for word.
 */
function lerato(session: { id: string; status: 'COMPLETED' | 'NOT_STARTED' | 'IN_PROGRESS'; sessionNumber: number } | null) {
  const h = anInboundHarness({ open: [] });
  h.prisma.checkIn.updateMany = jest.fn(async () => ({ count: 1 }));
  h.prisma.checkIn.update = jest.fn(async () => ({}));
  (h.service as any).theirSessionsNow = jest.fn(async () => (session ? [{ ...session, label: 'The new stock system, four depots' }] : []));
  return h;
}

describe('a message between check-ins goes into the session of its period', () => {
  it('Lerato, mid-period, writes into the session she finished, and reads the reply to what she said', async () => {
    const h = lerato({ id: 's1', status: 'COMPLETED', sessionNumber: 1 });
    await h.service.handle('org-1', h.message('Kisumu stock count done and loaded'), 'ours');
    /* Changed 31 December 2026: the door no longer opens it again; the check-in does, once it has read that this adds to it (nothing-typed-after-the-close-is-lost.spec.ts). */
    expect(h.prisma.checkIn.updateMany).not.toHaveBeenCalledWith(expect.objectContaining({ data: { status: 'IN_PROGRESS', closedReason: null } }));
    expect(h.conversation.sendMessage).toHaveBeenCalledWith('s1', 'u-1', 'Kisumu stock count done and loaded', expect.objectContaining({ door: 'whatsapp' }));
    expect(h.conversation.open).not.toHaveBeenCalled();
    expect(h.said).toEqual(['Thank you. What happens next?']);
  });

  it('nothing is moved to open now', async () => {
    const h = lerato({ id: 's1', status: 'COMPLETED', sessionNumber: 1 });
    await h.service.handle('org-1', h.message('Kisumu stock count done and loaded'), 'ours');
    expect(h.prisma.checkIn.update).not.toHaveBeenCalledWith(expect.objectContaining({ data: expect.objectContaining({ availableFrom: expect.anything() }) }));
  });

  it('before the first period, it opens the first session with "What would you like to add?" and her words are its first answer', async () => {
    const h = lerato({ id: 's1', status: 'NOT_STARTED', sessionNumber: 1 });
    await h.service.handle('org-1', h.message('Kisumu has 486 lines on the old system'), 'ours');
    expect(h.conversation.open).toHaveBeenCalledWith('s1', 'u-1', 'What would you like to add?');
    expect(h.conversation.sendMessage).toHaveBeenCalledWith('s1', 'u-1', 'Kisumu has 486 lines on the old system', expect.objectContaining({ door: 'whatsapp' }));
  });

  it('"back" with nothing open this minute goes back to her session for this period', async () => {
    const h = lerato({ id: 's1', status: 'COMPLETED', sessionNumber: 1 });
    await h.service.handle('org-1', h.message('back'), 'ours');
    /* One plain sentence, not a label (the 21 December demo run, F1.8). */
    expect(h.said).toEqual(['You are back in the first session of your check-in for "The new stock system, four depots". Carry on where you left off.']);
  });

  it('"switch" with nothing open this minute names her session for this period, never "no check-in open"', async () => {
    const h = lerato({ id: 's1', status: 'COMPLETED', sessionNumber: 1 });
    await h.service.handle('org-1', h.message('switch'), 'ours');
    expect(h.said).toEqual(['You have one check-in open, "The new stock system, four depots". Carry on here, or write "ask" to talk to your assistant.']);
  });

  it('"switch" from somebody in no running check-in says so', async () => {
    const h = lerato(null);
    await h.service.handle('org-1', h.message('switch'), 'ours');
    expect(h.said).toEqual(['You are not in a check-in that is running. Write "ask" to talk to your assistant.']);
  });

  it('somebody in no running check-in is not told "You have no check-in open right now"', async () => {
    const h = lerato(null);
    await h.service.handle('org-1', h.message('Kisumu stock count done and loaded'), 'ours');
    expect(h.said.join('\n')).not.toMatch(/no check-in open|No check-in of yours is open/);
  });
});

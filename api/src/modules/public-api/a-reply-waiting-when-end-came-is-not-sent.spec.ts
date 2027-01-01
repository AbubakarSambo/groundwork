import { GAVE_WAY } from '../../common/in-the-order-they-came';
import { anInboundHarness } from '../whatsapp/a-whatsapp-inbound-harness';

/**
 * A REPLY THAT WAS WAITING WHEN THEY WROTE END IS NOT SENT AFTER IT (20-day run, D-20-08, still open at retest 1). Hamisi sent END while his first
 * answer waited on a slow model. The session closed, and the waiting reply still arrived afterwards with a new question, because the check read
 * the time the record was written (completedAt), which is stamped minutes later under load. Closed is the status: the END closes it at once.
 */
describe('Hamisi writes END while his answer is still being read', () => {
  it('the reply that was waiting is not sent after the session closed, and END is answered', async () => {
    const h = anInboundHarness({ open: [{ id: 'ci-s20', label: 'S20 Audit fieldwork' }], who: { personId: 'person-hamisi', userId: 'u-hamisi' } });
    let status = 'IN_PROGRESS';
    const findUnique = h.prisma.checkIn.findUnique;
    h.prisma.checkIn.findUnique = jest.fn(async (q: any) => (q?.select?.status ? { status, completedAt: null } : findUnique(q)));
    /* Changed 31 December 2026: his messages are taken in order, and an answer still being written gives way to the next one, so END is heard at once. */
    h.conversation.sendMessage = jest.fn((_id: string, _u: string, _w: string, how: any) => how.line.comes().then(() => GAVE_WAY));
    h.conversation.complete = jest.fn(async () => { status = 'COMPLETED'; return {}; });

    const first = h.service.handle('org-1', h.message('Fieldwork at Pwani is half done, the stock count is on Friday.'), 'ours');
    for (let i = 0; i < 50 && !h.conversation.sendMessage.mock.calls.length; i++) await new Promise((r) => setTimeout(r, 5));
    await new Promise((r) => setTimeout(r, 5));
    await h.service.handle('org-1', h.message('END'), 'ours');
    await first;

    expect(h.conversation.complete).toHaveBeenCalled();
    expect(h.said.join('\n')).not.toContain('Pwani Traders');
    expect(h.said.length).toBe(1);
  });
});

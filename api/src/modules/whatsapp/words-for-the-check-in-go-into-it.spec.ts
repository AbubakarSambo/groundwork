import { anInboundHarness } from './a-whatsapp-inbound-harness';
import { AssistantService } from '../assistant/assistant.service';
import { onWhatsApp } from '../assistant/a-check-in-kept-in-the-app-is-not-read-on-whatsapp';
import { withTheReadingOf } from '../assistant/the-reading-of-this-message';

/**
 * WORDS FOR HER CHECK-IN GO INTO IT, WITH NO "SEND IT AGAIN" (20-day retest 6, D-145 and the rest of D-125).
 *
 * Mercy wrote "Yep send it. Oh and Tomas still has not paid my December commission, honestly he is so slow with it." at a say-back. The yes
 * sent her request, and the commission part was told: write "back" and send it again. She did, was asked which check-in, answered "1", read
 * only "Carry on where you left off", and the complaint was stored nowhere. Now Ask hands the part for her check-in back to the door
 * (Reply.forTheCheckIn), and the door puts the same words into the check-in she means, asking which once when two are open.
 */

const YES_AND_MORE = 'Yep send it. Oh and Tomas still has not paid my December commission, honestly he is so slow with it.';
const COMMISSION = 'Oh and Tomas still has not paid my December commission, honestly he is so slow with it.';
const SENT = 'I have sent your request to spend KES 2,500 to Wanjiru.';
const TWO_OPEN = [{ id: 's-kodi', label: 'Kodi weekly delivery check' }, { id: 's-launch', label: 'Launch reel' }];

function mercy(open = TWO_OPEN) {
  const h = anInboundHarness({ open });
  h.assistant.whatTheMessageIs = jest.fn(async (_o: string, _p: string, input: any) => (String(input?.message) === YES_AND_MORE ? { is: 'request', checkInId: null, stops: false } : { is: 'answer', checkInId: null, stops: false }));
  h.assistant.respond = jest.fn(async () => ({ blocks: [{ type: 'text', body: SENT }], composedBy: 'rules', lane: 'a_request', forTheCheckIn: COMMISSION }));
  return h;
}

describe('the part of her message for her check-in goes into it, never "send it again" (D-145)', () => {
  it('with two check-ins open, she is asked which once, and "1" puts the same words in', async () => {
    const h = mercy();
    await h.service.handle('org-kodi', h.message(YES_AND_MORE), 'ours');
    /* One message, one reply (31 December 2026): what Ask did is said with the question, never on its own before it. */
    expect(h.said).toHaveLength(1);
    expect(h.said[0].startsWith(`${SENT}\n\n`)).toBe(true);
    expect(h.said.join('\n')).toContain('You have more than one check-in open. Which is this for?');
    expect(h.said.join('\n')).not.toMatch(/send it again|write "back"/);
    expect(h.conversation.sendMessage).not.toHaveBeenCalled();
    await h.service.handle('org-kodi', h.message('1'), 'ours');
    expect(h.conversation.sendMessage).toHaveBeenCalledWith('s-kodi', expect.anything(), COMMISSION, expect.objectContaining({ door: 'whatsapp' }));
    console.log(`WHAT MERCY READS\n${h.said.join('\n---\n')}`);
    expect(h.said.join('\n')).not.toMatch(/Carry on where you left off/);
    expect(h.thread()?.requestWords ?? null).toBeNull();
  });

  it('with one check-in open, the words go straight in', async () => {
    const h = mercy([TWO_OPEN[0]]);
    await h.service.handle('org-kodi', h.message(YES_AND_MORE), 'ours');
    expect(h.said).toEqual([`${SENT}\n\nThank you. What happens next?`]);
    expect(h.conversation.sendMessage).toHaveBeenCalledWith('s-kodi', expect.anything(), COMMISSION, expect.objectContaining({ door: 'whatsapp' }));
  });

  it('a plain pick with nothing waiting still only says where she is', async () => {
    const h = anInboundHarness({ open: TWO_OPEN, thread: { checkInId: null, pickPendingAt: new Date() } });
    await h.service.handle('org-kodi', h.message('1'), 'ours');
    expect(h.conversation.sendMessage).not.toHaveBeenCalled();
  });

  it('Ask hands an update for a check-in back on WhatsApp, read from itIsForACheckIn, and still never writes it from the web', async () => {
    const ask: any = Object.create(AssistantService.prototype);
    const forACheckIn = { is: 'answer', checkInId: null, stops: false, means: { kind: 'update' } } as any;
    const onThePhone = await onWhatsApp(() => withTheReadingOf(COMMISSION, forACheckIn, () => ask.doItForYou('org-kodi', 'p-mercy', 'mercy', 'u-mercy', 'an_update', COMMISSION)));
    expect(onThePhone).toMatchObject({ forTheCheckIn: COMMISSION, blocks: [] });
    const onTheWeb: any = await withTheReadingOf(COMMISSION, forACheckIn, () => ask.doItForYou('org-kodi', 'p-mercy', 'mercy', 'u-mercy', 'an_update', COMMISSION));
    expect(onTheWeb.forTheCheckIn).toBeUndefined();
    expect(onTheWeb.blocks[0].body).toBe('Thank you. I have not added that to your check-in yet. To put it there, say it in your check-in, or press Add something on your check-in.');
    const aQuestion: any = await onWhatsApp(() => withTheReadingOf(COMMISSION, { is: 'question', checkInId: null, stops: false } as any, () => ask.doItForYou('org-kodi', 'p-mercy', 'mercy', 'u-mercy', 'an_update', COMMISSION)));
    expect(aQuestion.forTheCheckIn).toBeUndefined();
  });
});

import { anInboundHarness } from './a-whatsapp-inbound-harness';
import { itIsForACheckIn } from '../assistant/who-a-message-is-for';

/**
 * "IT IS MBALE, NOT BALE" GOES INTO THE CHECK-IN THAT ASKED (the Busara run, B3.3).
 *
 * Amani's voice note was read back with "Bale" and they were asked "Is that right?". Their correction was checked against the record, which holds
 * nothing of a check-in until it closes, so they read "I have not changed anything because I do not see Bale mentioned".
 *
 * Changed 31 December 2026: the hand-back from Ask's check, which this proved, is gone. It answered first and then handed the words on, so two
 * replies came. The one reading now says which it is, and the message has one owner: what the check-in just said is answered in it, and what the
 * record holds is checked against the record.
 */
const WORDS = 'It is Mbale, not Bale. The rest is right.';
const ANSWER = { is: 'answer', checkInId: 's-mavuno', stops: false, means: { kind: 'correction' } } as any;

describe('a correction of what an open check-in just said back', () => {
  it('is for the check-in where the reading says it answers it, and for the check of a correction where it is about the record', () => {
    expect(itIsForACheckIn(ANSWER)).toBe(true);
    expect(itIsForACheckIn({ ...ANSWER, is: 'note', checkInId: null })).toBe(false);
  });

  it('the door puts the words in the check-in that asked, with nothing said before it, though two are open', async () => {
    const h = anInboundHarness({ open: [{ id: 's-farm', label: 'Weekly FARM team check-in' }, { id: 's-mavuno', label: 'Savings groups for coffee farmers' }] });
    h.assistant.whatTheMessageIs = jest.fn(async () => ANSWER);
    await h.service.handle('org-b', h.message(WORDS), 'ours');
    expect(h.conversation.sendMessage).toHaveBeenCalledTimes(1);
    expect(h.conversation.sendMessage).toHaveBeenCalledWith('s-mavuno', expect.anything(), WORDS, expect.objectContaining({ door: 'whatsapp' }));
    expect(h.assistant.respond).not.toHaveBeenCalled();
    expect(h.said).toHaveLength(1);
    expect(h.said.join('\n')).not.toMatch(/Which is|Noted|not changed/);
  });
});

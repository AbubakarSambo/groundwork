import { anInboundHarness } from '../whatsapp/a-whatsapp-inbound-harness';
import { whatTheMessageIs, WHAT_DID_YOU_MEAN, type TheReading } from '../assistant/who-a-message-is-for';
import { withTheReadingOf, theReadingOfThisMessage } from '../assistant/the-reading-of-this-message';

/**
 * GROUNDWORK'S FAILURE IS NEVER THE PERSON'S JOB TO FIX (channels month, run 7, R7-2).
 *
 * Rehema wrote "pipe imeisha kwa site ya likoni, nimeweka mpya. need 2 more joints tomorrow" and Hassan wrote "Last time it did not work. My
 * people got a message and then nothing happened." The one reading of each timed out twice, and each was told "I could not tell what this
 * message is for... Please send it again and say which." Now a reading that never reached the model is `unread`, not `unclear`: the message
 * goes on as it is, into the check-in open to them (where a reply that fails is kept and answered later by the job for turns left without a
 * reply), or to Ask, which reads it again. The question is only for a message the model really read and could not place.
 */
const REHEMA_SAID = 'pipe imeisha kwa site ya likoni, nimeweka mpya. need 2 more joints tomorrow';
const HASSAN_SAID = 'Last time it did not work. My people got a message and then nothing happened.';
const CHECK_IN = { id: 'ci1', label: 'Likoni site daily', status: 'IN_PROGRESS' as const };

describe('the one reading says whether the model was reached', () => {
  const open = [{ id: 'ci1', label: 'Likoni site daily' }];

  it('a model that timed out twice gives "unread", never "unclear"', async () => {
    const engine = { extract: jest.fn(async () => { throw new Error('Gemini extract() timed out after 45s'); }) };
    expect(await whatTheMessageIs(engine, null, { message: REHEMA_SAID, channel: 'whatsapp', open })).toEqual({ is: 'unread' });
    expect(engine.extract).toHaveBeenCalledTimes(2);
  });

  it('a model that answered twice and could not place it gives "unclear"', async () => {
    const engine = { extract: jest.fn(async () => ({ is: 'something else' })) };
    expect(await whatTheMessageIs(engine, null, { message: 'Kilele 12', channel: 'whatsapp', open })).toEqual({ is: 'unclear' });
  });

  it('a timeout and then an answer is the answer', async () => {
    const engine = { extract: jest.fn().mockRejectedValueOnce(new Error('timed out')).mockResolvedValueOnce({ is: 'answer', check_in: 1 }) };
    expect(await whatTheMessageIs(engine, null, { message: REHEMA_SAID, channel: 'whatsapp', open })).toMatchObject({ is: 'answer', checkInId: 'ci1' });
  });

  it('Ask, handed an unread reading, reads the message again; a reading the model made is used as it is', async () => {
    const readAgain = jest.fn(async (): Promise<TheReading> => ({ is: 'question', checkInId: null, stops: false }));
    expect(await withTheReadingOf(HASSAN_SAID, { is: 'unread' }, () => theReadingOfThisMessage(HASSAN_SAID, readAgain))).toMatchObject({ is: 'question' });
    expect(readAgain).toHaveBeenCalledTimes(1);
    const notAgain = jest.fn(async (): Promise<TheReading> => ({ is: 'question', checkInId: null, stops: false }));
    expect(await withTheReadingOf('hello', { is: 'unclear' }, () => theReadingOfThisMessage('hello', notAgain))).toEqual({ is: 'unclear' });
    expect(notAgain).not.toHaveBeenCalled();
  });
});

describe('what Rehema and Hassan read on WhatsApp when the reading never reached the model', () => {
  it('Rehema, with her check-in open, gets the check-in\'s reply to her words, and is never asked to send it again', async () => {
    const h = anInboundHarness({ open: [CHECK_IN], thread: { checkInId: 'ci1' } });
    h.assistant.whatTheMessageIs = jest.fn(async () => ({ is: 'unread' }));
    await h.service.handle('org-1', h.message(REHEMA_SAID), 'ours');
    expect(h.conversation.sendMessage).toHaveBeenCalledWith('ci1', 'u-1', REHEMA_SAID, expect.objectContaining({ door: 'whatsapp' }));
    expect(h.said.join('\n')).toContain('Thank you. What happens next?');
    expect(h.said.join('\n')).not.toContain(WHAT_DID_YOU_MEAN);
    expect(h.said.join('\n')).not.toMatch(/send it again/i);
  });

  it('Hassan, with no check-in open to him, gets Ask\'s answer, and is never asked to send it again', async () => {
    const h = anInboundHarness({ open: [] });
    h.assistant.whatTheMessageIs = jest.fn(async () => ({ is: 'unread' }));
    await h.service.handle('org-1', h.message(HASSAN_SAID), 'ours');
    expect(h.assistant.respond).toHaveBeenCalledWith('org-1', 'person-1', HASSAN_SAID);
    expect(h.said.join('\n')).toContain('Ask Groundwork answered.');
    expect(h.said.join('\n')).not.toContain(WHAT_DID_YOU_MEAN);
  });

  it('a message the model read and could not place is still asked about in one line', async () => {
    const h = anInboundHarness({ open: [CHECK_IN], thread: { checkInId: 'ci1' } });
    h.assistant.whatTheMessageIs = jest.fn(async () => ({ is: 'unclear' }));
    await h.service.handle('org-1', h.message('Kilele 12'), 'ours');
    expect(h.said).toEqual([WHAT_DID_YOU_MEAN]);
    expect(h.conversation.sendMessage).not.toHaveBeenCalled();
  });
});

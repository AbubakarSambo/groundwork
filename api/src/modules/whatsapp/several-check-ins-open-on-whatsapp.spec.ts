import { anInboundHarness } from './a-whatsapp-inbound-harness';
import { theNextOne } from '../public-api/several-check-ins-open';

/**
 * MORE THAN ONE CHECK-IN OPEN ON WHATSAPP, read as Amina reads it. A REPLY BELONGS TO WHAT IT ANSWERS (Hafsah, 29 October 2026): the
 * message she replied to, or else the last thing Groundwork sent her about an open check-in. Only when nothing ties it to one is she
 * asked which. Updated on 29 October from the old rules (the one closing soonest first, a remembered thread, the newest opening only for
 * START): Brian was sent "Litigation team daily is open", replied START, and was put in Fee notes by rules that never read what he answered.
 */
const DAY = 86_400_000;
const SALES = { id: 'ci-sales', label: 'Sales team, Q4', status: 'NOT_STARTED' as const, createdAt: new Date(Date.now() - 5 * DAY) };
const RENEWALS = { id: 'ci-renewals', label: 'Renewals', status: 'NOT_STARTED' as const, createdAt: new Date(Date.now() - 1 * DAY) };

describe('the sentence after one finishes', () => {
  it('names the other one open, and how to begin it', () => {
    expect(theNextOne(RENEWALS)).toBe('You also have "Renewals" open. Reply here whenever you are ready, and what you write is your first answer.');
  });
});

describe('Amina, with two check-ins open', () => {
  it('writes in cold, with nothing sent about either: she is asked which one', async () => {
    const h = anInboundHarness({ open: [RENEWALS, SALES] });
    await h.service.handle('org-1', h.message('Hi'), 'ours');
    expect(h.said[0]).toMatch(/^You have more than one check-in open\. Which is this for\?/);
    expect(h.conversation.open).not.toHaveBeenCalled();
  });

  /* D-242: Mercy's complaint was kept for her pick, and her "Did you get what I said?" was filed in a check-in by guess. It is kept with the
     first, the reading is told they wait, and she reads what was kept and the question. */
  it('writes again while her words wait for her pick: both are kept, said back, and she is asked which one', async () => {
    const h = anInboundHarness({ open: [RENEWALS, SALES], thread: { checkInId: null, pickPendingAt: new Date(), requestKind: 'which', requestWords: 'Tomas still has not paid my December commission, he is always slow.', requestAskedAt: new Date() } });
    await h.service.handle('org-1', h.message('Did you get what I said about my commission? Tomas has still not paid December.'), 'ours');
    expect(h.said[0]).toBe('I have kept what you said, "Tomas still has not paid my December commission, he is always slow.\n\nDid you get what I said about my commission? Tomas has still not paid December.", and it goes into the check-in you choose. You have more than one check-in open. Which is this for? Reply with the number.\n1. Sales team, Q4, session 1\n2. Renewals, session 1');
    expect((h.assistant.whatTheMessageIs as jest.Mock).mock.calls[0][2].recent).toEqual([{ from: 'groundwork', said: 'It asked which of their open check-ins their words "Tomas still has not paid my December commission, he is always slow." are for, and keeps those words until they choose.' }]);
    expect(h.thread()?.requestWords).toContain('Tomas still has not paid my December commission');
    expect(h.conversation.open).not.toHaveBeenCalled();
  });

  it('replies to the Renewals opening notice: it goes straight to Renewals', async () => {
    const h = anInboundHarness({
      open: [RENEWALS, SALES],
      sends: [
        { providerMessageId: 'wamid.renewals-open', checkInId: 'ci-renewals', kind: 'checkin-open:template', createdAt: new Date(Date.now() - DAY) },
        { checkInId: 'ci-sales', kind: 'reply', createdAt: new Date(Date.now() - 60_000) },
      ],
    });
    await h.service.handle('org-1', h.message('START', undefined, undefined, 'wamid.renewals-open'), 'ours');
    /* The header is one plain sentence, not a label (the 21 December demo run, F1.8). */
    expect(h.said[0].startsWith('This is the first session of your check-in for "Renewals".')).toBe(true);
  });

  /* The Busara run, B3.4: "That is all for today." after the lab's question was read as said to Ask, which named her other check-in. */
  it.each([['That is all for today.', { is: 'request', checkInId: null, stops: false, means: { kind: 'finished' } }], ['finish', { is: 'request', checkInId: null, stops: false }]])(
    '"%s" ends the check-in she is talking in, not the other one open', async (words, read) => {
      const h = anInboundHarness({ open: [{ ...RENEWALS, status: 'IN_PROGRESS' }, { ...SALES, status: 'IN_PROGRESS' }], sends: [{ checkInId: 'ci-sales', kind: 'reply', createdAt: new Date(Date.now() - 60_000) }] });
      h.assistant.whatTheMessageIs = jest.fn(async () => read);
      await h.service.handle('org-1', h.message(words), 'ours');
      expect(h.assistant.respond).not.toHaveBeenCalled();
      expect([...h.conversation.sendMessage.mock.calls, ...h.conversation.complete.mock.calls].map((c: any[]) => c[0])).toEqual(['ci-sales']);
    });

  it('the same words after Ask spoke last end nothing, and are answered by Ask', async () => {
    const h = anInboundHarness({ open: [{ ...RENEWALS, status: 'IN_PROGRESS' }, { ...SALES, status: 'IN_PROGRESS' }], sends: [{ checkInId: 'ci-sales', kind: 'reply', createdAt: new Date(Date.now() - 60_000) }, { checkInId: null, kind: 'reply', createdAt: new Date(Date.now() - 30_000) }] });
    h.assistant.whatTheMessageIs = jest.fn(async () => ({ is: 'request', checkInId: null, stops: false, means: { kind: 'finished' } }));
    await h.service.handle('org-1', h.message('That is all for today.'), 'ours');
    expect(h.assistant.respond).toHaveBeenCalled();
    expect(h.conversation.sendMessage).not.toHaveBeenCalled();
  });

  it('writes START with no reply context: the check-in of the last message sent to her', async () => {
    const h = anInboundHarness({
      open: [RENEWALS, SALES],
      sends: [
        { checkInId: 'ci-sales', kind: 'checkin-open:template', createdAt: new Date(Date.now() - 5 * DAY) },
        { checkInId: 'ci-renewals', kind: 'checkin-open:template', createdAt: new Date(Date.now() - DAY) },
      ],
    });
    await h.service.handle('org-1', h.message('START'), 'ours');
    expect(h.conversation.open).toHaveBeenCalledWith('ci-renewals', 'u-1', undefined); /* START opens it with no words of theirs to take in (round 3, group 4). */
  });

  it('answering a question of Renewals: her answer goes to Renewals, and the reply is sent as about Renewals', async () => {
    const h = anInboundHarness({
      open: [{ ...RENEWALS, status: 'IN_PROGRESS' }, { ...SALES, status: 'IN_PROGRESS' }],
      sends: [
        { checkInId: 'ci-sales', kind: 'checkin-open:template', createdAt: new Date(Date.now() - DAY) },
        { checkInId: 'ci-renewals', kind: 'reply', createdAt: new Date(Date.now() - 60_000) },
      ],
    });
    await h.service.handle('org-1', h.message('The Naivas renewal is signed.'), 'ours');
    expect(h.conversation.sendMessage).toHaveBeenCalledWith('ci-renewals', 'u-1', 'The Naivas renewal is signed.', { door: 'whatsapp' });
    expect(h.said).toEqual(['Thank you. What happens next?']);
    expect(h.sent[h.sent.length - 1].context).toMatchObject({ checkInId: 'ci-renewals' });
  });

  it('finishing one offers the next, and the offer is about the next, so START answers it', async () => {
    const h = anInboundHarness({ open: [{ ...SALES, status: 'IN_PROGRESS' }, RENEWALS], sends: [{ checkInId: 'ci-sales', kind: 'reply', createdAt: new Date(Date.now() - 60_000) }] });
    await h.service.handle('org-1', h.message('finish'), 'ours');
    expect(h.said).toEqual(['Your check-in is finished. Your answers are in. Your record is being written.\n\nYou also have "Renewals" open. Reply here whenever you are ready, and what you write is your first answer.']);
    expect(h.sent[h.sent.length - 1].context).toMatchObject({ checkInId: 'ci-renewals' });
    await h.service.handle('org-1', h.message('START'), 'ours');
    expect(h.conversation.open).toHaveBeenCalledWith('ci-renewals', 'u-1', undefined); /* START opens it with no words of theirs to take in (round 3, group 4). */
  });

  /* ONE CONVERSATION A WEEK (Hafsah, the Busara brief): the next check-in asks its question in the same message, and her answer goes to it. */
  it('finishing one goes on to the next with its question, and what she writes next is her answer there', async () => {
    const h = anInboundHarness({ open: [{ ...SALES, status: 'IN_PROGRESS' }, RENEWALS], sends: [{ checkInId: 'ci-sales', kind: 'reply', createdAt: new Date(Date.now() - 60_000) }] });
    (h.conversation as any).theNextThisWeek = jest.fn(async () => ({ checkInId: 'ci-renewals', groundId: 'g-2', label: 'Renewals', says: 'This takes about five minutes. You can stop any time.\n\nYou said the Naivas renewal would be signed by Friday. Is it signed?' }));
    await h.service.handle('org-1', h.message('finish'), 'ours');
    expect(h.said[0]).toMatch(/^Your check-in is finished\. Your answers are in\. Your record is being written\.\n\nNext is your check-in "Renewals"\.\n\n/);
    expect(h.said[0]).toContain('You said the Naivas renewal would be signed by Friday. Is it signed?');
    expect(h.sent[h.sent.length - 1].context).toMatchObject({ checkInId: 'ci-renewals' });
    expect((h.conversation as any).theNextThisWeek).toHaveBeenCalledWith('ci-sales', 'u-1', 'whatsapp');
  });

  it('nothing else this week: the message ends there', async () => {
    const h = anInboundHarness({ open: [{ ...SALES, status: 'IN_PROGRESS' }], sends: [{ checkInId: 'ci-sales', kind: 'reply', createdAt: new Date(Date.now() - 60_000) }] });
    (h.conversation as any).theNextThisWeek = jest.fn(async () => null);
    await h.service.handle('org-1', h.message('finish'), 'ours');
    expect(h.said).toEqual(['Your check-in is finished. Your answers are in. Your record is being written.']);
  });

  /* THE WEEK'S HOURS (the Busara brief, B3.5): the last conversation of the week ends with them, and "yes" is her answer to them. */
  it('the last one of the week ends with her hours, in the same message, and her yes goes to Ask', async () => {
    const h = anInboundHarness({ open: [{ ...SALES, status: 'IN_PROGRESS' }], sends: [{ checkInId: 'ci-sales', kind: 'reply', createdAt: new Date(Date.now() - 60_000) }] });
    (h.conversation as any).theNextThisWeek = jest.fn(async () => null);
    (h.conversation as any).theWeeksHours = jest.fn(async () => 'I have also drafted your hours for this week.\nI put 6 hours on Naivas for Monday 5 October.\nShall I log these hours and send them to Wairimu to approve? Reply "yes", or tell me what to change.');
    await h.service.handle('org-1', h.message('finish'), 'ours');
    expect(h.said).toEqual(['Your check-in is finished. Your answers are in. Your record is being written.\n\nI have also drafted your hours for this week.\nI put 6 hours on Naivas for Monday 5 October.\nShall I log these hours and send them to Wairimu to approve? Reply "yes", or tell me what to change.']);
    /* The message is about no check-in, so nothing ties her yes to one. */
    expect(h.sent[h.sent.length - 1].context?.checkInId ?? null).toBeNull();
    h.assistant.whatTheMessageIs.mockImplementation(async () => ({ is: 'request', checkInId: null, stops: false }));
    await h.service.handle('org-1', h.message('yes'), 'ours');
    expect(h.assistant.respond).toHaveBeenLastCalledWith('org-1', 'person-1', 'yes');
    expect(h.conversation.sendMessage).not.toHaveBeenCalled();
  });

  it('with another check-in left this week, no hours are said yet', async () => {
    const h = anInboundHarness({ open: [{ ...SALES, status: 'IN_PROGRESS' }, RENEWALS], sends: [{ checkInId: 'ci-sales', kind: 'reply', createdAt: new Date(Date.now() - 60_000) }] });
    (h.conversation as any).theNextThisWeek = jest.fn(async () => ({ checkInId: 'ci-renewals', groundId: 'g-2', label: 'Renewals', says: 'Is the Naivas renewal signed?' }));
    (h.conversation as any).theWeeksHours = jest.fn(async () => 'hours');
    await h.service.handle('org-1', h.message('finish'), 'ours');
    expect((h.conversation as any).theWeeksHours).not.toHaveBeenCalled();
  });

  it('"switch" still gives the numbered list', async () => {
    const h = anInboundHarness({ open: [{ ...SALES, status: 'IN_PROGRESS' }, RENEWALS], sends: [{ checkInId: 'ci-sales', kind: 'reply', createdAt: new Date(Date.now() - 60_000) }] });
    await h.service.handle('org-1', h.message('switch'), 'ours');
    expect(h.said[0]).toMatch(/^You have more than one check-in open\. Which is this for\? Reply with the number\.\n1\. Sales team, Q4/);
  });
});

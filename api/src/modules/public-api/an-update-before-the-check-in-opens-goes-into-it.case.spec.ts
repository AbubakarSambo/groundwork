import * as fs from 'fs';
import * as path from 'path';

import { anInboundHarness } from '../whatsapp/a-whatsapp-inbound-harness';

/**
 * Kevin, 13 October 2026 (polish round 1): his day's update, written before the 8am check-in opened, went to Ask and was lost. Any message
 * between check-ins that is an update is added to his record: his next check-in opens now with "What would you like to add?", and the update
 * is its first answer.
 *
 * Changed 30 November 2026 (Halden round 2, change A): what the message is, is the one reading by the model (assistant/who-a-message-is-for.ts),
 * not a count of four words, a list of pleasantries and a regular expression for requests. These read what Kevin and Groundwork see.
 */
/*
 * Changed 1 December 2026 (Halden round 3, group 4): it goes into his session for this period (grounds/the-session-for-a-day.ts), here the
 * day's check-in that opens at 8, which is opened for it. Nothing is moved to open now, so no later period is used up.
 */
function kevin(reading: { is: string; checkInId?: string | null }) {
  const h = anInboundHarness({ open: [], who: { personId: 'person-kevin', userId: 'u-kevin' } });
  h.prisma.checkIn.update = jest.fn(async () => ({}));
  /* No opening went to them as a message, so what they wrote is the first answer (the harness's send log does not read the kind). */
  (h.service as any).thePersonalOpeningWentAsAMessage = jest.fn(async () => false);
  (h.service as any).theirSessionsNow = jest.fn(async () => [{ id: 'ci-next', label: 'Sales team daily', status: 'NOT_STARTED', sessionNumber: 3 }]);
  h.assistant.whatTheMessageIs = jest.fn(async () => ({ is: reading.is, checkInId: reading.checkInId ?? null, stops: false }));
  return h;
}

describe('an update sent before the check-in opens goes into it', () => {
  it('the next one opens with "What would you like to add?" and the update is its first answer', async () => {
    const h = kevin({ is: 'note' });
    await h.service.handle('org-1', h.message('Visited Kilele Hotel, they want ten more units next month'), 'ours');
    expect(h.conversation.open).toHaveBeenCalledWith('ci-next', 'u-kevin', 'What would you like to add?');
    expect(h.conversation.sendMessage).toHaveBeenCalledWith('ci-next', 'u-kevin', 'Visited Kilele Hotel, they want ten more units next month', { door: 'whatsapp' });
    expect(h.said.join('\n')).toContain('Thank you. What happens next?');
    expect(h.prisma.checkIn.update).not.toHaveBeenCalled();
  });
  it('a thank-you, a request or a question is Ask\'s, and opens nothing (polish round 2: "Thanks, talk tomorrow!" opened the next day)', async () => {
    for (const t of ['Thanks, talk tomorrow!', 'Can I take Friday off?', 'Which payments are overdue?']) {
      const h = kevin({ is: 'request' });
      await h.service.handle('org-1', h.message(t), 'ours');
      expect(h.conversation.open).not.toHaveBeenCalled();
      expect(h.conversation.sendMessage).not.toHaveBeenCalled();
      expect(h.said).toEqual(['Ask Groundwork answered.']);
    }
  });
});

/** Mercy, polish round 2: her "yes" to Ask's "Shall I send it to an admin to approve?" opened her check-in, and the leave was never sent. */
describe('a yes or no to what Ask just said back is Ask\'s', () => {
  const assistant = fs.readFileSync(path.join(__dirname, '..', 'assistant', 'assistant.service.ts'), 'utf8');
  it('is sent to Ask, and nothing in the check-in reads it', async () => {
    const h = anInboundHarness({ open: [{ id: 'ci-1', label: 'Leave team', status: 'IN_PROGRESS' }] });
    h.assistant.whatTheMessageIs = jest.fn(async () => ({ is: 'request', checkInId: null, stops: false }));
    await h.service.handle('org-1', h.message('yes'), 'ours');
    expect(h.assistant.respond).toHaveBeenCalledTimes(1);
    expect(h.conversation.sendMessage).not.toHaveBeenCalled();
  });
  it('what Ask said back is waiting for fifteen minutes, and the reading is told so', () => {
    expect(assistant).toContain("state: 'PARKED', createdAt: { gte: new Date(Date.now() - 15 * 60_000) }");
    expect(assistant).toContain('Groundwork said this back and is waiting for their answer');
  });
});

/** Peter, polish round 2: two "yes" replies to two questions, seconds apart; the second was dropped as the same words again. */
describe('a quick yes or no is never dropped as the same words again', () => {
  const door = fs.readFileSync(path.join(__dirname, 'whatsapp-for-an-organisation.service.ts'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
  it('the same-words check lets a yes or a no through', () => {
    const check = door.slice(door.indexOf('private async notTheSameWordsJustNow'));
    expect(check.indexOf('(?:yes|no|y|n|ok|okay|yeah|yep|nope|sure)')).toBeGreaterThan(-1);
    expect(check.indexOf('(?:yes|no|y|n|ok|okay|yeah|yep|nope|sure)')).toBeLessThan(check.indexOf("createHash('sha1')"));
  });
});

import * as fs from 'fs';
import * as path from 'path';

import { anInboundHarness } from '../whatsapp/a-whatsapp-inbound-harness';
import { AssistantService } from '../assistant/assistant.service';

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
  (h.service as any).theirSessionsNow = jest.fn(async () => [{ id: 'ci-next', label: 'Sales team daily', status: 'NOT_STARTED', sessionNumber: 3 }]);
  h.assistant.whatTheMessageIs = jest.fn(async () => ({ is: reading.is, checkInId: reading.checkInId ?? null, stops: false }));
  return h;
}

describe('an update sent before the check-in opens goes into it', () => {
  it('the next one opens with "What would you like to add?" and the update is its first answer', async () => {
    const h = kevin({ is: 'note' });
    await h.service.handle('org-1', h.message('Visited Kilele Hotel, they want ten more units next month'), 'ours');
    expect(h.conversation.open).toHaveBeenCalledWith('ci-next', 'u-kevin', 'What would you like to add?');
    expect(h.conversation.sendMessage).toHaveBeenCalledWith('ci-next', 'u-kevin', 'Visited Kilele Hotel, they want ten more units next month', expect.objectContaining({ door: 'whatsapp' }));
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
  it('is sent to Ask, and nothing in the check-in reads it', async () => {
    const h = anInboundHarness({ open: [{ id: 'ci-1', label: 'Leave team', status: 'IN_PROGRESS' }] });
    h.assistant.whatTheMessageIs = jest.fn(async () => ({ is: 'request', checkInId: null, stops: false }));
    await h.service.handle('org-1', h.message('yes'), 'ours');
    expect(h.assistant.respond).toHaveBeenCalledTimes(1);
    expect(h.conversation.sendMessage).not.toHaveBeenCalled();
  });
  /*
   * Changed 15 December 2026 (round 4, group F): this read the source of assistant.service.ts for one line of its query, which changed when a
   * check-in set-up began to wait however long ago it was asked (a62586e8b), so it failed while the behaviour held. It now asks the service
   * what the reading is told, with one say-back from five minutes ago and one from twenty, and proves the same two things from what it says.
   */
  /* Changed in round 4 (group J): what Ask said back is told to the reading while it is the last thing Groundwork said to them (the one
     reader, aSayBackWaitingFor, D-046), not for a quarter of an hour; a say-back with something said since is no longer told. */
  it('what Ask said back is waiting while it is the last thing said, and the reading is told so', async () => {
    const leave = { id: 'pr-1', kind: 'leave_request', state: 'PARKED', summary: 'Your leave from 25 to 29 January goes to Brian to approve. Shall I send it?' };
    const told = async (lastSaid: string) => {
      const service: any = Object.create(AssistantService.prototype);
      service.prisma = {
        person: { findFirst: jest.fn(async () => ({ externalId: 'mercy', linkedUserId: null, email: null })) },
        /* Changed 20 December 2026: the double answered every findFirst with the leave, so the read for the suites offered at the start (kind
           SUITES_OFFER_KIND) found it too and said the leave as an offer of tools. It now answers a read for another kind with nothing, as the database does. */
        assistantProposal: { findMany: jest.fn(async () => []), findFirst: jest.fn(async ({ where }: any) => (typeof where?.kind === 'string' && where.kind !== leave.kind ? null : leave)) },
        assistantTurn: { findMany: jest.fn(async () => [{ content: lastSaid }]) },
      };
      service.aSetUpSetAside = jest.fn(async () => null);
      service.aQuestionWaitsForYourAnswer = jest.fn(async () => null);
      service.somethingWaitsForYouToDecide = jest.fn(async () => false);
      return ((await service.whatAskIsWaitingOn('org-1', 'person-mercy')) as { what: string }[]).map((t) => t.what);
    };
    expect(await told(leave.summary)).toContain(`Groundwork said this back and is waiting for their answer: ${leave.summary}`);
    expect((await told('You have 12 days of annual leave left this year.')).some((t) => t.includes('25 to 29 January'))).toBe(false);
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

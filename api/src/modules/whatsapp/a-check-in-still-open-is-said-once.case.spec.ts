import * as theOneThingToday from '../conversation/the-one-thing-today';
import { anInboundHarness } from './a-whatsapp-inbound-harness';

/**
 * THAT A CHECK-IN IS STILL OPEN IS SAID ONCE, NOT ON EVERY REPLY (Hafsah's own WhatsApp, 23 November 2026).
 *
 * She set up a check-in by talking to Ask while "New project" was open and not started. Every one of Ask's five replies ended with "Your
 * check-in for New project is still open. Reply START when you are ready." Now it is said with the first of Ask's replies that day, and
 * (month run 13, R13-11) a check-in not yet begun simply begins there with its first question, so whatever she writes next is an answer;
 * not again, read as she reads it on her phone.
 */
const NEW_PROJECT = { id: 'ci-new', label: 'New project', status: 'NOT_STARTED' as const };

describe('Hafsah talks to Ask on WhatsApp while a check-in is open', () => {
  it('is told once that it is still open, and Ask answers every message', async () => {
    const h = anInboundHarness({ open: [NEW_PROJECT], sends: [{ checkInId: 'ci-new', kind: 'checkin-open:template', createdAt: new Date(Date.now() - 3_600_000) }] });
    h.assistant.whatTheMessageIs = jest.fn(async () => ({ is: 'request', checkInId: null, stops: false }));
    const said = ['I want updates from Abubakar on specifics on the Ai project', 'I said Abubakar', 'He is under my team', 'This is a fucking mess', 'Can I setup a checkin from here'];
    for (const m of said) await h.service.handle('org-1', h.message(m), 'ours');
    expect(h.assistant.respond).toHaveBeenCalledTimes(5);
    expect(h.said).toEqual([
      'Ask Groundwork answered.\n\nYour check-in for New project is open.\n\nWhat moved since last time?',
      'Ask Groundwork answered.',
      'Ask Groundwork answered.',
      'Ask Groundwork answered.',
      'Ask Groundwork answered.',
    ]);
    /* Opened once, with the line, and never again; no command word to begin it. */
    expect(h.conversation.open).toHaveBeenCalledTimes(1);
    expect(h.said.join('\n')).not.toMatch(/START/);
  });

  it('Jabali is not asked his usual question inside the answer about the contract he sent, when his record holds nothing to ask him', async () => {
    const h = anInboundHarness({ open: [{ id: 'ci-sales', label: 'Sales check-in', status: 'NOT_STARTED' as const, sessionNumber: 3 }], sends: [] });
    h.assistant.whatTheMessageIs = jest.fn(async () => ({ is: 'request', checkInId: null, stops: false }));
    const nothing = { organizationId: 'org-1', firstName: 'Jabali', things: [], late: false, label: 'Sales check-in', hadASessionBefore: true, facts: [] };
    const reads = jest.spyOn(theOneThingToday, 'whatIsOpenFor').mockResolvedValueOnce(nothing);
    await h.service.handle('org-1', h.message('Yes, open the project'), 'ours');
    expect(h.said).toEqual(['Ask Groundwork answered.']);
    expect(h.conversation.open).not.toHaveBeenCalled();
    reads.mockRestore();
  });

  it('Juma asks what he answers each Monday, is answered, and his check-in begins with its question; his next message is his answer (R13-11)', async () => {
    const h = anInboundHarness({ open: [{ id: 'ci-mon', label: 'Monday check-in', status: 'NOT_STARTED' as const }], sends: [{ checkInId: 'ci-mon', kind: 'checkin-open:template', createdAt: new Date(Date.now() - 3_600_000) }] });
    h.assistant.whatTheMessageIs = jest.fn(async () => ({ is: 'question', checkInId: null, stops: false }));
    /* The check-in's own first question, as the conversation opens it from its questions. */
    h.conversation.open = jest.fn(async () => ({ reply: 'What did you get done last week?' }));
    await h.service.handle('org-1', h.message('Nimeona message. What do I need to answer every Monday?'), 'ours');
    h.assistant.whatTheMessageIs = jest.fn(async () => ({ is: 'answer', checkInId: 'ci-mon', stops: false }));
    await h.service.handle('org-1', h.message('I fixed the meter at Mtwapa and read 40 meters'), 'ours');
    console.log(`JUMA READS\n${h.said.join('\n---\n')}`);
    expect(h.said[0]).toBe('Ask Groundwork answered.\n\nYour Monday check-in is open.\n\nWhat did you get done last week?');
    expect(h.conversation.sendMessage).toHaveBeenCalledWith('ci-mon', expect.anything(), 'I fixed the meter at Mtwapa and read 40 meters', expect.anything());
    expect(h.said.join('\n')).not.toMatch(/START/);
  });

  it('Rehema, writing in Swahili, reads the opening and its question in Swahili (R13-11)', async () => {
    const h = anInboundHarness({ open: [{ id: 'ci-mon', label: 'Monday check-in', status: 'NOT_STARTED' as const }], sends: [{ checkInId: 'ci-mon', kind: 'checkin-open:template', createdAt: new Date(Date.now() - 3_600_000) }] });
    h.assistant.whatTheMessageIs = jest.fn(async () => ({ is: 'question', checkInId: null, stops: false, language: 'sw' }));
    h.conversation.open = jest.fn(async () => ({ reply: 'What did you get done last week?' }));
    const told: string[] = [];
    h.anthropic.respond = jest.fn(async (_s: string, m: any[]) => {
      const english = String(m[m.length - 1]?.content ?? '');
      told.push(english);
      return /Your Monday check-in is open\.\n\nWhat did you get done last week\?/.test(english) ? 'Ask Groundwork imejibu.\n\nUkaguzi wako wa Jumatatu uko wazi.\n\nUlifanya nini wiki iliyopita?' : english;
    });
    await h.service.handle('org-1', h.message('Nifanye nini kila Jumatatu?'), 'ours');
    expect(told.some((t) => t.includes('Your Monday check-in is open.\n\nWhat did you get done last week?'))).toBe(true);
    expect(h.said[0]).toBe('Ask Groundwork imejibu.\n\nUkaguzi wako wa Jumatatu uko wazi.\n\nUlifanya nini wiki iliyopita?');
  });

  it('a check-in already begun is said the same way once: reply here to carry on', async () => {
    const h = anInboundHarness({ open: [{ ...NEW_PROJECT, status: 'IN_PROGRESS' }], sends: [{ checkInId: 'ci-new', kind: 'reply', createdAt: new Date(Date.now() - 60_000) }] });
    h.assistant.whatTheMessageIs = jest.fn(async () => ({ is: 'request', checkInId: null, stops: false }));
    await h.service.handle('org-1', h.message('what can you do'), 'ours');
    await h.service.handle('org-1', h.message('who is off this week'), 'ours');
    expect(h.said).toEqual(['Ask Groundwork answered.\n\nYour check-in for New project is still open. Reply here to carry on with it.', 'Ask Groundwork answered.']);
  });
});

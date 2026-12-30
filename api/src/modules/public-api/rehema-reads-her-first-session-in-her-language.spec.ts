import { SAID_WITH_NO_CHECK_IN_RUNNING_PROMPT } from '../assistant/said-with-no-check-in-running';
import { anInboundHarness } from '../whatsapp/a-whatsapp-inbound-harness';
import { sessionHeader, whichOneAsText } from './a-whatsapp-message-is-routed';

/**
 * REHEMA'S FIRST SESSION, IN HER LANGUAGE (run 6, R6-27). Rehema writes in Swahili and was added to Amani's Monday check-in on its second
 * round. Her very first message on WhatsApp opened with "Updates on what each department achieved, ..., session 2. You can write "ask" at any
 * time ..." in English, then the model's question in Swahili. Now the session is said as her first, and every line Groundwork writes on
 * WhatsApp comes out in the language of her latest message, with the words she types ("ask", "back", "switch", END) left as they are.
 *
 * The model is stood in for: it reads her words as Swahili, and "translates" by marking the text, so what she reads can be checked word for word.
 */
const LABEL = 'Updates on what each department achieved, is working on and needs help with';
const SW = (t: string) => `[sw] ${t}`;

function rehema(o: { earlier: number; language: 'sw' | 'en' }) {
  const h = anInboundHarness({ open: [] });
  h.prisma.checkIn.findMany = jest.fn(async () => [{
    id: 'c-2', participantId: 'p-rehema', status: 'NOT_STARTED', sessionNumber: 2, availableFrom: null, createdAt: new Date(),
    ground: { label: LABEL, scenario: 'PULSE_CHECK', overWhatsApp: null, cadence: 'WEEKLY' },
  }]);
  h.prisma.checkIn.count = jest.fn(async () => o.earlier);
  h.conversation.open = jest.fn(async () => ({ reply: 'Valves 2 zilizobaki za Shanzu na Bamburi unatarajia kuzimaliza lini?' }));
  /* The one reading of her message says its language; nothing else is asked for it. */
  const read = h.assistant.whatTheMessageIs.getMockImplementation();
  h.assistant.whatTheMessageIs = jest.fn(async (...a: any[]) => ({ ...(await read(...a)), language: o.language }));
  const anthropic = (h.service as any).anthropic;
  anthropic.extract = jest.fn(async () => ({}));
  anthropic.respond = jest.fn(async (_s: string, m: any[]) => SW(m[0].content));
  return h;
}

describe('Rehema reads her first session as her first, in the language she writes in', () => {
  it('in Swahili, her first session of a check-in on its second round', async () => {
    const h = rehema({ earlier: 0, language: 'sw' });
    await h.service.handle('org-1', h.message('sawa. wiki hii niko shanzu na bamburi, valves 4 zinavuja. nimemaliza 2'), 'ours');
    expect(h.said).toHaveLength(1);
    /* Changed 20 December 2026 (the 20 December demo run, F2.5): no opening was sent to her, so her message is her first answer and she reads
       the reply to it after the header (C34). The harness's send log used to count any row as her opening, so the opening was said here too. */
    /* The header is a plain sentence, not a label (the 21 December demo run, F1.8). */
    expect(h.said[0].startsWith(SW(`This is the first session of your check-in for "${LABEL}". You can write "ask" at any time to talk to your assistant, "back" to come back to your check-in, and "switch" to choose another check-in.\n\nThank you. What happens next?`))).toBe(true);
    expect(h.said[0]).not.toMatch(/session 2/);
    /* The translation keeps the words she types as they are. */
    const told = (h.service as any).anthropic.respond.mock.calls[0][0];
    expect(told).toMatch(/Swahili/);
    expect(told).toMatch(/inside quotation marks.*in English/);
    expect(told).toMatch(/Any part already in Swahili stays exactly as it is/);
  });

  it('somebody who has been in it before still reads the round, and English is sent as it is, untranslated', async () => {
    const h = rehema({ earlier: 1, language: 'en' });
    await h.service.handle('org-1', h.message('Hi'), 'ours');
    /* Changed 12 December 2026 (R11-6): the words that switch are said in somebody's first session only, so her second opens without them. */
    expect(h.said[0].startsWith(`This is session 2 of your check-in for "${LABEL}".`)).toBe(true);
    expect(h.said[0]).not.toMatch(/You can write "ask"/);
    expect((h.service as any).anthropic.respond).not.toHaveBeenCalled();
    /* No call is made to find the language: it came with the one reading. */
    expect((h.service as any).anthropic.extract.mock.calls.filter((c: any[]) => /language/i.test(String(c[0])))).toHaveLength(0);
  });

  /* CHANGED 13 December 2026 (channels month, run 12, R12-17): "switch" with nothing to choose was a fixed English line with no model call. The
     one writer for somebody in no running check-in now answers it from what she wrote, in her language; the line is said only when that call
     fails (here the stand-in model writes nothing, so she reads it). It is the only model call made. */
  it('a word she types and nothing reads ("switch") is answered by the one writer, and nothing else calls the model', async () => {
    const h = rehema({ earlier: 0, language: 'sw' });
    h.prisma.checkIn.findMany = jest.fn(async () => []);
    (h.service as any).theirSessionsNow = jest.fn(async () => []);
    await h.service.handle('org-1', h.message('switch'), 'ours');
    expect(h.said).toEqual(['You are not in a check-in that is running. Write "ask" to talk to your assistant.']);
    expect((h.service as any).anthropic.respond).not.toHaveBeenCalled();
    expect((h.service as any).anthropic.extract.mock.calls.map((c: any[]) => c[0])).toEqual([SAID_WITH_NO_CHECK_IN_RUNNING_PROMPT]);
  });

  it('the header and the list of check-ins both read whether it is their first session from the one place', () => {
    /* A plain sentence, not a label (the 21 December demo run, F1.8). */
    expect(sessionHeader({ label: 'Monday updates', sessionNumber: 2, theirFirst: true })).toBe('This is the first session of your check-in for "Monday updates".');
    expect(sessionHeader({ label: 'Monday updates', sessionNumber: 2 })).toBe('This is session 2 of your check-in for "Monday updates".');
    expect(whichOneAsText([
      { id: 'a', status: 'NOT_STARTED', sessionNumber: 2, label: 'Monday updates', theirFirst: true },
      { id: 'b', status: 'IN_PROGRESS', sessionNumber: 4, label: 'Stock count' },
    ])).toBe('You have more than one check-in open. Which is this for? Reply with the number.\n1. Monday updates, your first session\n2. Stock count, session 4 (started)');
  });
});

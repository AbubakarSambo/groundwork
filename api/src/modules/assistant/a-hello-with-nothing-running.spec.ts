import { askGroundwork } from './request-92-harness';
import { onWhatsApp } from './a-check-in-kept-in-the-app-is-not-read-on-whatsapp';
import { SAID_WITH_NO_CHECK_IN_RUNNING_PROMPT } from './said-with-no-check-in-running';

/**
 * A HELLO ON WHATSAPP WITH NOTHING RUNNING (channels month, run 12, R12-17). Everybody in no running check-in who said hello read the same
 * fixed line, "Hello. You are not in a check-in that is running, so there is nothing for you to answer. You can ask me something.", whatever
 * was coming for them. The model now answers from where they stand; the line is said only when the model call fails.
 */
describe('a hello on WhatsApp with nothing running', () => {
  const said = (r: any) => (r.blocks ?? []).filter((b: any) => b.type === 'text').map((b: any) => b.body).join('\n');

  it('is answered by the model from where they stand', async () => {
    const asked: string[] = [];
    const engine = {
      extract: jest.fn(async (prompt: string, m: any[]) => {
        if (prompt !== SAID_WITH_NO_CHECK_IN_RUNNING_PROMPT) return null;
        asked.push(m[0].content);
        return { reply: 'Hello Rukia. Nothing is waiting for you right now. You can ask me anything about your work.' };
      }),
      respond: jest.fn(async () => ''),
    };
    const h = askGroundwork({ userId: 'lead-1', engine });
    const r = await onWhatsApp(() => h.service.respond('org-a', 'p1', 'Hello'));
    expect(said(r)).toBe('Hello Rukia. Nothing is waiting for you right now. You can ask me anything about your work.');
    expect(asked[0]).toContain('What they wrote: Hello');
    expect(asked[0]).toContain('Where they stand:');
  });

  /* The 21 December demo run, F4.D1: the door with no screen rewrote the answer from the one word "Hi", as "What would you like to send first?". */
  it.each([['on WhatsApp', 'respondOnWhatsApp'], ['by email', 'respondByEmail']])('reaches them as it was written, %s', async (_door, how) => {
    const engine = {
      extract: jest.fn(async (prompt: string) => (prompt === SAID_WITH_NO_CHECK_IN_RUNNING_PROMPT ? { reply: 'Hello Rukia. Nothing is waiting for you right now. You can ask me anything about your work.' } : null)),
      respond: jest.fn(async () => 'I am your assistant. What would you like to send first?'),
    };
    const h = askGroundwork({ userId: 'lead-1', engine });
    const r = await (h.service as any)[how]('org-a', 'p1', 'Hi');
    expect(said(r)).toBe('Hello Rukia. Nothing is waiting for you right now. You can ask me anything about your work.');
  });

  /* The 21 December demo run, F3.3: Comfort, asked for her stock list in her welcome, said "Hi" and read only that no check-in was waiting. */
  it('is answered from what Ask last said to them, so a question still open is asked again', async () => {
    const asked: string[] = [];
    const engine = {
      extract: jest.fn(async (prompt: string, m: any[]) => {
        if (prompt !== SAID_WITH_NO_CHECK_IN_RUNNING_PROMPT) return null;
        asked.push(m[0].content);
        return { reply: 'Hi Comfort. Please send me your current stock list, and I will set it up.' };
      }),
      respond: jest.fn(async () => ''),
    };
    const h = askGroundwork({ userId: 'lead-1', engine });
    const welcome = 'Hi Comfort. Abubakar has asked you to keep the stock list at Halden. Please send me your current stock list.';
    (h as any).prisma.assistantTurn.findMany = jest.fn(async () => [{ role: 'assistant', content: welcome, createdAt: new Date() }]);
    const r = await onWhatsApp(() => h.service.respond('org-a', 'p1', 'Hi'));
    expect(asked[0]).toContain(`What you said to them last: ${welcome}`);
    expect(asked[0]).not.toContain('They said hello');
    expect(said(r)).toBe('Hi Comfort. Please send me your current stock list, and I will set it up.');
  });

  /*
   * The 21 December demo run, F3.3, again: by the time Comfort said "Hi" on WhatsApp she had chosen what each item records and emailed her
   * spreadsheet, and the welcome's question was asked again. Where she stands now holds the list she keeps, so the writer reads it answered.
   */
  it('is given the list they keep as it stands, so a question the welcome asked and they have since answered is not asked again', async () => {
    const asked: string[] = [];
    const engine = {
      extract: jest.fn(async (prompt: string, m: any[]) => {
        if (prompt !== SAID_WITH_NO_CHECK_IN_RUNNING_PROMPT) return null;
        asked.push(m[0].content);
        return { reply: 'Hi Comfort. Your stock list is set up with 8 items. Tell me what comes in and goes out.' };
      }),
      respond: jest.fn(async () => ''),
    };
    const h = askGroundwork({ userId: 'lead-1', engine });
    const p: any = (h as any).prisma;
    p.organizationSuite = { findUnique: jest.fn(async () => ({ isOn: true, answers: { keeper: 'lead-1', records: ['count', 'place'] } })) };
    p.stockItem = { findMany: jest.fn(async () => [{ id: 's1', name: 'A4 printer paper', count: 12, unit: 'boxes', place: 'store room', lowAt: null, details: {} }]) };
    p.stockMove = { findMany: jest.fn(async () => []) };
    p.organizationMembership.findUnique = jest.fn(async () => ({ role: 'MEMBER' }));
    p.user.findUnique = jest.fn(async () => ({ firstName: 'Comfort', lastName: 'Adaji' }));
    p.assistantTurn.findMany = jest.fn(async () => [{ role: 'assistant', content: 'Hi Comfort. What should I record for each item? Please send me your current stock list.', createdAt: new Date() }]);
    await onWhatsApp(() => h.service.respond('org-a', 'p1', 'Hi'));
    console.log(`WHAT THE WRITER IS GIVEN\n${asked[0]}`);
    expect(asked[0]).toContain('They keep the office stock list. They have already said what each item on it records.');
    expect(asked[0]).toContain('The store room has 12 boxes of A4 printer paper');
    expect(SAID_WITH_NO_CHECK_IN_RUNNING_PROMPT).toContain('unless where they stand shows it is already done');
  });

  it('reads the plain line only when the model call fails', async () => {
    const engine = { extract: jest.fn(async () => { throw new Error('the model is down'); }), respond: jest.fn(async () => '') };
    const h = askGroundwork({ userId: 'lead-1', engine });
    const r = await onWhatsApp(() => h.service.respond('org-a', 'p1', 'Hello'));
    expect(said(r)).toBe('Hello. You are not in a check-in that is running, so there is nothing for you to answer. You can ask me something.');
  });
});

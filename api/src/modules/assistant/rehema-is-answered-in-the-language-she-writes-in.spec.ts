import { askGroundwork } from './request-92-harness';
import { WHAT_A_MESSAGE_IS_SCHEMA } from './who-a-message-is-for';

/**
 * THE LANGUAGE SHE IS ANSWERED IN IS THE LANGUAGE SHE WRITES IN, NOT ONE SHORT MESSAGE'S (channels month, run 11, R11-12).
 *
 * Rehema writes Swahili and English mixed, and her earlier pass-on lines came in Swahili: "Asante. Haupo kwenye check-in inayoendelea, kwa hiyo
 * nimepeleka hili kwa Amani Otieno." On 27 January she wrote "shanzu done", a place and one word, and read "Thank you. You are not in a check-in
 * that is running, so I have passed this to Amani Otieno." in English. Now a message that shows its language keeps it on her, and a message that
 * shows none is answered in the one kept. Nothing she asked Ask is read for it.
 */

function rehema(kept: string | null, said: Record<string, any>) {
  const extract = jest.fn(async (_s: string, h: any[], tool: any) => (tool?.name === 'what_the_message_is' ? said[String(h?.[0]?.content ?? '').split('Their message: ')[1]] ?? null : null));
  const h = askGroundwork({});
  /* The model, as itself: the one reading answers with the language, which the old-style fake engine of the harness would drop. */
  (h.service as any).engine = { extract };
  const person = { id: 'p-rehema', externalId: 'rehema', displayName: 'Rehema Bakari', phone: '+254711200006', language: kept };
  h.prisma.person.findFirst = jest.fn(async () => person);
  (h.prisma.person as any).updateMany = jest.fn(async ({ data }: any) => { Object.assign(person, data); return { count: 1 }; });
  const read = (message: string) => (h.service as any).whatTheMessageIs('org-a', 'p-rehema', { message, channel: 'whatsapp', open: [] });
  return { h, person, read };
}

const LIKONI = 'leo nimemaliza likoni. joints zilifika jana. kesho naenda shanzu';

describe('"shanzu done" is answered in the language Rehema writes in (R11-12)', () => {
  it('her Swahili message keeps Swahili on her, and "shanzu done", which shows no language, is answered in it', async () => {
    const r = rehema(null, { [LIKONI]: { is: 'note', language: 'sw' }, 'shanzu done': { is: 'note' } });
    expect((await r.read(LIKONI)).language).toBe('sw');
    expect(r.person.language).toBe('sw');
    expect((await r.read('shanzu done')).language).toBe('sw');
    /* Ask turns are never read for her language. The reading is given her last twelve Ask turns, one conversation's worth, as what was said just before (D-046), and nothing more. */
    for (const [q] of (r.h.prisma as any).assistantTurn.findMany.mock.calls) expect(q).toEqual(expect.objectContaining({ select: { role: true, content: true, createdAt: true }, take: 12 }));
  });

  it('a message that shows its language always wins, and is kept: she switched to English, so English it is', async () => {
    const r = rehema('sw', { 'The Shanzu line is finished and tested today.': { is: 'note', language: 'en' } });
    expect((await r.read('The Shanzu line is finished and tested today.')).language).toBe('en');
    expect(r.person.language).toBe('en');
  });

  it('with nothing kept and nothing shown, there is no language, which is English', async () => {
    const r = rehema(null, { 'shanzu done': { is: 'note' } });
    expect((await r.read('shanzu done')).language).toBeUndefined();
  });

  it('the reading is told to leave the language out where the words do not show one', () => {
    expect(WHAT_A_MESSAGE_IS_SCHEMA.input_schema.properties.language.description).toContain('Where their own words do not show a language, such as a place and a word like done, ok or yes, leave it out.');
  });
});

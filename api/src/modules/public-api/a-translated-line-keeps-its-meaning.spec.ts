import { inTheirLanguage, TRANSLATE_A_FIXED_LINE } from './the-language-they-write-in';
import { NOT_IN_A_RUNNING_CHECK_IN } from '../grounds/the-session-for-a-day';

/*
 * A TRANSLATED LINE KEEPS ITS MEANING (channels month, run 10, R10-1). Rehema writes in Swahili. She was told "You are not in a check-in
 * that is running, so I have passed this to Amani Otieno", and read "Hupo kwenye ufuatiliaji unaoendelea" ("you ARE in a running
 * follow-up"). The translator asked the model at its own temperature for "plain everyday words". Now it asks for the same meaning, the
 * word check-in kept, with no sampling, and nothing is kept between lines.
 */
describe('a line put into the language a person writes in keeps its meaning', () => {
  const PASSED_ON = `Thank you. ${NOT_IN_A_RUNNING_CHECK_IN}, so I have passed this to Amani Otieno.`;

  function aModel(reply: (system: string, text: string) => string = (_s, t) => `[sw] ${t}`) {
    const calls: { system: string; text: string; options: any }[] = [];
    const respond = async (system: string, h: { content: string }[], options?: any) => { calls.push({ system, text: h[0].content, options }); return reply(system, h[0].content); };
    return { respond, calls };
  }

  it('asks for the line whole, with no sampling, so the same line reads the same way every time', async () => {
    const m = aModel();
    expect(await inTheirLanguage(m.respond, PASSED_ON, 'sw')).toBe(`[sw] ${PASSED_ON}`);
    expect(m.calls).toEqual([{ system: TRANSLATE_A_FIXED_LINE('Swahili'), text: PASSED_ON, options: { temperature: 0 } }]);
  });

  it('tells the model to keep what is not so as not so, the names and numbers as written, and check-in as the word', () => {
    const asked = TRANSLATE_A_FIXED_LINE('Swahili');
    expect(asked).toContain('It must say exactly what the message says, no more and no less.');
    expect(asked).toContain('what it says is not so, is nothing or is only something stays that way, and nothing is reversed, added or left out.');
    expect(asked).toContain('Keep every name, number, date, place and link exactly as written.');
    expect(asked).toContain('Keep the word check-in as it is');
  });

  it('translates every line afresh: nothing one person was sent is kept and handed to the next', async () => {
    let n = 0;
    const m = aModel((_s, t) => `[sw ${++n}] ${t}`);
    const first = await inTheirLanguage(m.respond, PASSED_ON, 'sw');
    const second = await inTheirLanguage(m.respond, PASSED_ON, 'sw');
    expect(first).toBe(`[sw 1] ${PASSED_ON}`);
    expect(second).toBe(`[sw 2] ${PASSED_ON}`);
    expect(m.calls).toHaveLength(2);
  });

  it('sends English as it is, with no call, and the English line when the model cannot be reached', async () => {
    const m = aModel();
    expect(await inTheirLanguage(m.respond, PASSED_ON, 'en')).toBe(PASSED_ON);
    expect(m.calls).toHaveLength(0);
    const down = async () => { throw new Error('model down'); };
    expect(await inTheirLanguage(down, PASSED_ON, 'sw')).toBe(PASSED_ON);
  });
});

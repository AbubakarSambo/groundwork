import { withinWhatsAppsLimit } from './whatsapp.service';

/** B-144: WhatsApp refuses a text over 4,096 characters, so a long answer never arrived. */
describe('a long text', () => {
  it('is cut at a sentence under the limit and says where the rest is', () => {
    const long = Array.from({ length: 400 }, (_, i) => `Person ${i} has a request waiting.`).join(' ');
    const out = withinWhatsAppsLimit(long);
    expect(out.length).toBeLessThanOrEqual(4096);
    expect(out.endsWith('waiting. The rest is in Groundwork.')).toBe(true);
  });
  it('keeps its last paragraph, where the question is, after the cut (D-137)', () => {
    const lines = Array.from({ length: 200 }, (_, i) => `- Rule ${i} of how leave requests will work.`).join('\n');
    const out = withinWhatsAppsLimit(`Here is how leave requests will work.\n\n${lines}\n\nShall I set it up like this? Nothing changes until you say yes.`);
    expect(out.length).toBeLessThanOrEqual(4096);
    expect(out.endsWith('The rest is in Groundwork.\n\nShall I set it up like this? Nothing changes until you say yes.')).toBe(true);
  });
  it('leaves a short text exactly as it was', () => {
    expect(withinWhatsAppsLimit('Hello.')).toBe('Hello.');
  });
});

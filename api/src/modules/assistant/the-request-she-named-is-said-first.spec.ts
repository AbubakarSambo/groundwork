import { AssistantService } from './assistant.service';

/*
 * D-14-R4-02 (20-day run, day 14). Gloria asked "did Felix decide on my Lira hall request yet?" and read four other requests and "You have
 * 3 older requests besides these"; the Lira request, approved two minutes earlier, was not named. The one she means, as the model reads it,
 * is said first.
 */
describe('the request she named', () => {
  it('is said first, before the newest others', async () => {
    const s: any = Object.create(AssistantService.prototype);
    const where = (n: number) => ({ id: `s${n}`, status: 'approved', where: `Your request ${n} is paid.` });
    s.spending = { mine: async () => ({ requests: [where(1), where(2), where(3), where(4), where(5), { id: 's-lira', status: 'approved', where: 'Your request to spend UGX 1,350,000 on the Lira venue hire is approved by Felix.' }] }) };
    s.leave = null;
    let listed = '';
    s.engine = { extract: async (_p: string, h: any[]) => { listed = h[0].content; return { which: 's-lira' }; } };
    s.prompts = null;
    const r = await s.aboutYourRequests('org', 'u-gloria', 'did Felix decide on my Lira hall request yet?');
    expect(listed).toContain('s-lira: Your request to spend UGX 1,350,000 on the Lira venue hire is approved by Felix.');
    expect(r.blocks[0].body.split('\n')[0]).toBe('Your request to spend UGX 1,350,000 on the Lira venue hire is approved by Felix.');
  });
});

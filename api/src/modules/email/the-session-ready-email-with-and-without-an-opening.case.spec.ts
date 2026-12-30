import { EmailService } from './email.service';
import { theLinesOf } from './a-mail-as-it-is-read-for-specs';

/**
 * THE "YOUR NEXT CHECK-IN IS OPEN" EMAIL, WITH AND WITHOUT THE DIRECT MORNING'S PERSONAL OPENING (20 October 2026). Without an opening
 * it is exactly as before; with one, the subject and the first paragraph are the personal line, and the missed lines, the link and
 * the WhatsApp line stay.
 */
function aSender() {
  const sent: any[] = [];
  const svc: any = new EmailService({ get: () => undefined } as any, {} as any, {} as any);
  svc.sendEmail = jest.fn(async (mail: any, _ctx: any, sender: string) => { sent.push({ ...mail, sender }); return 'id'; });
  svc.theWhatsAppLine = jest.fn(async () => ({ number: '+254 700 000 000', link: 'https://wa.me/254700000000' }));
  return { svc, sent };
}

describe('the session-ready email', () => {
  it('without an opening is the email it always was', async () => {
    const a = aSender();
    await a.svc.sendSessionReady('joseph@drop.test', 'Sales team, Q4', 'http://x/c', false, ['You missed Friday.'], 'g1');
    const b = aSender();
    await b.svc.sendSessionReady('joseph@drop.test', 'Sales team, Q4', 'http://x/c', false, ['You missed Friday.'], 'g1', null);
    expect(a.sent[0].subject).toBe('Your check-in is open: Sales team, Q4');
    expect(b.sent[0]).toEqual(a.sent[0]);
    expect(theLinesOf(a.sent[0]).slice(0, 2)).toEqual(['Time to check in', 'Sales team, Q4 is open. It takes about ten minutes, and your answers keep the team’s report up to date.']);
  });
  it('with an opening says the personal line, and keeps the missed lines, the link and the WhatsApp line', async () => {
    const { svc, sent } = aSender();
    await svc.sendSessionReady('joseph@drop.test', 'Sales team, Q4', 'http://x/c', false, ['You missed Friday.'], 'g1', { subject: 'Joseph, Juja Hardware is waiting on a price', line: "Joseph, Juja Hardware is waiting on a price. What's happening with it, and what's next?" });
    expect(sent[0].subject).toBe('Joseph, Juja Hardware is waiting on a price');
    expect(sent[0].sender).toBe('sendSessionReady');
    /* Changed 30 December 2026 (every email looks right): the personal line comes first, in its own block, and the check-in it is for is named under it. */
    const read = theLinesOf(sent[0]);
    expect(read.slice(0, 2)).toEqual(['Time to check in', "Joseph, Juja Hardware is waiting on a price. What's happening with it, and what's next?"]);
    expect(read).toContain('You missed Friday.');
    expect(read).toContain('Check in (http://x/c)');
    expect(read.join(' ')).toContain('On WhatsApp? Send Hi to +254 700 000 000. Connect WhatsApp (https://wa.me/254700000000)');
  });
});

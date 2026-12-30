import { theLinesOf } from '../email/a-mail-as-it-is-read-for-specs';
import { EmailService, aReceiptLine } from '../email/email.service';

/**
 * THE BILLING EMAILS, AS GRACE (BARIDI'S ADMIN) READS THEM (fix list item 6).
 *
 * The cancellation email told everybody "Your team keeps ten free check-ins" and to "buy sessions", which is true of nobody
 * once the free month replaced the free plan. The receipt said only an amount. Read as the email Grace gets.
 */
function anEmailService() {
  const sent: { subject: string; html: string }[] = [];
  const email = new EmailService({ get: () => undefined } as any, {} as any, {} as any);
  jest.spyOn(email as any, 'sendEmail').mockImplementation(async (msg: any) => { sent.push({ subject: msg.subject, html: msg.html }); return undefined; });
  return { email, sent };
}
const words = (html: string) => html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');

describe('the cancellation email', () => {
  it('to any team: check-ins pause until it subscribes again, and nothing about free check-ins or sessions', async () => {
    const { email, sent } = anEmailService();
    await email.sendSubscriptionCancelled('grace@baridi.test', 'SMALL_TEAM');
    const t = words(sent[0].html);
    expect(t).toContain('Your Small Team plan has ended, so no new check-ins will open. Nothing is deleted, and you can still read everything.');
    expect(t).toContain('You can start again any time.');
    expect(t).not.toMatch(/ten free check-ins|buy sessions/);
  });

  /* Updated 23 November 2026: there is no free plan to go back to (Hafsah, 22 November: "there's nothing like 10 free checkins"). */
  it('never says a team is back on a free plan', async () => {
    const { email, sent } = anEmailService();
    await email.sendSubscriptionCancelled('grace@baridi.test', 'STARTER');
    expect(words(sent[0].html)).not.toMatch(/free plan|free check-ins/);
  });
});

describe('the receipt', () => {
  it('says what the payment was for: the plan, the extra seats and the WhatsApp people', async () => {
    const lines = [
      aReceiptLine({ amount: 9000, quantity: 1, price: { metadata: { plan: 'SMALL_TEAM' } } }, 'Small Team'),
      aReceiptLine({ amount: 1500, quantity: 3, price: { metadata: { kind: 'extra-seat' } } }, 'Small Team'),
      aReceiptLine({ amount: 3600, quantity: 9, price: { metadata: { kind: 'whatsapp-per-person' } } }, 'Small Team'),
    ];
    /* Changed 30 December 2026 (every email looks right): each line is what it was for and what it cost, side by side. */
    expect(lines).toEqual([['Small Team plan', '$90'], ['3 extra people', '$15'], ['WhatsApp, 9 people', '$36']]);
    const { email, sent } = anEmailService();
    await email.sendSubscriptionRenewal('grace@baridi.test', 'SMALL_TEAM', 14100, new Date('2026-11-01T00:00:00Z'), lines);
    expect(sent[0].subject).toBe('Receipt: $141 for Groundwork');
    expect(theLinesOf(sent[0]).join(' ')).toContain('Small Team plan $90 3 extra people $15 WhatsApp, 9 people $36 Total paid $141 Next payment 1 November');
  });
});

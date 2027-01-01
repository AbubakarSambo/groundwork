import { InTheOrderTheyCame } from '../../common/in-the-order-they-came';
import { AForwardFromATeamMemberService } from './a-forward-from-a-team-member.service';
import { DeliveryService } from '../email/delivery.service';

/*
 * D-354M (20-day run, day 02, retest 7, Kwabena by email). His one-word reply "4" started a check-in turn while the model was slow, and the
 * inbound route did not answer for over 300 seconds. The webhook is now answered at once and the mail handled behind it; each sender's mails
 * are still handled one at a time, in the order they came.
 */
const mail = (id: string, from: string, text: string) => ({ type: 'email.received', data: { email_id: id, from, to: ['assistant+acme@myground.work'], subject: 'Re: Onboarding targets', text, created_at: '2027-01-13T06:16:20Z' } });

describe('a slow mail never holds the inbound route', () => {
  it('the webhook answers before the mail is handled', async () => {
    let finish!: () => void;
    const handled = new Promise<void>((r) => { finish = r; });
    const events: any = { emitAsync: () => handled.then(() => []), emit: jest.fn() };
    const delivery = new DeliveryService({} as any, { get: () => undefined } as any, events);
    await expect(delivery.applyEvent(mail('em-4', 'kwabena@x.test', '4'))).resolves.toEqual({ ok: true });
    finish();
  });
  it('one sender’s mails are handled in the order they came', async () => {
    const order: string[] = [];
    const s: any = Object.create(AForwardFromATeamMemberService.prototype);
    s.logger = { warn: () => undefined };
    Object.defineProperty(s, 'theirMails', { value: new InTheOrderTheyCame() });
    s.handle = jest.fn(async (e: any) => { await new Promise((r) => setTimeout(r, e.data.text === 'first' ? 30 : 1)); order.push(e.data.text); });
    await Promise.all([s.onMail({ event: mail('a', 'kwabena@x.test', 'first') }), s.onMail({ event: mail('b', 'kwabena@x.test', 'second') })]);
    expect(order).toEqual(['first', 'second']);
  });
});

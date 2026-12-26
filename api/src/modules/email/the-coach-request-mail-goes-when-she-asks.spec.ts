import { EmailService } from './email.service';

/**
 * THE COACH REQUEST'S MAIL GOES WHEN SHE ASKS (D-12-R3-01, 20-day run, day 12). Lilian asked for a coach at half past one in the
 * morning and Ask told her "an email saying your request has arrived is on its way to you now". The mail was held for quiet hours
 * until seven, so the line was untrue. She is awake and waiting for it: it goes now, like a sign-in link she just asked for.
 */
describe('the mail Lilian is promised when she asks for a coach', () => {
  it('goes now, in quiet hours too, with the words she was promised', async () => {
    const svc = new EmailService({ get: () => undefined } as any, {} as any, {} as any);
    const sent: any[] = [];
    (svc as any).sendEmail = jest.fn(async (...a: any[]) => { sent.push(a); return 'id'; });
    await svc.sendCoachRequestReceived('l.chebet@mavuno-water.test', 'Lilian Chebet');
    expect(sent).toHaveLength(1);
    const [options, context, sender] = sent[0];
    expect(sender).toBe('sendCoachRequestReceived');
    expect(context).toEqual(expect.objectContaining({ answeringNow: true }));
    expect(options.subject).toBe('I have your request to speak to a coach');
    expect(options.html).toContain('Thanks for asking. Somebody reads these and will come back to you.');
  });
});

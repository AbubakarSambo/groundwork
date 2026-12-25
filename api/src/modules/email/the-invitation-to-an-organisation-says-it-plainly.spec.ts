import { EmailService } from './email.service';

/** User journeys F-26: "Kito Foods added you to their Groundwork workspace." */
describe('the invitation to join an organisation, as the person reads it', () => {
  it('says the organisation has added them to Groundwork, and nothing about a workspace', async () => {
    const s = Object.create(EmailService.prototype) as any;
    s.frontendUrl = 'https://app.test';
    s.layout = (x: string) => x;
    let sent: any;
    s.sendEmail = jest.fn(async (m: any) => { sent = m; });
    await s.sendUserInvite('amani@kito.test', 'Amani', 'tok', 'Kito Foods');
    const read = sent.html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
    expect(read).toContain('Kito Foods has added you to Groundwork.');
    expect(read).not.toMatch(/workspace/i);
  });

  /** B-196: plain words, and a true account of who reads what. Changed 7 December 2026 (Hafsah's rule of 4 November: one line on who sees what,
      where a person first agrees): the organisation's invitation keeps the one line about the organisation's admins. Who in a check-in reads
      what is said once, on that check-in's own invitation. */
  it('says in one plain line that admins can read the board and the team reports, and nothing else about who reads what', async () => {
    const s = Object.create(EmailService.prototype) as any;
    s.frontendUrl = 'https://app.test'; s.layout = (x: string) => x;
    let sent: any;
    s.sendEmail = jest.fn(async (m: any) => { sent = m; });
    await s.sendUserInvite('faith@msingi.test', 'Faith', 'tok', 'Msingi Foods');
    const read = sent.html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
    expect(read).toContain('Admins can read the board and the team reports.');
    expect(read).not.toMatch(/short lines from what you say|Nobody reads your conversation|stay private/);
    expect(read).not.toMatch(/structured|surfaces|alignment/i);
  });
});

import { EmailService } from './email.service';
import { theWordsOf } from './a-mail-as-it-is-read-for-specs';
import { whoAnInvitationIsFrom } from './who-an-invitation-is-from';

/** User journeys F-26: "Kito Foods added you to their Groundwork workspace." */
describe('the invitation to join an organisation, as the person reads it', () => {
  /* Changed 19 December 2026 (the 19 December demo run, F1.6, F5.D3): it said "Kito Foods has added you to Groundwork" and nothing about who
     asked, what comes next or how to answer. It is now the welcome, signed by whoever invited them, and says a reply reaches their assistant. */
  it('says who invited them, what happens next and how to answer, and nothing about a workspace', async () => {
    const s = Object.create(EmailService.prototype) as any;
    s.frontendUrl = 'https://app.test';
    s.layout = (x: string) => x;
    let sent: any;
    s.sendEmail = jest.fn(async (m: any) => { sent = m; });
    await s.sendUserInvite('amani@kito.test', 'Amani', 'tok', 'Kito Foods', { from: 'Wanjiru', replyTo: 'assistant+kito@myground.work' });
    const read = sent.html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
    expect(sent.subject).toBe('Wanjiru invited you to Kito Foods');
    expect(sent.replyTo).toBe('assistant+kito@myground.work');
    expect(read).toContain('Wanjiru invited you. I’m the team’s assistant. I’ll ask about your work when there’s something for you to answer, and you can write to me any time.');
    expect(read).toContain('Or just reply to this email. Photos and documents are fine.');
    expect(read).not.toMatch(/Groundwork/);
    expect(read).not.toMatch(/workspace/i);
  });

  /** B-196: plain words, and a true account of who reads what. Changed 7 December 2026 (Hafsah's rule of 4 November: one line on who sees what,
      where a person first agrees): the organisation's invitation keeps the one line about the organisation's admins. Who in a check-in reads
      what is said once, on that check-in's own invitation. */
  it('says nothing about who reads what', async () => {
    const s = Object.create(EmailService.prototype) as any;
    s.frontendUrl = 'https://app.test'; s.layout = (x: string) => x;
    let sent: any;
    s.sendEmail = jest.fn(async (m: any) => { sent = m; });
    await s.sendUserInvite('faith@msingi.test', 'Faith', 'tok', 'Msingi Foods');
    const read = sent.html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
    /* Changed 13 December 2026 (channels month, run 12, R12-11; Hafsah's standards of 2 November 2026: "no privacy notes in messages or screens"): the admins' line is gone. */
    expect(read).not.toContain('Admins can read');
    expect(read).not.toMatch(/short lines from what you say|Nobody reads your conversation|stay private/);
    expect(read).not.toMatch(/structured|surfaces|alignment/i);
  });

  /* The 20 December demo run, F5.D3: the email welcome never read what the person holds, so the stock keeper was told only "when there is
     something for you to answer", and the lead of two check-ins got no welcome, only one lead email per check-in (F5.D2). Both now read it from
     the record, by the reader the WhatsApp welcome uses, and the lead's one welcome names both check-ins. */
  function anOffice() {
    const users: Record<string, any> = { 'u-patience': { firstName: 'Patience' }, 'u-abubakar': { firstName: 'Abubakar' } };
    return {
      user: { findUnique: jest.fn(async ({ where }: any) => users[where.id] ?? null) },
      organization: { findUnique: jest.fn(async () => ({ slug: 'office' })) },
      ground: { findMany: jest.fn(async ({ where }: any) => (where.initiatorId === 'u-fatima' ? [{ label: 'Federal requests' }, { label: 'National Assembly' }] : [])) },
      organizationSuite: { findMany: jest.fn(async () => [{ suite: 'stock', answers: { keeper: 'u-comfort' } }]) },
    };
  }
  const aMailer = () => {
    const s = Object.create(EmailService.prototype) as any;
    s.frontendUrl = 'https://app.test'; s.layout = (x: string) => x;
    const sent: any[] = [];
    s.sendEmail = jest.fn(async (m: any) => { sent.push(m); });
    return { s, sent, read: () => sent.map((m) => theWordsOf(m)) };
  };

  it('the stock keeper\'s welcome email says she keeps the stock list and will be asked about it', async () => {
    const m = aMailer();
    await m.s.sendUserInvite('comfort@office.test', 'Comfort', 'tok', 'Halden', await whoAnInvitationIsFrom(anOffice(), 'org-1', 'u-patience', 'u-comfort'));
    expect(m.read()[0]).toContain('Patience invited you. I’m the team’s assistant. You keep the stock list. I’ll ask you about it when something needs you. Tell me any time something changes.');
    expect(m.read()[0]).toContain('Or just reply to this email. Photos and documents are fine.');
  });

  it('somebody handed two check-ins gets one welcome email naming both, with the way in on the web', async () => {
    const m = aMailer();
    await m.s.sendTheWelcome('fatima@office.test', 'Fatima', 'Halden', await whoAnInvitationIsFrom(anOffice(), 'org-1', 'u-abubakar', 'u-fatima'), { url: 'https://app.test/', choosesAPassword: false });
    expect(m.sent).toHaveLength(1);
    expect(m.sent[0].subject).toBe('Abubakar invited you to Halden');
    expect(m.read()[0]).toBe('Welcome to Halden, Fatima Abubakar invited you. I’m the team’s assistant. You run Federal requests and National Assembly. I’ll tell you what people say, and when something needs you. Already have letters, applications or lists for them? Send them to me and I’ll keep them with the right one. You can see your work on the web too. Open Groundwork (https://app.test/) Or just reply to this email. Photos and documents are fine. Not expecting this? Ignore this email.');
    expect(m.read()[0]).not.toMatch(/Nobody in it is invited until you confirm/);
  });
});

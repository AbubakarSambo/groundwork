import { EmailService } from './email.service';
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
    expect(sent.subject).toBe('Wanjiru has invited you to Kito Foods');
    expect(sent.replyTo).toBe('assistant+kito@myground.work');
    expect(read).toContain('Wanjiru has invited you to Kito Foods. I will ask you about your work here when there is something for you to answer, and you can write to me about it at any time.');
    expect(read).toContain('You can answer by replying to this email, and you can attach a photo or a document, or forward an email or a letter to me.');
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
    return { s, sent, read: () => sent.map((m) => m.html.replace(/<[^>]+>/g, ' ').replace(/&quot;/g, '"').replace(/\s+/g, ' ').trim()) };
  };

  it('the stock keeper\'s welcome email says she keeps the stock list and will be asked about it', async () => {
    const m = aMailer();
    await m.s.sendUserInvite('comfort@office.test', 'Comfort', 'tok', 'Halden', await whoAnInvitationIsFrom(anOffice(), 'org-1', 'u-patience', 'u-comfort'));
    expect(m.read()[0]).toContain('Patience has invited you to Halden. You keep the stock list, so I will ask you about it when something needs you, and you can tell me what changes at any time.');
    expect(m.read()[0]).toContain('You can answer by replying to this email, and you can attach a photo or a document, or forward an email or a letter to me.');
  });

  it('somebody handed two check-ins gets one welcome email naming both, with the way in on the web', async () => {
    const m = aMailer();
    await m.s.sendTheWelcome('fatima@office.test', 'Fatima', 'Halden', await whoAnInvitationIsFrom(anOffice(), 'org-1', 'u-abubakar', 'u-fatima'), { url: 'https://app.test/', choosesAPassword: false });
    expect(m.sent).toHaveLength(1);
    expect(m.sent[0].subject).toBe('Abubakar has invited you to Halden');
    expect(m.read()[0]).toBe('Hi Fatima, Abubakar has invited you to Halden. You run the "Federal requests" and "National Assembly" check-ins, so I will tell you what the people in them send, and ask you when something needs you. If you already have papers for them, such as letters, applications or lists, send them to me and I will keep each one with its check-in. You can answer by replying to this email, and you can attach a photo or a document, or forward an email or a letter to me. You can see your work on the web as well. Open Groundwork If you were not expecting this, you can ignore this email.');
    expect(m.read()[0]).not.toMatch(/Nobody in it is invited until you confirm/);
  });
});

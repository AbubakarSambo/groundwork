import { GroundsService } from './grounds.service';
import { EmailService } from '../email/email.service';

/**
 * 20-DAY RUN, DAY 02, RETEST 3 (D-253M). Halima set up D2T Kano trucks and payments for Bashir to run, and nothing told her when he confirmed
 * it. Now confirmLead, once the invitations that waited have gone, writes her a mail of its own (sendTheLeadConfirmedIt), which the one-a-day rule keeps on the page since 27 December 2026: it asks nothing of her.
 * What Halima reads is rendered here.
 */
function whatHalimaReads(invited: any[], setUpBy: string | null = 'u-halima') {
  const sent: { to: string; subject: string; html: string }[] = [];
  const mailer: any = Object.create(EmailService.prototype);
  mailer.sendEmail = jest.fn(async (m: any) => { sent.push(m); return undefined; });
  mailer.frontendUrl = 'http://localhost:5220';
  const self: any = {
    prisma: {
      user: { findUnique: jest.fn(async ({ where }: any) => (where.id === 'u-halima' ? { email: 'halima.danjuma@sahel-commodities.test', firstName: 'Halima' } : { firstName: 'Bashir', lastName: 'Lawal' })) },
      groundParticipant: { findMany: jest.fn(async () => invited) },
    },
    email: mailer,
    config: { get: () => 'http://localhost:5220' },
  };
  return (GroundsService.prototype as any).tellWhoSetItUpTheLeadConfirmed.call(self, { id: 'g-trucks', label: 'D2T Kano trucks and payments', initiatorId: 'u-bashir', createdByUserId: setUpBy }).then(() => sent);
}

describe('whoever set a check-in up hears when its lead confirms it', () => {
  it('Halima reads that Bashir confirmed it and Funke and Tolu are invited now', async () => {
    const sent = await whatHalimaReads([{ user: { firstName: 'Funke' } }, { nameGiven: 'Tolulope Bankole', user: null }]);
    const body = sent[0].html.replace(/<\/?(strong|a)[^>]*>/g, '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
    console.log(`HALIMA READS\nSubject: ${sent[0].subject}\n${body}`);
    expect(sent).toHaveLength(1);
    expect(sent[0].to).toBe('halima.danjuma@sahel-commodities.test');
    expect(sent[0].subject).toBe('Bashir confirmed D2T Kano trucks and payments');
    expect(body).toContain('Bashir confirmed D2T Kano trucks and payments');
    expect(body).toContain('Funke and Tolulope have been invited.');
    expect(body).not.toMatch(/approved/i);
  });

  it('a lead who set up their own check-in is not told about themself', async () => {
    expect(await whatHalimaReads([], 'u-bashir')).toHaveLength(0);
  });
});

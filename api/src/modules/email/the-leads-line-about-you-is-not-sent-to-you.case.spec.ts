import { EmailService } from './email.service';
import { theLinesOf } from './a-mail-as-it-is-read-for-specs';
import { unlessItIsAboutTheReader, whatSomeoneWhoDoesNotRunItReads } from '../grounds/what-someone-who-does-not-run-it-reads';

/**
 * FATUMA IS NOT TOLD ABOUT "FATUMA BELLO" (Msingi round 9, R9-8, mail 6 and 44). The telling written for her was missing, so the lead's own
 * line stood in. These read the mails as they are sent, as Fatuma and as Baraka.
 */
const THE_LINE = "Fatuma Bello sends the depots' weekly spend and her sheet every Friday.";
const FATUMA = { firstName: 'Fatuma', lastName: 'Bello' };
const BARAKA = { firstName: 'Baraka', lastName: 'Mutua' };

function theMailbox(prisma?: any) {
  const svc = Object.create(EmailService.prototype) as any;
  const sent: { to: string; subject: string; html: string }[] = [];
  svc.prisma = prisma ?? {
    user: { findFirst: async (q: any) => (({ 'fatuma@msingi.test': FATUMA, 'baraka@msingi.test': BARAKA }) as any)[q.where.email.equals] ?? null },
  };
  svc.buildInviteUrl = (t: string) => `https://myground.work/invite?token=${t}`;
  svc.layout = (h: string) => h;
  svc.theWhatsAppLine = async () => null;
  svc.isAnAnchorCheckIn = async () => false;
  svc.sendEmail = async (m: any) => { sent.push(m); return undefined; };
  svc.sendParticipantInvite = async (to: string, _lead: string, label: string) => { sent.push({ to, subject: 'ordinary', html: label }); return {}; };
  return { svc, sent };
}
const THE_CHECK_IN = { scenario: 'TEAM_UPDATES', brief: THE_LINE, label: "Depots' spend" };

describe('the lead’s line about a person is not sent to that person', () => {
  it('her invitation is the ordinary one, which names the check-in and not her', async () => {
    const { svc, sent } = theMailbox();
    await svc.sendTheInviteThisGroundSends(THE_CHECK_IN, 'fatuma@msingi.test', 'Baraka', 't');
    expect(sent).toEqual([{ to: 'fatuma@msingi.test', subject: 'ordinary', html: "Depots' spend" }]);
  });

  it('and so is it where only the name the lead gave is held', async () => {
    const { svc, sent } = theMailbox({ user: { findFirst: async () => null }, groundParticipant: { findFirst: async () => ({ nameGiven: 'Fatuma Bello' }) } });
    await svc.sendTheInviteThisGroundSends(THE_CHECK_IN, 'fatuma@msingi.test', 'Baraka', 't');
    expect(sent[0].subject).toBe('ordinary');
  });

  it('the telling written for her is what she is sent where there is one', async () => {
    const { svc, sent } = theMailbox();
    await svc.sendTheInviteThisGroundSends({ ...THE_CHECK_IN, toldToParticipants: "You send the depots' weekly spend and your sheet every Friday." }, 'fatuma@msingi.test', 'Baraka', 't');
    expect(sent[0].html).toContain('You send the depots');
    expect(sent[0].html).not.toContain('Fatuma');
  });

  it('her report mail leaves the line out, with no empty box in its place', async () => {
    const { svc, sent } = theMailbox();
    await svc.sendTeamUpdateAllIn('fatuma@msingi.test', THE_LINE, 1, 'https://x/r', undefined, false);
    expect(sent[0].html).not.toContain('Fatuma');
    expect(sent[0].html).not.toContain('border-left');
    /* Changed 30 December 2026 (every email looks right): the lead's line has a block of its own, so no block is what "no empty box" is now. */
    expect(theLinesOf(sent[0])).toEqual(['The report is ready', 'Your answers are in it.', 'Read the report (https://x/r)']);
  });

  it('Baraka still reads it, and a report from one person does not say where people line up', async () => {
    const { svc, sent } = theMailbox();
    await svc.sendTeamUpdateAllIn('baraka@msingi.test', THE_LINE, ['Fatuma Bello'], 'https://x/r', undefined, true);
    expect(sent[0].html).toContain('Fatuma Bello sends the depots');
    expect(sent[0].html).toContain('The report shows what they said, and what nobody is looking after.');
    expect(sent[0].html).not.toMatch(/line up|where they agree/);
  });
});

describe('which lines are about the reader', () => {
  it('a question to the team, and a line about somebody else, are served as they are', () => {
    expect(unlessItIsAboutTheReader('How is sales going?', FATUMA)).toBe('How is sales going?');
    expect(unlessItIsAboutTheReader('Kito Dube sends the log.', FATUMA)).toBe('Kito Dube sends the log.');
    expect(unlessItIsAboutTheReader('Fatuma Said sends the log.', FATUMA)).toBe('Fatuma Said sends the log.');
  });
  it('a possessive is "your", and a line that names the reader is left out', () => {
    expect(unlessItIsAboutTheReader("This is for Fatuma's weekly sheet.", FATUMA)).toBe('This is for your weekly sheet.');
    expect(unlessItIsAboutTheReader(THE_LINE, FATUMA)).toBeNull();
    expect(unlessItIsAboutTheReader('Every Friday Fatuma sends the sheet.', FATUMA)).toBeNull();
  });
  it('and the check-in page and list follow the same rule, only where no telling was written', () => {
    expect(whatSomeoneWhoDoesNotRunItReads(THE_CHECK_IN, FATUMA)).toBeNull();
    expect(whatSomeoneWhoDoesNotRunItReads(THE_CHECK_IN, BARAKA)).toBe(THE_LINE);
    expect(whatSomeoneWhoDoesNotRunItReads({ ...THE_CHECK_IN, toldToParticipants: 'You send the sheet.' }, FATUMA)).toBe('You send the sheet.');
  });
});

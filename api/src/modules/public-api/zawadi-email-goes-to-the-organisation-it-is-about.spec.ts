import { AForwardFromATeamMemberService } from './a-forward-from-a-team-member.service';
import { anotherOrganisationNamed } from './a-whatsapp-message-is-routed';
import { whatAForwardIs } from '../email/a-forward-from-a-team-member';
import { theOrganisationsThatKnowThisAddress } from '../people/who-this-is';
import { theAssistantItself } from '../email/the-assistants-address';
import { matches } from './a-world-for-mail-to-the-assistant';

/**
 * R6-26 (channels month, run 6). Zawadi Achieng works for Kijani Grants Trust and Tumaini Water Services. On WhatsApp a message about Tumaini
 * goes to Tumaini. By email, mail written to Groundwork itself went to the organisation her one sign-in belonged to, Kijani, so her Tumaini
 * finance update reached Wairimu. Her real emails, from events.jsonl (m-zawadi-1, m-zawadi-4, m-zawadi-7, m-zawadi-8).
 */
const ZAWADI = 'zawadi.achieng@example.com';
const KIJANI = { id: 'org-kijani', name: 'Kijani Grants Trust', slug: 'ce-kijani' };
const TUMAINI = { id: 'org-tumaini', name: 'Tumaini Water Services', slug: 'ce-tumaini' };
const M1 = { subject: 'Friday spending report', text: 'Hi,\n\nKijani spend this week is KES 187,950. Breakdown attached. The courier invoice from last week is still with Mr Sankale.\n\nZawadi' };
const M4 = { subject: 'Garage payment', text: 'Paid Mwembe Motors 84,000 this morning. Receipt attached.\n\nZawadi' };
const M7 = { subject: 'Friday spending report', text: 'Sorry, late. This week KES 96,300. Nothing unusual.\n\nZawadi' };
const M8 = { subject: 'Monday check-in', text: 'Hi,\n\nLast week: garage paid, January salaries done, December audit file sent to the auditors. This week: January bank reconciliation. Nothing needs Amani.\n\nZawadi' };

const tables: Record<string, any[]> = {
  organization: [KIJANI, TUMAINI],
  person: [
    { id: 'p-k', organizationId: KIJANI.id, email: ZAWADI, active: true, givenName: 'Zawadi', displayName: 'Zawadi Achieng', linkedUserId: 'u-zawadi' },
    { id: 'p-t', organizationId: TUMAINI.id, email: ZAWADI, active: true, givenName: 'Zawadi', displayName: 'Zawadi Achieng', linkedUserId: null },
  ],
  user: [{ id: 'u-zawadi', organizationId: KIJANI.id, email: ZAWADI, firstName: 'Zawadi', lastName: 'Achieng', deletedAt: null, isEmailVerified: true }],
  groundParticipant: [],
};
const table = (name: string) => ({
  findMany: async (a: any) => tables[name].filter((r) => matches(r, a?.where)),
  findFirst: async (a: any) => tables[name].find((r) => matches(r, a?.where)) ?? null,
  findUnique: async (a: any) => tables[name].find((r) => matches(r, a?.where)) ?? null,
});
const prisma: any = Object.fromEntries(Object.keys(tables).map((n) => [n, table(n)]));

function theService() {
  const sent: { to: string; subject: string; text: string; replyTo: string }[] = [];
  const email: any = { sendTheAssistantsReply: async (to: string, subject: string, text: string, replyTo: string) => { sent.push({ to, subject, text, replyTo }); return 'sent'; } };
  const service = new AForwardFromATeamMemberService(prisma, email, {} as any, {} as any, {} as any, { body: async () => null } as any, {} as any);
  return { service, sent };
}
const mail = (to: string, m: { subject: string; text: string }) => ({ data: { from: `Zawadi Achieng <${ZAWADI}>`, to: [to], subject: m.subject, text: m.text, created_at: '2027-02-01T09:10:00Z' } });
const aForward = (m: { subject: string; text: string }) => whatAForwardIs(mail(theAssistantItself(), m))!;

describe('Zawadi, in two organisations, by email (R6-26)', () => {
  it('both organisations know her address, listed by name as WhatsApp lists them', async () => {
    expect((await theOrganisationsThatKnowThisAddress(prisma, ZAWADI)).map((o) => o.name)).toEqual(['Kijani Grants Trust', 'Tumaini Water Services']);
  });

  it('mail to one organisation\'s own assistant goes there, whatever it says', () => {
    expect(whatAForwardIs(mail('assistant+ce-tumaini@myground.work', M8))?.organisationSlug).toBe('ce-tumaini');
    expect(whatAForwardIs(mail('assistant+ce-tumaini@myground.work', M4))?.organisationSlug).toBe('ce-tumaini');
    expect(whatAForwardIs(mail('assistant+ce-kijani@myground.work', M7))?.organisationSlug).toBe('ce-kijani');
  });

  it('mail to Groundwork itself that names Kijani goes to Kijani, read as WhatsApp reads it, and nothing is asked', async () => {
    const { service, sent } = theService();
    expect(await service.theOrganisationTheyMean(aForward(M1), [KIJANI, TUMAINI])).toBe(KIJANI);
    expect(anotherOrganisationNamed(M1.text, [KIJANI, TUMAINI], null)).toBe(KIJANI);
    expect(sent).toEqual([]);
  });

  it('her Tumaini update, which names neither, is not guessed into Kijani: she is asked which, in WhatsApp\'s words, with what she sent', async () => {
    const { service, sent } = theService();
    expect(await service.handle(mail(theAssistantItself(), M8))).toBe('asked which');
    expect(sent).toHaveLength(1);
    expect(sent[0].to).toBe(ZAWADI);
    expect(sent[0].subject).toBe('Re: Monday check-in');
    expect(sent[0].replyTo).toBe(theAssistantItself());
    expect(sent[0].text).toBe([
      'Hello Zawadi,',
      '',
      'You are in two organisations on Groundwork. Which one is this message for? Reply with its name or its number.',
      '1. Kijani Grants Trust.',
      '2. Tumaini Water Services.',
      '',
      'This is what you sent. It will go there as soon as you tell me.',
      '',
      'Hi,\n\nLast week: garage paid, January salaries done, December audit file sent to the auditors. This week: January bank reconciliation. Nothing needs Amani.\n\nZawadi',
    ].join('\n'));
    expect(sent[0].text).not.toMatch(/Wairimu/);
  });

  it('her reply "Tumaini" takes what she sent to Tumaini, and a reply "2" does the same', async () => {
    const { service, sent } = theService();
    await service.handle(mail(theAssistantItself(), M8));
    const quoted = sent[0].text.split('\n').map((l) => `> ${l}`).join('\n');
    for (const answer of ['Tumaini.', '2']) {
      const reply = aForward({ subject: 'Re: Monday check-in', text: `${answer}\n\nOn Mon, 1 Feb 2027 at 12:11, Groundwork wrote:\n${quoted}` });
      expect(await service.theOrganisationTheyMean(reply, [KIJANI, TUMAINI])).toBe(TUMAINI);
      expect(reply.body).toBe(M8.text);
    }
    expect(sent).toHaveLength(1);
  });

  it('a file she sent with an unclear email is asked for again, since a reply does not carry it', async () => {
    const { service, sent } = theService();
    const f = { ...aForward(M4), attachments: [{ id: 'a1', fileName: 'receipt.jpg', mimeType: 'image/jpeg', size: 1, contentBase64: null }] };
    expect(await service.theOrganisationTheyMean(f, [KIJANI, TUMAINI])).toBeNull();
    expect(sent[0].text).toContain('Please attach your files again to your reply, because a reply does not carry them.');
  });

  it('on WhatsApp the reading is unchanged: a message naming the other organisation moves there, one naming the chosen one stays', () => {
    expect(anotherOrganisationNamed('Kijani spend this week is KES 212,400', [KIJANI, TUMAINI], TUMAINI.id)).toBe(KIJANI);
    expect(anotherOrganisationNamed('Tumaini and Kijani both paid', [KIJANI, TUMAINI], TUMAINI.id)).toBeNull();
  });
});

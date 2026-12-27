import { inTheOrganisationsDay, theDayZone, forgetTheOrganisationsZone } from '../../common/the-organisations-own-day';
import { aDocumentsName, theDayItCame } from './a-documents-name';
import { theMessageAsAFile } from '../email/a-forward-from-a-team-member';
import { theAssistantsAddress } from '../email/the-assistants-address';
import { theRoleMapSaid } from '../assistant/the-role-map-by-asking';
import { AForwardFromATeamMemberService } from '../public-api/a-forward-from-a-team-member.service';
import { WhatsAppForAnOrganisationService } from '../public-api/whatsapp-for-an-organisation.service';

/*
 * ONE DAY FOR A DOCUMENT OR A MESSAGE, ON EVERY ROAD (20-day run, retest 6, D-12-R6-02). Mercy emailed the bank's account-opening letter at
 * 21:00 UTC on Friday 15 January, which is midnight on Saturday 16 January in Nairobi. The email that answered her called it "your letter from
 * Cooperative Bank confirming account opening, 15 January", while Ask and WhatsApp said she sent it on Saturday 16 January. A document's day
 * was counted in UTC, and a mail or a WhatsApp message, which has no sign-in, was handled outside the organisation's own day.
 */
const MIDNIGHT_IN_NAIROBI = new Date('2027-01-15T21:00:00Z');
/* Changed 23 December 2026 (one-source plan, step 1): a name is said exactly as the reading wrote it, its case never guessed, so these
   fixtures give it as a reading writes a thing said with "the". What they check, the date said once, is unchanged. */
const LETTER = { called: 'letter from Cooperative Bank confirming account opening', sentBy: { participantId: 'p-mercy', name: 'Mercy Jeptoo' }, sentOn: MIDNIGHT_IN_NAIROBI };

describe('a day said is the organisation\'s own, on every road', () => {
  afterEach(() => forgetTheOrganisationsZone('org-chemka'));

  it('Mercy reads her letter dated 16 January, the day Ask and WhatsApp give, and Lilian reads the same day', () => {
    inTheOrganisationsDay('Africa/Nairobi', () => {
      expect(aDocumentsName(LETTER, { participantId: 'p-mercy' })).toBe('your letter from Cooperative Bank confirming account opening, 16 January');
      expect(aDocumentsName(LETTER, { participantId: 'p-lilian' })).toBe("Mercy's letter from Cooperative Bank confirming account opening, 16 January");
      expect(theDayItCame(MIDNIGHT_IN_NAIROBI)).toBe('16 January');
    });
  });

  it('a forwarded mail is filed under the day it came where the team is, in words', () => {
    const m = inTheOrganisationsDay('Africa/Nairobi', () => theMessageAsAFile({ fromAddress: 'mercy@chemka.test', fromName: 'Mercy Jeptoo', subject: 'Fwd: bank letter', body: 'From the bank.', receivedAt: MIDNIGHT_IN_NAIROBI }));
    expect(m.fileName).toBe('Email forwarded on 16 January 2027.txt');
    expect(m.text).toContain('Date: 16 January 2027');
  });

  it('the role map says the day somebody answered the role interview in the organisation\'s day', () => {
    const map = { roles: [{ name: 'Treasurer', owns: null, heldBy: ['Mercy Jeptoo'], told: [{ by: 'Mercy Jeptoo', owns: 'the bank account', decides: null, dependsOn: null, dependedOnBy: null, on: MIDNIGHT_IN_NAIROBI }] }], nobody: [] };
    expect(inTheOrganisationsDay('Africa/Nairobi', () => theRoleMapSaid(map))).toContain('Mercy Jeptoo answered the role interview on 16 January 2027, and said they own "the bank account".');
  });

  it('an email to the assistant is handled in the organisation\'s own day', async () => {
    const svc: any = Object.create(AForwardFromATeamMemberService.prototype);
    svc.prisma = { organization: { findUnique: jest.fn(async () => ({ id: 'org-chemka', name: 'Chemka Water', slug: 'chemka', timeZone: 'Africa/Nairobi' })) } };
    let seen: string | null = null;
    svc.fromSomebodyIn = jest.fn(async () => { seen = `${theDayZone()} ${theDayItCame(MIDNIGHT_IN_NAIROBI)}`; return 'kept'; });
    await svc.handle({ type: 'email.received', data: { email_id: 'em-letter', from: 'Mercy Jeptoo <mercy@chemka.test>', to: [theAssistantsAddress({ slug: 'chemka' })], subject: 'Re: Chemka check-in', text: 'Here is the letter.', created_at: MIDNIGHT_IN_NAIROBI.toISOString() } });
    expect(seen).toBe('Africa/Nairobi 16 January');
  });

  it('a WhatsApp message is handled in the organisation\'s own day', async () => {
    const svc: any = Object.create(WhatsAppForAnOrganisationService.prototype);
    svc.prisma = { organization: { findUnique: jest.fn(async () => ({ timeZone: 'Africa/Nairobi' })) } };
    let seen: string | null = null;
    svc.routeIt = jest.fn(async () => { seen = `${theDayZone()} ${theDayItCame(MIDNIGHT_IN_NAIROBI)}`; });
    await svc.route('org-chemka', '254700000001', { kind: 'text', text: 'Is the account open?' }, { who: 'they do', say: async () => undefined, list: async () => undefined, fetchMedia: async () => null });
    expect(seen).toBe('Africa/Nairobi 16 January');
  });
});

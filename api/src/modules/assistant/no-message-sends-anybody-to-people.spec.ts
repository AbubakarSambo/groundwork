import { theWordsOf } from '../email/a-mail-as-it-is-read-for-specs';
import { whatTheLeadIsToldAboutMailFromOutside } from '../email/a-forward-from-a-team-member';
import { THIS_IS_FOR_YOUR_OWN_NUMBER } from '../whatsapp/a-connection-that-works';
import { GUESTS_CANNOT_JOIN } from '../users/the-role-an-invitation-gives';
import { A_NUMBER_IS_THEIRS } from '../grounds/the-lead-adds-a-whatsapp-number';
import { theyWaitForAYesLines } from '../engagement/the-direct-morning';

/**
 * NO MESSAGE SENDS ANYBODY TO PEOPLE FOR WHAT THE CHAT DOES (channels month, run 10; docs/chat-is-king.md). The People page stays for whoever
 * uses it, but each of these lines named it as the way: adding somebody who wrote in, a team member's WhatsApp number, letting guests join,
 * changing a number, and letting somebody in once their week ran out. Each now says the chat route, which Ask already does (add people, change
 * a number, who can join, let somebody in).
 */
describe('the lines that named People say the chat route', () => {
  it('each one, as its reader reads it', async () => {
    const lead = theWordsOf(whatTheLeadIsToldAboutMailFromOutside({ writtenBy: 'Faith at Tumaini', address: 'faith@tumaini.test', means: null, files: [], checkIn: null, words: 'Hello.', onTheRoster: false }));
    /* Who waits at the door, as the one reader at the door reads it (who-an-admin-did-not-let-in.ts). Changed 21 December (fix plan 16, V4):
       the morning read the request alone, and now reads that reader, so this stand-in serves its tables. */
    const prisma = theDoor([]);
    const morning = await theyWaitForAYesLines(prisma, { id: 'g1', organizationId: 'org-t' }, 'u-amani', new Date('2027-01-16T08:00:00Z'));
    const said = [lead, THIS_IS_FOR_YOUR_OWN_NUMBER, GUESTS_CANNOT_JOIN, A_NUMBER_IS_THEIRS('Faith'), ...morning.map((m) => m.text)];
    console.log(said.join('\n---\n'));
    for (const s of said) expect(s).not.toMatch(/on People|under Who can join/);
    expect(lead).toContain('Do they work with you? Tell me, and I’ll add them and ask them for their updates.');
    expect(THIS_IS_FOR_YOUR_OWN_NUMBER).toContain('send me their name and number in Ask, and I will add them.');
    expect(GUESTS_CANNOT_JOIN).toBe('Guests cannot join this organisation. An admin can turn this on by asking for it in chat, for example "Let guests join".');
    expect(A_NUMBER_IS_THEIRS('Faith')).toBe('Faith already has a WhatsApp number. Only they or an administrator can change it, by sending the new number in chat.');
    expect(morning.map((m) => m.text)).toEqual(["Faith Mwende's check-ins are paused, because nobody let them in within a week. Tell me to let them in, and their check-ins start again."]);
  });

  it('says nothing about waiting once the person has checked in (D-12-R16-01, Grace Chelimo on S3-12)', async () => {
    const card = await theyWaitForAYesLines(theDoor([{ participantId: 'p-faith', isSetup: false, turns: [{ id: 't1' }] }]), { id: 'g1', organizationId: 'org-t' }, 'u-amani', new Date('2027-01-05T08:00:00Z'));
    expect(card).toEqual([]);
    const before = await theyWaitForAYesLines(theDoor([]), { id: 'g1', organizationId: 'org-t' }, 'u-amani', new Date('2027-01-05T08:00:00Z'));
    console.log(before.map((m) => m.text).join('\n'));
    expect(before.map((m) => m.text)).toEqual(['Faith Mwende is waiting for you to let them in. They can check in until Friday 8 January, and after that their check-ins pause.']);
  });
});

function theDoor(answered: any[]) {
  return {
    groundParticipant: { findMany: async () => [{ id: 'p-faith', userId: 'u-faith', email: 'faith@tumaini.test', nameGiven: null, user: { firstName: 'Faith', lastName: 'Mwende', email: 'faith@tumaini.test' } }] },
    organizationMembership: { findMany: async () => [{ userId: 'u-faith', user: { email: 'faith@tumaini.test' } }], findUnique: async () => ({ role: 'ADMIN' }) },
    membershipRequest: { findMany: async () => [{ userId: 'u-faith', status: 'PENDING', decidedByUserId: null, decidedAt: null, createdAt: new Date('2027-01-01T08:00:00Z') }] },
    checkIn: { findMany: async () => answered },
    user: { findUnique: async () => ({ role: 'ADMIN', organizationId: 'org-t' }) },
  };
}

import { aWorldForMail } from './a-world-for-mail-to-the-assistant';

/**
 * AN INVITED ADDRESS OPENS ITS CHECK-IN BY EMAIL, AS AN INVITED NUMBER DOES ON WHATSAPP (Msingi round 2, M3 and M13; round 3, group 3).
 *
 * Fatuma was added to the stock check-in with her address and her WhatsApp number, so she had a sign-in and a roster row from that day. She
 * answered by email and never opened the invitation. The mail door accepted an invitation only for somebody with no sign-in at all, so hers
 * was never accepted: her check-in never opened, all five of her emails were answered "You have no check-in open right now", Baraka read
 * "never opened", and Ask said "Fatuma has not answered". Read as Fatuma reads her replies.
 */
const MSINGI = { id: 'org-msingi', name: 'Msingi Foods', slug: 'msingi' };

function msingi() {
  return aWorldForMail({
    org: MSINGI,
    people: [{ id: 'p-fatuma', organizationId: MSINGI.id, externalId: 'participant:gp-fatuma', email: 'fatuma@msingi.test', phone: '+254700000201', givenName: 'Fatuma', familyName: 'Odhiambo', displayName: 'Fatuma Odhiambo', active: true, linkedUserId: 'u-fatuma' }],
    users: [
      { id: 'u-baraka', organizationId: MSINGI.id, email: 'baraka@msingi.test', firstName: 'Baraka', role: 'ADMIN', deletedAt: null, isEmailVerified: true },
      { id: 'u-fatuma', organizationId: MSINGI.id, email: 'fatuma@msingi.test', firstName: 'Fatuma', deletedAt: null, isEmailVerified: false },
    ],
    checkIns: [
      { id: 'g-stock', label: 'Stock and suppliers', lead: 'u-baraka', on: [{ participantId: 'gp-fatuma', email: 'fatuma@msingi.test', inviteToken: 'tok-fatuma' }] },
    ],
  });
}

describe('Fatuma, invited by her address, who answers by email', () => {
  it('her first email accepts the invitation, opens her check-in, and goes into it as her answer', async () => {
    const w = msingi();
    expect(await w.mail('Fatuma Odhiambo <fatuma@msingi.test>', { subject: 'Stock count', text: 'Eldoret stock count done. Two pallets of maize flour short.' })).toBe('kept');
    expect(w.accepted).toEqual(['Stock and suppliers']);
    expect(w.participants[0]).toMatchObject({ userId: 'u-fatuma', acceptedAt: expect.any(Date) });
    expect(w.answers).toEqual([{ checkInId: 'ci-g-stock-gp-fatuma', userId: 'u-fatuma', words: 'Eldoret stock count done. Two pallets of maize flour short.' }]);
    const reply = w.sent.find((x) => x.to === 'fatuma@msingi.test')!;
    console.log(`WHAT FATUMA READS\n${reply.text}`);
    expect(reply.text).toBe('Hello Fatuma,\n\nThank you for this. What happens next?\n\nYou can just reply to this email.');
    expect(reply.text).not.toMatch(/no check-in open/);
  });

  it('her next email goes straight in, and nothing is accepted twice', async () => {
    const w = msingi();
    await w.mail('fatuma@msingi.test', { text: 'Eldoret stock count done.' });
    expect(await w.mail('fatuma@msingi.test', { text: 'The two pallets were found in bay 4.' })).toBe('kept');
    expect(w.accepted).toEqual(['Stock and suppliers']);
    expect(w.answers.map((a) => a.words)).toEqual(['Eldoret stock count done.', 'The two pallets were found in bay 4.']);
  });

  it('a file she sends first is kept in her check-in too, not refused', async () => {
    const w = msingi();
    expect(await w.mail('fatuma@msingi.test', { subject: 'Fwd: Stock sheet', text: 'Here is the sheet.', attachments: [{ id: 'a1', filename: 'eldoret-stock.csv', content_type: 'text/csv', content: Buffer.from('item,qty\nmaize flour,38').toString('base64') }] })).toBe('kept');
    expect(w.uploads.map((u) => ({ groundId: u.groundId, userId: u.userId, name: u.name, shared: u.shared }))).toEqual([
      { groundId: 'g-stock', userId: 'u-fatuma', name: 'Email forwarded on 2026-11-09.txt', shared: true },
      { groundId: 'g-stock', userId: 'u-fatuma', name: 'eldoret-stock.csv', shared: true },
    ]);
    expect(w.sent.find((x) => x.to === 'fatuma@msingi.test')!.text).toContain('Thank you. I have read what you sent and added it to your check-in "Stock and suppliers". That includes eldoret-stock.csv.');
  });
});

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
    /* Changed for the 21 December demo run (F5.E2): one email is one thing on record, so the forward's words go with the sheet. */
    expect(w.uploads.map((u) => ({ groundId: u.groundId, userId: u.userId, name: u.name, shared: u.shared }))).toEqual([
      { groundId: 'g-stock', userId: 'u-fatuma', name: 'eldoret-stock.csv', shared: true },
    ]);
    expect(w.uploads[0].note).toContain('Here is the sheet.');
    expect(w.sent.find((x) => x.to === 'fatuma@msingi.test')!.text).toContain('Thank you. I have read what you sent and added it to your check-in "Stock and suppliers". That includes eldoret-stock.csv.');
  });
});

/*
 * A REPLY THAT ONLY SAYS SHE IS READY OPENS HER CHECK-IN WITH ITS FIRST QUESTION (20-day run, retest 1 and 2, D-01-R1-01). Rehema, a guest,
 * replied "Hello. Happy to answer." to her invitation. It was put in after an inserted "What would you like to add?" as her answer. The one
 * reading says it is a greeting, so the check-in opens as in the app and she reads its first question.
 */
describe('Rehema replies to her invitation that she is happy to answer', () => {
  function rehema(kind: string) {
    const w = aWorldForMail({
      org: MSINGI,
      people: [{ id: 'p-rehema', organizationId: MSINGI.id, externalId: 'participant:gp-rehema', email: 'rehema@msingi.test', givenName: 'Rehema', familyName: 'Juma', displayName: 'Rehema Juma', active: true, linkedUserId: 'u-rehema' }],
      users: [
        { id: 'u-baraka', organizationId: MSINGI.id, email: 'baraka@msingi.test', firstName: 'Baraka', role: 'ADMIN', deletedAt: null, isEmailVerified: true },
        { id: 'u-rehema', organizationId: MSINGI.id, email: 'rehema@msingi.test', firstName: 'Rehema', deletedAt: null, isEmailVerified: false },
      ],
      checkIns: [{ id: 'g-prices', label: 'Supplier prices', lead: 'u-baraka', on: [{ participantId: 'gp-rehema', email: 'rehema@msingi.test', inviteToken: 'tok-rehema' }] }],
      sessions: [{ id: 's-rehema-1', participantId: 'gp-rehema', sessionNumber: 1, status: 'NOT_STARTED' }],
    });
    w.whatsapp.whatAMessageIs = async (_o: string, _p: string, _u: string, _w: string, open: any[]) => ({ is: 'answer', checkInId: open[0]?.id ?? null, stops: false, means: { kind } });
    const opens: any[] = [];
    const open = (w.service as any).conversation.open;
    (w.service as any).conversation.open = async (id: string, userId: string, written?: string) => { opens.push({ id, written }); const r = await open(id, userId, written); return { ...r, reply: 'What are this week\'s prices from your three suppliers?' }; };
    return { w, opens };
  }

  it('her check-in opens with its first question, and her hello is not taken as an answer', async () => {
    const { w, opens } = rehema('greeting');
    expect(await w.mail('Rehema Juma <rehema@msingi.test>', { subject: 'Re: You are invited', text: 'Hello. Happy to answer.' })).toBe('kept');
    const reply = w.sent.find((x) => x.to === 'rehema@msingi.test')!;
    console.log(`WHAT REHEMA READS\n${reply.text}`);
    expect(opens).toEqual([{ id: 's-rehema-1', written: undefined }]);
    expect(w.answers).toEqual([]);
    expect(reply.text).toContain('What are this week\'s prices from your three suppliers?');
    expect(reply.text).not.toMatch(/What would you like to add/);
  });

  /* Fix round 5, F1 (D-01-R1-01, retest 4): Otieno's opener took longer than the screen's wait; his greeting was then put in as an answer. */
  it('a first question slower than the screen\'s wait is waited for, and her hello is still not taken as an answer', async () => {
    const { w, opens } = rehema('greeting');
    const { THE_OPENER_IS_SLOW } = require('../conversation/a-failed-open-says-the-right-thing-to-each-reader');
    const { ServiceUnavailableException } = require('@nestjs/common');
    const open = (w.service as any).conversation.open;
    let asked = 0;
    (w.service as any).conversation.open = async (...a: any[]) => { asked += 1; if (asked === 1) throw new ServiceUnavailableException(THE_OPENER_IS_SLOW); return open(...a); };
    expect(await w.mail('Rehema Juma <rehema@msingi.test>', { subject: 'Re: You are invited', text: 'Hello. Happy to answer.' })).toBe('kept');
    const reply = w.sent.find((x) => x.to === 'rehema@msingi.test')!;
    console.log(`WHAT REHEMA READS WHEN HER FIRST QUESTION IS SLOW\n${reply.text}`);
    expect(asked).toBe(2);
    expect(opens).toEqual([{ id: 's-rehema-1', written: undefined }]);
    expect(w.answers).toEqual([]);
    expect(reply.text).toContain('What are this week\'s prices from your three suppliers?');
  });

  it('an answer in her first reply is still her answer', async () => {
    const { w } = rehema('update');
    await w.mail('rehema@msingi.test', { text: 'Maize is 4,200 a bag this week, up 200.' });
    expect(w.answers.map((a) => a.words)).toEqual(['Maize is 4,200 a bag this week, up 200.']);
  });
});

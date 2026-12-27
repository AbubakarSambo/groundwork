import { aWorldForMail } from './a-world-for-mail-to-the-assistant';
import { AN_OUTSIDE_EMAIL_FOR_THE_LEAD_PROMPT } from '../conversation/a-files-own-reply';

/**
 * MAIL FROM AN ADDRESS NOBODY ADDED IS KEPT FOR THE LEAD, NEVER REFUSED (Hafsah, 1 December 2026, D1 of fix-plan-round-3; decision 2 of
 * fix-plan-round-2; Msingi round 2, M4 and M5; Halden round 2, Tunde, Garba and Ngozi).
 *
 * Sokoware's StockPro licence renewal and Ledgerline's invoice were refused and not kept, and a second Sokoware letter was dropped with no word
 * to anybody, so the renewal never reached Baraka and Ask said nothing was on record. Tunde's levy email from a Halden Cement address, the only
 * source of the 174 million, was refused because nobody at Halden Cement was on a check-in.
 *
 * Now every such mail is kept. The one reading places it on the running check-in whose work it fits, read as from "someone at Sokoware"; it is
 * kept there privately for that check-in's lead, and she is told it came in. The sender is thanked and told nothing from the record. Read as
 * the lead and as the sender.
 */
const MSINGI = { id: 'org-msingi', name: 'Msingi Foods', slug: 'msingi' };
const RENEWAL = (n: number) => ({
  subject: n === 1 ? 'StockPro licence renewal' : 'Reminder: StockPro licence renewal',
  text: n === 1 ? 'Your StockPro licence for 12 users renews on 15 December at KES 186,000. Please confirm by 8 December.' : 'A reminder that your StockPro licence renews on 15 December. We have not heard from you.',
  attachments: n === 1 ? [{ id: 'a1', filename: 'StockPro renewal quote.pdf', content_type: 'application/pdf', content: Buffer.from('%PDF quote').toString('base64') }] : [],
});

/*
 * What the lead reads about what the mail means is the model's (Msingi round 2, M5; an-outside-email-tells-the-lead-what-matters.spec.ts). The
 * stand-in answers from what it is handed, so the note below says what is in the letter, never its subject line.
 */
const WHAT_THE_FIRST_MEANS = 'Your StockPro licence for 12 users renews on 15 December at KES 186,000, and Sokoware asks you to confirm by 8 December.';
const WHAT_THE_SECOND_MEANS = 'Sokoware reminds you that your StockPro licence renews on 15 December, and says they have not heard from you.';
const theModel = (system: string, content: string) => system !== AN_OUTSIDE_EMAIL_FOR_THE_LEAD_PROMPT ? null
  : content.includes('KES 186,000') ? { forTheLead: WHAT_THE_FIRST_MEANS, somethingAtStake: false }
    : content.includes('We have not heard from you') ? { forTheLead: WHAT_THE_SECOND_MEANS, somethingAtStake: false }
      : { forTheLead: '', somethingAtStake: false };

function msingi(placeIn: string | null = 'g-stock') {
  return aWorldForMail({
    org: MSINGI,
    users: [
      { id: 'u-baraka', organizationId: MSINGI.id, email: 'baraka@msingi.test', firstName: 'Baraka', role: 'ADMIN', deletedAt: null, isEmailVerified: true },
      { id: 'u-wanjiku', organizationId: MSINGI.id, email: 'wanjiku@msingi.test', firstName: 'Wanjiku', role: 'MEMBER', deletedAt: null, isEmailVerified: true },
    ],
    checkIns: [
      { id: 'g-stock', label: 'Stock and suppliers', brief: 'Stock levels, supplier contracts and software licences such as StockPro.', lead: 'u-baraka', on: [] },
      { id: 'g-spend', label: 'Spend approvals', brief: 'Every purchase over KES 50,000.', lead: 'u-wanjiku', on: [] },
    ],
    placeOutsideMailIn: placeIn,
    model: theModel,
  });
}

describe('Sokoware, a company nobody here writes from', () => {
  it('is placed by the one reading on the check-in its work fits, read as from someone at Sokoware', async () => {
    const w = msingi();
    expect(await w.mail('Sokoware Renewals <renewals@sokoware.test>', RENEWAL(1))).toBe('kept for the lead');
    expect(w.readings).toHaveLength(1);
    expect(w.readings[0]).toMatchObject({ channel: 'email', writtenBy: 'someone at Sokoware' });
    expect(w.readings[0].open).toEqual([
      { id: 'g-stock', label: 'Stock and suppliers', about: 'Stock levels, supplier contracts and software licences such as StockPro.' },
      { id: 'g-spend', label: 'Spend approvals', about: 'Every purchase over KES 50,000.' },
    ]);
    expect(w.readings[0].message).toContain('StockPro licence for 12 users renews on 15 December');
    expect(w.readings[0].message).toContain('Attached: StockPro renewal quote.pdf');
  });

  it('is kept with that check-in where only its lead can see it, and Baraka is told', async () => {
    const w = msingi();
    await w.mail('Sokoware Renewals <renewals@sokoware.test>', RENEWAL(1));
    /* Changed for the 21 December demo run (F5.E2): one email is one thing on record, so the email's words, with who wrote it, go with its quote. */
    expect(w.uploads.map((u) => ({ groundId: u.groundId, userId: u.userId, name: u.name, shared: u.shared }))).toEqual([
      { groundId: 'g-stock', userId: 'u-baraka', name: 'StockPro renewal quote.pdf', shared: false },
    ]);
    expect(w.uploads[0].note).toContain('An email from someone at Sokoware, written from renewals@sokoware.test, an address nobody has added to Groundwork.');
    expect(w.forwards[0]).toMatchObject({ status: 'KEPT_FOR_THE_LEAD', groundId: 'g-stock', subject: 'StockPro licence renewal' });
    const toBaraka = w.sent.find((x) => x.to === 'baraka@msingi.test')!;
    console.log(`WHAT BARAKA READS\nSubject: ${toBaraka.subject}\n${toBaraka.text}`);
    expect(toBaraka.subject).toBe('An email from someone at Sokoware');
    expect(toBaraka.text).toBe([
      'Hello Baraka,',
      '',
      'An email came in from someone at Sokoware, from renewals@sokoware.test. Nobody has added that address to Groundwork, so I do not know who wrote it.',
      WHAT_THE_FIRST_MEANS,
      'I have kept it, with StockPro renewal quote.pdf, with your check-in “Stock and suppliers”, and I read it as from someone at Sokoware.',
      'Tell me if this person works with you. I will add them, so their next email is theirs, and I will ask them for their updates in a check-in.',
    ].join('\n'));
    /* Wanjiku, who runs the other check-in, is told nothing. */
    expect(w.sent.filter((x) => x.to === 'wanjiku@msingi.test')).toEqual([]);
  });

  it('the sender is thanked, and told nothing from the record', async () => {
    const w = msingi();
    await w.mail('renewals@sokoware.test', RENEWAL(1));
    const toSokoware = w.sent.find((x) => x.to === 'renewals@sokoware.test')!;
    console.log(`WHAT SOKOWARE READS\n${toSokoware.text}`);
    expect(toSokoware.text).toBe('Hello,\n\nThank you for writing. Your message has reached Msingi Foods, and I have passed it on to the person it is for.');
    expect(toSokoware.text).not.toMatch(/Baraka|Stock and suppliers|check-in/);
  });

  it('a second letter from the same address is kept too, and Baraka is told again: nothing is dropped', async () => {
    const w = msingi();
    await w.mail('renewals@sokoware.test', RENEWAL(1));
    expect(await w.mail('renewals@sokoware.test', RENEWAL(2))).toBe('kept for the lead');
    expect(w.forwards.map((f) => ({ status: f.status, subject: f.subject, groundId: f.groundId }))).toEqual([
      { status: 'KEPT_FOR_THE_LEAD', subject: 'StockPro licence renewal', groundId: 'g-stock' },
      { status: 'KEPT_FOR_THE_LEAD', subject: 'Reminder: StockPro licence renewal', groundId: 'g-stock' },
    ]);
    const toBaraka = w.sent.filter((x) => x.to === 'baraka@msingi.test');
    expect(toBaraka).toHaveLength(2);
    console.log(`WHAT BARAKA READS THE SECOND TIME\n${toBaraka[1].text}`);
    expect(toBaraka[1].text).toContain(WHAT_THE_SECOND_MEANS);
    expect(toBaraka[1].text).not.toContain('It is about');
    expect(toBaraka[1].text).toContain('I have kept it with your check-in “Stock and suppliers”, and I read it as from someone at Sokoware.');
    expect(w.sent.filter((x) => x.to === 'renewals@sokoware.test')).toHaveLength(2);
  });

  it('when the reading cannot place it, the admins read what it says, and it is still kept', async () => {
    const w = msingi(null);
    expect(await w.mail('renewals@sokoware.test', RENEWAL(1))).toBe('kept for the lead');
    expect(w.uploads).toEqual([]);
    expect(w.forwards[0]).toMatchObject({ status: 'KEPT_FOR_THE_LEAD', groundId: null, body: RENEWAL(1).text });
    const toAdmin = w.sent.find((x) => x.to === 'baraka@msingi.test')!;
    console.log(`WHAT THE ADMIN READS WHEN IT CANNOT BE PLACED\n${toAdmin.text}`);
    expect(toAdmin.text).toBe([
      'Hello Baraka,',
      '',
      'An email came in from someone at Sokoware, from renewals@sokoware.test. Nobody has added that address to Groundwork, so I do not know who wrote it.',
      WHAT_THE_FIRST_MEANS,
      'It came with StockPro renewal quote.pdf, which I could not keep without a check-in, so ask for it again if you need it.',
      '',
      'Here is what it says.',
      '',
      RENEWAL(1).text,
      '',
      'Tell me if this person works with you. I will add them, so their next email is theirs, and I will ask them for their updates in a check-in.',
    ].join('\n'));
    expect(w.sent.filter((x) => x.to === 'wanjiku@msingi.test')).toEqual([]);
  });

  it('an address at a public mail service is kept the same way, named by its address', async () => {
    const w = msingi();
    expect(await w.mail('juma.k@gmail.com', { subject: 'Driver invoice', text: 'Invoice for the Nakuru run, KES 12,000.' })).toBe('kept for the lead');
    expect(w.readings[0].writtenBy).toBe('someone writing from juma.k@gmail.com');
    expect(w.uploads[0]).toMatchObject({ name: 'Email from juma.k@gmail.com.txt', shared: false });
    expect(w.sent.find((x) => x.to === 'baraka@msingi.test')!.text).toContain('An email came in from juma.k@gmail.com. Nobody has added that address to Groundwork');
  });
});

describe('Tunde, from a Halden Cement address nobody added', () => {
  const HALDEN = { id: 'org-halden', name: 'Halden Abuja Office', slug: 'halden' };
  it('is kept with the check-in the levy belongs to, for Ebele only, and she is told', async () => {
    const w = aWorldForMail({
      org: HALDEN,
      users: [{ id: 'u-ebele', organizationId: HALDEN.id, email: 'ebele@halden-abuja.test', firstName: 'Ebele', role: 'ADMIN', deletedAt: null, isEmailVerified: true }],
      checkIns: [
        { id: 'g-idec', label: 'IDEC import duty exemptions', brief: 'Import duty exemption applications for the business units.', lead: 'u-ebele', on: [] },
        { id: 'g-fed', label: 'Federal Government liaison', brief: 'Levies, the budget and what the ministries need from the group.', lead: 'u-ebele', on: [] },
      ],
      placeOutsideMailIn: 'g-fed',
    });
    expect(await w.mail('Tunde Adeyemi <t.adeyemi@halden-cement.test>', { subject: 'Levy payment', text: 'We paid the 174m levy on Friday.' })).toBe('kept for the lead');
    expect(w.readings[0].writtenBy).toBe('someone at Halden Cement');
    expect(w.uploads.map((u) => ({ groundId: u.groundId, userId: u.userId, shared: u.shared }))).toEqual([{ groundId: 'g-fed', userId: 'u-ebele', shared: false }]);
    expect(w.uploads[0].text).toContain('An email from someone at Halden Cement, written from t.adeyemi@halden-cement.test, an address nobody has added to Groundwork.');
    const toEbele = w.sent.find((x) => x.to === 'ebele@halden-abuja.test')!;
    expect(toEbele.text).toContain('I have kept it with your check-in “Federal Government liaison”, and I read it as from someone at Halden Cement.');
    const toTunde = w.sent.find((x) => x.to === 't.adeyemi@halden-cement.test')!;
    expect(toTunde.text).toBe('Hello,\n\nThank you for writing. Your message has reached Halden Abuja Office, and I have passed it on to the person it is for.');
  });
});

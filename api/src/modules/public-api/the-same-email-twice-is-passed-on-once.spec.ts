import { aWorldForMail } from './a-world-for-mail-to-the-assistant';

/**
 * THE SAME EMAIL SENT TWICE (channels month, run 9, R9-14), AS JOSEPH AND AMANI READ IT.
 *
 * Joseph is on Tumaini's list and in no check-in that is running. He sent his routes report, with its file, and two minutes later sent the very
 * same email again. He read the same "passed it on to Amani" reply twice, and Amani was told twice. Now the first is passed on in the one line
 * every road says (R9-18), and the second is recognised: one short line to Joseph, and nothing more to Amani. The same holds for somebody
 * nobody added, whose mail takes the outside road.
 */
const org = { id: 'org-t', name: 'Tumaini Water Services', slug: 'tumaini' };
const b64 = (s: string) => Buffer.from(s).toString('base64');
const ROUTES = { email_id: 'em-routes-1', subject: 'Meter report', text: 'Hi,\n\nRoutes report for last week attached. Pickup still at the garage.\n\nJoseph', attachments: [{ id: 'a1', filename: 'routes-week-3.csv', content_type: 'text/csv', content: b64('route,read\nBamburi,412\n') }] };

function tumaini() {
  return aWorldForMail({
    org,
    people: [
      { id: 'p-amani', organizationId: org.id, externalId: 'amani', displayName: 'Amani Otieno', givenName: 'Amani', email: 'amani@tumaini.test', active: true, linkedUserId: 'u-amani' },
      { id: 'p-joseph', organizationId: org.id, externalId: 'joseph', displayName: 'Joseph Kirui', givenName: 'Joseph', email: 'joseph@tumaini.test', active: true, linkedUserId: null, managerExternalId: 'amani' },
    ],
    users: [{ id: 'u-amani', organizationId: org.id, email: 'amani@tumaini.test', firstName: 'Amani', lastName: 'Otieno', role: 'ADMIN', deletedAt: null }],
    checkIns: [],
  });
}

describe('Joseph sends the same email twice, two minutes apart', () => {
  it('the first is passed to Amani in the one plain line, and the second is recognised and passed on to nobody', async () => {
    const w = tumaini();
    await w.mail('Joseph Kirui <joseph@tumaini.test>', ROUTES);
    w.at('2026-11-09T08:02:00Z');
    expect(await w.mail('Joseph Kirui <joseph@tumaini.test>', { ...ROUTES, email_id: 'em-routes-2', created_at: '2026-11-09T08:02:00Z' })).toBe('already seen');

    const toJoseph = w.sent.filter((m) => m.to === 'joseph@tumaini.test').map((m) => m.text);
    const toAmani = w.sent.filter((m) => m.to === 'amani@tumaini.test');
    console.log(`WHAT JOSEPH READS, FIRST\n${toJoseph[0]}\n\nWHAT JOSEPH READS, SECOND\n${toJoseph[1]}\n\nWHAT AMANI READS (${toAmani.length})\n${toAmani.map((m) => `${m.subject}\n${m.text}`).join('\n---\n')}`);
    expect(toJoseph).toEqual([
      'Hello Joseph,\n\nThank you. You are not in a check-in that is running, so I have passed this to Amani Otieno.',
      'Hello Joseph,\n\nI already have this one. You sent me the same thing earlier today, so I have not passed it on again.',
    ]);
    expect(toAmani).toHaveLength(1);
    expect(toAmani[0].subject).toBe('An email from Joseph Kirui');
    expect(w.forwards).toHaveLength(1);
  });

  it('somebody nobody added who sends the same email twice is answered once, and the lead is told once', async () => {
    const w = tumaini();
    const letter = { email_id: 'em-supplier-1', subject: 'Invoice 4471', text: 'Please find our invoice for the pipe joints.', attachments: [{ id: 'a9', filename: 'invoice-4471.pdf', content_type: 'application/pdf', content: b64('%PDF invoice 4471') }] };
    await w.mail('Mwembe Supplies <accounts@mwembe.test>', letter);
    expect(await w.mail('Mwembe Supplies <accounts@mwembe.test>', { ...letter, email_id: 'em-supplier-2' })).toBe('already seen');
    const toThem = w.sent.filter((m) => m.to === 'accounts@mwembe.test').map((m) => m.text);
    expect(toThem).toHaveLength(2);
    expect(toThem[1]).toBe('Hello,\n\nI already have this one. You sent me the same thing earlier today, so I have not passed it on again.');
    expect(w.sent.filter((m) => m.to === 'amani@tumaini.test')).toHaveLength(1);
  });

  it('the same words with a different file are a new email, and are passed on', async () => {
    const w = tumaini();
    await w.mail('Joseph Kirui <joseph@tumaini.test>', ROUTES);
    await w.mail('Joseph Kirui <joseph@tumaini.test>', { ...ROUTES, email_id: 'em-routes-3', attachments: [{ id: 'a2', filename: 'routes-week-4.csv', content_type: 'text/csv', content: b64('route,read\nLikoni,380\n') }] });
    expect(w.sent.filter((m) => m.to === 'amani@tumaini.test')).toHaveLength(2);
  });
});

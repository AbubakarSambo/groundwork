import { aWorldForMail } from './a-world-for-mail-to-the-assistant';

/**
 * THE SAME EMAIL AGAIN, ONCE IT IS IN HIS CHECK-IN (channels month, run 11, R11-20), AS JOSEPH READS IT.
 *
 * Joseph's routes email went into his Monday check-in. Two minutes later he sent the very same email again. It was kept once, which is right,
 * but he heard nothing, so he could not know it had arrived. Now he reads one short line that it is already in.
 */
const org = { id: 'org-t', name: 'Tumaini Water Services', slug: 'tumaini' };
const b64 = (s: string) => Buffer.from(s).toString('base64');
const ROUTES = { email_id: 'em-routes-1', subject: 'Routes report', text: 'Hi,\n\nRoutes report for last week attached. Pickup still at the garage.\n\nJoseph', attachments: [{ id: 'a1', filename: 'meter-routes-25-jan.csv', content_type: 'text/csv', content: b64('route,read\nBamburi,412\n') }] };

describe('Joseph sends the same routes email twice, and the first is in his check-in', () => {
  it('the second is kept once, and he reads that it is already in', async () => {
    const w = aWorldForMail({
      org,
      people: [{ id: 'p-joseph', organizationId: org.id, externalId: 'joseph', displayName: 'Joseph Kirui', givenName: 'Joseph', email: 'joseph@tumaini.test', active: true, linkedUserId: 'u-joseph' }],
      users: [
        { id: 'u-amani', organizationId: org.id, email: 'amani@tumaini.test', firstName: 'Amani', lastName: 'Otieno', role: 'ADMIN', deletedAt: null },
        { id: 'u-joseph', organizationId: org.id, email: 'joseph@tumaini.test', firstName: 'Joseph', lastName: 'Kirui', role: 'MEMBER', deletedAt: null },
      ],
      checkIns: [{ id: 'g-monday', label: 'Monday check-in', lead: 'u-amani', on: [{ participantId: 'gp-joseph', email: 'joseph@tumaini.test', userId: 'u-joseph' }] }],
      readBack: 'I have read your routes sheet.',
    });
    await w.mail('Joseph Kirui <joseph@tumaini.test>', ROUTES);
    const before = w.sent.filter((m) => m.to === 'joseph@tumaini.test').length;
    w.at('2026-11-09T08:02:00Z');
    expect(await w.mail('Joseph Kirui <joseph@tumaini.test>', { ...ROUTES, email_id: 'em-routes-2', created_at: '2026-11-09T08:02:00Z' })).toBe('already seen');
    const toJoseph = w.sent.filter((m) => m.to === 'joseph@tumaini.test').map((m) => m.text);
    console.log(`WHAT JOSEPH READS AFTER HIS SECOND EMAIL\n${toJoseph[toJoseph.length - 1]}`);
    expect(toJoseph).toHaveLength(before + 1);
    expect(toJoseph[toJoseph.length - 1]).toBe('Hello Joseph,\n\nI already have this one. You sent me the same thing earlier today, so I have not added it again.');
    expect(w.uploads.filter((u) => u.name === 'meter-routes-25-jan.csv')).toHaveLength(1);
  });
});

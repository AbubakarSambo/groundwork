import { aWorldForMail } from './a-world-for-mail-to-the-assistant';
import { theirPlaceHereOnceAdded } from '../participants/a-guest-is-a-guest-from-the-moment-they-are-added';
import { whoThisIs } from '../people/who-this-is';
import { whatTheOwnerOfAPlaceNeeds } from '../participants/a-place-in-an-organisation-for-specs';

/**
 * SOMEBODY ADDED TO A CHECK-IN BY THEIR ADDRESS ALONE IS KNOWN BY THAT ADDRESS (Msingi round 2, M1 and M2; round 3, group 3).
 *
 * Baraka put Tobi on the operations check-in with his email address and nothing else. A roster row was made only when a WhatsApp number was
 * added, so the mail door did not know him: his five emails were read as a stranger's, and "Nakuru cold room down" was filed in the spend
 * check-in, because that was the newest check-in anybody at Msingi was on. Read as Tobi reads his replies, and as the record holds his words.
 */
const MSINGI = { id: 'org-msingi', name: 'Msingi Foods', slug: 'msingi' };

function msingi() {
  return aWorldForMail({
    org: MSINGI,
    /* The sign-in made for Tobi the day he was added (theirPlaceHereOnceAdded), never confirmed, and no roster row: the record as round 2 left it. */
    users: [
      { id: 'u-baraka', organizationId: MSINGI.id, email: 'baraka@msingi.test', firstName: 'Baraka', role: 'ADMIN', deletedAt: null, isEmailVerified: true },
      { id: 'u-tobi', organizationId: MSINGI.id, email: 'tobi@msingi.test', firstName: 'Tobi', deletedAt: null, isEmailVerified: false },
      { id: 'u-fatuma', organizationId: MSINGI.id, email: 'fatuma@msingi.test', firstName: 'Fatuma', deletedAt: null, isEmailVerified: true },
    ],
    checkIns: [
      { id: 'g-ops', label: 'Operations weekly', brief: 'Cold rooms, deliveries and stock in Nakuru and Eldoret.', lead: 'u-baraka', on: [{ participantId: 'gp-tobi', email: 'tobi@msingi.test', inviteToken: 'tok-tobi' }] },
      { id: 'g-spend', label: 'Spend approvals', brief: 'Every purchase over KES 50,000.', lead: 'u-baraka', on: [{ participantId: 'gp-fatuma', email: 'fatuma@msingi.test', userId: 'u-fatuma' }] },
    ],
  });
}

describe('Tobi, added to a check-in by his address alone', () => {
  it('is known by that address: the one record finds him on his check-in', async () => {
    const w = msingi();
    const who = await whoThisIs(w.prisma, MSINGI.id, { email: 'Tobi@Msingi.test' });
    expect(who).toMatchObject({ userId: 'u-tobi', firstName: 'Tobi' });
    expect(who.checkIns.map((c) => ({ label: c.label, invited: c.invited }))).toEqual([{ label: 'Operations weekly', invited: true }]);
  });

  it('"Nakuru cold room down" goes into his own check-in as his answer, and he reads the check-in\'s reply', async () => {
    const w = msingi();
    expect(await w.mail('Tobi Mwangi <tobi@msingi.test>', { subject: 'Nakuru', text: 'Nakuru cold room down since 6am. Technician coming at 2.' })).toBe('kept');
    expect(w.answers).toEqual([{ checkInId: w.sessionOf(w.participants.find((p) => p.id === 'gp-tobi')!), userId: 'u-tobi', words: 'Nakuru cold room down since 6am. Technician coming at 2.' }]);
    /* Nothing of his is in the spend check-in, and nothing is kept as a stranger's. */
    expect(w.uploads.filter((u) => u.groundId === 'g-spend')).toEqual([]);
    expect(w.forwards.map((f) => f.status)).toEqual(['KEPT']);
    const reply = w.sent.find((x) => x.to === 'tobi@msingi.test')!;
    console.log(`WHAT TOBI READS\n${reply.text}`);
    expect(reply.text).toBe('Hello Tobi,\n\nThank you for this. What happens next?\n\nYou can just reply to this email.');
    expect(reply.text).not.toMatch(/passed it on/);
    /* Baraka is not told that a stranger wrote. */
    expect(w.sent.filter((x) => x.to === 'baraka@msingi.test')).toEqual([]);
  });

  it('is put on the roster the moment he is added, whatever contact he was given, so the next door knows him too', async () => {
    const people: any[] = [];
    const users: any[] = [];
    const db: any = {
      user: {
        findUnique: async ({ where }: any) => users.find((u) => (where.id ? u.id === where.id : u.email === where.email)) ?? null,
        create: async ({ data }: any) => { const u = { id: 'u-tobi', isActive: true, deletedAt: null, ...data }; users.push(u); return u; },
      },
      organizationMembership: { findUnique: async () => null, upsert: async () => ({}) },
      membershipRequest: { upsert: async () => ({}), updateMany: async () => ({}) },
      person: {
        findFirst: async ({ where }: any) => people.find((p) => p.organizationId === where.organizationId && (where.linkedUserId ? p.linkedUserId === where.linkedUserId : false)) ?? null,
        create: async ({ data }: any) => { const p = { id: `p-${people.length + 1}`, ...data }; people.push(p); return p; },
        updateMany: async () => ({ count: 0 }),
      },
    };
    /* Updated 15 December 2026 (group C third review): the owner of a place counts under the organisation's lock, which this store now has. */
    whatTheOwnerOfAPlaceNeeds(db);
    await theirPlaceHereOnceAdded(db, MSINGI.id, 'Tobi@msingi.test', { name: 'Tobi Mwangi', byAnAdmin: true, addedBy: 'u-baraka', groundId: 'g-ops' });
    expect(people).toEqual([expect.objectContaining({ organizationId: MSINGI.id, email: 'tobi@msingi.test', givenName: 'Tobi', familyName: 'Mwangi', linkedUserId: 'u-tobi', active: true })]);
  });
});

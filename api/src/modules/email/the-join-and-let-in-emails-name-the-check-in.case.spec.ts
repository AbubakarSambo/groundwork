import { whatTheOwnerOfAPlaceNeeds } from '../participants/a-place-in-an-organisation-for-specs';
import { EntryService } from '../entry/entry.service';
import { WhoIsWaitingAtTheDoorService } from '../participants/who-is-waiting-at-the-door.service';
import { EmailService } from './email.service';

/**
 * THE JOIN CONFIRMATION NAMED NOTHING, AND "YOU CAN START YOUR CHECK-IN NOW" OPENED "HI," (messages test, 19 October, finding 16 in the
 * findings file, 15 in Hafsah's list).
 *
 * Drop Access (test), Monday 12 October. Amos entered his address on Sales team, Q4's join page and was sent "Your Groundwork check-in":
 * "Somebody shared a Groundwork check-in with you and this address was entered to join it." It named neither the check-in, nor the
 * organisation, nor who runs it. When Grace let him in he was sent "Hi, An admin at Drop Access (test) has approved you joining, so the
 * check-in you were invited to is open." with no name, though he had given it, and "invited", though he came by the link.
 */
function aMailer() {
  const mails: { to: string; subject: string; text: string }[] = [];
  const mailer: any = { sendEmail: async (m: any) => { mails.push({ to: m.to, subject: m.subject, text: m.html.replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim() }); }, layout: (h: string) => h, frontendUrl: 'http://localhost:5196' };
  const email: any = new Proxy({}, { get: (_t, k: string) => (...a: any[]) => (EmailService.prototype as any)[k].apply(mailer, a) });
  return { mails, email };
}

describe('the join and let-in emails name the check-in', () => {
  it('Amos\'s join confirmation names Sales team, Q4, who runs it, and Drop Access (test)', async () => {
    const { mails, email } = aMailer();
    const prisma: any = {
      ground: { findUnique: jest.fn(async () => ({ id: 'g', status: 'ACTIVE', endState: null, scenario: 'OKR_ALIGNMENT', label: 'Sales team, Q4', organization: { name: 'Drop Access (test)' }, initiator: { firstName: 'Grace', lastName: 'Achieng' } })) },
      pendingJoin: { updateMany: jest.fn(async () => ({ count: 0 })), create: jest.fn(async () => ({})) },
    };
    const svc: any = Object.create(EntryService.prototype);
    svc.prisma = prisma; svc.email = email; svc.logger = { log: jest.fn(), error: jest.fn(), warn: jest.fn() };
    await svc.askToJoin({ joinToken: 'cb2452', email: 'amos@dropaccess.test', firstName: 'Amos', lastName: 'Kiprono' });
    await new Promise((r) => setImmediate(r));
    expect(mails[0].subject).toBe('Start your check-in: Sales team, Q4');
    /* Changed 30 December 2026 (every email looks right): it opens with the question, not a greeting. */
    expect(mails[0].text).toMatch(/^Ready to start your check-in\?/);
    expect(mails[0].text).toContain('Grace Achieng runs Sales team, Q4 at Drop Access (test). Somebody entered this email address to join it.');
    expect(mails[0].text).not.toContain('Somebody shared');
  });

  it('"You can start your check-in now" greets Amos by name and names the check-in and who let him in', async () => {
    const { mails, email } = aMailer();
    const svc: any = Object.create(WhoIsWaitingAtTheDoorService.prototype);
    svc.logger = { warn: jest.fn(), log: jest.fn() };
    svc.email = email;
    /* Letting somebody in asks for room on the plan (Hafsah, 26 November 2026). */
    /* The plan's seats, read by the one owner of a place when an admin lets somebody in (group C third review): no limit here. */
    svc.billing = { canInviteMember: async () => ({ allowed: true }), seatsMayHaveChanged: () => undefined, theSeatsThePlanIncludes: async () => null };
    svc.mine = jest.fn(async () => ({ id: 'r', groundId: 'g', userId: 'u-amos', email: 'amos@dropaccess.test', requestedByUserId: null, viaInvitation: false, organization: { name: 'Drop Access (test)' } }));
    svc.prisma = {
      /* Letting him in places him through the one owner of a place, under the organisation's lock (group C third review). */
      $transaction: async (fn: any) => fn(whatTheOwnerOfAPlaceNeeds({ membershipRequest: { update: async () => ({}), updateMany: async () => ({ count: 1 }) }, user: { update: async () => ({}) }, organizationMembership: { upsert: async () => ({}), updateMany: async () => ({ count: 1 }) }, groundParticipant: { updateMany: async () => ({ count: 0 }) } })),
      user: { findUnique: jest.fn(async ({ where }: any) => (where.id === 'u-amos' ? { firstName: 'Amos', lastName: 'Kiprono' } : where.id === 'u-grace' ? { firstName: 'Grace', lastName: 'Achieng' } : null)) },
      ground: { findUnique: jest.fn(async () => ({ label: 'Sales team, Q4' })) },
    };
    await svc.approve('drop', 'r', 'u-grace');
    await new Promise((r) => setImmediate(r));
    const mail = mails.find((m) => m.subject === 'You’re in. Start your check-in')!;
    expect(mail.text).toContain('You’re in, Amos');
    expect(mail.text).toContain('Grace let you in. Your check-in for Sales team, Q4 is open.');
    expect(mail.text).not.toContain('invited');
  });
});

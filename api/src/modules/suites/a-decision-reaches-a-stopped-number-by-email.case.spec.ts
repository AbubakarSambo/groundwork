import { theWordsOf } from '../email/a-mail-as-it-is-read-for-specs';
import { ARequestToldOnWhatsApp } from './a-request-told-on-whatsapp.service';
import { aLeaveRequest } from './a-request-in-words';
import { STOPPED_SAYING } from '../whatsapp/a-message-outside-the-window';

/**
 * "LEAVE AND SPENDING DECISIONS STILL REACH YOU BY EMAIL" (decision 106 item 7).
 *
 * Amani said STOP on WhatsApp, so she reads that sentence. It is only true if a decision on her leave,
 * which cannot go to her phone, goes to her email. These read what each channel carries.
 */
function world(whatsAppSent: boolean) {
  const prisma: any = {
    user: {
      findUnique: jest.fn(async ({ where }: any) => where.id === 'u-amani'
        ? { email: 'amani@kito.test', firstName: 'Amani', phoneNumber: '+254700000001', deletedAt: null }
        : { firstName: 'Wairimu' }),
    },
    person: { findFirst: jest.fn(async () => ({ phone: '+254700000001', givenName: 'Amani' })) },
    organizationMembership: { findMany: jest.fn(async () => []) },
    suiteEvent: { create: jest.fn(async () => ({})) },
  };
  const whatsapp: any = { sendFor: jest.fn(async () => (whatsAppSent ? { sent: true } : { sent: false, error: 'They said STOP, so nothing is sent.' })) };
  const email: any = { sendRequestDecided: jest.fn(async () => undefined) };
  return { told: new ARequestToldOnWhatsApp(prisma, whatsapp, email), whatsapp, email };
}
const LEAVE = aLeaveRequest('l1', 'u-amani', 'Amani', '2026-10-20', '2026-10-22');

describe('a decision on a request reaches the person', () => {
  it('the STOP sentence promises email for decisions', () => {
    expect(STOPPED_SAYING).toBe('Stopped. Nothing more comes to this number from Groundwork unless you reply START. Your check-ins are still in Groundwork. Leave and spending decisions still reach you by email.');
  });

  /* Changed 30 December 2026 (every email looks right): the email says the same facts in a layout of its own. */
  it('by email, with the same facts, when the WhatsApp message could not go (she said STOP)', async () => {
    const { told, email } = world(false);
    expect(await told.decided('org-1', LEAVE, 'approved', 'u-wairimu')).toBe(false);
    expect(email.sendRequestDecided).toHaveBeenCalledTimes(1);
    const [to, mail, organisation] = email.sendRequestDecided.mock.calls[0];
    expect([to, mail.subject, organisation]).toEqual(['amani@kito.test', 'Approved: your leave, 20 to 22 October', 'org-1']);
    expect(theWordsOf(mail)).toBe('Your leave is approved What Leave When 20 to 22 October Approved by Wairimu');
  });

  it('a decline carries the reason by email too', async () => {
    const { told, email } = world(false);
    await told.decided('org-1', LEAVE, 'declined', 'u-wairimu', 'Two people are already off that week');
    const mail = email.sendRequestDecided.mock.calls[0][1];
    expect(mail.subject).toBe('Not approved: your leave, 20 to 22 October');
    expect(theWordsOf(mail)).toBe('Your leave was not approved What Leave When 20 to 22 October Decided by Wairimu Two people are already off that week Wairimu’s reason');
  });

  it('not by email as well when it went on WhatsApp', async () => {
    const { told, email } = world(true);
    expect(await told.decided('org-1', LEAVE, 'approved', 'u-wairimu')).toBe(true);
    expect(email.sendRequestDecided).not.toHaveBeenCalled();
  });
});

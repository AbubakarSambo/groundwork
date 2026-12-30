import { theLinesOf } from './a-mail-as-it-is-read-for-specs';
import { EmailService } from './email.service';

/** B-002: the invitation to a check-in opened "Hi," for a person the lead had named. */
async function theInvitation(row: any) {
  const prisma: any = { groundParticipant: { findUnique: jest.fn(async () => row) } };
  const email = new EmailService({ get: () => undefined } as any, {} as any, prisma);
  (email as any).theWayToStopBeingChased = async () => null;
  (email as any).whoSeesWhatYouSay = async () => 'The people in this check-in can see what you say in it.';
  (email as any).theWhatsAppLine = async () => null;
  const sent: any[] = [];
  (email as any).sendEmail = jest.fn(async (m: any) => { sent.push(m); });
  await email.sendParticipantInvite('amani@x.test', 'Wairimu', 'Msingi Q4 retail accounts', 'tok', undefined, { kind: 'PARTICIPANT_INVITE', participantId: 'p1' } as any);
  return theLinesOf(sent[0]);
}

/* Changed 30 December 2026 (every email looks right): an invitation has no greeting now. It opens with who is asking, which is what the person needs first, so there is no place
   left for a "Hi," with nobody after it, whatever is known about them. */
describe('the invitation to a check-in', () => {
  it.each([
    ['the first name the lead typed', { nameGiven: 'Amani Wekesa', user: null }],
    ['the name on their sign-in', { nameGiven: null, user: { firstName: 'Chidi' } }],
    ['no name at all', { nameGiven: null, user: null }],
  ])('with %s, opens with who is asking and which check-in, and no bare "Hi,"', async (_known, row) => {
    const read = await theInvitation(row);
    expect(read.slice(0, 2)).toEqual(['Wairimu wants to hear from you', 'Msingi Q4 retail accounts']);
    expect(read.join(' ')).not.toMatch(/\bHi\b|undefined|null/);
  });
});

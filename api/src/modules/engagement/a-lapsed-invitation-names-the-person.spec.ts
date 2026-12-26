import { theInvitationsThatLapsed } from './the-direct-morning';

/**
 * A LAPSED INVITATION NAMES THE PERSON (channels month, run 12, R12-2), AS HASSAN READS IT IN HIS MORNING AND IN ASK.
 *
 * Hassan's two invitations went to omar-1@dormant.test and omar-2@dormant.test, and his organisation's list says those addresses are Ochieng
 * Otieno's and Wanjiku Kamau's. He read "The invitations to omar-1@dormant.test and omar-2@dormant.test lapsed", while Ask told him in the same
 * reply that Ochieng and Wanjiku were on his list and nothing asked them anything. The line now names them from the list, and keeps an address
 * only where nobody on the list has it.
 */
const NOW = new Date('2027-01-12T09:00:00Z');
const expired = (id: string, email: string) => ({ id, email, nameGiven: null, userId: null, inviteToken: `t-${id}`, inviteLapsedToldAt: null, inviteTokenExpiresAt: new Date('2026-12-29T09:00:00Z'), leftAt: null });

function hassans(invited: any[], list: any[]) {
  return {
    groundParticipant: { findMany: jest.fn(async () => invited) },
    ground: { findUnique: jest.fn(async () => ({ organizationId: 'org-omar' })) },
    person: { findMany: jest.fn(async ({ where }: any) => list.filter((p) => where.organizationId === 'org-omar' && where.email.in.some((e: string) => e.toLowerCase() === p.email.toLowerCase()))) },
  };
}

describe('the invitations that lapsed, as the lead reads them', () => {
  it('names the people the list says the addresses belong to, and offers to send them again', async () => {
    const prisma = hassans([expired('a', 'omar-1@dormant.test'), expired('b', 'OMAR-2@dormant.test')], [
      { email: 'omar-1@dormant.test', displayName: 'Wanjiku Kamau' },
      { email: 'omar-2@dormant.test', displayName: 'Ochieng Otieno' },
    ]);
    const l = await theInvitationsThatLapsed(prisma, 'g-stalls', NOW, true);
    expect(l?.text).toBe('The invitations to Wanjiku Kamau and Ochieng Otieno lapsed before they joined. If you still want them in, reply "send them again" and I will.');
    expect(l?.text).not.toMatch(/@/);
  });

  it('keeps the address only where nobody on the list has it', async () => {
    const prisma = hassans([expired('a', 'omar-1@dormant.test'), expired('b', 'stranger@elsewhere.test')], [{ email: 'omar-1@dormant.test', displayName: 'Wanjiku Kamau' }]);
    const l = await theInvitationsThatLapsed(prisma, 'g-stalls', NOW, true);
    expect(l?.text).toBe('The invitations to Wanjiku Kamau and stranger@elsewhere.test lapsed before they joined. If you still want them in, reply "send them again" and I will.');
  });
});

/* Ask read that line and answered "Nothing happened because the invitations lapsed", and stopped: its offer could only go deeper on something.
   It now offers the next step the record names, as a question. */
describe('Ask, answering why nothing happened', () => {
  it('is told to offer the step the record says it can take, such as sending the invitations again', () => {
    const { ANSWER_FROM_THE_DOCUMENTS_PROMPT } = require('../assistant/a-question-is-answered-from-the-documents');
    expect(ANSWER_FROM_THE_DOCUMENTS_PROMPT).toContain('offer: one short sentence offering the next step');
    expect(ANSWER_FROM_THE_DOCUMENTS_PROMPT).toContain('"Shall I send the invitations to Ochieng and Wanjiku again?"');
  });
});

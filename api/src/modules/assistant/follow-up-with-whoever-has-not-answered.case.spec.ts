import { whoStillOwesAnAnswer, theFollowUpSaidBack, whatBecameOfTheReminders } from './follow-up-with-whoever-has-not-answered';

/* "Please follow up with the people who haven't responded" (Ebele's Halden office, 23 November 2026): said back by check-in, sent only on her yes. */
const OPENED = new Date('2026-11-20T06:00:00Z');

describe('following up with whoever has not answered', () => {
  const prisma = {
    ground: { findMany: jest.fn(async () => [
      { id: 'g-fin', label: '2026 report: Finance', status: 'AWAITING_PARTIES', participants: [
        { id: 'p-lead', userId: 'u-ebele', partyType: 'INITIATOR', user: { firstName: 'Ebele', lastName: 'Dagogo' } },
        { id: 'p-halima', userId: 'u-h', partyType: 'PARTICIPANT', user: { firstName: 'Halima', lastName: 'Yusuf' } },
        { id: 'p-emeka', userId: 'u-e', partyType: 'PARTICIPANT', user: { firstName: 'Emeka', lastName: 'Nwosu' } },
        { id: 'p-left', userId: 'u-l', partyType: 'PARTICIPANT', leftAt: new Date(), user: { firstName: 'Gone', lastName: 'Away' } },
      ] },
      { id: 'g-old', label: 'An ended one', status: 'RESOLVED', participants: [{ id: 'p-x', userId: 'u-x', partyType: 'PARTICIPANT', user: { firstName: 'X', lastName: 'Y' } }] },
    ]),
    /* As the one count of the round reads the check-in: Halima has finished check-in 1 and Emeka has not started it. Somebody who has left is
       not on it (the read takes only people who have not left). */
    findUnique: jest.fn(async ({ where }: any) => (where.id !== 'g-fin' ? null : {
      organizationId: 'o1', scenario: null, cadence: 'WEEKLY',
      participants: [
        { id: 'p-lead', userId: 'u-ebele', partyType: 'INITIATOR' },
        { id: 'p-halima', userId: 'u-h', partyType: 'PARTICIPANT' },
        { id: 'p-emeka', userId: 'u-e', partyType: 'PARTICIPANT' },
      ],
      checkIns: [
        { id: 'c-h', participantId: 'p-halima', sessionNumber: 1, status: 'COMPLETED', createdAt: OPENED, availableFrom: OPENED, completedAt: OPENED, turns: [{ id: 't-h' }] },
        { id: 'c-e', participantId: 'p-emeka', sessionNumber: 1, status: 'NOT_STARTED', createdAt: OPENED, availableFrom: OPENED, completedAt: null, turns: [] },
      ],
    })) },
  };

  it('names only the people with an answer still open, on check-ins she runs that have not ended', async () => {
    const owing = await whoStillOwesAnAnswer(prisma, 'o1', 'u-ebele');
    expect(owing).toEqual([{ groundId: 'g-fin', participantId: 'p-emeka', name: 'Emeka Nwosu', label: '2026 report: Finance' }]);
  });

  it('says them back by check-in and asks once before anything is sent', async () => {
    const said = theFollowUpSaidBack(await whoStillOwesAnAnswer(prisma, 'o1', 'u-ebele'));
    expect(said).toContain('On 2026 report: Finance, Emeka Nwosu has not answered yet.');
    expect(said).toContain('Shall I send each of them a reminder from you now?');
    expect(theFollowUpSaidBack([])).toMatch(/nobody to remind/);
  });

  it('says what became of each reminder, in plain sentences', () => {
    const said = whatBecameOfTheReminders([{ name: 'Emeka Nwosu', says: 'Nudged at 10:40', nudged: true, channel: 'whatsapp' }, { name: 'Grace Ojo', says: 'Grace is on approved leave, so no nudge was sent.', nudged: false }]);
    expect(said).toContain('I sent a reminder to Emeka Nwosu by WhatsApp.');
    expect(said).toContain('Grace is on approved leave, so no nudge was sent.');
  });
});

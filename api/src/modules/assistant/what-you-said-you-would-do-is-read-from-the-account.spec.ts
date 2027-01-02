import { AssistantService } from './assistant.service';
import { withNothing, table } from '../board/the-persons-record-bed';

/**
 * WHAT YOU SAID YOU WOULD DO, FROM THE ACCOUNT (retest 26, D-12-R26-02, D-20-R26-01, D-12-R23-04).
 *
 * Grace asked "Do I still owe anyone anything?" and read "you said you would withdrawn by Grace ... It is still waiting." of a promise called
 * off on 19 January. Omari asked what he had said he would do and on which day, and read "you said you would do it tomorrow morning". The lane
 * read its own promise rows; it now reads the account's: only an open promise, said as its action, with the day it was said.
 */
const ORG = 'org-pwani';
const OMARI = { id: 'pe-omari', externalId: 'omari', email: 'omari@pwani.test', linkedUserId: 'u-omari' };
const said = (reply: any) => (reply.blocks ?? []).filter((b: any) => b.type === 'text').map((b: any) => b.body).join('\n');
const promise = (id: string, text: string, more: any = {}) => ({ id, groundId: 'g-s20', participantId: 'p-omari', text, outcome: null, whenSaid: null, explicit: true, status: 'UNKNOWN', source: 'CHECK_IN', createdAt: new Date('2027-01-21T09:00:00Z'), updatedAt: new Date('2027-01-21T09:00:00Z'), statedInSession: 1, saidAgainIn: [], saidWordForWord: true, whenSaidWordForWord: true, settledAt: null, settledInCheckInId: null, settledBy: null, settledWords: null, action: null, ...more });

function omaris(action = 'File the KCB and Equity replies') {
  const participants = [{ id: 'p-omari', groundId: 'g-s20', userId: 'u-omari', leftAt: null, partyType: 'PARTICIPANT', user: { firstName: 'Omari', lastName: 'Said' }, ground: { label: 'S20 Audit fieldwork', initiatorId: 'u-zuri', initiator: { firstName: 'Zuri' } } }];
  const prisma = withNothing({
    person: { findFirst: jest.fn(async () => OMARI), findMany: jest.fn(async () => []) },
    commitment: { findMany: jest.fn(async () => []) },
    ground: { findUnique: jest.fn(async () => ({ id: 'g-s20', initiatorId: 'u-zuri', peersVisibleToEachOther: true, participants: participants.map((p) => ({ id: p.id, userId: p.userId })) })) },
    groundParticipant: { findMany: jest.fn(async ({ where }: any = {}) => (where?.awaitingSeat ? [] : participants)) },
    groundCommitment: table([
      promise('k1', 'I will do it tomorrow morning.', { action, whenSaid: 'tomorrow morning' }),
      promise('k2', 'withdrawn by Grace. She is not forwarding the quote.', { status: 'DROPPED', settledAt: new Date('2027-01-19T09:00:00Z') }),
      promise('k3', 'I will call the bank.', { status: 'NOT_DONE', settledAt: new Date('2027-01-20T09:00:00Z') }),
    ]),
    organization: { findUnique: jest.fn(async () => ({ timezone: 'Africa/Nairobi' })) },
    organizationMembership: { findUnique: jest.fn(async () => ({ role: 'MEMBER' })), findMany: jest.fn(async () => []) },
  });
  const svc: any = Object.create(AssistantService.prototype);
  Object.assign(svc, { prisma, waitingForYouToDecide: async () => [], compose: async (r: any) => r });
  return svc;
}

describe('Omari asks what he said he would do, and on which day', () => {
  it('reads the open promise as its action, with the day he said it, and nothing called off or not done', async () => {
    const back = said(await omaris().myCommitments(ORG, OMARI.id, 'What have I said I would do, and on which day did I say it?'));
    expect(back).toBe('On Thursday 21 January, in "S20 Audit fieldwork", you said you would file the KCB and Equity replies tomorrow morning. It is still waiting.');
    expect(back).not.toMatch(/withdrawn|call the bank/);
  });

  it('reads the same where an older record holds his own name in the action', async () => {
    const asked = (svc: any) => svc.myCommitments(ORG, OMARI.id, 'What have I said I would do, and on which day did I say it?').then(said);
    expect(await asked(omaris('Omari Said will file the KCB and Equity replies'))).toBe(await asked(omaris()));
  });
});

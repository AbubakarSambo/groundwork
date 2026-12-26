import { AssistantService } from './assistant.service';
import { withNothing, table } from '../board/the-persons-record-bed';

/**
 * WHAT YOU STILL OWE PEOPLE, FROM THE ACCOUNT (retest 25, D-12-R25-03).
 *
 * Lilian asked "what do I still owe people" on WhatsApp and in Ask and read "You have not said you will do anything that is still waiting",
 * while five people in S3-12 waited on her: the lane read her promises and nothing else. The waits on her now come from the account of each
 * check-in she is in, cut for her, and each person waiting is named where she may read them. A wait that has ended is not said.
 */
const ORG = 'org-pwani';
const LILIAN = { id: 'pe-lilian', externalId: 'lilian', email: 'lilian@pwani.test', linkedUserId: 'u-lilian' };
const said = (reply: any) => (reply.blocks ?? []).filter((b: any) => b.type === 'text').map((b: any) => b.body).join('\n');
const wait = (id: string, from: string, what: string, status = 'WAITING') => ({ id, groundId: 'g-s312', fromParticipantId: from, onParticipantId: 'p-lilian', onLabel: null, what, status, clearedAt: null, workItemId: null, workItem: null, createdAt: new Date('2027-01-18T07:00:00Z'), waitingSince: new Date('2027-01-18T07:00:00Z'), updatedAt: new Date('2027-01-18T07:00:00Z') });

function lilians(peersNamed: boolean) {
  const participants = [
    { id: 'p-lilian', groundId: 'g-s312', userId: 'u-lilian', leftAt: null, partyType: 'PARTICIPANT', ground: { label: 'S3-12 Pump station', initiatorId: 'u-zuri', initiator: { firstName: 'Zuri' } } },
    { id: 'p-daniel', groundId: 'g-s312', userId: 'u-daniel', leftAt: null, partyType: 'PARTICIPANT', nameGiven: null, user: { firstName: 'Daniel', lastName: 'Kiprop' } },
    { id: 'p-esther', groundId: 'g-s312', userId: 'u-esther', leftAt: null, partyType: 'PARTICIPANT', nameGiven: null, user: { firstName: 'Esther', lastName: 'Mumbi' } },
  ];
  const prisma = withNothing({
    person: { findFirst: jest.fn(async () => LILIAN), findMany: jest.fn(async () => []) },
    commitment: { findMany: jest.fn(async () => []) },
    ground: { findUnique: jest.fn(async () => ({ id: 'g-s312', initiatorId: 'u-zuri', peersVisibleToEachOther: peersNamed, participants: participants.map((p) => ({ id: p.id, userId: p.userId })) })) },
    groundParticipant: { findMany: jest.fn(async ({ where }: any = {}) => (where?.awaitingSeat ? [] : where?.id?.in ? participants.filter((p) => where.id.in.includes(p.id)) : participants.filter((p) => p.userId === 'u-lilian'))) },
    groundDependency: table([
      wait('w1', 'p-daniel', 'the approval of the pump invoice'),
      wait('w2', 'p-esther', 'to see the signed delivery note', 'BLOCKING'),
      { ...wait('w3', 'p-esther', 'the site photos'), status: 'RESOLVED', clearedAt: new Date('2027-01-19T07:00:00Z') },
    ]),
    organization: { findUnique: jest.fn(async () => ({ timezone: 'Africa/Nairobi' })) },
    organizationMembership: { findUnique: jest.fn(async () => ({ role: 'MEMBER' })), findMany: jest.fn(async () => []) },
  });
  const svc: any = Object.create(AssistantService.prototype);
  Object.assign(svc, { prisma, waitingForYouToDecide: async () => [], compose: async (r: any) => r });
  return svc;
}

describe('Lilian asks what she still owes people', () => {
  it('reads each person waiting on her, by name, where the people in S3-12 are named to each other', async () => {
    const back = said(await lilians(true).myCommitments(ORG, LILIAN.id, 'what do I still owe people'));
    console.log(`LILIAN ASKS "what do I still owe people" AND READS\n${back}`);
    expect(back).toBe([
      'You have not said you will do anything that is still waiting.',
      '\nOther people are waiting on you for 2 things.',
      '- Daniel Kiprop is waiting on you for the approval of the pump invoice, in "S3-12 Pump station", since Monday 18 January.',
      '- Esther Mumbi is waiting on you to see the signed delivery note, in "S3-12 Pump station", since Monday 18 January.',
    ].join('\n'));
    expect(back).not.toContain('site photos');
  });

  it('and reads "somebody in" the check-in where its people are not named to each other', async () => {
    const back = said(await lilians(false).myCommitments(ORG, LILIAN.id, 'what do I still owe people'));
    expect(back).toContain('- Somebody in S3-12 Pump station is waiting on you for the approval of the pump invoice');
    expect(back).not.toMatch(/Daniel|Esther/);
  });
});

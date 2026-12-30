import { THE_PROJECT_OF_A_DEAL } from '../board/raising-invoices-on-time';
import { theAccountOf } from './the-account';
import { theAccountForThisReader } from './the-account-for-this-reader';
import { theItemSaid } from './the-facts-said';

/**
 * A DEAL WHOSE SIGNED CONTRACT BECAME A PROJECT SAYS ITS CONTRACT IS ON FILE (the Busara recording, B8.4). Jabali sent the signed contract on
 * WhatsApp and Groundwork set the project up from it. The board update still told the chief executive that no signed contract was on file, and
 * to ask Jabali for it, because a deal's own sentences never said so.
 */
const NOW = new Date('2027-12-31T07:00:00Z');
const theSales = (fields: Record<string, unknown>) => ({
  ground: { findUnique: jest.fn(async () => ({ id: 'g-farm', initiatorId: 'u-jabali', peersVisibleToEachOther: true, whoSeesTargets: 'EVERYBODY', scenario: 'SALES', participants: [{ id: 'p-jabali', userId: 'u-jabali' }] })) },
  workItem: { findMany: jest.fn(async () => [{ id: 'w-mavuno', groundId: 'g-farm', kind: 'deal', name: 'Mavuno Demo Trust', stage: 'Won', dueAt: null, ownerParticipantId: 'p-jabali', sourceEntryId: null, createdAt: new Date('2027-10-14T07:00:00Z'), fields }]) },
  checkIn: { findMany: jest.fn(async () => []) }, recordEntry: { findMany: jest.fn(async () => []) }, groundDependency: { findMany: jest.fn(async () => []) },
  itemEvidence: { findMany: jest.fn(async () => []) }, groundDocument: { findMany: jest.fn(async () => []) },
}) as any;
const SAID = 'The signed contract for Mavuno Demo Trust is on file, and its project was set up from it.';
const who = () => 'Jabali Okwiri';

describe('a deal whose signed contract became a project', () => {
  it('says the contract is on file, to Jabali who runs it and to Zawadi, who reads by the chief executive duty', async () => {
    const a = await theAccountOf(theSales({ [THE_PROJECT_OF_A_DEAL]: 'g-savings' }), 'g-farm', NOW);
    expect(theItemSaid(a.items[0], a, who)).toContain(SAID);
    const zawadi = theAccountForThisReader(a, { participantId: null, runsIt: false, outside: true, byDuty: true });
    expect(theItemSaid(zawadi.items[0], zawadi, who)).toContain(SAID);
  });
  it('says nothing of a contract where none was sent', async () => {
    const a = await theAccountOf(theSales({}), 'g-farm', NOW);
    expect(theItemSaid(a.items[0], a, who).join(' ')).not.toMatch(/contract/i);
  });
});

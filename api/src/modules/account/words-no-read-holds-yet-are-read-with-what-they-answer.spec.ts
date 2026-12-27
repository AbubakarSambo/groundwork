import { theAccountOf } from './the-account';
import { whatALineIsAboutSaid } from './the-facts-said';
import { THE_ASSESSMENT_KIND } from '../conversation/the-assessment';

/**
 * WORDS NO READ HOLDS YET ARE READ WITH WHAT THEY ANSWER (recording 10 of the 21 December demo run, F2.6). On Thursday 7 January Tunde was
 * asked "Has the reply come through yet?" about the packaging machinery, and wrote "Done.". A minute later Hajiya Fatima asked "Tell me more
 * about number 1." and was told he still waited on the Ministry of Finance; four minutes later, once the read landed, Ask said done. His
 * words were in the account at once, but tied to no item, because "Done." names none: the read ties them by the question they answer, and
 * the account did not have it. Each message no read holds yet now carries what Groundwork asked just before, and is beside the items that
 * question and its words name, so every writer and Ask read it with the item the moment it is said.
 */
const NOW = new Date('2027-01-07T07:16:30Z');
const QUESTION = 'This takes about ten minutes. You can stop any time.\n\nTunde, the reply on the Import Duty Exemption Certificate for the packaging machinery was due on Tuesday 5 January, which has passed. Has the reply come through yet?';

function theFederalRequests() {
  const items = [
    { id: 'w-packaging', groundId: 'g-federal', kind: 'office item', name: 'Import Duty Exemption Certificate for the packaging machinery', stage: 'Waiting on someone else', dueAt: new Date('2027-01-05T00:00:00Z'), ownerParticipantId: 'p-tunde', sourceEntryId: null, createdAt: new Date('2027-01-04T09:27:23Z'), fields: {} },
    { id: 'w-boiler', groundId: 'g-federal', kind: 'office item', name: 'IDEC application for the boiler parts', stage: 'Waiting on someone else', dueAt: null, ownerParticipantId: 'p-tunde', sourceEntryId: null, createdAt: new Date('2027-01-05T07:18:44Z'), fields: {} },
  ];
  return {
    ground: { findUnique: jest.fn(async () => ({ id: 'g-federal', initiatorId: 'u-fatima', peersVisibleToEachOther: false, whoSeesTargets: 'THEIR_OWN', scenario: 'PULSE_CHECK', participants: [{ id: 'p-fatima', userId: 'u-fatima' }, { id: 'p-tunde', userId: 'u-tunde' }] })) },
    workItem: { findMany: jest.fn(async () => items) },
    checkIn: {
      findMany: jest.fn(async (q: any) => (q?.select?.turns ? [{
        id: 'c-tunde-3', participantId: 'p-tunde', sessionNumber: 3,
        sessionReport: { kind: THE_ASSESSMENT_KIND, version: 1, messages: [], measure: { readyAt: null } },
        turns: [
          { id: 't-asked', role: 'AI', content: QUESTION, createdAt: new Date('2027-01-07T07:15:54.207Z') },
          { id: 't-done', role: 'PERSON', content: 'Done.', createdAt: new Date('2027-01-07T07:15:54.251Z') },
          { id: 't-next', role: 'AI', content: 'So the Ministry of Finance has replied on the packaging machinery IDEC. Did they approve the ₦92,500,000 exemption?', createdAt: new Date('2027-01-07T07:16:03.788Z') },
        ],
      }] : [])),
    },
    recordEntry: { findMany: jest.fn(async () => []) },
    groundDependency: { findMany: jest.fn(async () => []) },
    itemEvidence: { findMany: jest.fn(async () => []) },
    groundDocument: { findMany: jest.fn(async () => []) },
  } as any;
}

describe('words no read holds yet are read with what they answer (recording 10, F2.6)', () => {
  it('Tunde\'s "Done." is beside the packaging machinery, the item the question named, and no other', async () => {
    const a = await theAccountOf(theFederalRequests(), 'g-federal', NOW);
    const packaging = a.items.find((i) => i.id === 'w-packaging')!;
    expect(packaging.saidSince.map((l) => [l.id, l.text, l.answering])).toEqual([['turn-t-done', 'Done.', QUESTION]]);
    expect(a.items.find((i) => i.id === 'w-boiler')!.saidSince).toEqual([]);
  });

  it('a writer or Ask reading his words reads them with the item they are about', async () => {
    const a = await theAccountOf(theFederalRequests(), 'g-federal', NOW);
    expect(whatALineIsAboutSaid('turn-t-done', a, (pid) => (pid === 'p-tunde' ? 'Tunde Adeyemi' : null))).toMatch(/^ \[line turn-t-done, about \[w-packaging\], which the record says stands now as follows: Import Duty Exemption Certificate for the packaging machinery is waiting on somebody else to act, as Tunde Adeyemi said/);
  });
});

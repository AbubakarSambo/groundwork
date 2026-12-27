import { theOfficeItemsOnRecord } from './the-collections-board.service';
import { buildTheOfficeItemsBoard } from './an-offices-open-items';
import { onlyThePatternsThatHold, thePatternsKeptOn, PATTERNS_KEPT } from './the-patterns-in-an-offices-items';

/**
 * A PATTERN READ BEFORE ITS ITEM MOVED IS NOT SERVED (recording 15, F2.3). Tunde said the spare parts IDEC was approved, and the Federal
 * board, built at 8:16am, said in What needs you and Work "Done, as Tunde said, and nothing shows it yet". Its More part, in the same moment,
 * said "Two Import Duty Exemption Certificate applications and the two 40-foot containers ... are all waiting on the Ministry of Finance",
 * and that Tunde had been waiting on the spare parts since 14 October: the pattern was read by the model before the item went Done, and is
 * read again minutes later. A pattern keeps where each item it names stood when it was read, and is served only while they all still do.
 * Rendered for Hajiya Fatima, who runs the check-in, and for Tunde, whose items they are.
 */

const NOW = new Date('2027-01-05T07:16:30Z');
const ZONE = 'Africa/Lagos';
const WAITING = 'Waiting on someone else';
const TITLE = 'Two Import Duty Exemption Certificate applications are both waiting on the Ministry of Finance.';
const SAYS = 'Tunde has been waiting on the Ministry of Finance for the spare parts since Wednesday 14 October 2026, and for the packaging machinery since Tuesday 3 November 2026.';
const thePattern = (spareParts: string) => ({
  tag: 'One sender', title: TITLE, says: SAYS, items: ['w-spare', 'w-pack'], stoodAt: { 'w-spare': spareParts, 'w-pack': WAITING },
});
const item = (id: string, name: string, stage: string, pattern: any) => ({
  id, kind: 'office item', name, stage, ownerParticipantId: 'p-tunde', dueAt: null, createdAt: new Date('2026-10-14T09:00:00Z'), sourceEntryId: null,
  fields: { _stages: [{ stage, on: '2027-01-05T07:16:00Z', by: 'check-in' }], [PATTERNS_KEPT]: [pattern] },
});

function theCheckIn(spareParts: string, readWhenItStood: string) {
  const items = [item('w-spare', 'TED/IDEC/2026/0418 sugar refinery spare parts', spareParts, thePattern(readWhenItStood)), item('w-pack', 'Import Duty Exemption Certificate for the packaging machinery', WAITING, thePattern(readWhenItStood))];
  return {
    ground: { findUnique: jest.fn(async () => ({ id: 'g-fed', label: 'Federal requests', organizationId: 'o-1', initiatorId: 'u-fatima', participants: [] })) },
    organization: { findUnique: jest.fn(async () => ({ timeZone: ZONE })) },
    platformSetting: { findUnique: jest.fn(async () => null) },
    workItem: { findMany: jest.fn(async () => items) },
    recordEntry: { findMany: jest.fn(async () => []) },
    itemEvidence: { findMany: jest.fn(async () => []) },
  } as any;
}
const PEOPLE = [{ id: 'p-fatima', firstName: 'Fatima', isTheLead: true }, { id: 'p-tunde', firstName: 'Tunde', isTheLead: false }];
const READERS = { 'Hajiya Fatima': { runsIt: true, participantId: 'p-fatima' }, Tunde: { runsIt: false, participantId: 'p-tunde' } };

async function theMorePart(spareParts: string, readWhenItStood: string, reader: { runsIt: boolean; participantId: string }) {
  const rows = await theOfficeItemsOnRecord(theCheckIn(spareParts, readWhenItStood), 'g-fed', ZONE);
  return buildTheOfficeItemsBoard({ rows, people: PEOPLE, now: NOW, zone: ZONE, reader }).patterns;
}

describe('a pattern read before its item moved is not served (recording 15, F2.3)', () => {
  for (const [who, reader] of Object.entries(READERS)) {
    it(`${who} reads no "all waiting" beside the spare parts marked Done`, async () => {
      const more = await theMorePart('Done', WAITING, reader);
      expect(more.rows).toEqual([]);
      expect(more.empty).toBe('Nothing has come up again and again across the items yet.');
    });

    it(`${who} reads the pattern while every item it names stands where it stood`, async () => {
      const more = await theMorePart(WAITING, WAITING, reader);
      expect(more.rows.map((r: any) => r.title)).toEqual([TITLE]);
      expect(more.rows[0].says).toContain('since Wednesday 14 October 2026');
    });
  }

  it('a pattern kept before where its items stood was kept is served as it was', () => {
    const { stoodAt: _gone, ...before } = thePattern(WAITING);
    expect(thePatternsKeptOn({ [PATTERNS_KEPT]: [before] }, () => 'Done').map((p) => p.title)).toEqual([TITLE]);
  });

  it('a pattern read now keeps where each item it names stands', () => {
    const [held] = onlyThePatternsThatHold([{ kind: 'One sender', title: TITLE, says: SAYS, items: ['w-spare', 'w-pack'] }],
      [{ id: 'w-spare', timesSaid: 2, stage: 'Done' }, { id: 'w-pack', timesSaid: 2, stage: WAITING }]);
    expect(held.pattern.stoodAt).toEqual({ 'w-spare': 'Done', 'w-pack': WAITING });
  });
});

import { PartyType } from '@prisma/client';
import { boardAs, person } from './the-switchboards-sections-harness';
import { theTargetTheyHaveNotSeenLine } from '../grounds/invited-not-joined-yet';

/**
 * THE KPA GATE PASS (20-day run). Musa Kiprono's target read as if he were working on it, and he had never joined, so he had never seen
 * it. Under it every reader of the board now reads that he has not joined, and so has not seen the target.
 */
const musaNotJoined = { ...person('p-musa', null as any, 'Musa', 'Kiprono'), cameThroughTheLink: false, acceptedAt: null, invitedAt: new Date('2027-01-04T08:00:00Z'), checkIns: [] };
const people = [person('p-thabo', 'u-thabo', 'Thabo', 'Ndlovu', PartyType.INITIATOR), person('p-achieng', 'u-achieng', 'Achieng', 'Oduya'), musaNotJoined];
const kpa = { id: 'o-kpa', groundId: 'g-1', name: 'KPA gate pass renewed', target: null, count: 0, prevCount: 0, ownerParticipantId: 'p-musa', setByParticipantId: 'p-thabo', sortOrder: 0, addedAtSession: 1 };
/* Achieng is not served Musa's own target at all (whose-number-is-whose-business), so she reads nothing of it. */
const READERS = [['Thabo, the lead', 'u-thabo', 'MEMBER']] as const;

describe('a target held by somebody who has not joined yet', () => {
  it('says so in one sentence, with the invitation only where one went', () => {
    expect(theTargetTheyHaveNotSeenLine('Musa Kiprono', true)).toBe('Musa Kiprono has been invited and has not joined yet, so Musa has not seen this target.');
    expect(theTargetTheyHaveNotSeenLine('Musa Kiprono', false)).toBe('Musa Kiprono has not joined yet, so Musa has not seen this target.');
    expect(theTargetTheyHaveNotSeenLine(null, true)).toBeNull();
  });

  it.each(READERS)('%s reads it under the target', async (_who, userId, role) => {
    const board: any = await boardAs({ people, initiatorId: 'u-thabo', objectives: [kpa], checkIns: [], snapshots: [] }, userId, role);
    const row = (board.objectives ?? []).find((o: any) => o.id === 'o-kpa');
    expect(row).toBeTruthy();
    expect(row.notSeenYet).toBe('Musa Kiprono has been invited and has not joined yet, so Musa has not seen this target.');
  });

  it('Achieng, taking part, is not served his target or the line', async () => {
    const board: any = await boardAs({ people, initiatorId: 'u-thabo', objectives: [kpa], checkIns: [], snapshots: [] }, 'u-achieng', 'MEMBER');
    expect(JSON.stringify(board)).not.toMatch(/KPA gate pass|has not seen this target/);
  });

  it('a target held by somebody who has joined says nothing of the kind', async () => {
    const board: any = await boardAs({ people, initiatorId: 'u-thabo', objectives: [{ ...kpa, ownerParticipantId: 'p-achieng' }], checkIns: [], snapshots: [] }, 'u-thabo', 'MEMBER');
    expect(JSON.stringify(board)).not.toMatch(/has not seen this target/);
  });
});

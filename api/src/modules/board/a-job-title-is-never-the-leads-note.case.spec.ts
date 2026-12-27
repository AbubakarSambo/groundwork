import { PartyType } from '@prisma/client';
import { boardAs, person } from './the-switchboards-sections-harness';

/**
 * D-197 (day 02, retest 7). Achieng read "Your note. Freight planner, Nairobi." over Musa's row: the role came from his job title, and she
 * never wrote a note. The board now serves the job title as a job title, and the lead's note only where she wrote one.
 */
const musa = { ...person('p-musa', 'u-musa', 'Musa', 'Kiprono'), roleAsDescribed: null, user: { firstName: 'Musa', lastName: 'Kiprono', jobTitle: 'Freight planner, Nairobi' } };
const hamid = { ...person('p-hamid', 'u-hamid', 'Hamid', 'Qureshi'), roleAsDescribed: 'Runs the Dubai bookings', user: { firstName: 'Hamid', lastName: 'Qureshi', jobTitle: 'Freight planner, Dubai' } };
const people = [person('p-achieng', 'u-achieng', 'Achieng', 'Oduya', PartyType.INITIATOR), musa, hamid];

describe('a job title is never called the lead\'s note', () => {
  it('Achieng reads Musa\'s job title as his job title, and her own note on Hamid as hers', async () => {
    const board: any = await boardAs({ people, initiatorId: 'u-achieng', checkIns: [], snapshots: [] }, 'u-achieng', 'MEMBER');
    const row = (pid: string) => (board.contribution ?? []).find((c: any) => c.participantId === pid);
    expect(row('p-musa')).toMatchObject({ jobTitle: 'Freight planner, Nairobi', remit: null });
    expect(row('p-hamid')).toMatchObject({ jobTitle: 'Freight planner, Dubai', remit: 'Runs the Dubai bookings' });
  });

  it('Musa reads his own job title and never Achieng\'s note on Hamid', async () => {
    const board: any = await boardAs({ people, initiatorId: 'u-achieng', checkIns: [], snapshots: [] }, 'u-musa', 'MEMBER');
    expect(JSON.stringify(board)).not.toContain('Runs the Dubai bookings');
  });
});

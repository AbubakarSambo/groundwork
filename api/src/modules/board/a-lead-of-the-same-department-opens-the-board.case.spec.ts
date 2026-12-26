import { PartyType } from '@prisma/client';
import { boardAs, person } from './the-switchboards-sections-harness';

/**
 * D-326W, ITEM 8. The list offered Thabo the Mombasa road check-in, a lead of his own department runs, once its team report was shared,
 * as People and setup says, and the board still refused him. The board now asks the same rule the list and the check-in's page ask
 * (grounds.mayOpen, who-may-read-this-check-in.ts), and he reads it in Groundwork's own words, never the people's.
 */
const people = [person('p-achieng', 'u-achieng', 'Achieng', 'Oduya', PartyType.INITIATOR), person('p-musa', 'u-musa', 'Musa', 'Kiprono')];
const lines = [{ id: 'r1', participantId: 'p-musa', type: 'PROGRESS', text: 'Booked 6 containers on the Tana for the Thursday sailing.', checkInId: 'c1', createdAt: new Date('2026-09-20T09:00:00Z'), disputedAt: null }];

describe('a lead of the same department opens the board once the rule says so', () => {
  it('Thabo reads the board, in Groundwork\'s own words, once its team report is shared', async () => {
    const board: any = await boardAs({ people, initiatorId: 'u-achieng', checkIns: [], snapshots: [], lines, mayOpen: true } as any, 'u-thabo', 'LEAD');
    expect(board).toBeTruthy();
    expect(JSON.stringify(board)).not.toMatch(/containers|Tana/);
  });

  it('before it is shared, the board is not found for him, as the list and the page say', async () => {
    await expect(boardAs({ people, initiatorId: 'u-achieng', checkIns: [], snapshots: [], lines, mayOpen: false } as any, 'u-thabo', 'LEAD')).rejects.toThrow('That check-in could not be found');
  });
});

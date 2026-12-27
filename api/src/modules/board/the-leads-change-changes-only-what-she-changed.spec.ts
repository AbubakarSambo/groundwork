import { BoardService } from './board.service';
import { whatTheLeadSet } from './what-the-lead-set-stays-set';

/**
 * D-02-R13-04 (retest 13, D2U2): THE LEAD'S CHANGE CHANGES ONLY WHAT SHE CHANGED.
 *
 * Achieng changed the Site of the reefer plugs incident on her board. The save replaced the whole set of details with the one the form
 * sent, so the card lost units 14 and 22, the downtime and her plan, and then said "Nobody has said what happens next." Every detail
 * it left out, the due day and the owner, all unchanged, were marked as hers, so each re-read of the check-in kept them off.
 *
 * Read through the real updateWorkItem: a detail she sends is set, a detail she empties is taken off, every other detail stays, and only
 * what differs from the record is marked as hers.
 */
const DUE = new Date('2027-01-18T00:00:00.000Z');
const REEFER_PLUGS = () => ({
  id: 'w-plugs', groundId: 'g-d2u2', kind: 'incident', name: 'reefer plugs', stage: null, ownerParticipantId: 'p-achieng', dueAt: DUE,
  fields: {
    Site: 'east row, sockets 14 and 22',
    Impact: 'Reefer unit 14 and unit 22 lost power for about 20 minutes each.',
    Downtime: 'The downtime is about 20 minutes each.',
    'Next step': 'If the electrician does not come, Achieng calls Powerline\'s on-call man.',
    'Where it stands': 'The plugs tripped twice overnight.',
    _risk: { key: 'r-plugs' },
  } as Record<string, unknown>,
});

function theBoard(item: any) {
  const written: any[] = [];
  const prisma: any = {
    ground: { findUnique: jest.fn(async () => ({ id: 'g-d2u2', initiatorId: 'u-achieng', kindOfWork: 'distribution operations', workStages: null, participants: [{ id: 'p-achieng' }, { id: 'p-musa' }] })) },
    workItem: {
      findFirst: jest.fn(async () => item),
      update: jest.fn(async ({ data }: any) => { written.push(data); return { ...item, ...data }; }),
      findMany: jest.fn(async () => []),
    },
  };
  const svc = new BoardService(prisma, {} as any, {} as any, {} as any);
  return { svc, written };
}

describe('the lead\'s change to a record changes only what she changed', () => {
  it('a new Site keeps the units, the downtime, her plan and where it stands, and only the Site is hers', async () => {
    const { svc, written } = theBoard(REEFER_PLUGS());
    /* What the form sends: the one detail she changed, and the owner and due day as they already were. */
    await svc.updateWorkItem('g-d2u2', 'w-plugs', 'u-achieng', { fields: { Site: 'east row, sockets 14 and 22 by the wash bay' }, ownerParticipantId: 'p-achieng', due: '2027-01-18' });
    const fields = written[0].fields;
    console.log(`THE REEFER PLUGS INCIDENT AFTER ACHIENG CHANGES THE SITE\n${JSON.stringify(fields, null, 1)}`);
    expect(fields.Site).toBe('east row, sockets 14 and 22 by the wash bay');
    expect(fields.Impact).toBe('Reefer unit 14 and unit 22 lost power for about 20 minutes each.');
    expect(fields.Downtime).toBe('The downtime is about 20 minutes each.');
    expect(fields['Next step']).toBe('If the electrician does not come, Achieng calls Powerline\'s on-call man.');
    expect(fields['Where it stands']).toBe('The plugs tripped twice overnight.');
    expect(fields._risk).toEqual({ key: 'r-plugs' });
    expect(whatTheLeadSet(fields)).toEqual({ details: ['Site'] });
  });

  it('a detail she empties is taken off and is hers, and a due day she moves is hers', async () => {
    const { svc, written } = theBoard(REEFER_PLUGS());
    await svc.updateWorkItem('g-d2u2', 'w-plugs', 'u-achieng', { fields: { 'Where it stands': '' }, due: '2027-01-21' });
    const fields = written[0].fields;
    expect(fields['Where it stands']).toBeUndefined();
    expect(fields.Impact).toBe('Reefer unit 14 and unit 22 lost power for about 20 minutes each.');
    expect(whatTheLeadSet(fields)).toEqual({ details: ['Where it stands'], due: true });
  });
});

import { PrismaClient } from '@prisma/client';
import { NOT_A_QUIET_CLOSE } from './an-answer-includes-a-refusal';

/*
 * D-17-R1-01 (20-day run, retest 1, day 17). Lilian runs "S12 Mto Mawe pump" and never answers it. Her set-up row is kept done, with no
 * turns, and her weekly report said "You checked in this week, and nothing you said is on the record yet." Every count of check-ins made
 * reads NOT_A_QUIET_CLOSE, so the set-up row is left out there, once, for every page and report that reads it.
 */
describe('D-17-R1-01: a lead who only runs a check-in is never counted as having answered it', () => {
  it('the filter every count of check-ins made reads leaves the set-up row out', () => {
    expect(NOT_A_QUIET_CLOSE.isSetup).toBe(false);
  });

  const url = process.env.GW_BED_DATABASE_URL;
  (url ? it : it.skip)('on the bed: Lilian’s done set-up row on S12 Mto Mawe pump is not a check-in made', async () => {
    const prisma = new PrismaClient({ datasources: { db: { url } } });
    try {
      const made = await prisma.checkIn.findMany({
        where: { groundId: '6b1615d5-cb93-4161-a38f-e84e572e1bd3', status: 'COMPLETED', AND: [NOT_A_QUIET_CLOSE] } as any,
        select: { participantId: true },
      });
      expect(made.map((m) => m.participantId)).not.toContain('ab553c3f-5c82-448e-a482-37b1f8a77cf9');
    } finally {
      await prisma.$disconnect();
    }
  });
});

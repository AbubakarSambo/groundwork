import { boardAs, answered, AMINA, RUKIA } from './the-switchboards-sections-harness';
import { YOUR_FULL_REPORT_IS_COMING } from './board.service';
import { aReadIsUnderWay } from '../conversation/the-read-is-owed';

/**
 * "YOUR FULL REPORT IS READY IN A MOMENT." (Hafsah, 3 November evening). After "Send N invitations" Amina lands on the board at once, while
 * setup's report is still being written after the save. She reads the line while the read of her set-up is under way; Rukia never reads it;
 * and a report that never came does not leave the line standing.
 *
 * Changed 20 December 2026 (one-source audit, R5): the line is said from the one owner of reads under way (conversation/the-read-is-owed.ts,
 * aReadIsUnderWay, which the save says it to), not guessed from a set-up with no report saved in the last five minutes. So the bed says the
 * read is under way, as the save does, and the set-up session is found by its id.
 */
const checkIns = [answered('p-rukia', 1), answered('p-baraka', 1)];
const GROUND = 'g-1';
const HER_SETUP = 'c-setup-amina';
const herSetup = (takesPart = true) => ({
  prismaExtras: {
    /* Changed in recording 19 (F1): the line names My work, which only a lead who takes part has, so her row says whether she does. */
    groundParticipant: { findFirst: jest.fn(async (args: any) => (takesPart && args?.where?.userId === 'u-amina' && args?.where?.managingOnly === false ? { id: 'p-amina' } : null)) },
    checkIn: {
      findMany: jest.fn(async () => structuredClone(checkIns)),
      aggregate: jest.fn(async () => ({ _max: { sessionNumber: 1 } })),
      findUnique: jest.fn(async () => null),
      count: jest.fn(async () => 0),
      findFirst: jest.fn(async (args: any) => (args?.where?.isSetup === true && args?.where?.participant?.userId === 'u-amina' ? { id: HER_SETUP } : null)),
    },
  },
  checkIns,
});

describe('the lead\'s board while setup\'s full report is being written', () => {
  it('Amina reads "The report on what you set up will be in My work in a moment." straight after sending the invitations', async () => {
    const done = aReadIsUnderWay({ groundId: GROUND, participantId: null, checkInId: HER_SETUP });
    try {
      const b = await boardAs(herSetup() as any, ...AMINA);
      expect(b.fullReportComing).toBe('The report on what you set up will be in My work in a moment.');
      expect(YOUR_FULL_REPORT_IS_COMING).toBe('The report on what you set up will be in My work in a moment.');
    } finally { done(); }
  });

  it('the line is gone once the read of her set-up has run, whether or not a report came of it', async () => {
    const done = aReadIsUnderWay({ groundId: GROUND, participantId: null, checkInId: HER_SETUP });
    done();
    expect((await boardAs(herSetup() as any, ...AMINA)).fullReportComing).toBeUndefined();
  });

  it('a read under way of somebody else\'s check-in is not her set-up', async () => {
    const done = aReadIsUnderWay({ groundId: GROUND, participantId: 'p-rukia', checkInId: 'c1-p-rukia' });
    try {
      expect((await boardAs(herSetup() as any, ...AMINA)).fullReportComing).toBeUndefined();
    } finally { done(); }
  });

  it('Rukia, who checks in, never reads it', async () => {
    const done = aReadIsUnderWay({ groundId: GROUND, participantId: null, checkInId: HER_SETUP });
    try {
      const b = await boardAs(herSetup() as any, ...RUKIA);
      expect(JSON.stringify(b)).not.toContain('The report on what you set up will be in My work in a moment.');
    } finally { done(); }
  });

  /* Recording 19, F1: Abubakar set up both check-ins with no part in either, and read that the report would be in My work, which he has not. */
  it('a lead who takes no part in it never reads it', async () => {
    const done = aReadIsUnderWay({ groundId: GROUND, participantId: null, checkInId: HER_SETUP });
    try {
      expect((await boardAs(herSetup(false) as any, ...AMINA)).fullReportComing).toBeUndefined();
    } finally { done(); }
  });
});

import { clearTheWaitsTheRecordEnds, theWaitsRewordedMadeSafe, WAIT_OVER_PROMPT, type AWaitToJudge, type AWitness } from './a-wait-is-over-from-what-it-means';

/**
 * A WAIT NAMED WRONGLY IS REWORDED, NEVER ENDED (retest 22, D-12-R22-02).
 *
 * Daniel waited on Lilian for "approval of 8,500 shillings to buy a replacement pump controller for Chemka 2". He told Ask there is no
 * controller to buy and the 8,500 he needs approved is for a pressure switch. The one reading of waits ended the wait, Ask told him "I have
 * ended the wait", and the approval he still needs went from Lilian's board. The same reading now rewrites what the wait is for, from his
 * line, and keeps it open; Ask is told it was reworded, never that it ended.
 */
const ON = new Date('2027-01-18T09:30:00Z');
const DANIELS: AWaitToJudge = { id: '6fb52d68', groundId: 'g-kiosk', fromParticipantId: 'p-daniel', onParticipantId: 'p-lilian', onLabel: null, what: 'approval of 8,500 shillings to buy a replacement pump controller for Chemka 2', then: 'The replacement pump controller can be bought and Chemka 2 can pump again', createdAt: ON };
const HIS_WORD: AWitness = { id: 'correction', who: 'Daniel', kind: 'correction', where: 'what they told Groundwork', on: new Date('2027-01-19T02:39:00Z'), text: 'There is no controller to buy. What I need approved is 8,500 for a pressure switch, the controller is fine.', byUserId: 'u-daniel' };

describe('a wait named wrongly is reworded, never ended (D-12-R22-02)', () => {
  it('the reading is told a wait for the wrong thing is not over, and how to reword it', () => {
    expect(WAIT_OVER_PROMPT).toContain('A wait is not over when a later line only says the thing was named wrongly and the same need stands for the right thing');
  });

  it('only a wait it was handed, not ended, with a line it was handed, and a new description', () => {
    const raw = { over: [], reworded: [{ waitId: '6fb52d68', shownBy: 'correction', what: 'approval of 8,500 shillings to buy a pressure switch for Chemka 2.', then: 'The pressure switch can be bought and Chemka 2 can pump again.' }] };
    expect(theWaitsRewordedMadeSafe(raw, [DANIELS], [HIS_WORD], [])).toEqual([{ id: '6fb52d68', what: 'approval of 8,500 shillings to buy a pressure switch for Chemka 2', then: 'The pressure switch can be bought and Chemka 2 can pump again', witnessId: 'correction' }]);
    /* Rewritten whole (retest 23, D-12-R23-01): where the line says nothing of what follows, the old "then" goes with the old "what". */
    expect(theWaitsRewordedMadeSafe({ reworded: [{ waitId: '6fb52d68', shownBy: 'correction', what: 'approval of 8,500 for a pressure switch', then: '' }] }, [DANIELS], [HIS_WORD], [])[0].then).toBeNull();
    expect(theWaitsRewordedMadeSafe(raw, [DANIELS], [HIS_WORD], [{ id: '6fb52d68', clearedAt: ON, witnessId: 'correction' }])).toEqual([]);
    expect(theWaitsRewordedMadeSafe({ reworded: [{ waitId: 'made-up', shownBy: 'correction', what: 'x' }] }, [DANIELS], [HIS_WORD], [])).toEqual([]);
    expect(theWaitsRewordedMadeSafe({ reworded: [{ waitId: '6fb52d68', shownBy: 'l-made-up', what: 'x' }] }, [DANIELS], [HIS_WORD], [])).toEqual([]);
  });

  it('Daniel’s wait stays open on Lilian’s board, now for the pressure switch, and Ask says it was changed, not ended', async () => {
    const wait = { ...DANIELS, status: 'BLOCKING', clearedAt: null as Date | null, sourceCheckInId: null, waitingSince: null, dueSaid: null };
    const prisma: any = {
      ground: { findUnique: jest.fn(async () => ({ organizationId: 'o1' })), findMany: jest.fn(async () => [{ id: 'g-kiosk', scenario: 'TEAM_UPDATES', label: 'S3-12 Chemka kiosk handover' }]) },
      groundDependency: {
        findMany: jest.fn(async () => (wait.clearedAt ? [] : [wait])),
        updateMany: jest.fn(async ({ data }: any) => { Object.assign(wait, data); return { count: 1 }; }),
      },
      groundParticipant: { findMany: jest.fn(async () => [
        { id: 'p-daniel', groundId: 'g-kiosk', userId: 'u-daniel', user: { firstName: 'Daniel', lastName: 'Kipkorir' } },
        { id: 'p-lilian', groundId: 'g-kiosk', userId: 'u-lilian', user: { firstName: 'Lilian', lastName: 'Chebet' } },
      ]) },
      recordEntry: { findMany: jest.fn(async () => []) },
      directMessage: { findMany: jest.fn(async () => []) },
    };
    const engine = { extract: jest.fn(async () => ({ over: [], reworded: [{ waitId: '6fb52d68', shownBy: 'correction', what: 'approval of 8,500 shillings to buy a pressure switch for Chemka 2', then: 'The pressure switch can be bought and Chemka 2 can pump again' }] })) };
    const read = await clearTheWaitsTheRecordEnds(prisma, engine, null, 'g-kiosk', [HIS_WORD]);
    expect([...(read ?? [])]).toEqual([]);
    expect(read?.reworded?.map((r) => r.id)).toEqual(['6fb52d68']);
    expect(wait.status).toBe('BLOCKING');
    expect(wait.clearedAt).toBeNull();
    expect(wait.what).toBe('approval of 8,500 shillings to buy a pressure switch for Chemka 2');
    /* The Blockers row reads "then": it no longer says the controller can be bought (retest 23, D-12-R23-01). */
    expect((wait as any).then).toBe('The pressure switch can be bought and Chemka 2 can pump again');
    expect(String((engine.extract.mock.calls[0] as any[])[1][0].content)).toContain('and once it ends "The replacement pump controller can be bought and Chemka 2 can pump again"');

    /* Changed 22 December (BB4, D-02-R22-01): the check is no longer told which waits were reworded so it can say so; the reply is written after
       the writes from the rows changed, and the rendered reply for Daniel is in the-reply-to-a-correction-is-written-from-the-writes.spec.ts. */
  });
});

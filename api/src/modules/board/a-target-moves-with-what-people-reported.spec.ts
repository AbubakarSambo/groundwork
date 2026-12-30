import { BoardListener } from './board.listener';
import { onlyWhatIsWorthOffering, whatToDoWithTheRead, theNumberItProves, theLinesItRestsOn, theQuestion, WHAT_THE_RECORD_SAYS_PROMPT, type ALineOnRecord } from './what-the-record-says-a-number-is';
import { theForecast } from './the-switchboards-own-sections';
import { theTargetsNow, whereEachThingStandsNow, whereEachTargetStandsSaid } from './where-each-thing-stands-now';

/**
 * A TARGET MOVES WITH WHAT PEOPLE REPORTED (Msingi round 3, U17 and N12; test data only, no model is called).
 *
 * Baraka's check-in aims to move 4 depots onto Ledgerline. Nairobi, Nakuru and Kisumu were each said live, one a week, each with proof,
 * and the report and Ask both said three are live. The board said "0 of 4. Behind" and "It has not moved since check-in 1", because the
 * read of a target saw one round's lines at a time and kept a number only where one line held it. The count is where things stand now:
 * it is read from the whole record to the round, and it can rest on several lines, each one thing done. It lands on the goal row, the
 * one owner every page reads.
 */
const NAIROBI = 'Nairobi went live on 26 October with sign-off from Owen.';
const NAKURU = 'Nakuru went live on 2 November.';
const KISUMU = 'Kisumu went live on 9 November.';
const DEPOTS = { id: 'o-depots', name: 'Move 4 depots (Nairobi, Nakuru, Kisumu and Mombasa) onto Ledgerline', target: 4, count: 0, prevCount: 0, ownerParticipantId: null, suggestedCount: null, suggestedSaid: null } as any;
const withProof = (text: string): ALineOnRecord => ({ text, who: 'p-tobi', saidByTheLead: false, kind: 'PROGRESS', proven: Infinity });
const saidOnly = (text: string): ALineOnRecord => ({ text, who: 'p-tobi', saidByTheLead: false, kind: 'PROGRESS', proven: null });
const THREE = { objectiveId: 'o-depots', count: 3, said: KISUMU, restsOn: [NAIROBI, NAKURU, KISUMU] };

describe('the depots Baraka is moving onto Ledgerline', () => {
  it('three depots said live with proof, one a week, are 3 of 4 on the goal', () => {
    const lines = [withProof(NAIROBI), withProof(NAKURU), withProof(KISUMU)];
    expect(onlyWhatIsWorthOffering([THREE], [DEPOTS], lines)).toEqual([THREE]);
    expect(whatToDoWithTheRead(THREE, DEPOTS, lines)).toBe('land');
    expect(theNumberItProves(THREE, theLinesItRestsOn(THREE, lines))).toBe(3);
  });

  it('a count resting on a line nobody said, or on more than its lines say, is dropped', () => {
    const lines = [withProof(NAIROBI), withProof(KISUMU)];
    expect(theLinesItRestsOn(THREE, lines)).toBeNull();
    expect(onlyWhatIsWorthOffering([THREE], [DEPOTS], lines)).toEqual([]);
    expect(onlyWhatIsWorthOffering([{ objectiveId: 'o-depots', count: 3, said: KISUMU, restsOn: [NAIROBI, KISUMU] }], [DEPOTS], lines)).toEqual([]);
  });

  it('where one depot rests on their word alone, it is still not counted (proof given counts)', () => {
    const lines = [withProof(NAIROBI), saidOnly(NAKURU), withProof(KISUMU)];
    expect(whatToDoWithTheRead(THREE, DEPOTS, lines)).toBe('offer');
  });

  it('the model is asked for where it stands now, from everything said so far, with every line it rests on', () => {
    const q = theQuestion([DEPOTS], [{ text: NAIROBI, who: null }, { text: KISUMU, who: null }]);
    expect(q).toContain('WHAT PEOPLE HAVE SAID SO FAR, OLDEST FIRST');
    expect(q).toContain(NAIROBI);
    expect(WHAT_THE_RECORD_SAYS_PROMPT).toContain('each thing reported done counts once');
    expect(WHAT_THE_RECORD_SAYS_PROMPT).toContain('every line the number rests on');
  });

  it('when round 4 closes, the record from round 1 on is read, and the goal and round 4 read 3', async () => {
    const update = jest.fn(() => Promise.resolve({}));
    const updateMany = jest.fn(() => Promise.resolve({ count: 1 }));
    const row = (text: string, sessionNumber: number) => ({ text, type: 'PROGRESS', participantId: 'p-tobi', checkIn: { sessionNumber }, participant: { partyType: 'PARTICIPANT' }, recallBased: false, anchoredDocumentId: 'd-signoff', anchoredOrigin: 'photo' });
    const prisma: any = {
      groundObjective: { findMany: jest.fn(async () => [DEPOTS]), update },
      recordEntry: {
        /* Changed for fix plan 16, V1: the whole record is read as it stands now, never only to the round being read. */
        findMany: jest.fn(async (args: any) => (args?.where?.replacedAt === null && args?.where?.checkIn === undefined ? [row(NAIROBI, 1), row(NAKURU, 2), row(KISUMU, 4)] : [])),
      },
      ground: { findUnique: jest.fn(async () => null), update: jest.fn(async () => ({})) },
      groundObjectiveSnapshot: { updateMany },
    };
    const asked: string[] = [];
    const model: any = {
      extract: jest.fn(async (_p: string, m: any[]) => { asked.push(String(m?.[0]?.content ?? '')); return { numbers: [THREE] }; }),
      respond: jest.fn(async () => null),
    };
    await new BoardListener(prisma, model).onRoundCompleted({ groundId: 'g-msingi', sessionNumber: 4, participantCount: 5 } as any);
    expect(asked.some((q) => q.includes(NAIROBI) && q.includes(KISUMU))).toBe(true);
    expect(update).toHaveBeenCalledWith(expect.objectContaining({ where: { id: 'o-depots' }, data: expect.objectContaining({ count: 3, suggestedSaid: KISUMU }) }));
    expect(updateMany).toHaveBeenCalledWith({ where: { groundId: 'g-msingi', objectiveId: 'o-depots', sessionNumber: 4 }, data: { count: 3 } });
  });

  it('and what Baraka reads under where this is heading says it moved, not that it has not', () => {
    const [f] = theForecast([{ id: 'o-depots', about: 'Move 4 depots onto Ledgerline', target: 4, ownerParticipantId: null, direction: 'AIM' }], [
      { objectiveId: 'o-depots', sessionNumber: 1, count: 1 },
      { objectiveId: 'o-depots', sessionNumber: 3, count: 3 },
    ], 4);
    expect(f.says).toBe('If it keeps moving at the pace it has since check-in 1, it would be about 4 by check-in 4, against an aim of 4.');
    expect(f.says).not.toMatch(/has not moved/);
  });
});

/**
 * A TARGET STANDS WHERE THE LATEST LINE ABOUT IT SAYS (20-day run, retest 15, fix plan 15, U1; test data only, no model is called).
 *
 * D2U2 Kitengela yard. Achieng said on 14 January "Wairimu says reefer downtime this week was 6 hours.", and on 16 January "Reefer downtime
 * for the week came to 4 hours". The board, the risk card and Ask said 6, because the read gave the target two figures and the first was
 * kept, and once 6 was on the row her 4 was older than the row and could never land. Her overtime stood at 0 beside her own "it's 730".
 * The figure is now the latest line that stands, read once, and every page reads it through where-each-thing-stands-now.ts.
 */
describe('a target stands where the latest line about it says (D2U2)', () => {
  const SIX = 'Wairimu says reefer downtime this week was 6 hours.';
  const FOUR = 'I called her. Reefer downtime for the week came to 4 hours, 2 from the genset trip and 2 from the cold room power cut.';
  const OLD_58 = 'Hamid is on 58 containers.';
  const ALL_60 = 'Hamid has hit all 60 containers.';
  const IT_IS_730 = "Hmm no wait, I've misread the sheet, it's 730, Kamau's Saturday shift was on the back page.";
  const DOWNTIME = { id: 'o-reefer', groundId: 'g-d2u2', name: 'Reefer plug-in downtime a week', target: 4, unit: 'hours', direction: 'LIMIT', ownerParticipantId: 'p-wairimu', isADecisionAboutAPerson: false };
  const OVERTIME = { id: 'o-overtime', groundId: 'g-d2u2', name: 'Yard overtime a week', target: 900, unit: 'dollars', direction: 'LIMIT', ownerParticipantId: null, isADecisionAboutAPerson: false };
  const CONTAINERS = { id: 'o-containers', groundId: 'g-d2u2', name: 'Containers stuffed and sealed at Kitengela', target: 60, unit: 'containers', direction: null, ownerParticipantId: 'p-hamid', isADecisionAboutAPerson: false };
  const line = (text: string, at: string, replacedAt: string | null = null) => ({ text, type: 'PROGRESS', createdAt: new Date(at), participantId: 'p-achieng', participant: { partyType: 'INITIATOR' }, recallBased: true, aboutParticipantId: null, standing: 'said', replacedAt: replacedAt ? new Date(replacedAt) : null });

  /** The check-in's record and targets, kept in memory, so what the listener writes is what the owner then reads. */
  function theYard(rows: ReturnType<typeof line>[], targets: Record<string, any>) {
    const prisma: any = {
      groundObjective: {
        findMany: jest.fn(async () => Object.values(targets)),
        update: jest.fn(async ({ where, data }: any) => Object.assign(targets[where.id], data)),
      },
      recordEntry: {
        /* The where-clause decides, as the database would: a line a later word replaced is not read where the reader asks for current words. */
        findMany: jest.fn(async ({ where }: any) => rows.filter((r: any) => (!('replacedAt' in (where ?? {})) || r.replacedAt === null) && (where?.checkIn?.sessionNumber?.lte == null || (r.checkIn?.sessionNumber ?? 0) <= where.checkIn.sessionNumber.lte))),
      },
      ground: { findUnique: jest.fn(async () => ({ id: 'g-d2u2', organizationId: 'org-baraka', kindOfWork: 'a yard', workStages: null })), update: jest.fn(async () => ({})) },
      groundObjectiveSnapshot: { updateMany: jest.fn(async () => ({ count: 1 })) },
      workItem: { findMany: jest.fn(async () => []) },
    };
    return prisma;
  }

  it('where the read gives a target two figures, the one said last lands, and the writers are told 4 hours, within the limit', async () => {
    const targets = { 'o-reefer': { ...DOWNTIME, count: 0, prevCount: 0, suggestedCount: null, suggestedSaid: null, updatedAt: new Date('2027-01-13T00:00:00Z') } };
    const prisma = theYard([line(SIX, '2027-01-14T06:49:57Z'), line(FOUR, '2027-01-16T05:53:49Z')], targets);
    const model: any = { extract: jest.fn(async () => ({ numbers: [{ objectiveId: 'o-reefer', count: 6, said: SIX }, { objectiveId: 'o-reefer', count: 4, said: FOUR }] })), respond: jest.fn(async () => null) };
    await new BoardListener(prisma, model).onRoundCompleted({ groundId: 'g-d2u2', sessionNumber: 3, participantCount: 5 } as any);
    const now = await whereEachThingStandsNow(prisma, 'g-d2u2');
    const said = whereEachTargetStandsSaid(now.targets, (t) => t, () => 'Wairimu Kamau');
    expect(said).toContain('- Reefer plug-in downtime a week: 4 hours, against a limit of 4 hours, so it is within the limit, held by Wairimu Kamau.');
    expect(said).not.toMatch(/\b6 hours\b/);
  });

  it('a count read from her first word gives way to her later word, though the row was written after she said it', async () => {
    /* As on the bed: 6 landed at 14:32 on 17 January from the line of 14 January, read at round 3. She said it about Wairimu, so the line
       is not kept beside the figure, and the row is newer than her 4 of 16 January. */
    const targets = { 'o-reefer': { ...DOWNTIME, count: 6, prevCount: 0, suggestedCount: null, suggestedSaid: null, suggestedAtSession: 3, updatedAt: new Date('2027-01-17T14:32:57Z') } };
    const prisma = theYard([line(SIX, '2027-01-14T06:49:57Z'), line(FOUR, '2027-01-16T05:53:49Z')], targets);
    const model: any = { extract: jest.fn(async () => ({ numbers: [{ objectiveId: 'o-reefer', count: 4, said: FOUR }] })), respond: jest.fn(async () => null) };
    await new BoardListener(prisma, model).onRoundCompleted({ groundId: 'g-d2u2', sessionNumber: 13, participantCount: 5 } as any);
    expect((await theTargetsNow<any>(prisma, { groundId: 'g-d2u2' }))[0]).toMatchObject({ count: 4, suggestedSaid: FOUR, suggestedAtSession: 13 });
  });

  it('a count she typed on the board after both lines is hers, and an earlier line does not move it', async () => {
    const targets = { 'o-reefer': { ...DOWNTIME, count: 5, prevCount: 6, suggestedCount: null, suggestedSaid: null, suggestedAtSession: null, updatedAt: new Date('2027-01-17T09:00:00Z') } };
    const prisma = theYard([line(SIX, '2027-01-14T06:49:57Z'), line(FOUR, '2027-01-16T05:53:49Z')], targets);
    const model: any = { extract: jest.fn(async () => ({ numbers: [{ objectiveId: 'o-reefer', count: 4, said: FOUR }] })), respond: jest.fn(async () => null) };
    await new BoardListener(prisma, model).onRoundCompleted({ groundId: 'g-d2u2', sessionNumber: 13, participantCount: 5 } as any);
    expect(prisma.groundObjective.update).not.toHaveBeenCalled();
    expect((await theTargetsNow<any>(prisma, { groundId: 'g-d2u2' }))[0].count).toBe(5);
  });

  it('overtime stands at the 730 she gave, not at a 0 nobody said', async () => {
    const targets = { 'o-overtime': { ...OVERTIME, count: 0, prevCount: 0, suggestedCount: null, suggestedSaid: null, updatedAt: new Date('2026-12-20T19:04:29Z') } };
    const prisma = theYard([line('Overtime for the week was 760 dollars.', '2027-01-14T21:00:45Z'), line(IT_IS_730, '2027-01-16T05:08:21Z')], targets);
    const model: any = { extract: jest.fn(async () => ({ numbers: [{ objectiveId: 'o-overtime', count: 730, said: IT_IS_730 }] })), respond: jest.fn(async () => null) };
    await new BoardListener(prisma, model).onRoundCompleted({ groundId: 'g-d2u2', sessionNumber: 3, participantCount: 5 } as any);
    const said = whereEachTargetStandsSaid((await whereEachThingStandsNow(prisma, 'g-d2u2')).targets, (t) => t, () => null);
    expect(said).toContain('- Yard overtime a week: 730 dollars, against a limit of 900 dollars, so it is within the limit.');
  });

  /* D-02-R16-01 (retest 16): a data step read Achieng's check-in 4 again, the read saw the record only to round 4, and her 1,080 dollars of
     that day landed over the 730 she gave in check-in 11. Whichever round is read, the record is read as it stands now. */
  it('reading an old check-in again leaves overtime at the 730 she gave after it, never her 1,080 of that day', async () => {
    const ONE_080 = 'Overtime came in at 1,080 dollars for the week.';
    const targets = { 'o-overtime': { ...OVERTIME, count: 730, prevCount: 0, suggestedCount: null, suggestedSaid: IT_IS_730, suggestedAtSession: 11, updatedAt: new Date('2027-01-16T06:00:00Z') } };
    const rows = [{ ...line(ONE_080, '2027-01-13T20:00:00Z'), checkIn: { sessionNumber: 4 } }, { ...line(IT_IS_730, '2027-01-16T05:08:21Z'), checkIn: { sessionNumber: 11 } }];
    const prisma = theYard(rows as any, targets);
    const model: any = { extract: jest.fn(async (_p: string, m: any[]) => ({ numbers: [{ objectiveId: 'o-overtime', count: 1080, said: ONE_080 }, ...(String(m?.[0]?.content ?? '').includes(IT_IS_730) ? [{ objectiveId: 'o-overtime', count: 730, said: IT_IS_730 }] : [])] })), respond: jest.fn(async () => null) };
    await new BoardListener(prisma, model).onRoundCompleted({ groundId: 'g-d2u2', sessionNumber: 4, participantCount: 5 } as any);
    expect((await theTargetsNow<any>(prisma, { groundId: 'g-d2u2' }))[0].count).toBe(730);
    /* And round 4's own snapshot is not moved by a figure said in a later round. */
    expect(prisma.groundObjectiveSnapshot.updateMany).not.toHaveBeenCalled();
  });

  it('a line she later replaced is never read as where a target stands: Hamid is at 60, never 58', async () => {
    const targets = { 'o-containers': { ...CONTAINERS, count: 60, prevCount: 14, suggestedCount: null, suggestedSaid: ALL_60, updatedAt: new Date('2027-01-16T02:01:01Z') } };
    const prisma = theYard([line(OLD_58, '2027-01-16T00:18:10Z', '2027-01-16T01:44:10Z'), line(ALL_60, '2027-01-16T01:44:10Z')], targets);
    const asked: string[] = [];
    const model: any = { extract: jest.fn(async (_p: string, m: any[]) => { asked.push(String(m?.[0]?.content ?? '')); return { numbers: [{ objectiveId: 'o-containers', count: 58, said: OLD_58 }] }; }), respond: jest.fn(async () => null) };
    await new BoardListener(prisma, model).onRoundCompleted({ groundId: 'g-d2u2', sessionNumber: 3, participantCount: 5 } as any);
    expect(asked.join(' ')).not.toContain(OLD_58);
    expect((await theTargetsNow<any>(prisma, { groundId: 'g-d2u2' }))[0].count).toBe(60);
  });
});

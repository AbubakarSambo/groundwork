import { inTheOrderSaid } from './the-order-things-were-said';
import { BoardListener } from '../board/board.listener';
import { theTargetsNow } from '../board/where-each-thing-stands-now';
import { A_LATER_FIGURE_IS_A_CORRECTION, ONLY_THE_SAME_THING, THE_ASSESSMENT_PROMPT, theCalendarWeekOf } from './the-assessment';

/*
 * Fix plan 16, V1 (D-02-R16-01). Achieng's one message on 16 January, "710, the 640 was before Friday's late loading. Hmm no wait, I've misread
 * the sheet, it's 730, Kamau's Saturday shift was on the back page.", became two lines with one moment. Which one was "the latest" was left
 * to the order the database gave them. It is the order she said them in.
 */
const MOMENT = new Date('2027-01-16T05:08:21.072Z');
const MESSAGE = "710, the 640 was before Friday's late loading. Hmm no wait, I've misread the sheet, it's 730, Kamau's Saturday shift was on the back page.";
const IT_IS_730 = "Hmm no wait, I've misread the sheet, it's 730, Kamau's Saturday shift was on the back page.";
const SEVEN_TEN = "710, the 640 was before Friday's late loading.";
const turns = { findMany: jest.fn(async () => [{ checkInId: 'c-11', createdAt: MOMENT, content: MESSAGE }]) };

describe('lines said in one message are in the order she said them', () => {
  it('the 730 comes after the 710 whichever the database gives first, and is said a moment later', async () => {
    const rows = [{ id: 'a', text: IT_IS_730, createdAt: MOMENT, checkInId: 'c-11' }, { id: 'b', text: SEVEN_TEN, createdAt: MOMENT, checkInId: 'c-11' }];
    const ordered = await inTheOrderSaid({ conversationTurn: turns }, rows);
    expect(ordered.map((r) => r.id)).toEqual(['b', 'a']);
    expect(ordered[1].saidAt.getTime()).toBeGreaterThan(ordered[0].saidAt.getTime());
  });

  it('overtime lands at the 730, not the 710 said in the same message', async () => {
    const targets: Record<string, any> = { 'o-overtime': { id: 'o-overtime', groundId: 'g-d2u2', name: 'Yard overtime a week', target: 900, unit: 'dollars', direction: 'LIMIT', ownerParticipantId: null, isADecisionAboutAPerson: false, count: 640, prevCount: 0, suggestedCount: null, suggestedSaid: null, suggestedAtSession: null, updatedAt: new Date('2027-01-15T00:00:00Z') } };
    const line = (text: string) => ({ text, type: 'PROGRESS', createdAt: MOMENT, checkInId: 'c-11', participantId: 'p-achieng', participant: { partyType: 'INITIATOR' }, recallBased: true, aboutParticipantId: null, standing: 'said', checkIn: { sessionNumber: 11 } });
    const prisma: any = {
      groundObjective: { findMany: jest.fn(async () => Object.values(targets)), update: jest.fn(async ({ where, data }: any) => Object.assign(targets[where.id], data)) },
      recordEntry: { findMany: jest.fn(async ({ where }: any) => (where?.participant?.partyType ? [] : [line(IT_IS_730), line(SEVEN_TEN)])) },
      conversationTurn: turns,
      ground: { findUnique: jest.fn(async () => ({ id: 'g-d2u2', organizationId: 'o', kindOfWork: 'a yard', workStages: null })), update: jest.fn(async () => ({})) },
      groundObjectiveSnapshot: { updateMany: jest.fn(async () => ({ count: 1 })) },
      workItem: { findMany: jest.fn(async () => []) },
    };
    const model: any = { extract: jest.fn(async () => ({ numbers: [{ objectiveId: 'o-overtime', count: 730, said: IT_IS_730 }, { objectiveId: 'o-overtime', count: 710, said: SEVEN_TEN }] })), respond: jest.fn(async () => null) };
    await new BoardListener(prisma, model).onRoundCompleted({ groundId: 'g-d2u2', sessionNumber: 11, participantCount: 5 } as any);
    expect((await theTargetsNow<any>(prisma, { groundId: 'g-d2u2' }))[0].count).toBe(730);
  });
});

describe('a weekly figure said again in the same calendar week replaces the earlier one (decided for the client, fix plan 16, V1)', () => {
  it('14 to 17 January are the week of Monday 11 January; 18 January is the next week', () => {
    expect(['2027-01-11', '2027-01-14', '2027-01-16', '2027-01-17'].map((d) => theCalendarWeekOf(d))).toEqual(Array(4).fill('the week of Monday 11 January 2027'));
    expect(theCalendarWeekOf('2027-01-18')).toBe('the week of Monday 18 January 2027');
  });
  it('the assessment reads the rule in the same words the data tool reads', () => {
    expect(A_LATER_FIGURE_IS_A_CORRECTION).toContain('A weekly figure said again in the same calendar week, Monday to Sunday');
    /* CHANGED in the Busara recording: the same sentence now also names what two sessions or days of work each added, so the words are no longer side by side. */
    expect(ONLY_THE_SAME_THING).toMatch(/the figures of two different calendar weeks, or [^.]*? are not the same thing/);
    expect(THE_ASSESSMENT_PROMPT).toContain(A_LATER_FIGURE_IS_A_CORRECTION);
    expect(THE_ASSESSMENT_PROMPT).toContain(ONLY_THE_SAME_THING);
  });
});

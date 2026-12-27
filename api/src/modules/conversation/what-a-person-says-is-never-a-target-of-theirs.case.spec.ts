import { PartyType, TurnRole } from '@prisma/client';
import { ConversationService } from './conversation.service';
import { THE_ASSESSMENT_PROMPT } from './the-assessment';
import { anAssessmentHolding } from './an-assessment-for-a-spec';

/**
 * WHAT A PERSON SAYS IS NEVER A TARGET OF THEIRS (20-day run, retest 7, D-08-R7-01 and D-03-R4-02).
 *
 * Baraka's plan, "Once rooms and restaurant are shot I need about two weeks to retouch the rest, so mid-February for all 60", became a
 * third target on the Malindi photo shoot board, and Grace's "Buseruka is at 2,900 of 3,500" became a target named after her sentence on
 * the Hoima nets board. Each board then said they had reported none of it, beside "Baraka says 7 of the 60 so far". A target comes only
 * from the lead, the set-up or a goal. A person's figure is where they stand on a target already set (what-people-said-against-a-target),
 * and their plan is their promise (writeWhatTheyPromised). This runs their check-ins through the real code with the assessment given,
 * and reads what is written.
 */
function aCheckInOf(firstName: string, said: string, targets: any[]) {
  const written: { targets: any[]; personObjectives: any[] } = { targets: [], personObjectives: [] };
  const prisma: any = {
    ground: { findUnique: jest.fn(async () => ({
      peopleWorkTogether: true,
      participants: [
        { id: 'p-amani', partyType: PartyType.INITIATOR, createdAt: new Date(), managingOnly: true, email: 'amani@studio.test', roleAsDescribed: null, user: { firstName: 'Amani', lastName: 'Achieng' } },
        { id: 'p-them', partyType: PartyType.PARTICIPANT, createdAt: new Date(), managingOnly: false, email: 'them@studio.test', roleAsDescribed: null, user: { firstName, lastName: 'Mwita' } },
      ],
    })) },
    conversationTurn: { findMany: jest.fn(async () => [{ role: TurnRole.PERSON, content: said }]) },
    groundDocument: { findMany: jest.fn(async () => []) },
    personObjective: {
      findFirst: jest.fn(async () => null),
      create: jest.fn(async (a: any) => { written.personObjectives.push(a.data); return { id: 'po-1' }; }),
      update: jest.fn(async (a: any) => { written.personObjectives.push(a.data); return { id: 'po-1' }; }),
    },
    groundObjective: {
      findMany: jest.fn(async () => []),
      create: jest.fn(async (a: any) => { written.targets.push(a.data); return { id: 'o-1' }; }),
      createMany: jest.fn(async (a: any) => { written.targets.push(...a.data); return { count: a.data.length }; }),
    },
  };
  const svc = Object.create(ConversationService.prototype) as any;
  svc.prisma = prisma;
  svc.anthropic = { extract: jest.fn(async () => { throw new Error('no model call here'); }) };
  svc.logger = { log: () => {}, warn: () => {} };
  const keep = () => svc.keepTheAimsTheySaid({ id: 'c-1', participantId: 'p-them', groundId: 'g-1' }, anAssessmentHolding({ targets }));
  return { svc, written, keep };
}

describe('what a person says about the work is never a target of theirs', () => {
  it('Baraka\'s plan for all 60 photos is not a third target', async () => {
    const BARAKA = 'Once rooms and restaurant are shot I need about two weeks to retouch the rest, so mid-February for all 60.';
    const { written, keep } = aCheckInOf('Baraka', BARAKA, [
      { words: BARAKA, aim: 'Baraka aims to retouch all 60 photos by mid-February.', target: 60, unit: 'retouched photos', by: 'mid-February', whose: 'Baraka' },
    ]);
    await keep();
    expect(written).toEqual({ targets: [], personObjectives: [] });
  });

  it('Grace\'s "Buseruka is at 2,900 of 3,500" is not a target named after her sentence', async () => {
    const GRACE = 'Buseruka is at 2,900 of 3,500.';
    const { written, keep } = aCheckInOf('Grace', GRACE, [
      { words: GRACE, aim: 'Grace aims for 3,500 nets in Buseruka.', target: 3500, unit: 'nets', whose: 'Grace' },
    ]);
    await keep();
    expect(written).toEqual({ targets: [], personObjectives: [] });
  });

  it('a member\'s own check-in makes no separate model call for aims', async () => {
    const { svc } = aCheckInOf('Baraka', 'I will send the shot list on Monday.', []);
    await svc.extractExpectations('c-1', 'p-them', 'g-1');
    expect(svc.anthropic.extract).not.toHaveBeenCalled();
  });

  it('the assessment still reads every aim by whoever holds it, so the lead\'s aims are kept', () => {
    expect(THE_ASSESSMENT_PROMPT).toContain('each number somebody is aiming at');
    expect(THE_ASSESSMENT_PROMPT).toContain('`whose` the first name of whoever holds it');
  });
});

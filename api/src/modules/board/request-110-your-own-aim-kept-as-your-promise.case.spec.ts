import { GroundScenario } from '@prisma/client';
import { boardAs, SALES_RUN, BISI, FEMI, NGOZI, KWAME, JUMA } from './the-switchboards-sections-harness';

/**
 * SCREENS REQUEST 110 (a) AND (b): A PERSON'S OWN AIM, AND "YOUR SHARE", AS EACH READER READS THEM.
 *
 * Amani Wekesa said "I am aiming for 3 shops in Kilimani" in session 1 of "Sales team, Q3". Her board had
 * no target of hers and no `yourShare` at all. Why: the session closed before request 107 (c), part 1 put a
 * participant's own counted aim on the board, so the aim was kept only as her promise (`PersonObjective`,
 * kind TARGET, with its number and what it counts), and nothing reads a closed session's turns again.
 *
 * The words below are word for word what Femi Okonkwo, Ngozi Eze and Kwame Mensah typed in session 1 of the
 * sales run (api/journey/all-24/run-24/sales.json). Each aim is given here as it would be kept only as their
 * promise, the way Amani's was, with nothing on the board for it.
 *
 * CHANGED 19 DECEMBER 2026 (20-day run, retest 7, D-08-R7-01 and D-03-R4-02). Reading these promises back as targets put a person's own
 * sentence on the board as a target: Baraka's "mid-February for all 60" became a third target beside "Baraka says 7 of the 60", and
 * Grace's "Buseruka is at 2,900 of 3,500" a target named after her sentence, each said as "has not reported any". A target comes only
 * from the lead, the set-up or a goal; what a person says is where they stand on one, or their promise. So no reader reads a promise as a
 * target, and the lead has no such row to change or drop.
 */
const FEMIS_WORDS = "I'm aiming for the full 12 approved facilities. I expect to hit that by the end of the quarter.";
const NGOZIS_WORDS = "I'm targeting 14 approved facilities.";

const promise = (id: string, participantId: string, text: string, target: string, measure: string, more: Record<string, any> = {}) => ({
  id, groundId: 'g-1', participantId, text, kind: 'TARGET', target, measure, status: 'OPEN', authoredBy: 'self',
  awareness: null, createdAt: new Date('2026-09-02T16:00:00Z'), ...more,
});
const FEMIS_AIM = promise('po-femi', 'p-femi', FEMIS_WORDS, '12', 'approved facilities');
const NGOZIS_AIM = promise('po-ngozi', 'p-ngozi', NGOZIS_WORDS, '14', 'approved facilities');
const ONLY_AS_PROMISES = { ...SALES_RUN, personObjectives: [FEMIS_AIM, NGOZIS_AIM] };
const SETUP = ['u-setup', 'ADMIN'] as const;

const names = (b: any) => (b.objectives ?? []).map((o: any) => o.name);

describe('a person\'s own sentence, kept as their promise, is never a target on the board, as each reader reads it', () => {
  it('Femi reads no target of his own from his promise, and is told he has no number on this board', async () => {
    const b = await boardAs(ONLY_AS_PROMISES, ...FEMI);
    expect(names(b)).toEqual([]);
    expect(b.yourShare).toEqual([]);
    expect(b.yourShareSays).toBe('There is no number of yours on this board yet, so there is no share to show.');
    expect(JSON.stringify(b)).not.toMatch(/aiming for the full 12|targeting 14/);
  });

  it('Bisi, who runs it, reads no target named after anybody\'s sentence', async () => {
    const b = await boardAs(ONLY_AS_PROMISES, ...BISI);
    expect(names(b)).toEqual([]);
    expect(JSON.stringify(b.objectives ?? [])).not.toMatch(/set this aim|own aim/);
  });

  it('Ngozi reads none, where people see each other and where they do not', async () => {
    for (const ground of [ONLY_AS_PROMISES, { ...ONLY_AS_PROMISES, peersVisibleToEachOther: false }, { ...ONLY_AS_PROMISES, whoSeesTargets: 'EVERYBODY' }]) {
      const b = await boardAs(ground, ...NGOZI);
      expect(names(b)).toEqual([]);
      expect(b.yourShare).toEqual([]);
    }
  });

  it('Kwame, who set no number of his own, is sent an empty share and a sentence that says so', async () => {
    const b = await boardAs(ONLY_AS_PROMISES, ...KWAME);
    expect(b.yourShare).toEqual([]);
    expect(b.yourShareSays).toBe('There is no number of yours on this board yet, so there is no share to show.');
  });

  for (const [who, reader] of Object.entries({ 'Juma, an admin who only reads': JUMA, 'the admin who set it up': SETUP })) {
    it(`${who} reads no target made from a promise`, async () => {
      const b = await boardAs({ ...ONLY_AS_PROMISES, createdByUserId: 'u-setup' }, reader[0], reader[1]);
      expect(names(b)).toEqual([]);
      expect(b.yourShare).toBeUndefined();
    });
  }

  it('on a performance plan, neither Femi nor Kwame reads one', async () => {
    const plan = { ...ONLY_AS_PROMISES, scenario: GroundScenario.PIP };
    expect(names(await boardAs(plan, ...FEMI))).toEqual([]);
    expect(JSON.stringify(await boardAs(plan, ...KWAME))).not.toMatch(/12 approved facilities|14 approved facilities/);
  });

  it('a target already on the board, set for Femi, is still read as his', async () => {
    const stored = {
      id: 'o-femi', groundId: 'g-1', name: FEMIS_WORDS, target: 12, count: 2, prevCount: 0, ownerParticipantId: 'p-femi', setByParticipantId: 'p-femi',
      direction: null, isADecisionAboutAPerson: false, sortOrder: 100, addedAtSession: 1, assumes: [], suggestedCount: null, suggestedSaid: null,
    };
    const b = await boardAs({ ...ONLY_AS_PROMISES, objectives: [stored] }, ...FEMI);
    expect(b.yourShare.map((s: any) => s.objectiveId)).toEqual(['o-femi']);
    expect(b.yourShare[0].says).toMatch(/You have 2 of the 12 so far\.$/);
  });
});

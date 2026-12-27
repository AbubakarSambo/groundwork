import { usersWhoBelongAtHome } from '../participants/users-who-belong-at-home-for-specs';
import { GroundsService } from './grounds.service';
import { ContextItemKind } from '@prisma/client';
import { onlyTheLeadConfirmsSetup } from './who-may-confirm-setup';

/* Request 92, point 8: the refusal names the lead, in full sentences. */
const ONLY_THE_LEAD_CONFIRMS_SETUP = onlyTheLeadConfirmsSetup('Tunde Ade');

/**
 * DECISION 63, 30 September 2026: "Only the lead confirms setup changes and questions for people,
 * unless the lead has left the organisation; then an admin of that organisation can, and the people
 * on the check-in are told who did it."
 *
 * Exercised on two of the eight doors `mayConfirmSetupOn` now gates: `addContextLine` (a context
 * line, the plainest of the "setup changes") and `confirmQuestionForPerson` /
 * `declineQuestionForPerson` (a question for somebody on the check-in). The same four cases, on
 * both doors:
 *   1. the lead can;
 *   2. an admin of the organisation can while the lead is still in it, named as an admin (the 19 December demo run, issue 8, an exception
 *      to decision 63 for Hafsah to confirm; it was refused with the plain sentence);
 *   3. an admin can once the lead has left, and the row a participant may read carries a sentence
 *      naming them;
 *   4. a participant (neither the lead nor an admin) never can.
 */

const GROUND_ID = 'g1';
const LEAD_ID = 'lead-1';
const ADMIN_ID = 'admin-1';
const PARTICIPANT_ID = 'participant-user-1';
const ORG_ID = 'org-1';

function makeService(opts: { leadIsActive: boolean; scenario?: string; leadBelongsTo?: string[] }) {
  const groundRow = { id: GROUND_ID, initiatorId: LEAD_ID, organizationId: ORG_ID, status: 'ACTIVE', endState: null, scenario: opts.scenario ?? 'PULSE_CHECK' };
  const users: Record<string, any> = {
    [LEAD_ID]: { isActive: opts.leadIsActive, ...(opts.leadBelongsTo ? { memberships: opts.leadBelongsTo.map((organizationId) => ({ organizationId })) } : {}), firstName: 'Tunde', lastName: 'Ade', role: 'LEAD', organizationId: ORG_ID },
    [ADMIN_ID]: { isActive: true, firstName: 'Ngozi', lastName: 'Bello', role: 'ADMIN', organizationId: ORG_ID },
    [PARTICIPANT_ID]: { isActive: true, firstName: 'Femi', lastName: 'Okoro', role: 'MEMBER', organizationId: ORG_ID },
  };
  const createdLines: any[] = [];
  const questionLine = {
    id: 'q1',
    text: 'Ask about the Lagos numbers',
    aboutParticipantId: 'about-1',
    exactQuestion: null as string | null,
    closedAt: null as Date | null,
    confirmedByAdminNote: null as string | null,
  };
  const prisma: any = {
    /* As the database answers: only what was asked for, so a writer that does not ask what kind of check-in it is finds none. */
    ground: { findUnique: jest.fn(async ({ select }: any) => (select ? Object.fromEntries(Object.entries(groundRow).filter(([k]) => select[k])) : groundRow)),
      findFirst: jest.fn(async ({ select }: any) => Object.fromEntries(Object.entries(groundRow).filter(([k]) => select[k]))) },
    ...usersWhoBelongAtHome({ findUnique: jest.fn(async ({ where }: any) => users[where.id] ?? null) }),
    groundContextItem: {
      create: jest.fn(async ({ data }: any) => {
        const row = { id: `line-${createdLines.length + 1}`, ...data };
        createdLines.push(row);
        return row;
      }),
      findFirst: jest.fn(async ({ where }: any) => {
        if (where.kind === ContextItemKind.QUESTION_FOR_PERSON && where.id === questionLine.id) return { ...questionLine };
        return where.kind ? null : { id: where.id, kind: ContextItemKind.NOTE };
      }),
      update: jest.fn(async ({ where, data }: any) => {
        Object.assign(questionLine, data);
        return { ...questionLine, id: where.id };
      }),
    },
    groundParticipant: {
      findMany: jest.fn(async () => [{ id: 'about-1', email: 'femi@example.test', nameGiven: null, user: { firstName: 'Femi', lastName: 'Okoro' } }]),
      findFirst: jest.fn(async () => ({ id: 'about-1', email: 'femi@example.test', nameGiven: null, user: { firstName: 'Femi', lastName: 'Okoro' } })),
    },
  };
  const service = new GroundsService(prisma, {} as any, {} as any, {} as any, {} as any, {} as any, {} as any);
  return { service, prisma, createdLines, questionLine };
}

describe('the refusal an admin or a participant reads', () => {
  it('names the lead and says plainly that nothing was changed', () => {
    expect(ONLY_THE_LEAD_CONFIRMS_SETUP).toBe('Only Tunde Ade, who runs this check-in, or an admin of the organisation, can change how it is set up. Nothing was changed.');
  });
});

describe('decision 63: who may confirm setup on a check-in', () => {
  describe('door one: addContextLine', () => {
    it('the lead can add a context line', async () => {
      const { service } = makeService({ leadIsActive: true });
      const made = await service.addContextLine(GROUND_ID, LEAD_ID, { kind: 'NOTE', text: 'We are pausing the pilot.' });
      expect(made.text).toBe('We are pausing the pilot.');
      expect((made as any).confirmedByAdminNote).toBeNull();
    });

    it('an admin of the organisation can add a context line while the lead is still in it, and the line names them as an admin', async () => {
      const { service } = makeService({ leadIsActive: true });
      const made = await service.addContextLine(GROUND_ID, ADMIN_ID, { kind: 'NOTE', text: 'We are pausing the pilot.' });
      expect((made as any).confirmedByAdminNote).toBe('Ngozi Bello, an admin of the organisation, confirmed this.');
    });

    it('an admin can add a context line once the lead has left the organisation, and the line carries a sentence naming them', async () => {
      const { service } = makeService({ leadIsActive: false });
      const made = await service.addContextLine(GROUND_ID, ADMIN_ID, { kind: 'NOTE', text: 'We are pausing the pilot.' });
      expect((made as any).confirmedByAdminNote).toBe('Ngozi Bello confirmed this because Tunde Ade has left the organisation.');
    });

    it('a participant who is neither the lead nor an admin can never add a context line, whether or not the lead has left', async () => {
      const stillHere = makeService({ leadIsActive: true });
      await expect(stillHere.service.addContextLine(GROUND_ID, PARTICIPANT_ID, { kind: 'NOTE', text: 'x' }))
        .rejects.toMatchObject({ message: ONLY_THE_LEAD_CONFIRMS_SETUP });
      const leadGone = makeService({ leadIsActive: false });
      await expect(leadGone.service.addContextLine(GROUND_ID, PARTICIPANT_ID, { kind: 'NOTE', text: 'x' }))
        .rejects.toMatchObject({ message: ONLY_THE_LEAD_CONFIRMS_SETUP });
    });
  });

  describe('door two: confirmQuestionForPerson and declineQuestionForPerson', () => {
    it('the lead can confirm a question for somebody on the check-in', async () => {
      const { service } = makeService({ leadIsActive: true });
      const result = await service.confirmQuestionForPerson(GROUND_ID, LEAD_ID, 'q1', {});
      expect(result.say).toContain('I have confirmed it.');
      expect(result.confirmedByAdminNote).toBeNull();
    });

    it('the lead can decline a question for somebody on the check-in', async () => {
      const { service } = makeService({ leadIsActive: true });
      const result = await service.declineQuestionForPerson(GROUND_ID, LEAD_ID, 'q1');
      expect(result.say).toContain('I have left it out.');
    });

    it('an admin of the organisation can confirm or decline a question while the lead is still in it', async () => {
      const { service } = makeService({ leadIsActive: true });
      const result = await service.confirmQuestionForPerson(GROUND_ID, ADMIN_ID, 'q1', {});
      expect(result.confirmedByAdminNote).toBe('Ngozi Bello, an admin of the organisation, confirmed this.');
      expect((await service.declineQuestionForPerson(GROUND_ID, ADMIN_ID, 'q1')).say).toContain('I have left it out.');
    });

    it('an admin can confirm a question once the lead has left, and the card carries a sentence naming them', async () => {
      const { service } = makeService({ leadIsActive: false });
      const result = await service.confirmQuestionForPerson(GROUND_ID, ADMIN_ID, 'q1', {});
      expect(result.confirmedByAdminNote).toBe('Ngozi Bello confirmed this because Tunde Ade has left the organisation.');
      /* The sentence also rides along in the card's general "note" field, wherever only that is shown. */
      expect(result.note).toContain('Ngozi Bello confirmed this because Tunde Ade has left the organisation.');
    });

    it('an admin can decline a question once the lead has left', async () => {
      const { service } = makeService({ leadIsActive: false });
      const result = await service.declineQuestionForPerson(GROUND_ID, ADMIN_ID, 'q1');
      expect(result.say).toContain('I have left it out.');
    });

    it('a participant who is neither the lead nor an admin can never confirm or decline a question, whether or not the lead has left', async () => {
      const stillHere = makeService({ leadIsActive: true });
      await expect(stillHere.service.confirmQuestionForPerson(GROUND_ID, PARTICIPANT_ID, 'q1', {}))
        .rejects.toMatchObject({ message: ONLY_THE_LEAD_CONFIRMS_SETUP });
      const leadGone = makeService({ leadIsActive: false });
      await expect(leadGone.service.confirmQuestionForPerson(GROUND_ID, PARTICIPANT_ID, 'q1', {}))
        .rejects.toMatchObject({ message: ONLY_THE_LEAD_CONFIRMS_SETUP });
      await expect(leadGone.service.declineQuestionForPerson(GROUND_ID, PARTICIPANT_ID, 'q1'))
        .rejects.toMatchObject({ message: ONLY_THE_LEAD_CONFIRMS_SETUP });
    });
  });

  /* Leaving one organisation of two leaves its check-ins (27 December 2026), and Ask offers the setup to whoever this rule lets (28 December 2026:
     the page's rule was not told which organisation the check-in is in, so no admin was ever let in). */
  it('Ask opens the setup for an admin once the lead has left, also where the lead still belongs to another organisation, and never before', async () => {
    const opens = (opts: Parameters<typeof makeService>[0], who = ADMIN_ID) => makeService(opts).service.mayOpenSetupChatFor(GROUND_ID, who, ORG_ID);
    expect(await opens({ leadIsActive: false })).toBe(true);
    expect(await opens({ leadIsActive: true, leadBelongsTo: ['org-2'] })).toBe(true);
    expect(await opens({ leadIsActive: true, leadBelongsTo: [ORG_ID, 'org-2'] })).toBe(false);
    expect(await opens({ leadIsActive: false }, PARTICIPANT_ID)).toBe(false);
  });

  /* Hafsah, 26 December 2026. Changing a line and leaving a question out let an admin through on a performance plan, because neither read what
     kind of check-in it is. */
  describe('a performance check-in is the lead\'s alone to set up while they are here', () => {
    const doors: [string, (s: GroundsService, who: string) => Promise<unknown>][] = [
      ['add a line', (s, who) => s.addContextLine(GROUND_ID, who, { kind: 'NOTE', text: 'We are pausing the pilot.' })],
      ['change a line', (s, who) => s.changeContextLine(GROUND_ID, who, 'line-1', { text: 'We are not pausing the pilot.' })],
      ['confirm a question', (s, who) => s.confirmQuestionForPerson(GROUND_ID, who, 'q1', {})],
      ['leave a question out', (s, who) => s.declineQuestionForPerson(GROUND_ID, who, 'q1')],
    ];
    it.each(doors)('to %s: the lead may, an admin may not, and an admin may once the lead has left', async (_door, open) => {
      const here = { leadIsActive: true, scenario: 'PIP' };
      await expect(open(makeService(here).service, LEAD_ID)).resolves.toBeTruthy();
      await expect(open(makeService(here).service, ADMIN_ID)).rejects.toMatchObject({ message: onlyTheLeadConfirmsSetup('Tunde Ade', true) });
      await expect(open(makeService({ leadIsActive: false, scenario: 'PIP' }).service, ADMIN_ID)).resolves.toBeTruthy();
      await expect(open(makeService({ leadIsActive: true }).service, ADMIN_ID)).resolves.toBeTruthy();
    });
  });
});

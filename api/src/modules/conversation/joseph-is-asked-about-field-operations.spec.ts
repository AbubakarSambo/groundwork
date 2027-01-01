import { ConversationService } from './conversation.service';
import { ENGINE_RULES, A_CORRECTION_IS_NOT_A_SCOLDING } from './prompt-library';

/**
 * CHANNELS MONTH, RUN 14, R14-2 AND R14-3. Amani named Joseph as field operations when he set up the Monday check-in. Joseph's vague first
 * answer, "All good on our side. Progress is fine.", got "Which department are you sharing for?": the check-in was never told. And his
 * correction that held got "That is put right.", which says neither what was checked nor what changed.
 *
 * Asked of the real composer for a real prompt, as a-question-it-cannot-answer-goes-to-the-lead.spec does.
 */
function service(department: string | null) {
  const ground = {
    id: 'g-monday', organizationId: 'org-tumaini', scenario: 'PULSE_CHECK', moment: 'ONGOING',
    label: 'Monday check-in', mode: 'SHARED', timelineDays: 30, objectives: [], brief: null,
    startsAt: null, endsAt: null, status: 'ACTIVE', leadRemit: null, cadence: 'WEEKLY',
    initiatorId: 'u-amani', initiator: { firstName: 'Amani', lastName: 'Otieno' },
  };
  const answers: Record<string, any> = {
    'ground.findUnique': ground, 'ground.findFirst': ground,
    'user.findUnique': { firstName: 'Amani', lastName: 'Otieno', email: 'amani@tumaini.test' },
    'groundParticipant.findUnique': { department },
  };
  const prisma: any = new Proxy({}, {
    get: (_t, model: string) => new Proxy({}, {
      get: (_t2, method: string) => async () => {
        const hit = answers[`${model}.${String(method)}`];
        if (hit !== undefined) return hit;
        return String(method).endsWith('Many') ? [] : null;
      },
    }),
  });
  const s = Object.create(ConversationService.prototype) as any;
  s.prisma = prisma;
  s.prompts = { getActiveContent: async (key: string) => (key === 'system' ? ENGINE_RULES : null) };
  s.logger = { log: () => {}, warn: () => {}, error: () => {}, debug: () => {} };
  s.config = { get: () => undefined };
  s.context = { build: async () => ({ block: '' }) };
  s.knowledge = { covering: async () => [] };
  return s;
}

const josephsCheckIn = {
  id: 'c-joseph-1', groundId: 'g-monday', participantId: 'p-joseph', sessionNumber: 1,
  participant: { partyType: 'PARTICIPANT', roleAsDescribed: null, userId: 'u-joseph', user: { firstName: 'Joseph', lastName: 'Kirui' } },
} as any;

describe('R14-2: Joseph\'s check-in knows he answers for field operations', () => {
  it('the model is told his department, and not to ask which one', async () => {
    const prompt: string = await service('field operations').composeSystemPrompt(josephsCheckIn, 'All good on our side. Progress is fine.');
    expect(prompt).toContain('They answer for field operations in this check-in. You already know that, so ask about the work of field operations, and never which department or team they speak for.');
  });
  it('with no department said, nothing is made up', async () => {
    const prompt: string = await service(null).composeSystemPrompt(josephsCheckIn, 'All good on our side.');
    expect(prompt).not.toContain('They answer for');
  });
});

describe('R14-3: a correction the record backs is answered with what was found and what changed', () => {
  it('the check-in is told to say what it found and changed, never only that it is put right', () => {
    expect(A_CORRECTION_IS_NOT_A_SCOLDING).not.toContain('say plainly that it is put right');
    expect(A_CORRECTION_IS_NOT_A_SCOLDING).toContain('Never say only that it is put right or fixed.');
    /* CHANGED 31 December 2026: the example taught it to say "I have changed the line" where nothing had been. What was changed is told to it after it is written (whatTheReplyMaySayItChanged). */
    expect(A_CORRECTION_IS_NOT_A_SCOLDING).not.toContain('I have changed the line');
    expect(A_CORRECTION_IS_NOT_A_SCOLDING).toContain('only where you are told below that it was');
  });
});

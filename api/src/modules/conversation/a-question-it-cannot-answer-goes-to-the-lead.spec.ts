import { ConversationService } from './conversation.service';
import { ENGINE_RULES } from './prompt-library';

/**
 * A QUESTION THE CHECK-IN CANNOT ANSWER GOES TO THE LEAD WHO RUNS IT, AND TO NOBODY GUESSED AT (Msingi round 3, M25).
 *
 * In his closing check-in Kito wrote "All fine at Nakuru, logger is in. Also, did Samuel's money come through? His family asked me." and
 * read: "I do not have anything on Samuel's money here, so I cannot tell you if it came through. Baraka or Imani would be the ones to check
 * with." Samuel's money is in Baraka's spend check-in, which Imani is not in and cannot read. The full prompt named everybody in the
 * Operations check-in and nobody as the one who runs it (only the baseline prompt named the lead), so the model guessed.
 *
 * Asked of the real composer for a real prompt, the way kept-organisation-memory-reaches-the-prompt does it.
 */
function service() {
  const ground = {
    id: 'g-ops', organizationId: 'org-msingi', scenario: 'OKR_ALIGNMENT', moment: 'STARTING',
    label: 'Operations updates', mode: 'SHARED', timelineDays: 30, objectives: [], brief: null,
    startsAt: null, endsAt: null, status: 'ACTIVE', leadRemit: null, cadence: null,
    initiatorId: 'u-baraka', initiator: { firstName: 'Baraka', lastName: 'Mutua' },
  };
  const answers: Record<string, any> = {
    'ground.findUnique': ground, 'ground.findFirst': ground,
    'user.findUnique': { firstName: 'Baraka', lastName: 'Mutua', email: 'baraka@msingi.test' },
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
  /* The engine's rules as the seeded version stores them: SEED_PROMPTS makes the file's words the version that runs (seeded-prompts spec). */
  s.prompts = { getActiveContent: async (key: string) => (key === 'system' ? ENGINE_RULES : null) };
  s.logger = { log: () => {}, warn: () => {}, error: () => {}, debug: () => {} };
  s.config = { get: () => undefined };
  s.context = { build: async () => ({ block: '' }) };
  s.knowledge = { covering: async () => [] };
  return s;
}

const kitosCheckIn = {
  id: 'c-kito-4', groundId: 'g-ops', participantId: 'p-kito', sessionNumber: 4,
  participant: { partyType: 'PARTICIPANT', roleAsDescribed: 'depot supervisor at Nakuru', userId: 'u-kito', user: { firstName: 'Kito', lastName: 'Dube' } },
} as any;

const barakasCheckIn = {
  id: 'c-baraka-1', groundId: 'g-ops', participantId: 'p-baraka', sessionNumber: 1,
  participant: { partyType: 'INITIATOR', roleAsDescribed: null, userId: 'u-baraka', user: { firstName: 'Baraka', lastName: 'Mutua' } },
} as any;

describe('what the check-in model is told when Kito asks about Samuel\'s money', () => {
  it('it is told who runs this check-in, by name', async () => {
    const prompt: string = await service().composeSystemPrompt(kitosCheckIn, 'All fine at Nakuru, logger is in. Also, did Samuel\'s money come through? His family asked me.');
    expect(prompt).toContain('Their lead is Baraka, who runs this check-in, and the person you are talking with knows that.');
  });

  it('and that a question this check-in cannot answer is sent to that lead alone, never to somebody guessed at', async () => {
    const rule = 'Asked about something this check-in does not hold, say plainly that you do not have it here. Where\n  somebody can tell them, name only their lead, who runs this check-in. Never guess at anybody else who\n  might know: they may not be able to see it.';
    expect(ENGINE_RULES).toContain(rule);
    const prompt: string = await service().composeSystemPrompt(kitosCheckIn, 'Also, did Samuel\'s money come through?');
    expect(prompt).toContain(rule);
  });

  it('Baraka, who runs it, is not told that he has a lead', async () => {
    const prompt: string = await service().composeSystemPrompt(barakasCheckIn, 'Kisumu is live.');
    expect(prompt).not.toContain('Their lead is Baraka');
  });
});

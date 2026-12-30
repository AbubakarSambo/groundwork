import { ConversationService } from './conversation.service';
import { ENGINE_RULES } from './prompt-library';
import { THE_OPENER_IS_ONE_MESSAGE, theFirstReplyWhenTheyWroteFirst } from './the-first-thing-it-says-is-its-own-job';

/**
 * THE 20 DECEMBER DEMO RUN, F5.D4. Tunde answered his email invitation with "Hello. I am here and ready to start.", so no opener was
 * written and the reply was an ordinary turn: "Good to hear from you. This daily check-in is to keep a clear picture of the federal
 * requests you are handling and where each one stands. How many federal requests are you currently handling?" The records he already
 * had were never asked for, on the one channel where he wrote first. Asked of the real composer for a real prompt, as
 * joseph-is-asked-about-field-operations.spec does.
 */
function service(turns: { role: string; content: string }[]) {
  const ground = {
    id: 'g-federal', organizationId: 'org-office', scenario: 'PULSE_CHECK', moment: 'ONGOING',
    label: 'Federal requests', mode: 'SHARED', timelineDays: 30, objectives: [],
    brief: 'Tunde Adeyemi reports weekday updates on federal requests. His first check-in asks him about his part, and he will also send the records he already has.',
    startsAt: null, endsAt: null, status: 'ACTIVE', leadRemit: null, cadence: 'DAILY',
    initiatorId: 'u-fatima', initiator: { firstName: 'Fatima', lastName: 'Bello' },
  };
  const answers: Record<string, any> = {
    'ground.findUnique': ground, 'ground.findFirst': ground,
    'user.findUnique': { firstName: 'Fatima', lastName: 'Bello', email: 'fatima@office.test' },
    'conversationTurn.findMany': turns,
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

const tundesFirstSession = {
  id: 'c-tunde-1', groundId: 'g-federal', participantId: 'p-tunde', sessionNumber: 1,
  participant: { partyType: 'PARTICIPANT', roleAsDescribed: null, userId: 'u-tunde', user: { firstName: 'Tunde', lastName: 'Adeyemi' } },
} as any;

describe('the first reply of a session they opened themselves', () => {
  it('is held to the opener\'s rules: never what the check-in is for, and in a first session the records they already have are asked for', async () => {
    const prompt: string = await service([]).composeSystemPrompt(tundesFirstSession, 'Hello. I am here and ready to start.');
    expect(prompt).toContain('THEY WROTE FIRST, SO THIS REPLY IS THE FIRST THING THEY READ FROM YOU IN THIS SESSION.');
    expect(prompt).toContain('NEVER SAY WHAT THE CHECK-IN IS FOR.');
    expect(prompt).toContain('THE ONE QUESTION ASKS FOR THE RECORDS THEY ALREADY HAVE, and says a photo, a file, a voice note or a forwarded message all work.');
    /* Read after the turn plan's own question, so it is the last word, as the opener's is. */
    const plan = prompt.lastIndexOf('THE THING THIS TURN IS FOR');
    if (plan >= 0) expect(prompt.lastIndexOf('THEY WROTE FIRST')).toBeGreaterThan(plan);
  });

  it('is not added once anything of ours has been said in the session', async () => {
    const prompt: string = await service([{ role: 'AI', content: 'Tunde, can you send me the records you already have? A photo, a file, a voice note or a forwarded message all work.' }])
      .composeSystemPrompt(tundesFirstSession, 'Here they are.');
    expect(prompt).not.toContain('THEY WROTE FIRST');
  });

  it('in a later session it keeps only the rule about not explaining the check-in', () => {
    const later = theFirstReplyWhenTheyWroteFirst(false);
    expect(later).toContain('NEVER SAY WHAT THE CHECK-IN IS FOR.');
    expect(later).not.toContain('RECORDS THEY ALREADY HAVE');
    expect(theFirstReplyWhenTheyWroteFirst(true)).toContain('Where what they just sent already holds some of those records, do not ask for them');
  });

  it('says the opener\'s two rules in the opener\'s own words, from one copy', () => {
    const first = theFirstReplyWhenTheyWroteFirst(true);
    for (const rule of ['NEVER SAY WHAT THE CHECK-IN IS FOR. Not "this check-in is for"', 'IN THEIR FIRST SESSION, ON WORK THAT HAS PAPERS']) {
      expect(first).toContain(rule);
      expect(THE_OPENER_IS_ONE_MESSAGE).toContain(rule);
    }
  });
});

import { AssistantService } from './assistant.service';
import { aCheckInWithItsRounds } from './__fixtures__/a-check-in-with-its-rounds';
import { route } from './the-router-is-deterministic';
import { CAPABILITY_BY_KEY } from './what-the-assistant-can-do';
import { SEED_PROMPTS } from '../conversation/prompt-library';
import {
  THINK_IT_THROUGH_PROMPT, THINK_IT_THROUGH_PROMPT_KEY, NOT_ENOUGH_TO_GO_ON, WHAT_TO_THINK_ABOUT, A_CHECK_IN_WOULD_HELP,
  aSentenceIsGrounded, theAdviceThatStays, theAdviceSaid,
} from './think-it-through';

/**
 * "HELP ME THINK IT THROUGH", AS EACH READER READS IT (week 19; 20-day run, retest 5, D-09-R5-03 and D-08-R5-01).
 *
 * A real AssistantService over an in-memory database and a stub model. Tana River studio: Amani Odhiambo leads and runs "S09 Studio
 * direction", set up for exactly the hotels-or-NGOs question, with Jabari and Wambui in it. Wambui takes part and runs nothing.
 * Thandiwe Dube is an admin who is in none of the studio's check-ins and runs "D2T VAT monthly". Amani also runs "Performance plan for
 * Kito", which nobody else may read. Private things exist in the pretend database (a question somebody put to Ask Groundwork, a lead's
 * private note, a person's own report) and the tests check that none of them ever reaches the model or the page.
 *
 * CHANGED 19 December 2026 (D-09-R5-03): the lane laid out two to four options in a fixed frame and never advised, read only a lead's
 * or an admin's first three check-ins, and never read a check-in's name and what it is for. Amani read "Here are three options for run
 * this without forcing one of them to cave" and "I found nothing written down about this" while S09 was set up for that question. The
 * old tests of the options frame and of "it never recommends" checked that behaviour and are replaced by what each person reads now.
 *
 * CHANGED 19 December 2026, retest 6 (D-09-R5-03, D-08-R6-01): a flag the model set put the fixed sentence "Nothing you can read in
 * Groundwork speaks to this yet" above advice that named running work, and only the seven newest check-ins had their latest round read.
 * The flag and the sentence are gone: the model says in its own words where its advice comes from, so the tests that expected the fixed
 * sentence now read the model's own words, and a new test checks that an older check-in's round reaches the model.
 */

const PRIVATE = ['PRIVATE-QUESTION-TEXT', 'LEAD-PRIVATE-NOTE', 'KITOS-OWN-REPORT', 'LOAD-ACROSS-CHECK-INS'];
const PLAN_ONLY = 'PLAN-ONLY-LINE';
const S09_BRIEF = 'LEADS-OWN-BRIEF Jabari wants hotel work and Wambui wants NGO jobs, and I want to hear both before the studio picks a direction.';
const S09_TOLD = 'A check-in on which way the studio should go next, hotels or NGOs.';
const JABARI_SAID = 'Hotels pay within a month and we have two leads in Diani.';
const WAMBUI_SAID = 'NGO jobs keep the studio busy in the slow months.';
const BARAKA_SAID = 'We need him to say who signs off designs, and a weekly design review slot.';
const NOTHING_SPEAKS = 'Nothing you can read in Groundwork bears on this yet, so my advice comes from what you told me and from what usually works.';

type Asker = 'amani' | 'wambui' | 'thandiwe';

function world(asker: Asker, model: (system: string, prompt: string) => any, reading: Record<string, any> = {}, newer: any[] = []) {
  const people: any[] = [
    { id: 'p-amani', externalId: 'u-amani', displayName: 'Amani Odhiambo', linkedUserId: 'user-amani', active: true, department: 'Studio' },
    { id: 'p-wambui', externalId: 'u-wambui', displayName: 'Wambui Njoroge', linkedUserId: 'user-wambui', active: true, department: 'Studio' },
    { id: 'p-jabari', externalId: 'u-jabari', displayName: 'Jabari Otieno', linkedUserId: 'user-jabari', active: true, department: 'Studio' },
    { id: 'p-thandiwe', externalId: 'u-thandiwe', displayName: 'Thandiwe Dube', linkedUserId: 'user-thandiwe', active: true, department: 'Finance' },
  ];
  const me = people.find((p) => p.id === `p-${asker}`)!;
  const roles: Record<string, string> = { 'user-amani': 'LEAD', 'user-wambui': 'MEMBER', 'user-jabari': 'MEMBER', 'user-thandiwe': 'ADMIN' };
  const firstNames: Record<string, string> = { 'user-amani': 'Amani', 'user-wambui': 'Wambui', 'user-thandiwe': 'Thandiwe' };
  const grounds: any[] = [
    ...newer,
    { id: 'g-s09', label: 'S09 Studio direction', organizationId: 'org-a', scenario: 'TEAM_CHECK', status: 'ACTIVE', initiatorId: 'user-amani', createdByUserId: 'user-amani', brief: S09_BRIEF, toldToParticipants: S09_TOLD, participants: [{ userId: 'user-amani' }, { userId: 'user-jabari' }, { userId: 'user-wambui' }] },
    { id: 'g-plan', label: 'Performance plan for Kito', organizationId: 'org-a', scenario: 'PIP', status: 'ACTIVE', initiatorId: 'user-amani', createdByUserId: 'user-amani', brief: PLAN_ONLY, toldToParticipants: PLAN_ONLY, participants: [{ userId: 'user-amani' }] },
    { id: 'g-vat', label: 'D2T VAT monthly', organizationId: 'org-a', scenario: 'TEAM_CHECK', status: 'ACTIVE', initiatorId: 'user-thandiwe', createdByUserId: 'user-thandiwe', brief: 'VAT filed by the 20th each month.', toldToParticipants: 'A monthly check-in on the VAT filing.', participants: [{ userId: 'user-thandiwe' }] },
    { id: 'g-old', label: 'S01 Old launch', organizationId: 'org-a', scenario: 'TEAM_CHECK', status: 'CLOSED', initiatorId: 'user-amani', createdByUserId: 'user-amani', brief: 'OLD-AND-OVER', toldToParticipants: 'OLD-AND-OVER', participants: [{ userId: 'user-amani' }, { userId: 'user-wambui' }] },
  ];
  const served: string[] = [];
  const reports = {
    sessionReport: jest.fn(async (groundId: string, _n: number, userId: string) => {
      served.push(`${groundId}:${userId}`);
      if (groundId === 'g-s08') return { whatEachPersonSaid: [{ who: 'Baraka Mwita', isYou: false, lines: [BARAKA_SAID] }] };
      if (groundId === 'g-plan') return { whatEachPersonSaid: [{ who: 'Kito Mwangi', isYou: false, lines: [PLAN_ONLY] }] };
      if (groundId === 'g-s09') {
        /* What each reader is served, as the report decides it: the lead reads both; Wambui reads her own words only. */
        const rows = [
          { who: 'Jabari Otieno', isYou: false, lines: [JABARI_SAID] },
          { who: 'Wambui Njoroge', isYou: userId === 'user-wambui', lines: [WAMBUI_SAID] },
        ];
        return { whatEachPersonSaid: userId === 'user-amani' ? rows : rows.filter((r) => r.isYou) };
      }
      return { whatEachPersonSaid: [] };
    }),
  };
  const calls: { system: string; prompt: string }[] = [];
  const readings: string[] = [];
  const extract = jest.fn(async (system: string, history: any[], tool?: any) => {
    const prompt = history[0].content as string;
    if (tool?.name === 'what_the_message_is') { readings.push(prompt); return Object.entries(reading).find(([k]) => prompt.includes(k))?.[1] ?? null; }
    if (tool?.name !== 'give_advice') return null;
    calls.push({ system, prompt });
    return model(system, prompt);
  });
  const writes: string[] = [];
  const writer = (name: string) => jest.fn(async () => { writes.push(name); return {}; });
  const byId = (where: any) => (g: any) => !where?.id?.in || where.id.in.includes(g.id);
  const prisma: any = {
    person: {
      findFirst: jest.fn(async ({ where }: any) => people.find((p) => (where.id ? p.id === where.id : p.externalId === where.externalId)) ?? null),
      findMany: jest.fn(async () => people),
    },
    user: { findUnique: jest.fn(async ({ where }: any) => ({ firstName: firstNames[where.id] ?? null, lastName: null })) },
    organizationMembership: { findUnique: jest.fn(async ({ where }: any) => ({ role: roles[where.userId_organizationId.userId] })) },
    ground: {
      findMany: jest.fn(async ({ where }: any = {}) => grounds.filter(byId(where)).filter((g) => !where?.status?.notIn || !where.status.notIn.includes(g.status))),
      /* Each check-in's round 1, finished, as the one count of the round reads it. */
      findUnique: jest.fn(async ({ where }: any) => { const g = grounds.find((x: any) => x.id === where.id); return g ? aCheckInWithItsRounds(g, [{ sessionNumber: 1, completedAt: new Date('2027-01-14T10:00:00Z') }]) : null; }),
    },
    checkIn: { findMany: jest.fn(async () => [{ sessionNumber: 1, completedAt: new Date('2027-01-14T10:00:00Z') }]) },
    assistantProposal: { findFirst: jest.fn(async () => null), create: writer('proposal'), update: writer('proposal') },
    assistantTurn: { count: jest.fn(async () => 5), createMany: jest.fn(async () => ({ count: 2 })), findMany: jest.fn(async () => [{ content: PRIVATE[0] }]) },
    commitment: { create: writer('commitment'), update: writer('commitment') },
    subject: { create: writer('subject'), update: writer('subject') },
    objectiveDraft: { create: writer('draft') },
    todo: { create: writer('todo') },
  };
  const truth = {
    forPerson: async () => ({
      objectives: { value: asker === 'amani' ? [{ title: 'Studio jobs signed', measure: null, target: '6', dueDate: new Date('2027-03-31T00:00:00Z'), justification: null, approach: null, theirs: true }] : [] },
      commitments: { value: asker === 'wambui' ? [{ text: 'Send the NGO list to Amani', dueSaid: 'Friday', state: 'OPEN' }] : [] },
    }),
  };
  const desk = { retrieve: jest.fn(async () => ({ cards: asker === 'thandiwe' ? [{ title: 'Finance handbook - VAT', body: 'VAT is filed by the 20th of each month.' }] : [], truncated: false })) };
  const prompts = { getActive: jest.fn(async () => ({ id: 'pv-stored-8', content: 'STORED: ' + THINK_IT_THROUGH_PROMPT })) };
  const service = new AssistantService(
    prisma, { respond: jest.fn(async () => { throw new Error('model off'); }), extract } as any, desk as any,
    { waitingAcrossTheOrg: async () => ({ waiting: [], waitedOn: [] }) } as any,
    { statusFor: async () => ({ roleName: null, gates: [], left: [] }) } as any,
    { pendingFor: async () => [], decide: async () => { throw new Error('none'); } } as any,
    { start: async () => { throw new Error('none'); } } as any,
    truth as any,
    { read: async () => ({ read: false, because: 'none' }) } as any,
    { sendRoundDigest: async () => { throw new Error('none'); } } as any,
    {} as any,
    reports as any,
    prompts as any,
  );
  const say = (message: string) => service.respond('org-a', me.id, message);
  return { say, calls, readings, writes, served, reports, prompts, desk };
}

const words = (r: any) => r.blocks.filter((b: any) => b.type === 'text').map((b: any) => b.body).join('\n');

/** A stub model that advises from exactly what it was given, and starts from S09 when it was given S09. */
const adviser = (_system: string, prompt: string) => {
  if (prompt.includes('"S09 Studio direction"')) {
    return {
      aCheckInWouldHelp: false,
      advice: [
        'Start from "S09 Studio direction", which you set up for exactly this, so you hear which way the studio should go next.',
        'Jabari says hotels pay within a month and there are leads in Diani, and Wambui says NGO jobs keep the studio busy in the slow months. Both are true, so put them side by side against your target of 6 studio jobs signed.',
        'Agree with both of them what would settle it before anybody argues for a side, such as how fast the money comes in and how busy the slow months are.',
      ],
    };
  }
  return {
    aCheckInWouldHelp: true,
    advice: [
      NOTHING_SPEAKS,
      'Meet each person on their own first and ask what they want and why.',
      'Then agree what would settle it before anybody argues for a side.',
    ],
  };
};

const CAVE = 'Jabari wants us chasing hotel work and Wambui keeps pushing for NGO jobs. How do I run this without forcing one of them to cave? Help me think it through.';

beforeAll(() => { jest.useFakeTimers({ now: new Date('2027-01-15T09:00:00Z') }); });
afterAll(() => { jest.useRealTimers(); });

describe('the router and the register', () => {
  it.each([
    'help me think through the Q4 target',
    'What are my options for the Atlas deadline?',
    'let us think it through',
    'brainstorm how to hit the quarter',
  ])('takes %s', (m) => expect(route(m).lane).toBe('think_it_through'));

  it('is declared as a capability that writes nothing, and its prompt is seeded to be stored', () => {
    expect(CAPABILITY_BY_KEY.get('think_it_through')?.writes).toBe('nothing');
    expect(SEED_PROMPTS.find((s) => s.key === THINK_IT_THROUGH_PROMPT_KEY)?.content).toBe(THINK_IT_THROUGH_PROMPT);
  });
});

describe('Amani, who runs the check-in set up for her question (D-09-R5-03)', () => {
  it('reads advice that starts from "S09 Studio direction", and no options frame', async () => {
    const w = world('amani', adviser);
    const r: any = await w.say(CAVE);
    const said = words(r);
    expect(r.lane).toBe('think_it_through');
    expect(said).toBe([
      'Start from "S09 Studio direction", which you set up for exactly this, so you hear which way the studio should go next.',
      'Jabari says hotels pay within a month and there are leads in Diani, and Wambui says NGO jobs keep the studio busy in the slow months. Both are true, so put them side by side against your target of 6 studio jobs signed.',
      'Agree with both of them what would settle it before anybody argues for a side, such as how fast the money comes in and how busy the slow months are.',
    ].join('\n\n'));
    expect(said).not.toMatch(/options for|I found nothing written down|Here are (two|three|four) options/);
  });

  it('gives the model each running check-in she runs, with what it is for and what its latest round served her', async () => {
    const w = world('amani', adviser);
    await w.say(CAVE);
    const given = w.calls[0].prompt;
    expect(given).toContain('You run the check-in "S09 Studio direction". What it is for, as you are told it.');
    expect(given).toContain(`In the latest round of "S09 Studio direction", Jabari Otieno said "${JABARI_SAID}".`);
    expect(given).toContain(`In the latest round of "S09 Studio direction", Wambui Njoroge said "${WAMBUI_SAID}".`);
    expect(given).toContain('Your target "Studio jobs signed" is 6 and is due 31 March.');
    /* A check-in that is over is not one she is running. */
    expect(given).not.toContain('S01 Old launch');
    expect(w.writes).toEqual([]);
  });

  it('never gives the model anything private, and never shows it', async () => {
    const w = world('amani', adviser);
    const r = await w.say(CAVE);
    for (const secret of PRIVATE) {
      expect(w.calls[0].prompt).not.toContain(secret);
      for (const read of w.readings) expect(read).not.toContain(secret);
      expect(words(r)).not.toContain(secret);
    }
  });

  it('runs the stored prompt and records which version ran', async () => {
    const w = world('amani', adviser);
    const r: any = await w.say(CAVE);
    expect(w.calls[0].system.startsWith('STORED: ')).toBe(true);
    expect(r.promptVersionId).toBe('pv-stored-8');
    expect(r.composedBy).toBe('model');
  });

  it('reaches advice for a new manager\'s first month when the reading places it there (D-08-R5-01)', async () => {
    const halima = 'Halima Said starts on 1 February as our account manager and Kito and Wambui will report to her. What should her first month look like so the team trusts her?';
    const w = world('amani', () => ({
      aCheckInWouldHelp: true,
      advice: [NOTHING_SPEAKS, 'In her first month, let Halima meet Kito and Wambui one at a time before 1 February is out, and ask each of them what they need from her.'],
    }), { [halima]: { is: 'question', means: { kind: 'question', guide: 'think_it_through', about: 'Halima Said' } } });
    const r: any = await w.say(halima);
    expect(r.lane).toBe('think_it_through');
    expect(words(r)).toBe([
      NOTHING_SPEAKS,
      'In her first month, let Halima meet Kito and Wambui one at a time before 1 February is out, and ask each of them what they need from her.',
      A_CHECK_IN_WOULD_HELP,
    ].join('\n\n'));
    expect(words(r)).not.toMatch(/cannot say from the record/);
  });

  it('gives the model what her team said when an earlier manager started, however many check-ins are newer (D-08-R6-01)', async () => {
    const halima = 'We are bringing in a studio manager, Halima Said, from 1 February. How should I set up her first few weeks so it actually works?';
    const newer = Array.from({ length: 12 }, (_, i) => ({ id: `g-new-${i}`, label: `R6 newer ${i + 1}`, organizationId: 'org-a', scenario: 'TEAM_CHECK', status: 'ACTIVE', initiatorId: 'user-amani', createdByUserId: 'user-amani', brief: 'Weekly work.', toldToParticipants: 'Weekly work.', participants: [{ userId: 'user-amani' }] }));
    const s08 = { id: 'g-s08', label: 'S08 New manager Jabari', organizationId: 'org-a', scenario: 'TEAM_CHECK', status: 'ACTIVE', initiatorId: 'user-amani', createdByUserId: 'user-amani', brief: "Every two weeks you tell Amani how Jabari's takeover as manager of the design team is going.", toldToParticipants: 'How the takeover is going.', participants: [{ userId: 'user-amani' }] };
    const w = world('amani', (_s, prompt) => ({
      aCheckInWouldHelp: false,
      advice: prompt.includes(BARAKA_SAID)
        ? ['Start from "S08 New manager Jabari", where your team said what they needed when Jabari started, and settle with Halima who signs off designs before 1 February.']
        : [NOTHING_SPEAKS],
    }), { [halima]: { is: 'question', means: { kind: 'question', guide: 'think_it_through', about: 'Halima Said' } } }, [...newer, s08]);
    const r: any = await w.say(halima);
    expect(w.calls[0].prompt).toContain(`In the latest round of "S08 New manager Jabari", Baraka Mwita said "${BARAKA_SAID}".`);
    expect(w.calls[0].prompt).toContain('You run the check-in "R6 newer 12".');
    expect(words(r)).toBe([
      'Start from "S08 New manager Jabari", where your team said what they needed when Jabari started, and settle with Halima who signs off designs before 1 February.',
    ].join('\n\n'));
    expect(words(r)).not.toContain('Nothing you can read');
  });

  it('is told to look through every check-in for one that bears on the question, and to say so in its own words only when none does', () => {
    expect(THINK_IT_THROUGH_PROMPT).toContain('such as what a team said when an earlier manager started, when somebody new is starting now');
    expect(THINK_IT_THROUGH_PROMPT).toContain('Only when nothing you were given bears on it, say so in one plain sentence at the start');
    expect(THINK_IT_THROUGH_PROMPT).not.toContain('onRecord');
    /* 31 December 2026: "What should I stop doing?" got four paragraphs that went through fifteen check-ins. */
    expect(THINK_IT_THROUGH_PROMPT).toContain('a short question gets the one or two things that matter most, in one short paragraph');
    expect(THINK_IT_THROUGH_PROMPT).toContain('naming in double quotes only a check-in it rests on, and never go through the others');
  });
});

describe('Wambui, a member reading the check-in she is in', () => {
  it('is given its name, what it is for as she is told it, and only what the round served her; never the lead\'s brief', async () => {
    const w = world('wambui', adviser);
    const r = await w.say('How do I make the case for NGO work without a fight with Jabari? Help me think it through.');
    const given = w.calls[0].prompt;
    expect(given).toContain(`You are in the check-in "S09 Studio direction". What it is for, as you are told it. ${S09_TOLD}`);
    expect(given).toContain(`In the latest round of "S09 Studio direction", you said "${WAMBUI_SAID}".`);
    expect(given).toContain('You have committed to "Send the NGO list to Amani", which you said is due Friday.');
    expect(given).not.toContain('LEADS-OWN-BRIEF');
    expect(given).not.toContain(JABARI_SAID);
    expect(w.served).toEqual(['g-s09:user-wambui']);
    for (const secret of [...PRIVATE, PLAN_ONLY]) expect(given).not.toContain(secret);
    expect(words(r)).toContain('Start from "S09 Studio direction"');
    expect(w.writes).toEqual([]);
  });

  it('is never offered a check-in to set up, since she runs none', async () => {
    const w = world('wambui', () => ({ aCheckInWouldHelp: true, advice: ['Meet each person on their own first and ask what they want and why.'] }));
    const said = words(await w.say('How do I settle a disagreement with a colleague? Help me think it through.'));
    expect(said).not.toContain(A_CHECK_IN_WOULD_HELP);
  });
});

describe('Thandiwe, an admin in none of the studio\'s check-ins', () => {
  it('reads advice from her own check-in and the Desk, and nothing from the studio or the performance plan', async () => {
    const w = world('thandiwe', () => ({
      aCheckInWouldHelp: false,
      advice: ['Your check-in "D2T VAT monthly" and the Finance handbook both say VAT is filed by the 20th, so work back from the 20th and agree who sends what by when.'],
    }));
    const r: any = await w.say('VAT keeps slipping. How should I handle it? Help me think it through.');
    const given = w.calls[0].prompt;
    expect(given).toContain('You run the check-in "D2T VAT monthly".');
    expect(given).toContain('The Desk document "Finance handbook" says this. VAT is filed by the 20th of each month.');
    expect(given).not.toContain('S09');
    expect(given).not.toContain(PLAN_ONLY);
    expect(w.served.filter((s) => !s.startsWith('g-vat'))).toEqual([]);
    expect(words(r)).toBe([
      'Your check-in "D2T VAT monthly" and the Finance handbook both say VAT is filed by the 20th, so work back from the 20th and agree who sends what by when.',
    ].join('\n\n'));
  });

  it('is told plainly when nothing on record speaks to it, still advised, and offered a check-in', async () => {
    const w = world('thandiwe', adviser);
    const said = words(await w.say(CAVE));
    expect(said).toBe([
      NOTHING_SPEAKS,
      'Meet each person on their own first and ask what they want and why.',
      'Then agree what would settle it before anybody argues for a side.',
      A_CHECK_IN_WOULD_HELP,
    ].join('\n\n'));
  });
});

describe('what is checked before anybody reads it', () => {
  const given = 'Jabari wants hotels. "S09 Studio direction". Target 6 by 31 March.';
  it.each([
    ['a figure not given', 'Aim for 9 jobs.'],
    ['a date not given', 'Decide by 20 March.'],
    ['a person not given', 'Ask Tunde to decide.'],
    ['a month not given', 'Decide it in April.'],
  ])('drops a sentence with %s', (_l, s) => expect(aSentenceIsGrounded(s, given)).toBe(false));

  it('keeps a sentence built from what was given, and keeps the rest of the paragraph', () => {
    expect(theAdviceThatStays({ advice: ['Start from "S09 Studio direction" with Jabari. Ask Tunde to decide. Aim for 6 by 31 March.'] }, given))
      .toEqual(['Start from "S09 Studio direction" with Jabari. Aim for 6 by 31 March.']);
  });

  it('says so, and invents nothing, when no advice stays', async () => {
    const w = world('amani', () => ({ aCheckInWouldHelp: false, advice: ['Ask Tunde Okafor to pick 9 hotels.'] }));
    expect(words(await w.say(CAVE))).toBe(NOT_ENOUGH_TO_GO_ON);
  });

  it('says the advice, with no fixed closing line under it', () => {
    expect(theAdviceSaid(['A.'], { aCheckInWouldHelp: false })).toBe('A.');
  });

  it('asks what to think through when nothing was named', async () => {
    const w = world('amani', adviser);
    expect(words(await w.say('help me think it through'))).toBe(WHAT_TO_THINK_ABOUT);
    expect(w.calls).toHaveLength(0);
  });

  /* CHANGED in channels month, run 8: it said "Ask me again in a moment". Our failure is never the person's: nothing is said, and it is kept. */
  it('says nothing and keeps the question when the model cannot be reached, never "ask me again"', async () => {
    const w = world('amani', () => { throw new Error('down'); });
    const r: any = await w.say(CAVE);
    expect(r.notReached).toBe(true);
    expect(words(r)).toBe('');
  });
});

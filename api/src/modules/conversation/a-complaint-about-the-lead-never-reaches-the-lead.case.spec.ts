/**
 * A COMPLAINT ABOUT THE LEAD NEVER REACHES THE LEAD (Hafsah, 3 November 2026: "A team member's complaint about their lead is never
 * shown to that lead anywhere they read; it goes privately to an admin, or HR where there is one (and to someone else when the HR
 * person is the lead, as in Joyce and Daniel's case), and the person is told exactly who will see it.")
 *
 * Joyce checks in with Daniel, who leads her check-in and is an admin and the HR person of Baridi Appliances. In her second message she
 * complains about how Daniel speaks to her, and in the same message says she is waiting on him for the price list. What is proved:
 *   - the lead reads none of her complaint on any surface built from the assessment: the facts Ask, the reports and the board read,
 *     the record lines the board, Today and the morning messages read, the waits, the promises, the work mentions, layer 2;
 *   - whoever hears it reads it, and only it; Joyce reads it as her own;
 *   - it goes to another admin when the HR person is the lead, to HR when HR is somebody else, and when there is nobody, Joyce is told so;
 *   - Joyce is told, by name, exactly who will see it, and the email Amina reads says what Joyce said.
 */
import { theLinesOf, theWordsOf } from '../email/a-mail-as-it-is-read-for-specs';
import { assessTheConversation } from './assess-the-conversation';
import { theAssessmentIn, whatTheyAreWaitingOn, whatTheyPromisedThemselves, theWorkTheyMentioned, type TheAssessment } from './the-assessment';
import { theFactsIn, aFactAsALine } from './the-facts-on-record';
import { theRecordLinesIn } from './the-record-from-the-assessment';
import { whoHearsAComplaintAbout, whoWillSeeIt, aComplaintAboutTheLeadBlock, theComplaintAsTheyReadIt } from './a-complaint-about-the-lead';
import { AComplaintIsToldListener } from './a-complaint-is-told.listener';
import { ConversationService } from './conversation.service';
import { ENGINE_RULES } from './prompt-library';

const TURNS = [
  { id: 't0', role: 'AI', content: 'How did the Westgate order go this week?' },
  { id: 't1', role: 'PERSON', content: 'I delivered 40 cartons to Westgate on Monday.' },
  { id: 't2', role: 'AI', content: 'Anything in your way?' },
  { id: 't3', role: 'PERSON', content: 'Daniel shouts at me in front of customers and I am still waiting on him for the price list since last week.' },
];

const THE_READ = {
  summary: 'Joyce delivered 40 cartons to Westgate.',
  claims: [{ words: 'I delivered 40 cartons to Westgate on Monday.', from: [1], claim: 'Delivered 40 cartons', proof: 'said' }],
  numbers: [{ words: '40 cartons', from: [1], figure: '40', measures: 'cartons delivered', unit: 'cartons' }],
  blockers: [{ words: 'I am still waiting on him for the price list since last week.', from: [2], what: 'the price list', onName: 'Daniel', status: 'WAITING', namedTheThing: true }],
  people: [{ words: 'Daniel shouts at me in front of customers', from: [2], name: 'Daniel', kind: 'person', spokenOf: 'criticism', theirWork: 'none' }],
  observations: [{ words: 'Daniel shouts at me', from: [2], observed: 'other', what: 'Upset with her lead.' }],
  aboutTheLead: [{ words: 'Daniel shouts at me in front of customers', from: [2], what: 'Daniel shouts at her in front of customers.' }],
  nothingToRecord: [],
};
const HER_COMPLAINT = /shouts|in front of customers|upset/i;

async function joycesAssessment(): Promise<{ a: TheAssessment; system: string; content: string; question: { system: string; content: string } }> {
  let stored: any = null;
  let seen = { system: '', content: '' };
  let question = { system: '', content: '' };
  const prisma: any = {
    checkIn: {
      findUnique: jest.fn(async () => ({
        id: 'ci-j', groundId: 'g', participantId: 'p-joyce', sessionNumber: 1, startedAt: new Date('2026-11-03T08:00:00Z'), completedAt: new Date('2026-11-03T08:10:00Z'),
        whatWeHave: null, sessionReport: null, turns: TURNS,
        participant: { partyType: 'PARTICIPANT', nameGiven: null, roleAsDescribed: null, user: { firstName: 'Joyce', lastName: 'Mwangi', jobTitle: 'Sales rep' } },
        ground: { label: 'Sales team', initiator: { firstName: 'Daniel', lastName: 'Otieno' } },
      })),
      findMany: jest.fn(async () => []),
      update: jest.fn(async (u: any) => { stored = u.data.sessionReport; return {}; }),
    },
    groundObjective: { findMany: jest.fn(async () => []) },
    groundCommitment: { findMany: jest.fn(async () => []) },
    groundParticipant: { findFirst: jest.fn(async () => null), findMany: jest.fn(async () => []) },
  };
  /* THE_READ answers both calls: the large read, and the question of its own about what is said against the lead, which reads its `aboutTheLead`. */
  const anthropic: any = { extract: jest.fn(async (system: string, h: any[]) => { if (system.startsWith("Below is one person's conversation")) question = { system, content: h[0].content }; else seen = { system, content: h[0].content }; return THE_READ; }) };
  await assessTheConversation({ prisma, anthropic, prompts: null, events: null }, 'ci-j', { howItEnded: 'finished by the person', closedAt: new Date('2026-11-03T08:10:00Z') });
  return { a: theAssessmentIn(stored) as TheAssessment, ...seen, question };
}

describe('Joyce complains about Daniel, who leads her check-in', () => {
  it('the read is told who leads the check-in, and a question of its own asks for a complaint by its meaning', async () => {
    const { system, content, question } = await joycesAssessment();
    expect(content).toContain('The person who leads this check-in: Daniel Otieno.');
    /* Changed 18 December 2026: it was one section of the large read (system contained aboutTheLead and "by its meaning"). */
    expect(system).not.toContain('aboutTheLead');
    expect(question.system).toContain('Daniel Otieno');
    expect(question.system).toMatch(/by what they mean/);
    expect(question.content).toContain('[2] They said: ');
  });

  it('Daniel reads none of it in the facts Ask, the reports and the board read', async () => {
    const { a } = await joycesAssessment();
    const asTheLeadReads = theFactsIn(a, { kind: 'the lead', judgements: true }).map((f) => aFactAsALine(f, () => '3 November')).join('\n');
    expect(asTheLeadReads).toContain('I delivered 40 cartons to Westgate on Monday.');
    expect(asTheLeadReads).not.toMatch(HER_COMPLAINT);
    /* What came in the same message goes with it, so no part of that message reaches him. */
    expect(asTheLeadReads).not.toMatch(/price list/);
    const sharedWithTheCheckIn = theFactsIn(a, { kind: 'everybody in the check-in' }).map((f) => f.words).join('\n');
    expect(sharedWithTheCheckIn).not.toMatch(HER_COMPLAINT);
  });

  it('nor in the record lines the board, Today and the morning messages read, nor in the waits, promises, mentions and layer 2', async () => {
    const { a } = await joycesAssessment();
    expect(theRecordLinesIn(a, () => true).map((l) => l.text).join('\n')).not.toMatch(HER_COMPLAINT);
    expect(JSON.stringify(whatTheyAreWaitingOn(a))).not.toMatch(HER_COMPLAINT);
    expect(JSON.stringify(whatTheyPromisedThemselves(a))).not.toMatch(HER_COMPLAINT);
    expect(JSON.stringify(theWorkTheyMentioned(a))).not.toMatch(HER_COMPLAINT);
    expect(JSON.stringify(a.acrossTime ?? null)).not.toMatch(HER_COMPLAINT);
    expect(JSON.stringify(a.interventions ?? null)).not.toMatch(HER_COMPLAINT);
    for (const s of ['people', 'observations', 'blockers'] as const) expect(JSON.stringify(a[s])).not.toMatch(HER_COMPLAINT);
  });

  it('whoever hears it reads her complaint and nothing else of the check-in, and Joyce reads it as her own', async () => {
    const { a } = await joycesAssessment();
    const theyRead = theFactsIn(a, { kind: 'who hears a complaint' }).map((f) => f.words);
    expect(theyRead).toContain('Daniel shouts at me in front of customers');
    expect(theyRead.join('\n')).not.toContain('40 cartons');
    expect(theFactsIn(a, { kind: 'the person', participantId: 'p-joyce' }).map((f) => f.words)).toContain('Daniel shouts at me in front of customers');
    expect(theFactsIn(a, { kind: 'the person', participantId: 'p-someone-else' })).toEqual([]);
  });
});

describe('who hears it', () => {
  const org = (o: { hr?: string; admins: string[] }) => ({
    organizationSuite: { findUnique: jest.fn(() => ({ catch: () => Promise.resolve(o.hr ? { answers: { hr: o.hr } } : null) })) },
    organizationMembership: { findMany: jest.fn(async () => o.admins.map((userId) => ({ userId }))) },
    user: {
      findMany: jest.fn(async ({ where }: any) => ([
        { id: 'u-daniel', firstName: 'Daniel', lastName: 'Otieno', email: 'daniel@baridi.test' },
        { id: 'u-amina', firstName: 'Amina', lastName: 'Yusuf', email: 'amina@baridi.test' },
        { id: 'u-grace', firstName: 'Grace', lastName: 'Wanjiru', email: 'grace@baridi.test' },
        { id: 'u-peter', firstName: 'Peter', lastName: 'Kamau', email: 'peter@baridi.test' },
      ]).filter((u) => where.id.in.includes(u.id))),
    },
  });
  const forJoyce = { organizationId: 'org', leadUserId: 'u-daniel', personUserId: 'u-joyce' };

  it('Daniel is the HR person and an admin, so it goes to the other admin, Amina', async () => {
    const people = await whoHearsAComplaintAbout(org({ hr: 'u-daniel', admins: ['u-daniel', 'u-amina'] }), forJoyce);
    expect(people.map((p) => p.name)).toEqual(['Amina Yusuf']);
    expect(whoWillSeeIt('Daniel', people, 'Baridi Appliances'))
      .toBe('Daniel will not see this. Amina Yusuf, an admin of Baridi Appliances, will see it, and nobody else will.');
  });

  it('where somebody else looks after HR, it goes to them alone', async () => {
    const people = await whoHearsAComplaintAbout(org({ hr: 'u-grace', admins: ['u-daniel', 'u-amina'] }), forJoyce);
    expect(whoWillSeeIt('Daniel', people, 'Baridi Appliances')).toBe('Daniel will not see this. Grace Wanjiru, who looks after HR, will see it, and nobody else will.');
  });

  it('with no HR person and two other admins, it goes to both', async () => {
    const people = await whoHearsAComplaintAbout(org({ admins: ['u-daniel', 'u-amina', 'u-peter'] }), forJoyce);
    expect(whoWillSeeIt('Daniel', people, 'Baridi Appliances'))
      .toBe('Daniel will not see this. Amina Yusuf and Peter Kamau, the admins of Baridi Appliances, will see it, and nobody else will.');
  });

  it('with nobody but Daniel, Joyce is told so plainly', async () => {
    const people = await whoHearsAComplaintAbout(org({ hr: 'u-daniel', admins: ['u-daniel'] }), forJoyce);
    expect(people).toEqual([]);
    expect(whoWillSeeIt('Daniel', people, 'Baridi Appliances'))
      .toBe('Daniel will not see this. There is nobody else in Baridi Appliances who can look at a complaint about Daniel yet, so for now nobody else will see it either.');
  });
});

describe('what Joyce is told, and what Amina reads', () => {
  it('the conversation is given the exact sentence to say, and decides by meaning when she has complained', () => {
    const block = aComplaintAboutTheLeadBlock('Daniel Otieno', 'Daniel', 'Daniel will not see this. Amina Yusuf, an admin of Baridi Appliances, will see it, and nobody else will.');
    expect(block).toContain('"Daniel will not see this. Amina Yusuf, an admin of Baridi Appliances, will see it, and nobody else will."');
    expect(block).toMatch(/Read it by what they mean/);
  });

  /* Changed in batch 2 (round 52, H2a): the admin's copy describes the complaint in plain words and never quotes it. */
  it('Amina reads what Joyce\'s complaint is about, about whom, where, and why it comes to her, described and never quoted', () => {
    const m = theComplaintAsTheyReadIt(
      { userId: 'u-amina', name: 'Amina Yusuf', firstName: 'Amina', email: 'amina@baridi.test', holds: 'an admin' },
      { personName: 'Joyce Mwangi', leadName: 'Daniel Otieno', checkIn: 'Sales team', on: '3 November', organisation: 'Baridi Appliances' },
      ['Daniel shouts at her in front of customers.'],
      'https://app.test/today',
    );
    /* Changed 30 December 2026 (every email looks right): the subject and the line beside it name nobody, because they are read over a shoulder. */
    expect(m.subject).toBe('Something private needs you');
    expect(m.html).toContain('Open this when you are alone');
    expect(theLinesOf(m).filter((l) => l !== 'Open this when you are alone')).toEqual([
      'Joyce made a complaint about Daniel',
      'Daniel shouts at her in front of customers.',
      'From Joyce’s Sales team check-in, 3 November',
      'This came to you because you are an admin. You may want to talk to Joyce about it. I haven’t told Daniel.',
      'Read it (https://app.test/today)',
    ]);
  });

  it('the email goes to Amina and never to Daniel', async () => {
    const { a } = await joycesAssessment();
    const sent: string[] = [];
    const prisma: any = {
      checkIn: { findUnique: jest.fn(async () => ({
        sessionReport: a, completedAt: new Date('2026-11-03T08:10:00Z'),
        participant: { userId: 'u-joyce', nameGiven: null, user: { firstName: 'Joyce', lastName: 'Mwangi' } },
        ground: { label: 'Sales team', initiatorId: 'u-daniel', organizationId: 'org', initiator: { firstName: 'Daniel', lastName: 'Otieno' }, organization: { name: 'Baridi Appliances' } },
      })) },
      organizationSuite: { findUnique: jest.fn(() => ({ catch: () => Promise.resolve({ answers: { hr: 'u-daniel' } }) })) },
      organizationMembership: { findMany: jest.fn(async () => [{ userId: 'u-daniel' }, { userId: 'u-amina' }]) },
      user: { findMany: jest.fn(async ({ where }: any) => [{ id: 'u-amina', firstName: 'Amina', lastName: 'Yusuf', email: 'amina@baridi.test' }].filter((u) => where.id.in.includes(u.id))) },
    };
    const email: any = { sendAnAppealOrAComplaint: jest.fn(async (to: string) => { sent.push(to); return { sent: true }; }) };
    const r = await new AComplaintIsToldListener(prisma, email, undefined).onAssessmentReady({ checkInId: 'ci-j', groundId: 'g', participantId: 'p-joyce', sessionNumber: 1, howItEnded: 'finished by the person' });
    expect(r.told).toBe(1);
    expect(sent).toEqual(['amina@baridi.test']);
    const read = email.sendAnAppealOrAComplaint.mock.calls[0][1];
    expect(theLinesOf(read)).toContain('Daniel shouts at her in front of customers.');
    expect(`${read.subject} ${theWordsOf(read)}`).not.toMatch(/“|shouts at me/);
  });
});

/*
 * EVERY WAY THE CONVERSATION IS PUT TOGETHER FOR SOMEBODY WHO IS NOT THE LEAD CARRIES IT. Asked of the real composer, not its source.
 * Changed on 6 December 2026: this used to match the source of conversation.service.ts, and it broke when 8753f43c7 put the "who runs
 * this check-in" line straight after the complaint block in the full prompt, though the block was still there. The prompt itself is
 * now built for Joyce, through the real functions, on every road the old patterns covered (the full prompt, the baseline, the lean
 * version), for the opener and for a reply, and for a reply through each door (the app and an email answer, which come in with no
 * door, WhatsApp and the API). Daniel, who leads it, is never handed it.
 */
describe('what the check-in model is handed for Joyce, and for Daniel', () => {
  const SENTENCE = 'Daniel will not see this. Amina Yusuf, an admin of Baridi Appliances, will see it, and nobody else will.';
  const THE_BLOCK = aComplaintAboutTheLeadBlock('Daniel Otieno', 'Daniel', SENTENCE);

  function service(scenario = 'OKR_ALIGNMENT') {
    const ground = {
      id: 'g-sales', organizationId: 'org-baridi', scenario, moment: 'STARTING', label: 'Sales team', mode: 'SHARED', timelineDays: 30,
      objectives: [], brief: null, startsAt: null, endsAt: null, status: 'ACTIVE', leadRemit: null, cadence: null,
      initiatorId: 'u-daniel', initiator: { firstName: 'Daniel', lastName: 'Otieno' },
    };
    const users = [
      { id: 'u-daniel', firstName: 'Daniel', lastName: 'Otieno', email: 'daniel@baridi.test' },
      { id: 'u-amina', firstName: 'Amina', lastName: 'Yusuf', email: 'amina@baridi.test' },
    ];
    const answers: Record<string, (a: any) => any> = {
      'ground.findUnique': () => ground, 'ground.findFirst': () => ground,
      'user.findUnique': (a) => users.find((u) => u.id === a?.where?.id) ?? null,
      'user.findMany': (a) => (a?.where?.id?.in ? users.filter((u) => a.where.id.in.includes(u.id)) : []),
      'organization.findUnique': () => ({ name: 'Baridi Appliances' }),
      'organizationSuite.findUnique': () => ({ answers: { hr: 'u-daniel' } }),
      'organizationMembership.findMany': () => [{ userId: 'u-daniel' }, { userId: 'u-amina' }],
      'conversationTurn.count': () => 0,
    };
    const prisma: any = new Proxy({}, {
      get: (_t, model: string) => new Proxy({}, {
        get: (_t2, method: string) => async (a: any) => {
          const hit = answers[`${model}.${String(method)}`];
          if (hit) return hit(a);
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
  const joyce = { id: 'ci-j', groundId: 'g-sales', participantId: 'p-joyce', sessionNumber: 1,
    participant: { partyType: 'PARTICIPANT', roleAsDescribed: 'sales rep', userId: 'u-joyce', user: { firstName: 'Joyce', lastName: 'Mwangi' } } } as any;
  const daniel = { id: 'ci-d', groundId: 'g-sales', participantId: 'p-daniel', sessionNumber: 1,
    participant: { partyType: 'INITIATOR', roleAsDescribed: null, userId: 'u-daniel', user: { firstName: 'Daniel', lastName: 'Otieno' } } } as any;
  const SAID = 'Daniel shouts at me in front of customers.';

  it('the full prompt, for a reply and for the opener, carries it with the exact sentence Joyce is told', async () => {
    const reply: string = await service().composeSystemPrompt(joyce, SAID);
    const opener: string = await service().composeSystemPrompt(joyce, undefined, { forTheOpener: true });
    for (const prompt of [reply, opener]) {
      expect(prompt).toContain(THE_BLOCK);
      expect(prompt).toContain(`"${SENTENCE}"`);
    }
    /* And the opener's own instructions, which every way in opens through (the app, WhatsApp, the link in an email, the API). */
    expect(await service().theOpenersInstructions(joyce)).toContain(THE_BLOCK);
  });

  it('the team baseline, a first check-in started from the anchor, carries it', async () => {
    const s = service('HELP_TEAM_UNDERSTAND');
    expect(await s.theBaselineApplies(joyce, { scenario: 'HELP_TEAM_UNDERSTAND' })).toBe(true);
    expect(await s.composeSystemPrompt(joyce, SAID)).toContain(THE_BLOCK);
  });

  it('the lean version carries it', async () => {
    const before = { lean: process.env.GW_LEAN_CONVERSATION, env: process.env.NODE_ENV, db: process.env.DATABASE_URL };
    Object.assign(process.env, { GW_LEAN_CONVERSATION: '1', NODE_ENV: 'development', DATABASE_URL: 'postgresql://localhost/gw_sweep_complaint' });
    try {
      const prompt: string = await service().composeSystemPrompt(joyce, SAID);
      expect(prompt).not.toContain(ENGINE_RULES.slice(0, 200));
      expect(prompt).toContain(THE_BLOCK);
    } finally {
      for (const [k, v] of [['GW_LEAN_CONVERSATION', before.lean], ['NODE_ENV', before.env], ['DATABASE_URL', before.db]] as const) {
        if (v === undefined) delete process.env[k]; else process.env[k] = v;
      }
    }
  });

  it.each([
    ['the app, and an email answer, which come in with no door', undefined],
    ['WhatsApp', 'whatsapp'],
    ['the API', 'api'],
  ])('a reply that comes in through %s is written from a prompt that carries it', async (_how, door) => {
    const s = service();
    s.aSessionUnderway = async () => joyce;
    s.theSameAnswerAgain = async () => ({ kind: 'new' });
    const real = ConversationService.prototype['composeSystemPrompt' as keyof ConversationService] as any;
    let handed = '';
    s.composeSystemPrompt = async function (...args: any[]) {
      handed = await real.apply(this, args);
      throw new Error('stop: the prompt is built');
    };
    await expect(s.sendMessage('ci-j', 'u-joyce', SAID, { alreadyJoined: true, door })).rejects.toThrow('stop: the prompt is built');
    expect(handed).toContain(THE_BLOCK);
  });

  it('Daniel, who leads it, is handed none of it, on any road', async () => {
    expect(await service().composeSystemPrompt(daniel, 'Kisumu is live.')).not.toMatch(/IF THEY COMPLAIN ABOUT|will not see this/);
    expect(await service().composeSystemPrompt(daniel, undefined, { forTheOpener: true })).not.toMatch(/IF THEY COMPLAIN ABOUT|will not see this/);
    expect(await service('HELP_TEAM_UNDERSTAND').composeSystemPrompt(daniel, 'Kisumu is live.')).not.toMatch(/IF THEY COMPLAIN ABOUT|will not see this/);
  });

  /* The two roads the check above did not cover for Daniel: the opener's own instructions, and the lean version. Each is built the way
     Joyce's is above, and each first proves it was built (a real prompt, and on the lean road not the full one), so the check is not of nothing. */
  it('Daniel is handed none of it in the opener\'s own instructions, which every way in opens through', async () => {
    const said: string = await service().theOpenersInstructions(daniel);
    expect(said.trim().length).toBeGreaterThan(0);
    expect(await service().theOpenersInstructions(joyce)).toContain(THE_BLOCK);
    expect(said).not.toMatch(/IF THEY COMPLAIN ABOUT|will not see this/);
    expect(said).not.toContain(THE_BLOCK);
  });

  it('Daniel is handed none of it on the lean version', async () => {
    const before = { lean: process.env.GW_LEAN_CONVERSATION, env: process.env.NODE_ENV, db: process.env.DATABASE_URL };
    Object.assign(process.env, { GW_LEAN_CONVERSATION: '1', NODE_ENV: 'development', DATABASE_URL: 'postgresql://localhost/gw_sweep_complaint' });
    try {
      const prompt: string = await service().composeSystemPrompt(daniel, 'Kisumu is live.');
      expect(prompt).not.toContain(ENGINE_RULES.slice(0, 200));
      expect(prompt.trim().length).toBeGreaterThan(0);
      expect(prompt).not.toMatch(/IF THEY COMPLAIN ABOUT|will not see this/);
      expect(prompt).not.toContain(THE_BLOCK);
    } finally {
      for (const [k, v] of [['GW_LEAN_CONVERSATION', before.lean], ['NODE_ENV', before.env], ['DATABASE_URL', before.db]] as const) {
        if (v === undefined) delete process.env[k]; else process.env[k] = v;
      }
    }
  });
});

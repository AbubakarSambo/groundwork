import { askGroundwork, textOf } from './request-92-harness';
import { CHECK_IN_SETUP_PROMPT } from './a-check-in-set-up-by-talking';
import { UNDERSTAND_PROMPT } from './ask-understands-with-the-model';
import { GroundsService } from '../grounds/grounds.service';
import { AssistantService } from './assistant.service';
/* CHANGED 31 DECEMBER 2026: a refusal is now worded by the writer on the way out (why-not-is-said-by-the-writer.spec.ts). No writer runs here, so these
   read the reason itself as the code decides it and hands it over: who may, who may not, and why are held exactly as before. */
beforeEach(() => { jest.spyOn(AssistantService.prototype as any, 'whyNotSaidToThem').mockImplementation(async (_o: any, _p: any, _m: any, reply: any) => reply); });

/**
 * ASK LEAVES A QUESTION OUT FOR WHOEVER THE PAGE LETS LEAVE IT OUT (the 20 December demo run, F2.9).
 *
 * Patience, an admin of the office, runs no check-in. Fatima runs "Federal requests", which Abubakar, another admin, set up. Patience's People
 * and setup page offered her "Leave it out" beside "What is it worth in naira?", and in Ask she wrote "On the Federal liaison check-in, remove
 * the question ...". She read "You do not run a check-in here yet, and that is done in a check-in you run": Ask asked whether she runs a
 * check-in, not the rule the page and its writer ask (whoMayConfirmSetup). One GroundsService here answers both the page and Ask's writer, so
 * whoever the page lets leave it out is let by Ask, and whoever the page refuses is refused by Ask with the writer's own reason.
 */
const NAIRA = 'What is it worth in naira?';
const SHE_ASKS = `On the Federal liaison check-in, remove the question "${NAIRA}".`;
const FATIMA = 'u-fatima'; // runs it
const PATIENCE = 'u-patience'; // an admin who runs none
const ABUBAKAR = 'u-abubakar'; // the admin who set it up
const TUNDE = 'u-tunde'; // checks in
const PEOPLE: Record<string, any> = {
  [FATIMA]: { role: 'MEMBER', organizationId: 'org-a', firstName: 'Fatima', lastName: 'Bello', isActive: true },
  [PATIENCE]: { role: 'ADMIN', organizationId: 'org-a', firstName: 'Patience', lastName: 'Okafor', isActive: true },
  [ABUBAKAR]: { role: 'ADMIN', organizationId: 'org-a', firstName: 'Abubakar', lastName: 'Sani', isActive: true },
  [TUNDE]: { role: 'MEMBER', organizationId: 'org-a', firstName: 'Tunde', lastName: 'Adeyemi', isActive: true },
};

/** The check-in as the database holds it, and one GroundsService over it, the one the page and Ask's writer both call. */
function theOffice(scenario = 'PULSE_CHECK') {
  const items = [
    { id: 'q1', groundId: 'g1', kind: 'QUESTION_FOR_PERSON', text: 'Did any request move today?', exactQuestion: 'Did any request move today?', aboutParticipantId: 'p-t', saidAs: 'Tunde', questionConfirmedAt: new Date(), closedAt: null as Date | null },
    { id: 'q3', groundId: 'g1', kind: 'QUESTION_FOR_PERSON', text: NAIRA, exactQuestion: NAIRA, aboutParticipantId: 'p-t', saidAs: 'Tunde', questionConfirmedAt: new Date(), closedAt: null as Date | null },
  ];
  const ground: any = {
    id: 'g1', organizationId: 'org-a', label: 'Federal requests', scenario, initiatorId: FATIMA, createdByUserId: ABUBAKAR, createdAt: new Date(), timelineDays: null,
    status: 'ACTIVE', cadence: 'DAILY', brief: 'Federal requests and their replies.', restrictExternalVisibility: false, peersVisibleToEachOther: true, whoSeesTargets: 'THEIR_OWN',
    toldToParticipants: null, groundAuditLog: null, approvedById: null,
    participants: [
      { id: 'p-f', userId: FATIMA, email: 'fatima@office.test', partyType: 'INITIATOR', roleAsDescribed: null, createdAt: new Date(), invitedAt: new Date(), leftAt: null, user: { firstName: 'Fatima', lastName: 'Bello' } },
      { id: 'p-t', userId: TUNDE, email: 'tunde@office.test', partyType: 'PARTICIPANT', roleAsDescribed: null, createdAt: new Date(), invitedAt: new Date(), leftAt: null, user: { firstName: 'Tunde', lastName: 'Adeyemi' } },
    ],
    checkIns: [], resolution: null, patternDetections: [], objectives: [], report: null,
  };
  const prisma: any = {
    groundBaseline: { findFirst: jest.fn(async () => null) },
    personObjective: { findMany: jest.fn(async () => []) },
    ground: { findFirst: async () => ground, findUnique: async () => ground },
    user: { findUnique: jest.fn(async (a: any) => PEOPLE[a.where.id] ?? null) },
    groundParticipant: { findFirst: async ({ where }: any) => ground.participants.find((p: any) => p.id === where.id) ?? null, findMany: async () => ground.participants },
    organization: { findUnique: async () => ({ subscriptionPlan: 'FREE', subscriptionStatus: 'ACTIVE', freeExtensionUsed: false }) },
    leadContextNote: { findMany: async () => [] },
    leadSetupWords: { findUnique: jest.fn(async () => null) },
    checkIn: { aggregate: async () => ({ _max: { sessionNumber: null } }), findMany: async () => [], findFirst: async () => null, count: async () => 0 },
    groundContextItem: {
      findMany: async ({ where }: any) => items.filter((i) => (where?.closedAt === null ? !i.closedAt : true)),
      findFirst: async ({ where }: any) => items.find((i) => i.id === where.id) ?? null,
      update: async ({ where, data }: any) => Object.assign(items.find((i) => i.id === where.id)!, data),
    },
  };
  const grounds = new GroundsService(prisma, {} as any, {} as any, {} as any, {} as any, {} as any, { respond: async () => '' } as any);
  const leftOut = () => items.filter((i) => i.closedAt).map((i) => i.exactQuestion);
  return { grounds, ground, leftOut };
}

/** Ask, as somebody here, over the same check-in; the model reads her words as Gemini read them on the run. */
function inAsk(userId: string, office: ReturnType<typeof theOffice>, reads?: (prompt: string, content: string) => any) {
  const role = PEOPLE[userId].role;
  const engine = {
    respond: jest.fn(async () => { throw new Error('no composing here'); }),
    extract: jest.fn(async (prompt: string, h: any[]) => {
      const content = String(h[0].content);
      if (reads) return reads(prompt, content);
      /* As the one reading placed it on the run: a question word for word, which is a lead's thing. */
      if (prompt === UNDERSTAND_PROMPT) return content.split('\n')[0] === SHE_ASKS ? { kind: 'wants', guide: 'questions_for_people' } : { kind: 'other' };
      if (prompt !== CHECK_IN_SETUP_PROMPT) return null;
      /* The set-up is given the check-ins she may change, each with its questions; the model names the one and the question by number. */
      const n = /Questions it asks word for word: (.*)/.exec(content)?.[1] ?? '';
      const k = /(\d+)\. "What is it worth in naira\?"/.exec(n)?.[1];
      return k && content.includes(`Their new message: ${SHE_ASKS}`) ? { reply: '', plainlyAsked: true, changes: [{ checkIn: 1, leaveOut: [Number(k)] }] } : { reply: 'Which check-in do you mean?' };
    }),
  };
  const h = askGroundwork({ userId, role, engine, participants: userId === TUNDE ? [{ groundId: 'g1', partyType: 'PARTICIPANT' }] : [] });
  const kept: any[] = [];
  h.prisma.assistantProposal.create = jest.fn(async ({ data }: any) => { const r = { id: `pr${kept.length + 1}`, state: 'PARKED', createdAt: new Date(), ...data }; kept.push(r); return r; });
  h.prisma.assistantProposal.findFirst = jest.fn(async () => [...kept].reverse().find((r) => r.state === 'PARKED') ?? null);
  h.prisma.assistantProposal.findMany = jest.fn(async () => [...kept].reverse());
  h.prisma.assistantProposal.update = jest.fn(async ({ where, data }: any) => Object.assign(kept.find((r) => r.id === where.id) ?? {}, data));
  h.prisma.assistantProposal.updateMany = jest.fn(async () => ({ count: 0 }));
  h.prisma.person.findFirst = jest.fn(async () => ({ id: 'p1', externalId: 'me', displayName: `${PEOPLE[userId].firstName} ${PEOPLE[userId].lastName}`, active: true, linkedUserId: userId, email: `${userId}@office.test`, phone: '+2347000000000' }));
  h.prisma.person.findMany = jest.fn(async ({ where }: any) => (where?.active === false ? [] : []));
  h.prisma.user.findUnique = jest.fn(async () => ({ role, organizationId: 'org-a', phoneNumber: null }));
  /* Who set each check-in up, by name, for a hand-over (commit 7e3f7d42c reads it). */
  h.prisma.user.findMany = jest.fn(async ({ where }: any) => (where?.id?.in ?? []).filter((id: string) => PEOPLE[id]).map((id: string) => ({ id, firstName: PEOPLE[id].firstName, lastName: PEOPLE[id].lastName })));
  /* The check-ins the set-up may read: every one here for an admin, only her own for anybody else (whatSheRuns). */
  h.prisma.ground.findMany = jest.fn(async ({ where }: any) => (where?.initiatorId && where.initiatorId !== FATIMA ? [] : [office.ground]));
  (h.service as any).truth = { forPerson: async () => ({ person: { externalId: 'me' }, sessions: { value: [] } }) };
  (h.service as any).grounds = {
    mayOpenHere: async () => ({ may: true, waits: false }),
    list: async () => [],
    theQuestionsForPeople: (id: string) => office.grounds.theQuestionsForPeople(id),
    questionsForPeople: (id: string, u: string) => office.grounds.questionsForPeople(id, u),
    theQuestionForAPerson: (id: string, u: string, q: any) => office.grounds.theQuestionForAPerson(id, u, q),
    declineQuestionForPerson: (id: string, u: string, item: string) => office.grounds.declineQuestionForPerson(id, u, item),
    mayOpenSetupChatFor: (id: string, u: string, o: string, how?: any) => office.grounds.mayOpenSetupChatFor(id, u, o, how),
  };
  return { kept, say: async (m: string) => textOf(await h.service.respond('org-a', 'p1', m)) };
}

describe('Ask leaves a question out for whoever the page lets leave it out (F2.9)', () => {
  it('the page offers Patience, an admin who runs none, "Leave it out", and Ask leaves it out when she plainly asks', async () => {
    const office = theOffice();
    expect((await office.grounds.get('g1', 'org-a', PATIENCE)).mayChangeSetup).toBe(true);
    const back = await inAsk(PATIENCE, office).say(SHE_ASKS);
    console.log(`PATIENCE WRITES\n${SHE_ASKS}\nSHE READS\n${back}`);
    expect(back).toBe(`In "Federal requests", I no longer ask "${NAIRA}".`);
    expect(back).not.toContain('you do not run one here');
    expect(office.leftOut()).toEqual([NAIRA]);
  });

  it('Tunde, who checks in, is not offered it on the page, and Ask tells him truthfully that he runs none', async () => {
    const office = theOffice();
    expect((await office.grounds.get('g1', 'org-a', TUNDE)).mayChangeSetup).toBe(false);
    await expect(office.grounds.declineQuestionForPerson('g1', TUNDE, 'q3')).rejects.toThrow('Only Fatima Bello, who runs this check-in, or an admin of the organisation, can change how it is set up. Nothing was changed.');
    const back = await inAsk(TUNDE, office).say(SHE_ASKS);
    console.log(`TUNDE WRITES\n${SHE_ASKS}\nHE READS\n${back}`);
    expect(back).toBe('That is done by the person who runs a check-in, and you do not run one here. In a check-in you are in, say it in your next check-in there, and the person who runs it will have it. If you want one of your own, tell me what you want updates on, and I will set it up with you.');
    expect(office.leftOut()).toEqual([]);
  });

  it('on a performance plan Fatima runs, the page refuses Patience, and Ask refuses her with the writer\'s own reason', async () => {
    const office = theOffice('PIP');
    /* The page either does not open for her or does not offer it; either way she is never offered "Leave it out". */
    expect((await office.grounds.get('g1', 'org-a', PATIENCE).catch(() => ({ mayChangeSetup: false }))).mayChangeSetup).toBe(false);
    const done = await inAsk(PATIENCE, office).say(SHE_ASKS);
    console.log(`PATIENCE, ON A PERFORMANCE PLAN, READS\n${done}`);
    expect(done).toContain('Only Fatima Bello, who runs this check-in, can change how it is set up. An admin can only do that once Fatima has left the organisation. Nothing was changed.');
    expect(office.leftOut()).toEqual([]);
  });
});

/**
 * ASK NEVER PROMISES WHAT NOTHING KEEPS (25 December 2026). Grace, an admin, asked for a question word for word on the check-in Wairimu runs, read
 * "I will handle that as a word-for-word question for Sales team, Q4", and nothing was kept.
 */
describe('Ask keeps what it says it will, or says it did not', () => {
  const ASKS_ALL = 'On Federal requests, ask everyone "What is your biggest worry this week?" word for word.';
  const asAdmin = (setUpReads: any) => {
    const office = theOffice();
    const h = inAsk(PATIENCE, office, (prompt, content) => prompt === UNDERSTAND_PROMPT ? (content.split('\n')[0] === ASKS_ALL ? { kind: 'wants', guide: setUpReads ? 'change_a_check_in' : 'questions_for_people' } : { kind: 'other' })
      : prompt === CHECK_IN_SETUP_PROMPT ? setUpReads : content.includes(ASKS_ALL) && !setUpReads ? { kind: 'question_for_person', everyone: true, question: 'What is your biggest worry this week?' } : null);
    return h;
  };

  it('an admin\'s question for everybody is said back word for word and waits for a yes', async () => {
    const h = asAdmin(null);
    const back = await h.say(ASKS_ALL);
    expect(back).toContain('"What is your biggest worry this week?"');
    expect(back).toContain('Shall I keep it');
    expect(h.kept.slice(-1)[0]).toMatchObject({ kind: 'question_for_person', payload: { groundId: 'g1', action: 'keep' } });
  });

  it.each([
    ['its own reason, where it gives one', { cannotDo: 'I cannot do that in a set-up.' }, 'I cannot do that in a set-up.'],
    ['that nothing was changed, where it gives none', {}, 'I could not do that from here. Nothing was changed.'],
  ])('a promise the set-up kept nothing for is never shown: they read %s', async (_what, more, reads) => {
    expect(await asAdmin({ reply: 'I will handle that as a word-for-word question.', asksForSomething: true, ...more }).say(ASKS_ALL)).toBe(reads);
  });

  it.each([
    ['a question asked back', { reply: 'Which check-in do you mean?', asksForSomething: true }],
    ['an answer to a question', { reply: 'Fatima runs Federal requests, and it asks Tunde every day.' }],
  ])('%s is shown as it was written', async (_what, read) => {
    expect(await asAdmin(read).say(ASKS_ALL)).toBe(read.reply);
  });
});

import { ConversationService } from './conversation.service';
import { ConversationController } from './conversation.controller';
import { nothingIsLeftThisWeek, theirSessionsThisWeek, theEndOfThisWeek } from '../grounds/one-conversation-a-week';
import { whatReallyMoves } from './what-is-about-their-other-check-ins';

/**
 * ONE CONVERSATION A WEEK, COVERING EVERY CHECK-IN A PERSON IS IN (Hafsah, the Busara brief, "The burden test"). Tobi is in a team check-in and
 * a project check-in, led by different people. He answers once, and each part is kept only in the check-in it is about. The record is a small
 * in-memory one; what is asserted is what each check-in's readers can read, and what Tobi reads.
 */
const NOW = new Date('2027-01-13T09:00:00Z'); /* A Wednesday. */
const at = (d: string) => new Date(`2027-01-${d}T07:00:00Z`);
const TEAM = { id: 'g-team', label: 'Research team weekly', brief: 'What the research team is working on.', cadence: 'WEEKLY', lead: 'u-ada' };
const PROJECT = { id: 'g-water', label: 'Kisumu water study', brief: 'The household survey in Kisumu.', cadence: 'WEEKLY', lead: 'u-ben' };
const PRIVATE = { id: 'g-plan', label: 'Tobi mentoring', brief: 'Presenting findings with confidence.', cadence: 'WEEKLY', lead: 'u-ada', overWhatsApp: false };
const TEAM_ASKS = 'Last week you were drafting the training guide. Is it finished?';
const WATER_ASKS = 'Last week 40 households were left to visit. How many are left now?';

function aWeek(grounds: any[], sessions: any[], items: Record<string, string[]> = {}, parts: any[] = [], theLeadAsks: Record<string, string> = {}, answered: string[] = ['Q1']) {
  const ground = (id: string) => ({ organizationId: 'org-1', overWhatsApp: null, scenario: 'PROJECT_DELIVERY', peersVisibleToEachOther: null, cadenceDays: [], ...grounds.find((g) => g.id === id) });
  const checkIns = sessions.map((s) => ({ sessionNumber: 2, status: 'NOT_STARTED', availableFrom: at('11'), participantId: `p-${s.groundId}`, isSetup: false, isSelfCorrection: false, ...s }));
  const turns: any[] = [];
  const said = (checkInId: string, role: string, content: string) => turns.push({ id: `t${turns.length}`, checkInId, role, content, createdAt: new Date(NOW.getTime() + turns.length) });
  const prisma: any = {
    organization: { findUnique: async () => ({ timeZone: 'Africa/Nairobi' }) },
    ground: { findUnique: async ({ where }: any) => ground(where.id) },
    groundParticipant: { findMany: async () => grounds.map((g) => ({ partyType: 'PARTICIPANT', managingOnly: false, ground: ground(g.id) })) },
    workItem: { findMany: async ({ where }: any) => (items[where.groundId] ?? []).map((name) => ({ name })) },
    checkIn: {
      findMany: async ({ where }: any) => checkIns
        .filter((c) => (typeof where.status === 'string' ? c.status === where.status : where.status.in.includes(c.status)))
        .filter((c) => !where.OR?.[1]?.availableFrom || c.availableFrom < where.OR[1].availableFrom.lt)
        .map((c) => ({ ...c, participant: { partyType: 'PARTICIPANT', managingOnly: false }, ground: ground(c.groundId) })),
      findUnique: async ({ where }: any) => { const c = checkIns.find((x) => x.id === where.id); return c ? { ...c, ground: ground(c.groundId) } : null; },
      update: async ({ where, data }: any) => Object.assign(checkIns.find((x) => x.id === where.id)!, data),
    },
    groundContextItem: { findMany: async ({ where }: any) => (theLeadAsks[where.groundId] ? [{ exactQuestion: theLeadAsks[where.groundId] }] : []) },
    conversationTurn: {
      findFirst: async ({ where }: any) => [...turns].reverse().find((t) => t.checkInId === where.checkInId && (!where.role || t.role === where.role)) ?? null,
      findMany: async ({ where }: any) => turns.filter((t) => t.checkInId === where.checkInId && (!where.role || t.role === where.role)),
      create: async ({ data }: any) => { said(data.checkInId, data.role, data.content); return turns[turns.length - 1]; },
    },
  };
  const service: any = Object.create(ConversationService.prototype);
  /* The two readings: which parts are about another check-in, and which of its questions the week's words answer. */
  const extract = jest.fn(async (_p: string, _h: any[], tool: any) => (tool.name === 'the_questions_answered' ? { answered } : { parts }));
  Object.assign(service, { prisma, prompts: { getActive: async () => null }, anthropic: { extract }, logger: { log() { /* quiet */ }, warn() { /* quiet */ } } });
  service.open = async (id: string) => { const c = checkIns.find((x) => x.id === id)!; c.status = 'IN_PROGRESS'; said(id, 'AI', 'What would you like to add?'); return { checkInId: id }; };
  service.noteWhatTheySaid = async () => undefined;
  service.itIsFinished = async (id: string) => { checkIns.find((x) => x.id === id)!.status = 'COMPLETED'; };
  service.finishTheSession = jest.fn(async () => ({ status: 'completed' }));
  service.aSessionUnderway = async (id: string) => checkIns.find((x) => x.id === id);
  /* The check-in's own answer, kept in its own session, as the rest of sendMessage does. */
  service.sendMessage = jest.fn(async (id: string, _who: string, words: string, how: any) => {
    if (!how.theirTurnLeftWithoutAReply) said(id, 'PERSON', words);
    return { reply: 'Thank you. What happens next?', sessionComplete: false };
  });
  const answers = (id: string, message: string, door = 'whatsapp', how = {}) => service.answeredInEachCheckInItIsAbout(checkIns.find((x) => x.id === id), 'u-tobi', message, { door, ...how });
  const readIn = (id: string) => turns.filter((t) => t.checkInId === id && t.role === 'PERSON').map((t) => t.content);
  return { service, prisma, checkIns, answers, readIn, said, extract };
}
beforeAll(() => { jest.useFakeTimers({ now: NOW, doNotFake: ['nextTick', 'setImmediate', 'setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'queueMicrotask'] }); });
afterAll(() => { jest.useRealTimers(); });

const TWO = [{ id: 'c-team', groundId: 'g-team', status: 'IN_PROGRESS' }, { id: 'c-water', groundId: 'g-water' }];

describe('one answer about two check-ins the same day, with different leads', () => {
  const MESSAGE = 'The training guide is finished. In Kisumu we have 12 households left.';
  it('each lead can read only the part about their own check-in, and Tobi is told where it went', async () => {
    const w = aWeek([TEAM, PROJECT], TWO, {}, [{ check_in: 1, words: 'In Kisumu we have 12 households left.', sure: true }]);
    w.said('c-team', 'AI', TEAM_ASKS);
    const r = await w.answers('c-team', MESSAGE);
    expect(w.readIn('c-team')).toEqual(['The training guide is finished.']);
    expect(w.readIn('c-water')).toEqual(['In Kisumu we have 12 households left.']);
    expect(r.reply).toBe('I have put what you said about "Kisumu water study" in that check-in.\n\nThank you. What happens next?');
  });

  it('all of it was about the other one: nothing is written in the check-in that asked, and its question is asked again', async () => {
    const w = aWeek([TEAM, PROJECT], TWO, {}, [{ check_in: 1, words: 'In Kisumu we have 12 households left.', sure: true }]);
    w.said('c-team', 'AI', TEAM_ASKS);
    const r = await w.answers('c-team', 'In Kisumu we have 12 households left.');
    expect(w.readIn('c-team')).toEqual([]);
    expect(w.readIn('c-water')).toEqual(['In Kisumu we have 12 households left.']);
    expect(r.reply).toBe(`I have put what you said about "Kisumu water study" in that check-in.\n\n${TEAM_ASKS}`);
  });

  it('sent twice, it is kept once', async () => {
    const w = aWeek([TEAM, PROJECT], TWO, {}, [{ check_in: 1, words: 'In Kisumu we have 12 households left.', sure: true }]);
    w.said('c-team', 'AI', TEAM_ASKS);
    await w.answers('c-team', MESSAGE);
    await w.answers('c-team', MESSAGE);
    expect(w.readIn('c-water')).toEqual(['In Kisumu we have 12 households left.']);
  });

  it.each([
    ['the model is not sure', [{ check_in: 1, words: 'In Kisumu we have 12 households left.', sure: false }]],
    ['the words are not the ones he wrote', [{ check_in: 1, words: 'Kisumu has twelve households remaining.', sure: true }]],
    ['the check-in named does not exist', [{ check_in: 4, words: 'In Kisumu we have 12 households left.', sure: true }]],
    ['nothing in the words names that check-in', [{ check_in: 1, words: 'The training guide is finished.', sure: true }]],
  ])('it all stays where it was asked for when %s', async (_why, parts) => {
    const w = aWeek([TEAM, PROJECT], TWO, {}, parts as any[]);
    w.said('c-team', 'AI', TEAM_ASKS);
    const r = await w.answers('c-team', MESSAGE);
    expect(w.readIn('c-team')).toEqual([MESSAGE]);
    expect(w.readIn('c-water')).toEqual([]);
    expect(r.reply).toBe('Thank you. What happens next?');
  });

  it('it all stays when the model cannot be reached', async () => {
    const w = aWeek([TEAM, PROJECT], TWO);
    w.extract.mockRejectedValue(new Error('late'));
    await w.answers('c-team', MESSAGE);
    expect(w.readIn('c-team')).toEqual([MESSAGE]);
    expect(w.readIn('c-water')).toEqual([]);
  });

  it('a word both check-ins use says nothing about which one it is, so the part stays', () => {
    const asked = { id: 'a', label: 'Kisumu office weekly' };
    const other = { id: 'b', label: 'Kisumu water study' };
    const m = 'The Kisumu work is late.';
    expect(whatReallyMoves(m, asked, [other], [{ check_in: 1, words: m, sure: true }])).toEqual({ here: m, elsewhere: [] });
  });

  it('the same words claimed for two check-ins go to neither', () => {
    const m = 'The Kisumu households and the Nakuru clinics are both late.';
    const others = [{ id: 'b', label: 'Kisumu households' }, { id: 'c', label: 'Nakuru clinics' }];
    expect(whatReallyMoves(m, { id: 'a', label: 'Team weekly' }, others, [{ check_in: 1, words: m, sure: true }, { check_in: 2, words: m, sure: true }])).toEqual({ here: m, elsewhere: [] });
  });
});

/* The Busara run, B3.3: one voice note answered both, and the second check-in asked its question again after "Your check-in is finished". */
describe('what was put in the other check-in is its answer', () => {
  const PART = 'In Kisumu we have 12 households left.';
  const MESSAGE = `The training guide is finished. ${PART}`;
  const LEAD_ASKS = 'Who is visiting them, and by when?';
  const aNote = (answered: string[]) => {
    const w = aWeek([TEAM, PROJECT], TWO.map((s) => ({ ...s })), {}, [{ check_in: 1, words: PART, sure: true }], { 'g-water': LEAD_ASKS }, answered);
    w.said('c-team', 'AI', TEAM_ASKS);
    return w;
  };
  const water = (w: any) => w.checkIns.find((c: any) => c.id === 'c-water');

  it('it answers what the lead asks: finished with those words, its record written, and nothing more asked', async () => {
    const w = aNote(['Q1']);
    const r = await w.answers('c-team', MESSAGE);
    expect(r.reply).toBe('I have put what you said about "Kisumu water study" in that check-in.\n\nThank you. What happens next?');
    expect(water(w).status).toBe('COMPLETED');
    expect(w.service.finishTheSession).toHaveBeenCalledTimes(1);
    expect(w.service.finishTheSession).toHaveBeenCalledWith(expect.objectContaining({ id: 'c-water' }), 'the person', { waitForTheCard: false, told: true });
    expect(await w.service.theNextThisWeek('c-team', 'u-tobi', 'whatsapp')).toBeNull();
  });

  /* The Busara run, B3.3 again: Amani's note answered the other lead's question outright, about the project that asked, and nothing was put there. */
  it('the reading is given what the other check-in asks him, so words of his that answer it go there', async () => {
    const ASKS = 'Which projects are you working on, and what is your part in each?';
    const ANSWER = 'I am working on one project, the training guide, where I write the chapters.';
    const w = aWeek([{ ...TEAM, brief: 'How the training guide is going.' }, { ...PROJECT, label: 'Field team weekly', brief: 'Which projects each person is working on.' }], TWO.map((s) => ({ ...s })), {}, [{ check_in: 1, words: ANSWER, sure: true }], { 'g-water': ASKS });
    w.said('c-team', 'AI', TEAM_ASKS);
    await w.answers('c-team', `${ANSWER} Two chapters are finished.`);
    const [prompt, [asked]] = w.extract.mock.calls[0] as any[];
    expect(asked.content).toContain(`Its questions: "${ASKS}"`);
    expect(prompt).toContain('What they say about somebody else is never such an answer.');
    expect(w.readIn('c-water')).toEqual([ANSWER]);
    expect(w.readIn('c-team')).toEqual(['Two chapters are finished.']);
    expect(water(w).status).toBe('COMPLETED');
  });

  it('something the lead asked is missing: that one question is asked in the same reply, once', async () => {
    const w = aNote([]);
    const r = await w.answers('c-team', MESSAGE);
    expect(r.reply).toBe(`I have put what you said about "Kisumu water study" in that check-in.\n\nThank you. What happens next?\n\nOne thing is still missing for "Kisumu water study". ${LEAD_ASKS}`);
    expect(water(w).status).toBe('IN_PROGRESS');
    /* His answer to it goes there too, and it is not asked a second time, whatever the model makes of the answer. */
    w.extract.mockImplementation(async (_p: string, _h: any[], tool: any) => (tool.name === 'the_questions_answered' ? { answered: [] } : { parts: [{ check_in: 1, words: 'I am doing the Kisumu visits by Friday.', sure: true }] }));
    const again = await w.answers('c-team', 'I am doing the Kisumu visits by Friday. The guide went to Ada.');
    expect(again.reply).not.toContain(LEAD_ASKS);
    expect(w.readIn('c-water')).toEqual([PART, 'I am doing the Kisumu visits by Friday.']);
    expect(water(w).status).toBe('COMPLETED');
  });

  it('he says that is all for this week: every check-in with something from him is finished, nothing more is asked, and his hours come once', async () => {
    const w = aNote([]);
    await w.answers('c-team', MESSAGE);
    w.service.sendMessage = jest.fn(async (id: string) => { await w.service.itIsFinished(id); return { reply: 'Understood.', sessionComplete: true }; });
    w.extract.mockResolvedValue({ parts: [] } as any);
    const ask = { theWeeksHoursOffered: jest.fn(async () => 'I have also drafted your hours for this week.') };
    Object.assign(w.service, { moduleRef: {}, ask: async () => ask });
    const r = await w.answers('c-team', 'That is all for this week.', 'web');
    expect(r.reply).toBe('Understood.\n\nI have also drafted your hours for this week.');
    expect(r.next).toBeUndefined();
    expect(water(w).status).toBe('COMPLETED');
    expect(ask.theWeeksHoursOffered).toHaveBeenCalledTimes(1);
  });

  it('one with nothing from him stays open, and is not asked about after he said that is all', async () => {
    const w = aWeek([TEAM, PROJECT], [{ id: 'c-team', groundId: 'g-team', status: 'IN_PROGRESS' }, { id: 'c-water', groundId: 'g-water', status: 'IN_PROGRESS' }]);
    w.said('c-water', 'AI', WATER_ASKS);
    w.service.sendMessage = jest.fn(async (id: string, _who: string, words: string) => { w.said(id, 'PERSON', words); await w.service.itIsFinished(id); return { reply: 'Understood.', sessionComplete: true }; });
    await w.answers('c-team', 'That is all for this week.');
    expect(water(w).status).toBe('IN_PROGRESS');
    /* Subira wrote "That is all for today." and was asked the next check-in's question (the Busara run, B3.4). It is named, and nothing is asked. */
    for (const door of ['whatsapp', 'email']) expect(await w.service.theNextThisWeek('c-team', 'u-tobi', door)).toMatchObject({ checkInId: 'c-water', says: null });
  });

  it('one that opens later this week is not brought forward after he said that is all', async () => {
    const w = aWeek([TEAM, PROJECT], [{ id: 'c-team', groundId: 'g-team', status: 'COMPLETED' }, { id: 'c-water', groundId: 'g-water', availableFrom: at('15') }]);
    w.said('c-team', 'PERSON', 'That is all for today.');
    w.service.prepareTheOpening = jest.fn(async () => null);
    expect(await w.service.theNextThisWeek('c-team', 'u-tobi', 'whatsapp')).toBeNull();
    expect(w.service.prepareTheOpening).not.toHaveBeenCalled();
  });

  it('finishing only this check-in still goes on to the next question', async () => {
    const w = aWeek([TEAM, PROJECT], [{ id: 'c-team', groundId: 'g-team', status: 'COMPLETED' }, { id: 'c-water', groundId: 'g-water', status: 'IN_PROGRESS' }]);
    w.said('c-water', 'AI', WATER_ASKS);
    w.said('c-team', 'PERSON', 'Please finish my check-in.');
    expect((await w.service.theNextThisWeek('c-team', 'u-tobi', 'whatsapp')).says).toBe(WATER_ASKS);
  });
});

describe('with one private check-in', () => {
  const PART = 'The mentoring helped me present the findings.';
  const MESSAGE = `The training guide is finished. ${PART}`;
  const WITH_IT = [{ id: 'c-team', groundId: 'g-team', status: 'IN_PROGRESS' }, { id: 'c-plan', groundId: 'g-plan' }];
  it('on WhatsApp, what he says about it is kept in neither, and he is told to answer it in the app', async () => {
    const w = aWeek([TEAM, PRIVATE], WITH_IT, {}, [{ check_in: 1, words: PART, sure: true }]);
    w.said('c-team', 'AI', TEAM_ASKS);
    const r = await w.answers('c-team', MESSAGE);
    expect(w.readIn('c-team')).toEqual(['The training guide is finished.']);
    expect(w.readIn('c-plan')).toEqual([]);
    expect(r.reply).toContain('Your check-in "Tobi mentoring" is kept in the Groundwork app');
  });

  it('what he says inside it never leaves it, and no model is asked', async () => {
    const w = aWeek([TEAM, PRIVATE], [{ id: 'c-team', groundId: 'g-team' }, { id: 'c-plan', groundId: 'g-plan', status: 'IN_PROGRESS' }], {}, [{ check_in: 1, words: 'I find the research team hard.', sure: true }]);
    await w.answers('c-plan', 'I find the research team hard.', 'web');
    expect(w.readIn('c-plan')).toEqual(['I find the research team hard.']);
    expect(w.readIn('c-team')).toEqual([]);
    expect(w.extract).not.toHaveBeenCalled();
  });

  it('and WhatsApp never goes on to it', async () => {
    const w = aWeek([TEAM, PRIVATE], [{ id: 'c-team', groundId: 'g-team', status: 'COMPLETED' }, { id: 'c-plan', groundId: 'g-plan' }]);
    expect(await w.service.theNextThisWeek('c-team', 'u-tobi', 'whatsapp')).toBeNull();
    expect(await w.service.theNextThisWeek('c-team', 'u-tobi', 'web')).toMatchObject({ checkInId: 'c-plan', label: 'Tobi mentoring' });
  });
});

describe('going on to the next one', () => {
  it('one opened and not answered: the question waiting in it is asked, and he can leave it', async () => {
    const w = aWeek([TEAM, PROJECT], [{ id: 'c-team', groundId: 'g-team', status: 'COMPLETED' }, { id: 'c-water', groundId: 'g-water', status: 'IN_PROGRESS' }]);
    w.said('c-water', 'AI', WATER_ASKS);
    expect(await w.service.theNextThisWeek('c-team', 'u-tobi', 'whatsapp')).toEqual({ checkInId: 'c-water', groundId: 'g-water', label: 'Kisumu water study', says: WATER_ASKS });
  });

  it('one not started is not opened by being offered, so leaving it costs him nothing', async () => {
    const w = aWeek([TEAM, PROJECT], [{ id: 'c-team', groundId: 'g-team', status: 'COMPLETED' }, { id: 'c-water', groundId: 'g-water' }]);
    w.service.prepareTheOpening = async () => null;
    expect(await w.service.theNextThisWeek('c-team', 'u-tobi', 'whatsapp')).toMatchObject({ checkInId: 'c-water' });
    expect(w.checkIns.find((c) => c.id === 'c-water')!.status).toBe('NOT_STARTED');
  });

  it('nothing left this week: the conversation ends', async () => {
    const w = aWeek([TEAM, PROJECT], [{ id: 'c-team', groundId: 'g-team', status: 'COMPLETED' }, { id: 'c-water', groundId: 'g-water', status: 'COMPLETED' }]);
    expect(await w.service.theNextThisWeek('c-team', 'u-tobi', 'whatsapp')).toBeNull();
  });
});

describe('which sessions are in this week, whatever their rhythm', () => {
  const who = { organizationId: 'org-1', userId: 'u-tobi' };
  it('the week ends when Monday starts where the organisation is', () => {
    expect(theEndOfThisWeek(NOW, 'Africa/Nairobi').toISOString()).toBe('2027-01-17T21:00:00.000Z');
    expect(theEndOfThisWeek(new Date('2027-01-17T20:00:00Z'), 'Africa/Nairobi').toISOString()).toBe('2027-01-17T21:00:00.000Z');
    expect(theEndOfThisWeek(new Date('2027-01-17T22:00:00Z'), 'Africa/Nairobi').toISOString()).toBe('2027-01-24T21:00:00.000Z');
  });

  it('open now first, then the weekly and monthly ones later this week; never a later daily one, nor next week\'s', async () => {
    const grounds = [TEAM, PROJECT, { id: 'g-month', label: 'Monthly review', cadence: 'MONTHLY' }, { id: 'g-day', label: 'Field daily', cadence: 'DAILY' }, { id: 'g-next', label: 'Next week', cadence: 'WEEKLY' }];
    const w = aWeek(grounds, [
      { id: 'c-month', groundId: 'g-month', availableFrom: at('15') },
      { id: 'c-day', groundId: 'g-day', availableFrom: at('14') },
      { id: 'c-next', groundId: 'g-next', availableFrom: at('18') },
      { id: 'c-water', groundId: 'g-water', availableFrom: at('14') },
      { id: 'c-team', groundId: 'g-team', availableFrom: at('11') },
    ]);
    const week = await theirSessionsThisWeek(w.prisma, who, NOW);
    expect(week.map((s) => [s.id, s.opensLater])).toEqual([['c-team', false], ['c-month', true], ['c-water', true]]);
  });
});

/* THE WEEK'S HOURS (the Busara brief, B3.5): said at the end of the last conversation of the week, and never written in the check-in. */
describe('the last conversation of the week ends with Tobi\'s hours', () => {
  const HOURS = 'I have also drafted your hours for this week.\nShall I log these hours and send them to Ada to approve?';
  const withAsk = (w: any) => {
    const ask = { theWeeksHoursOffered: jest.fn(async () => HOURS), theirAnswerToTheWeeksHours: jest.fn(async (_o: string, _u: string, m: string) => (m === 'yes' ? 'I have logged 6 hours.' : null)) };
    Object.assign(w.service, { moduleRef: {}, ask: async () => ask });
    return ask;
  };

  it('is the last one only when nothing of his is left this week', async () => {
    const left = (grounds: any[], sessions: any[]) => nothingIsLeftThisWeek(aWeek(grounds, sessions).prisma, { organizationId: 'org-1', userId: 'u-tobi', justFinished: 'c-team' }, NOW);
    const DONE = { id: 'c-team', groundId: 'g-team', status: 'COMPLETED' };
    expect(await left([TEAM, PROJECT], [DONE, { id: 'c-water', groundId: 'g-water', status: 'COMPLETED' }])).toBe(true);
    expect(await left([TEAM, PROJECT], [DONE, { id: 'c-water', groundId: 'g-water', availableFrom: at('15') }])).toBe(false);
    /* One kept in the app is still to be answered, though WhatsApp never asks it. */
    expect(await left([TEAM, PRIVATE], [DONE, { id: 'c-plan', groundId: 'g-plan' }])).toBe(false);
    /* A daily check-in on a Wednesday meets again on Thursday; one that meets on Monday and Wednesday does not. */
    expect(await left([{ ...TEAM, cadence: 'DAILY', workingDays: [1, 2, 3, 4, 5] }], [DONE])).toBe(false);
    expect(await left([{ ...TEAM, cadenceDays: [1, 3] }], [DONE])).toBe(true);
    expect(await left([{ ...TEAM, cadenceDays: [1, 5] }], [DONE])).toBe(false);
  });

  it('on the web they end the closing reply, and none of it is written in the check-in', async () => {
    const w = aWeek([TEAM], [{ id: 'c-team', groundId: 'g-team', status: 'IN_PROGRESS' }]);
    const ask = withAsk(w);
    w.service.sendMessage = jest.fn(async () => ({ reply: 'Thank you. That is all for this week.', sessionComplete: true }));
    const r = await w.answers('c-team', 'The guide is finished.', 'web');
    expect(r.reply).toBe(`Thank you. That is all for this week.\n\n${HOURS}`);
    expect(ask.theWeeksHoursOffered).toHaveBeenCalledWith('org-1', 'u-tobi');
    expect(JSON.stringify(await w.prisma.conversationTurn.findMany({ where: { checkInId: 'c-team' } }))).not.toContain('hours');
  });

  it('his "yes" on that page goes to Ask and leaves the check-in as it was; anything else is said to the check-in', async () => {
    const w = aWeek([TEAM], [{ id: 'c-team', groundId: 'g-team', status: 'IN_PROGRESS', participant: { userId: 'u-tobi' } }]);
    const ask = withAsk(w);
    w.said('c-team', 'AI', 'Thank you. That is all for this week.');
    w.service.sendMessageStream = jest.fn(async function* () { yield { type: 'done', reply: 'Noted.' }; });
    const page = new ConversationController(w.service, {} as any);
    expect(await page.send('c-team', 'u-tobi', { message: 'yes' } as any)).toEqual({ reply: 'I have logged 6 hours.', sessionComplete: true });
    const onTheWire: string[] = [];
    const res: any = { setHeader() { /* quiet */ }, write: (x: string) => onTheWire.push(x), end() { /* quiet */ } };
    await page.sendStream('c-team', 'u-tobi', { message: 'yes' } as any, res);
    expect(onTheWire[0]).toBe('data: {"type":"done","reply":"I have logged 6 hours.","sessionComplete":true}\n\n');
    expect(w.service.sendMessage).not.toHaveBeenCalled();
    expect(w.service.sendMessageStream).not.toHaveBeenCalled();
    expect(w.readIn('c-team')).toEqual([]);
    expect(ask.theirAnswerToTheWeeksHours).toHaveBeenCalledWith('org-1', 'u-tobi', 'yes', expect.any(Date));
    await page.send('c-team', 'u-tobi', { message: 'I forgot to say the guide went out.' } as any);
    expect(w.service.sendMessage).toHaveBeenCalledTimes(1);
    /* Somebody else's sign-in is never read as him. */
    expect(await w.service.theirAnswerToTheHours('c-team', 'u-ada', 'yes')).toBeNull();
  });
});

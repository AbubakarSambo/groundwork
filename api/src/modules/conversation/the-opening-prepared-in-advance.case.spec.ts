import { theNightRunsDatabase, N, type AGroundOfTheRun } from '../engagement/the-night-run-bed';
import { ConversationService } from './conversation.service';
import { withTheOpeningLine } from './the-opening-line';
import { aTeamMembersOpeningFor } from './the-one-thing-today';
import { theOpeningAsRead, nothingChangedSince, thePreparedOpeningIn, KEPT_IN_THE_PLAN_AS, type APreparedOpening } from './the-opening-prepared-in-advance';

/**
 * EACH PERSON'S OPENER AND FIRST QUESTION, PREPARED IN ADVANCE (Hafsah, 3 November 2026 night; fix plan, batch 1, group 7, item 1).
 *
 * Read on the second night run's record (Drop Access, "Sales team, Q4", Tuesday 20 October in the morning). Since batch 1 the direct
 * morning has no switch, and this is its one opener: the morning email and WhatsApp message read the same draft. The model is a fixture that says which instruction it was given; everything else is the
 * product: what is prepared, what is kept on the row, what the person reads first, and how many model calls the opening makes.
 *
 * Before: opening a check-in made two model calls while the person waited, the session plan (about 4.3 seconds) and the opener (about
 * 2.7 seconds), and the person read only "Groundwork is writing…" until both were done.
 */
const NOW = new Date('2026-10-20T05:30:00.000Z');
const person = (g: AGroundOfTheRun, first: string) => N[g].participants.find((p: any) => p.user?.firstName === first);
const today = (g: AGroundOfTheRun, first: string) => N[g].checkIns.find((c: any) => c.participantId === person(g, first).id && c.status === 'NOT_STARTED');

const THE_QUESTION = 'Is the delivery set for tomorrow, and who is taking it?';
const KEVINS_LINE = 'Kevin, Ngong Road Minimart said they would pay KES 25,000 for 5 units on delivery tomorrow.';

function aCheckInOver(g: AGroundOfTheRun, first: string) {
  const db: any = theNightRunsDatabase(g, { directMorning: false });
  const p = person(g, first);
  const ci = today(g, first) ?? N[g].checkIns.filter((c: any) => c.participantId === p.id).sort((a: any, b: any) => b.sessionNumber - a.sessionNumber)[0];
  const row: any = { ...ci, sessionPlan: null };
  const saved: any[] = [];
  db.conversationTurn.create = jest.fn(async ({ data }: any) => { const t = { id: `t${saved.length + 1}`, createdAt: new Date(), ...data }; saved.push(t); return t; });
  db.conversationTurn.findFirst = jest.fn(async (q: any) => (q?.where?.checkInId === ci.id ? saved.find((t) => t.role === q.where.role) ?? null : { id: 'another-round' }));
  db.checkIn.findUnique = jest.fn(async (q: any) => (q?.where?.id === ci.id ? structuredClone(row) : null));
  const theRun = db.checkIn.findFirst;
  db.checkIn.findFirst = jest.fn(async (q: any) => (q?.where?.participantId === row.participantId && q?.where?.status === 'NOT_STARTED' ? (row.status === 'NOT_STARTED' ? structuredClone(row) : null) : theRun(q)));
  db.checkIn.update = jest.fn(async ({ data }: any) => { Object.assign(row, data); return row; });
  db.checkIn.updateMany = jest.fn(async ({ where, data }: any) => { if (where.id !== ci.id || row.status !== where.status) return { count: 0 }; Object.assign(row, data); return { count: 1 }; });
  db.ground.updateMany = jest.fn(async () => ({ count: 1 }));
  const anthropic: any = {
    respond: jest.fn(async (system: string) => (system.includes('THE OPENING LINE IS ALREADY WRITTEN') ? THE_QUESTION : 'What moved on your deals since yesterday?')),
    extract: jest.fn(async () => ({})),
  };
  const service = new ConversationService(
    db, {} as any, anthropic, { getActive: jest.fn(async () => ({ id: 'v1' })) } as any, { emit: jest.fn() } as any, {} as any,
    { canStartSession: jest.fn(async () => ({ allowed: true, sessionsBalance: -1 })) } as any, {} as any, { emit: jest.fn(() => Promise.resolve()) } as any, {} as any,
  );
  (service as any).logger = { log: jest.fn(), warn: jest.fn(), error: jest.fn() };
  const theCheckIn = { ...ci, isSelfCorrection: false, isFinal: false, participant: { ...p, userId: p.userId } };
  jest.spyOn(service as any, 'openTheDoor').mockResolvedValue(theCheckIn);
  jest.spyOn(service as any, 'loadOwnedCheckIn').mockResolvedValue(theCheckIn);
  jest.spyOn(service as any, 'closeAsMissed').mockResolvedValue(false);
  jest.spyOn(service as any, 'composeSystemPrompt').mockResolvedValue('SYSTEM');
  jest.spyOn(service as any, 'theNumbersThatFoundTheirPerson').mockResolvedValue('');
  jest.spyOn(service as any, 'provisionalFunctionFromTheStatedRole').mockResolvedValue(undefined);
  jest.spyOn(service as any, 'theSubjectsToCover').mockResolvedValue(null);
  jest.spyOn(service as any, 'theFrameFor').mockResolvedValue(null);
  jest.spyOn(service as any, 'untoldGoalsOn').mockResolvedValue([]);
  jest.spyOn(service as any, 'theTurnAsItIsSaved').mockImplementation(async (_c: any, t: any) => t);
  jest.spyOn(service as any, 'withTheNewsTheyWaitOn').mockImplementation(async (_c: any, t: any) => t);
  jest.spyOn(service as any, 'theDocumentQuestionItRaised').mockResolvedValue(null);
  jest.spyOn(service as any, 'theOpenerIsHeldToTheSameBar').mockImplementation(async (_i: any, _s: any, _b: any, t: any) => t);
  return { service, anthropic, saved, ci, row, db, userId: p.userId };
}

describe('the opener, in its parts', () => {
  it('is one plain fact by name, and always has its question after it', () => {
    expect(theOpeningAsRead('Joseph, Juja Hardware is waiting on the KES 4,500 price for 5 units.', 'What did they say?')).toBe('Joseph, Juja Hardware is waiting on the KES 4,500 price for 5 units. What did they say?');
  });

  /* CHANGED 24 DECEMBER (one-source plan, step 4, part 4): compared by the account's facts for the things it chose, never by timestamps. */
  it('a draft is fresh only while the line, the things, the account\'s facts on them and the lead\'s decisions are all as they were', () => {
    const restsOn = { line: 'L', things: ['wait:1'], facts: ['Mercy is waiting on you for the samples, since Monday 12 October'], lastLeadDecisionAt: null };
    const draft = { line: 'L', question: 'Q?', preparedAt: '', basedOn: '', restsOn } as APreparedOpening;
    expect(nothingChangedSince(draft, { ...restsOn })).toBe(true);
    expect(nothingChangedSince(draft, { ...restsOn, facts: ['Mercy was waiting on you for the samples; that ended on Tuesday 13 October, when it was cleared'] })).toBe(false);
    expect(nothingChangedSince({ ...draft, restsOn: { ...restsOn, facts: undefined } }, { ...restsOn })).toBe(false);
    expect(nothingChangedSince(draft, { ...restsOn, lastLeadDecisionAt: '2026-10-20T08:00:00.000Z' })).toBe(false);
    expect(nothingChangedSince(draft, { ...restsOn, line: 'M' })).toBe(false);
    expect(thePreparedOpeningIn({ [KEPT_IN_THE_PLAN_AS]: draft })).toEqual(draft);
    expect(thePreparedOpeningIn({ mustEstablish: 'x' })).toBeNull();
  });
});

describe('Kevin\'s check-in', () => {
  beforeEach(() => jest.useFakeTimers({ now: NOW, doNotFake: ['setTimeout', 'setInterval', 'setImmediate', 'clearTimeout', 'clearInterval', 'nextTick', 'queueMicrotask'] }));
  afterEach(() => jest.useRealTimers());

  it('prepared in advance: the draft is kept on his next session\'s row with what it was based on, and nothing starts', async () => {
    const { service, row, saved, anthropic } = aCheckInOver('drop', 'Kevin');
    const draft = await service.prepareTheOpening(row.id);
    expect(draft).toMatchObject({ line: KEVINS_LINE, question: THE_QUESTION });
    /* The model is given his line, word for word, as what its question follows, and asked about what that line names; the record's own
       question is context, with no freedom to ask about something else (the 20 December demo run, F5.E4). */
    const told = String(anthropic.respond.mock.calls.find((c: any[]) => String(c[0]).includes('THE OPENING LINE IS ALREADY WRITTEN'))?.[0] ?? '');
    expect(told).toContain(`"${KEVINS_LINE}"`);
    expect(told).toContain('It asks about what that line names');
    expect(told).toContain('Ask about nothing the line does not name.');
    expect(told).toContain('For context, the record\'s own question about the same thing is "Is the delivery set for tomorrow?"');
    expect(told).not.toMatch(/a better one/);
    expect(draft!.basedOn).toMatch(/^Prepared on 2026-10-20T05:30:00\.000Z from the record's /);
    expect(thePreparedOpeningIn(row.sessionPlan)).toMatchObject({ line: KEVINS_LINE, question: THE_QUESTION });
    expect(row.status).toBe('NOT_STARTED');
    expect(saved).toHaveLength(0);
  });

  it('opened with nothing changed: his opener and first question straight away, with no model call', async () => {
    const { service, anthropic, row, ci, userId } = aCheckInOver('drop', 'Kevin');
    await service.prepareTheOpening(row.id);
    anthropic.respond.mockClear();
    const line = await service.theOpeningLine(ci.id, userId);
    const r: any = await service.open(ci.id, userId);
    expect(anthropic.respond).not.toHaveBeenCalled();
    expect(r.reply).toBe(withTheOpeningLine(`${KEVINS_LINE} ${THE_QUESTION}`));
    expect(line.line).toBe(r.reply);
  });

  it('opened while it is still being prepared: one plan is written, and both use it', async () => {
    const { service, anthropic, row } = aCheckInOver('drop', 'Kevin');
    anthropic.extract = jest.fn(async () => { await new Promise((r) => setTimeout(r, 30)); return { mustEstablish: 'Whether the delivery is set', openWith: 'Is the delivery set?', questions: [{ ask: 'Who is taking it?', why: 'It is due tomorrow' }], watchFor: [], doneWhen: 'He has said who is taking it' }; });
    const got = { forTheOpener: true, pack: '', recordAlreadyHolds: '', whereTheWorkStands: '', doesNotAddUp: '', owed: [], declined: [], earlier: [], turnsThisSession: [] };
    const plan = () => (service as any).thePlanForThisSession({ ...row, participant: person('drop', 'Kevin') }, { ...N.drop.ground }, got);
    const [first, second] = await Promise.all([plan(), plan()]);
    expect(anthropic.extract).toHaveBeenCalledTimes(1);
    expect(first).toContain('Whether the delivery is set');
    expect(second).toBe(first);
    /* Written again when it is asked for again with none kept, never held on to. */
    row.sessionPlan = null;
    await plan();
    expect(anthropic.extract).toHaveBeenCalledTimes(2);
  });

  it('the morning email and WhatsApp message carry the same draft, word for word, and the record\'s own words only while there is none', async () => {
    const { service, row, db } = aCheckInOver('drop', 'Kevin');
    const who = { groundId: row.groundId, participantId: row.participantId, sessionNumber: row.sessionNumber, now: NOW };
    expect((await aTeamMembersOpeningFor(db, who))?.text).toBe(`${KEVINS_LINE} Is the delivery set for tomorrow?`);
    await service.prepareTheOpening(row.id);
    expect((await aTeamMembersOpeningFor(db, who))?.text).toBe(`${KEVINS_LINE} ${THE_QUESTION}`);
  });

  it('opened after something changed: the fact line straight away, and only the question written fresh, in one model call', async () => {
    const { service, anthropic, row, ci, db, userId } = aCheckInOver('drop', 'Kevin');
    await service.prepareTheOpening(row.id);
    /* Something relevant changes before the session: what the account says of his deal is not what the draft was written from. Changed 24
       December (one-source plan, step 4, part 4): a draft is compared by the account's facts, never by the time of his latest update. */
    row.sessionPlan.preparedOpening.restsOn.facts = ['Ngong Road Minimart, as the record stood before Kevin\'s update'];
    anthropic.respond.mockClear();
    const line = await service.theOpeningLine(ci.id, userId);
    expect(line.line).toBe(withTheOpeningLine(KEVINS_LINE));
    const r: any = await service.open(ci.id, userId);
    expect(anthropic.respond).toHaveBeenCalledTimes(1);
    expect(anthropic.respond.mock.calls[0][0]).toContain(`"${KEVINS_LINE}"`);
    expect(r.reply.startsWith(line.line!)).toBe(true);
    expect(r.reply).toBe(withTheOpeningLine(`${KEVINS_LINE} ${THE_QUESTION}`));
  });

  /* The 27 December Busara recording: Jabali's deal was won between two sessions, and the question came from a plan kept from before. */
  it('a question written again is planned again from the record as it stands, and a draft that still holds keeps its plan', async () => {
    const { service, row } = aCheckInOver('drop', 'Kevin');
    row.sessionPlan = { mustEstablish: 'the plan written with the first draft' };
    await service.prepareTheOpening(row.id);
    expect(row.sessionPlan.mustEstablish).toBe('the plan written with the first draft');
    expect(await service.prepareTheOpening(row.id)).toBeNull();
    expect(row.sessionPlan.mustEstablish).toBe('the plan written with the first draft');
    row.sessionPlan.preparedOpening.restsOn.facts = ['the deal as it stood before it was won'];
    expect(await service.prepareTheOpening(row.id)).not.toBeNull();
    expect(row.sessionPlan.mustEstablish).toBeUndefined();
    expect(thePreparedOpeningIn(row.sessionPlan)?.question).toBe(THE_QUESTION);
  });

  it('opened with no draft at all: the fact line and a question, never the line alone', async () => {
    const { service, anthropic, ci, userId } = aCheckInOver('drop', 'Kevin');
    const r: any = await service.open(ci.id, userId);
    expect(anthropic.respond).toHaveBeenCalledTimes(1);
    expect(r.reply).toBe(withTheOpeningLine(`${KEVINS_LINE} ${THE_QUESTION}`));
  });
});

describe('the other readers', () => {
  beforeEach(() => jest.useFakeTimers({ now: NOW, doNotFake: ['setTimeout', 'setInterval', 'setImmediate', 'clearTimeout', 'clearInterval', 'nextTick', 'queueMicrotask'] }));
  afterEach(() => jest.useRealTimers());

  /* Release test, 21 November 2026, bugs 6 and 11: "Amani, nothing is open from last time." was said to somebody who had promised a
     Friday update, and to somebody whose next question was about the wait she was in. With nothing on the short list, nothing is
     prepared and the model opens from the whole record, as it does for the lead. */
  /* Changed 19 December 2026 (the 19 December demo recording, issue 3): with nothing on the short list, a later session still opens with a real
     question, so a working morning asks him something. The line is only his name, never anything about the record, and the question is
     the model's own from the whole record, prepared in advance; it is the opening message itself. */
  it('Peter, with nothing on the short list: his name and the model\'s own question are prepared, and nothing says "nothing is open"', async () => {
    const { service, row, ci, userId } = aCheckInOver('drop', 'Peter');
    const prepared = await service.prepareTheOpening(row.id);
    expect(prepared?.line).toBe('Hi Peter.');
    expect(prepared?.question).toMatch(/\?$/);
    expect((await service.theOpeningLine(ci.id, userId)).line).toContain(`Hi Peter. ${prepared!.question}`);
    const r: any = await service.open(ci.id, userId);
    expect(r.reply).not.toMatch(/nothing is open/i);
    expect(r.reply).toContain(`Hi Peter. ${prepared!.question}`);
  });

  it('the lead: nothing is prepared, and her opening is the model\'s, as before', async () => {
    const { service, anthropic, row, ci, userId } = aCheckInOver('drop', 'Grace');
    expect(await service.prepareTheOpening(row.id)).toBeNull();
    expect(await service.theOpeningLine(ci.id, userId)).toEqual({ line: null });
    const r: any = await service.open(ci.id, userId);
    expect(anthropic.respond).toHaveBeenCalledTimes(1);
    expect(r.reply).toBe(withTheOpeningLine('What moved on your deals since yesterday?'));
  });

  /* The Busara run, B2.3: a lead who answers alone is asked from what is open and what moved, as anybody else is. */
  it('a lead who answers alone: her opener is prepared from her own record', async () => {
    const { service, row, db } = aCheckInOver('drop', 'Grace');
    const read = db.ground.findUnique;
    db.ground.findUnique = jest.fn(async (q: any) => { const g = await read(q); return g?.participants ? { ...g, participants: g.participants.filter((p: any) => p.partyType === 'INITIATOR').map((p: any) => ({ ...p, managingOnly: false })) } : g; });
    Object.assign(row, { status: 'NOT_STARTED', sessionNumber: row.sessionNumber + 1 });
    const prepared = await service.prepareTheOpening(row.id);
    expect(prepared!.line).toMatch(/^(?:Hi )?Grace\b/);
    expect(prepared!.question).toBe(THE_QUESTION);
  });

  /*
   * Recording 18, F1.8: Tunde's first check-in had nothing on the short list, so the model wrote his whole opening while he waited, and
   * he read only how long it takes for 39 seconds. A first opening is prepared in advance too, when the check-in is set up or his
   * invitation goes out, by the same preparer, and said at once; where it cannot be, or something changed since, the open writes it as before.
   */
  describe('a first session with nothing on the short list (Peter, as if this were his first)', () => {
    const HIS_FIRST_OPENING = 'This check-in is about your deals this quarter, Peter. Which shops are you visiting this week?';
    const asHisFirst = async (w: ReturnType<typeof aCheckInOver>) => {
      const theCheckIn = await (w.service as any).openTheDoor();
      theCheckIn.sessionNumber = 1;
      w.row.sessionNumber = 1;
      /* A first session stamps the engine's version on the check-in when it opens. */
      (w.service as any).prompts = { getActive: jest.fn(async () => ({ id: 'v1' })) };
      w.anthropic.respond.mockImplementation(async () => HIS_FIRST_OPENING);
      return w;
    };

    it('his whole first opening is prepared and kept on the row, and nothing starts', async () => {
      const w = await asHisFirst(aCheckInOver('drop', 'Peter'));
      const draft = await w.service.prepareTheOpening(w.row.id);
      expect(draft).toMatchObject({ line: '', question: HIS_FIRST_OPENING });
      expect(thePreparedOpeningIn(w.row.sessionPlan)?.question).toBe(HIS_FIRST_OPENING);
      expect(w.row.status).toBe('NOT_STARTED');
      expect(w.saved).toHaveLength(0);
    });

    it('opened with nothing changed: the screen shows the whole opening at once, and the open makes no model call', async () => {
      const w = await asHisFirst(aCheckInOver('drop', 'Peter'));
      await w.service.prepareTheOpening(w.row.id);
      w.anthropic.respond.mockClear();
      const line = await w.service.theOpeningLine(w.ci.id, w.userId);
      const r: any = await w.service.open(w.ci.id, w.userId);
      expect(w.anthropic.respond).not.toHaveBeenCalled();
      expect(line.line).toBe(withTheOpeningLine(HIS_FIRST_OPENING));
      expect(r.reply).toBe(line.line);
      expect(r.reply).toBe('This takes about ten minutes. You can stop any time.\n\nThis check-in is about your deals this quarter, Peter. Which shops are you visiting this week?');
      /* It is sent as a written opening is, not as a line from the record: WhatsApp keeps its order for a first check-in. */
      expect(r.personalOpening).toBeUndefined();
    });

    it('opened after something it rests on changed: how long it takes at once, and the opening written then, as before', async () => {
      const w = await asHisFirst(aCheckInOver('drop', 'Peter'));
      await w.service.prepareTheOpening(w.row.id);
      w.row.sessionPlan.preparedOpening.restsOn.facts = ['the brief as it stood before the lead changed it'];
      w.anthropic.respond.mockClear();
      expect(await w.service.theOpeningLine(w.ci.id, w.userId)).toEqual({ line: 'This takes about ten minutes. You can stop any time.' });
      const r: any = await w.service.open(w.ci.id, w.userId);
      expect(w.anthropic.respond).toHaveBeenCalledTimes(1);
      expect(r.reply).toBe(withTheOpeningLine(HIS_FIRST_OPENING));
    });

    it('where the preparer\'s opening asks nothing, nothing is kept, and the open writes it as before', async () => {
      const w = await asHisFirst(aCheckInOver('drop', 'Peter'));
      w.anthropic.respond.mockImplementation(async () => 'This check-in is about your deals this quarter.');
      expect(await w.service.prepareTheOpening(w.row.id)).toBeNull();
      expect(thePreparedOpeningIn(w.row.sessionPlan)).toBeNull();
    });
  });

  /* Recording 17, F1.8: Tunde's first check-in had nothing on record to open from, and showed only "Ask Halden Abuja is writing…" while the
     opening was written. Every opening starts with how long it takes, so that line is shown at once, and the opening goes on after it. */
  it('a first check-in with nothing on record to open from shows how long it takes at once, and the opening starts with it', async () => {
    const { service, ci, userId } = aCheckInOver('drop', 'Kevin');
    jest.spyOn(service as any, 'theOpeningFromTheRecord').mockResolvedValue(null);
    const line = await service.theOpeningLine(ci.id, userId);
    expect(line).toEqual({ line: 'This takes about ten minutes. You can stop any time.' });
    const r: any = await service.open(ci.id, userId);
    expect(r.reply.startsWith(line.line!)).toBe(true);
  });
});

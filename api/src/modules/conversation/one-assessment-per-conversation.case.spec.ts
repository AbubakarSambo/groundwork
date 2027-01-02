/**
 * ONE ASSESSMENT PER CONVERSATION (Hafsah's brief of 31 October 2026, layer 1). What is proved here:
 *   - one call reads the whole conversation, and the completeness check reads again only what it left unmatched;
 *   - every message the person sent ends matched to an item or marked "nothing to record", and whatever no read placed is
 *     kept whole in their words, so nothing they said is lost;
 *   - setup's words are read with the lead's first check-in, numbered first, with her notes on each person;
 *   - it is stored in the check-in's sessionReport with setup's report kept whole inside it, and nobody is served it: the lead
 *     and a person taking part are each served only the report the person read;
 *   - the instructions that ran are recorded, a stored version winning over the file;
 *   - the calls and the time from the close to ready are logged and kept;
 *   - ASSESSMENT_READY is emitted on every path, the read failing included;
 *   - a later correction is kept on the earlier item as its history.
 */
import { assessTheConversation } from './assess-the-conversation';
import { anAssessmentHolding } from './an-assessment-for-a-spec';
import {
  THE_ASSESSMENT_PROMPT, theReportTheyRead, theAssessmentIn, theColumnWith, theUnmatched, thePartsFrom, whoMaySee, theFilesPromptVersion,
  whatTheyPromisedThemselves, whatTheyAreWaitingOn, type TheAssessment,
} from './the-assessment';
import { READ_WHAT_THEY_PROMISED } from './what-they-said-they-would-do-next';
import { DEPENDENCY_EXTRACTION_PROMPT } from './the-assessment';
import { THE_TIMES_IT_IS_ASKED } from './what-they-say-against-the-lead';
import { theCheckInRowAsServed } from './a-transcript-serves-only-what-is-theirs';
import { GroundworkEvents } from '../../common/events';
import { theRecordLinesIn, theLinesACorrectionReplaces } from './the-record-from-the-assessment';

const TURNS = [
  { id: 't0', role: 'AI', content: 'How is the Westgate order going?' },
  { id: 't1', role: 'PERSON', content: 'I delivered 40 cartons to Westgate on Monday, the signed note is attached.', createdAt: new Date('2026-11-02T08:02:00Z') },
  { id: 't2', role: 'AI', content: 'Anything you are waiting on?', createdAt: new Date('2026-11-02T08:04:00Z') },
  { id: 't3', role: 'PERSON', content: 'Waiting on Grace for the price list since last week.', createdAt: new Date('2026-11-02T08:05:00Z') },
  { id: 't4', role: 'PERSON', content: 'ok thanks' },
  { id: 't5', role: 'PERSON', content: 'Also the van broke down twice, it cost us a day.' },
];

function aWorld(opts: { answers: any[]; stored?: { id: string; content: string } | null; earlier?: any[]; sessionReport?: unknown; turns?: any[]; fail?: boolean; readFails?: boolean; againstFails?: boolean; against?: any; lead?: boolean } ) {
  const writes: any[] = [];
  const emitted: any[] = [];
  const logged: string[] = [];
  const calls: { system: string; content: string }[] = [];
  const asked: string[] = [];
  const answers = [...opts.answers];
  const prisma: any = {
    checkIn: {
      findUnique: jest.fn(async ({ where }: any) => (where.id === 'ci-2'
        ? { id: 'ci-2', groundId: 'g', participantId: 'p-amani', sessionNumber: 2, startedAt: new Date('2026-11-02T08:00:00Z'), completedAt: new Date('2026-11-02T08:20:00Z'),
            whatWeHave: { claims: [{ said: 'I delivered 40 cartons', number: '40', measure: 'cartons' }] }, sessionReport: opts.sessionReport ?? null,
            turns: opts.turns ?? TURNS, participant: { partyType: opts.lead ? 'INITIATOR' : 'PARTICIPANT', nameGiven: null, roleAsDescribed: 'the weak link', user: { firstName: 'Amani', lastName: 'Wekesa', jobTitle: 'Sales rep' } }, ground: { label: 'Sales check-in' } }
        : { sessionReport: (opts.earlier ?? [])[0]?.sessionReport ?? null })),
      findMany: jest.fn(async () => opts.earlier ?? []),
      update: jest.fn(async (a: any) => { writes.push(a); return {}; }),
    },
    groundObjective: { findMany: jest.fn(async () => [{ name: 'Sell 500 cartons this quarter' }]) },
    groundParticipant: { findMany: jest.fn(async () => []) },
    /* The signed note she said was attached is on record, sent with that message (a claim is proved only by what the record holds). */
    groundDocument: { findMany: jest.fn(async ({ where }: any) => (where?.createdAt && where.participantId === 'p-amani' ? [{ fileName: 'westgate-signed-note.jpg', visibility: 'OWN', createdAt: new Date('2026-11-02T08:03:00Z') }] : [])) },
  };
  const anthropic = {
    extract: jest.fn(async (system: string, history: any[]) => {
      /* The question about what is said against the lead is its own call, beside the large read (what-they-say-against-the-lead.ts). */
      if (system.startsWith("Below is one person's conversation")) {
        asked.push(history[0].content);
        if (opts.fail || opts.againstFails) throw new Error('the model is down');
        return opts.against ?? { aboutTheLead: [] };
      }
      calls.push({ system, content: history[0].content });
      if (opts.fail || opts.readFails) throw new Error('the model is down');
      return answers.shift() ?? null;
    }),
  };
  const deps = {
    prisma, anthropic: anthropic as any,
    prompts: { getActive: async () => { if (opts.stored) return opts.stored; throw new Error('none stored'); } },
    events: { emit: (e: string, p: unknown) => { emitted.push({ e, p }); } },
    logger: { log: (m: string) => logged.push(m), warn: (m: string) => logged.push(m) },
  };
  return { deps, writes, emitted, logged, calls, asked, anthropic };
}

const FIRST = {
  summary: 'Amani delivered 40 cartons to Westgate and is waiting on Grace for the price list.',
  claims: [{ words: 'I delivered 40 cartons to Westgate on Monday', from: [1], claim: 'Delivered 40 cartons to Westgate', proof: 'proved', proofIs: 'the signed note' }],
  numbers: [{ words: '40 cartons', from: [1], figure: '40', measures: 'cartons delivered to Westgate', unit: 'cartons', source: 'Amani' }],
  blockers: [{ words: 'Waiting on Grace for the price list since last week.', from: [2], what: 'the price list', onName: 'Grace', status: 'WAITING', namedTheThing: true, since: 'last week' }],
  promises: [{ words: 'I will call Westgate on Friday', from: [1], byThePerson: true, action: 'I will call Westgate on Friday', when: 'on Friday' }],
  observations: [{ words: 'ok thanks', from: [3], observed: 'other', what: 'Said thanks.' }],
  nothingToRecord: [3],
};
/* The breakdown is a work update as well as a sign of overload (28 December 2026): held only in observations, which are the lead's alone, it never reached the record, and it is no longer counted as read. */
const SECOND = { summary: '', workUpdates: [{ words: 'the van broke down twice, it cost us a day', from: [4], work: 'The delivery van' }], observations: [{ words: 'the van broke down twice, it cost us a day', from: [4], observed: 'overload', what: 'The van broke down twice.' }], nothingToRecord: [] };

describe('the assessment of a check-in', () => {
  it('is one call, then a second only for the message the first left unmatched, and every message is accounted for', async () => {
    const w = aWorld({ answers: [FIRST, SECOND] });
    const a = (await assessTheConversation(w.deps, 'ci-2', { howItEnded: 'finished by the person', closedAt: new Date(Date.now() - 5) }))!;
    /* Two reads, and the question about what is said against the lead, asked several times at once (what-they-say-against-the-lead.ts). */
    expect(w.anthropic.extract).toHaveBeenCalledTimes(2 + THE_TIMES_IT_IS_ASKED);
    expect(w.calls).toHaveLength(2);
    /* The second read was given only message 4, the van. */
    expect(w.calls[1].content).toContain('[4] THE PERSON: Also the van broke down twice');
    expect(w.calls[1].content).not.toContain('[1] THE PERSON');
    expect(a.completeness).toEqual({ messages: 4, matchedByTheFirstRead: 3, addedByTheSecondRead: 1, keptWhole: 0, ready: true });
    expect(theUnmatched(a, a.messages, new Map(TURNS.filter((t) => t.role === 'PERSON').map((t, i) => [i + 1, t.content])))).toEqual(new Map());
    expect(a.messages.map((m) => m.turnId)).toEqual(['t1', 't3', 't4', 't5']);
    expect(a.measure.modelCalls).toBe(2 + THE_TIMES_IT_IS_ASKED);
    expect(a.measure.msFromCloseToReady).toBeGreaterThanOrEqual(0);
    expect(w.logged.find((l) => l.startsWith('assessment-measure'))).toMatch(new RegExp(`calls=${2 + THE_TIMES_IT_IS_ASKED} msFromClose=\\d+ messages=4 matchedFirst=3 addedSecond=1 keptWhole=0`));
  });

  it("reads again what a person said that only a list kept for the lead holds, so it reaches the record (28 December 2026)", async () => {
    /* Ada's words were only in roleSignals, which is never a line of the record, and the report said both founders agreed Tunde ran the product. */
    const KEEPS = "The most important area I'm keeping is product direction.";
    const ada = [{ id: 'a0', role: 'AI', content: 'What are you keeping?' }, { id: 'a1', role: 'PERSON', content: KEEPS, createdAt: new Date('2026-12-28T08:00:00Z') }];
    const first = { summary: 'Ada keeps product direction.', roleSignals: [{ words: KEEPS, from: [1], did: 'Keeps product direction.', part: 'what they are responsible for' }], nothingToRecord: [] };
    const second = { summary: '', claims: [{ words: KEEPS, from: [1], claim: 'Ada keeps product direction', proof: 'said' }], nothingToRecord: [] };
    const w = aWorld({ answers: [first, second], turns: ada });
    const a = (await assessTheConversation(w.deps, 'ci-2', { howItEnded: 'finished by the person', closedAt: new Date() }))!;
    expect(w.calls).toHaveLength(2);
    expect(w.calls[1].content).toContain(`[1] THE PERSON: ${KEEPS}`);
    expect(theRecordLinesIn(a, () => false).map((l) => l.text)).toEqual([KEEPS]);
  });

  it('never reads again a remark about a named person or about how somebody is, so neither becomes a line', () => {
    const said = new Map([[1, 'Brian is careless with the stock.'], [2, 'I am not coping.']]);
    const parts = thePartsFrom({
      summary: '', nothingToRecord: [],
      observations: [{ words: said.get(1), from: [1], observed: 'other', what: 'A remark.' }, { words: said.get(2), from: [2], observed: 'overload', what: 'Not coping.' }],
      marks: [{ words: said.get(1), aboutWhom: 'Brian' }, { words: said.get(2), wellbeing: true }],
    }, said, { hasSetup: false, previous: null, givenRole: null, compares: false, isTheLead: true, read: 1 } as any);
    expect(theUnmatched(parts, [{ n: 1 }, { n: 2 }] as any, said)).toEqual(new Map());
  });

  it('keeps whatever no read placed, whole and in their words, and is still ready', async () => {
    const w = aWorld({ answers: [FIRST, { summary: '', nothingToRecord: [] }] });
    const a = (await assessTheConversation(w.deps, 'ci-2', { howItEnded: 'finished by the person', closedAt: new Date() }))!;
    const kept = a.everythingElse.find((i) => i.from.includes(4))!;
    expect(kept.words).toBe('Also the van broke down twice, it cost us a day.');
    expect(a.completeness.keptWhole).toBe(1);
    expect(a.completeness.ready).toBe(true);
  });

  it('reads the rest of a message the first read took one sentence from, and the rest reaches the record (retest 9, D-03-R9-01)', async () => {
    /* Moses's last message: the first read took only its first sentence, so "nothing stuck, nothing needed" was never read. */
    const moses = [
      { id: 'm0', role: 'AI', content: 'Did the in-charge sign off each of the six?' },
      { id: 'm1', role: 'PERSON', content: "Yes, the in-charge at each of the six signed the job card after we filled the tank and checked for leaks. Nothing stuck so far and I don't need anything from you this week. Done.", createdAt: new Date('2027-01-16T01:56:50Z') },
    ];
    const first = { summary: 'Six job cards signed.', workUpdates: [{ words: 'Yes, the in-charge at each of the six signed the job card after we filled the tank and checked for leaks.', from: [1], what: 'Six job cards signed.' }], nothingToRecord: [] };
    const second = { summary: '', workUpdates: [{ words: "Nothing stuck so far and I don't need anything from you this week.", from: [1], what: 'Nothing is stuck and he needs nothing.' }], nothingToRecord: [] };
    const w = aWorld({ answers: [first, second], turns: moses });
    const a = (await assessTheConversation(w.deps, 'ci-2', { howItEnded: 'finished by the person', closedAt: new Date() }))!;
    /* Two reads, and the question about what is said against the lead (staging, 3e53000c8). */
    expect(w.anthropic.extract).toHaveBeenCalledTimes(2 + THE_TIMES_IT_IS_ASKED);
    expect(w.calls).toHaveLength(2);
    expect(w.calls[1].content).toContain("[1] THE PERSON: Nothing stuck so far and I don't need anything from you this week. Done. (the rest of this message is already recorded");
    expect(a.workUpdates.map((i) => i.words)).toEqual(['Yes, the in-charge at each of the six signed the job card after we filled the tank and checked for leaks.', "Nothing stuck so far and I don't need anything from you this week."]);
    /* Where the second read places nothing of a message the first read already took from, that is its reading of the rest: nothing to
       record. It is never kept as a line in their name (N2: D-12-R11-02, Mercy's "Regards, Mercy" read as progress). */
    const w2 = aWorld({ answers: [first, { summary: '', nothingToRecord: [] }], turns: moses });
    const a2 = (await assessTheConversation(w2.deps, 'ci-2', { howItEnded: 'finished by the person', closedAt: new Date() }))!;
    expect(a2.everythingElse).toEqual([]);
    expect(a2.completeness.keptWhole).toBe(0);
  });

  it('never keeps a sign-off left at the end of an email as a line of theirs (N2: D-12-R11-02)', async () => {
    const mercy = [
      { id: 'm0', role: 'AI', content: 'Has the committee sent its minutes?' },
      { id: 'm1', role: 'PERSON', content: 'Here are the minutes from the Chemka committee meeting on Friday, they name the three people who will sign on the account.\n\nRegards, Mercy', createdAt: new Date('2027-01-16T08:00:00Z') },
    ];
    const first = { summary: 'Mercy sent the minutes.', documents: [], claims: [{ words: 'Here are the minutes from the Chemka committee meeting on Friday, they name the three people who will sign on the account.', from: [1], claim: 'The minutes name the signatories.', proof: 'said' }], nothingToRecord: [] };
    const w = aWorld({ answers: [first, { summary: '', nothingToRecord: [] }], turns: mercy });
    const a = (await assessTheConversation(w.deps, 'ci-2', { howItEnded: 'finished by the person', closedAt: new Date() }))!;
    /* The second read was given the sign-off, and placed nothing: it stays out of every section. */
    expect(w.calls[1].content).toContain('Regards, Mercy');
    expect(JSON.stringify(a.everythingElse)).not.toContain('Regards');
    expect(a.claims.map((c) => c.words)).toEqual(['Here are the minutes from the Chemka committee meeting on Friday, they name the three people who will sign on the account.']);
    /* What the board and the reports read: her record has the minutes, and no line that is her goodbye. */
    expect(theRecordLinesIn(a, () => false).map((l) => l.text)).toEqual(['Here are the minutes from the Chemka committee meeting on Friday, they name the three people who will sign on the account.']);
  });

  it('carries the person\'s own words, the message, who may see it, and whether the words are word for word', async () => {
    const w = aWorld({ answers: [FIRST, SECOND] });
    const a = (await assessTheConversation(w.deps, 'ci-2', { howItEnded: 'finished by the person', closedAt: new Date() }))!;
    expect(a.claims[0]).toMatchObject({ words: 'I delivered 40 cartons to Westgate on Monday', from: [1], whoMaySee: 'the people in this check-in', saidWordForWord: true, proof: 'proved' });
    expect(a.observations[0].whoMaySee).toBe('the lead only');
    /* A promise the model put in words they never typed is kept, and marked as not their words. */
    expect(a.promises[0].saidWordForWord).toBe(false);
  });

  it('is stored in the check-in\'s own column, and the readers that moved onto it read the promises and waits from it', async () => {
    const w = aWorld({ answers: [FIRST, SECOND] });
    await assessTheConversation(w.deps, 'ci-2', { howItEnded: 'finished by the person', closedAt: new Date() });
    const stored = theAssessmentIn(w.writes[0].data.sessionReport)!;
    expect(stored).toMatchObject({ kind: 'assessment', version: 1, about: { who: 'Amani Wekesa', sessionNumber: 2, howItEnded: 'finished by the person' } });
    /* Changed 24 December 2026: the reading carries the promise in their own words too (whatTheyPromisedThemselves keeps `words` beside the
       action, so the record keeps what they said); this expectation was written before it did, and the suite had failed since. */
    expect(whatTheyPromisedThemselves(stored)).toEqual([{ action: 'I will call Westgate on Friday', words: 'I will call Westgate on Friday', clear: null, outcome: null, when: 'on Friday', saidAt: '2026-11-02T08:02:00.000Z', sameAs: null }]);
    /* With the item's own id since 24 November 2026, so a wait the next assessment links to it carries the same row on (the-same-wait-is-one-row). */
    expect(whatTheyAreWaitingOn(stored)).toEqual([expect.objectContaining({ what: 'the price list', onName: 'Grace', onLabel: null, status: 'WAITING', then: null, triedSaid: null, takenFurther: null, dueSaid: null, sinceDay: null, namedTheThing: true })]);
    /* And `sameAs`, the wait on record it is the same as (the-same-wait-is-one-row), which a wait keeps (one-source plan, step 3, part A). And `since`, their own words
       for when it began, which say whether the year is theirs (theDayItBegan). */
    expect(Object.keys(whatTheyAreWaitingOn(stored)[0]).filter((k) => !['what', 'onName', 'onLabel', 'status', 'then', 'triedSaid', 'takenFurther', 'dueSaid', 'since', 'sinceDay', 'namedTheThing', 'id', 'previousItem', 'saidAt', 'raisedAt', 'sameAs'].includes(k))).toEqual([]);
  });

  /* Assessment test, 2 November: every second session was a missed Thursday, so "last time" was an empty assessment and no run of
     assessments ever formed; and a promise past its day, promised again, was read as still open. */
  it('compares with the last conversation they had, not a missed session, and gives the days a promise and this conversation were on', async () => {
    const answered: any = anAssessmentHolding({ promises: [{ action: 'I will send the two attendance sheets by Monday' }] });
    answered.about = { ...answered.about, checkInId: 'ci-0', sessionNumber: 0, endedAt: '2026-10-26T09:00:00Z' };
    const missed: any = anAssessmentHolding();
    missed.about = { ...missed.about, checkInId: 'ci-1', sessionNumber: 1, howItEnded: 'missed', endedAt: '2026-10-29T21:00:00Z' };
    const w = aWorld({ answers: [FIRST, SECOND], earlier: [
      { id: 'ci-0', sessionNumber: 0, completedAt: new Date('2026-10-26T09:00:00Z'), sessionReport: answered },
      { id: 'ci-1', sessionNumber: 1, completedAt: new Date('2026-10-29T21:00:00Z'), sessionReport: missed },
    ] });
    w.deps.prisma.groundCommitment = { findMany: jest.fn(async () => [{ id: 'k1', text: 'I will send the two attendance sheets', whenSaid: 'by Monday', createdAt: new Date('2026-10-26T09:00:00Z') }]) };
    await assessTheConversation(w.deps, 'ci-2', { howItEnded: 'finished by the person', closedAt: new Date() });
    const material = w.calls[0].content;
    expect(material).toContain("THIS PERSON'S PREVIOUS ASSESSMENT, 2026-10-26");
    expect(material).toContain('The day of the conversation: 2026-11-02.');
    expect(material).toContain('[c:k1] I will send the two attendance sheets (said on 2026-10-26, by Monday)');
    expect(w.calls[0].system).toContain('It is also NOT_DONE when its day has passed and they promise it again for a later day.');
  });

  it('never gives the model the lead\'s words about a person: the role given is their own job title', async () => {
    const w = aWorld({ answers: [FIRST, SECOND] });
    await assessTheConversation(w.deps, 'ci-2', { howItEnded: 'finished by the person', closedAt: new Date() });
    expect(w.calls[0].content).toContain('The role they were given: Sales rep.');
    expect(w.calls[0].content).not.toContain('weak link');
    expect(w.calls[0].content).toContain('Sell 500 cartons this quarter');
  });

  it('records the instructions that ran: the file\'s words by their fingerprint, or a stored version by its id', async () => {
    const fromFile = aWorld({ answers: [FIRST, SECOND] });
    const a = (await assessTheConversation(fromFile.deps, 'ci-2', { howItEnded: 'finished by the person', closedAt: new Date() }))!;
    expect(a.promptVersionId).toBeNull();
    expect(a.promptFromFile).toBe(theFilesPromptVersion());
    expect(fromFile.calls[0].system).toBe(THE_ASSESSMENT_PROMPT);

    const stored = aWorld({ answers: [FIRST, SECOND], stored: { id: 'pv-9', content: 'STORED WORDS' } });
    const b = (await assessTheConversation(stored.deps, 'ci-2', { howItEnded: 'finished by the person', closedAt: new Date() }))!;
    expect(b.promptVersionId).toBe('pv-9');
    expect(stored.calls[0].system).toBe('STORED WORDS');
  });

  /*
   * CHANGED 18 December 2026 (it said: keeps every message whole when the model cannot be reached). Kept whole, a complaint about the lead
   * went into the record with nothing left that could mark it, which is how one reached the lead's report. When the model cannot be reached
   * nothing is stored in the sections; the words stay in the conversation, the read is owed, and it is run again.
   */
  it('stores nothing in the sections when the model cannot be reached, and leaves the announcing to the caller', async () => {
    const w = aWorld({ answers: [], fail: true });
    const a = (await assessTheConversation(w.deps, 'ci-2', { howItEnded: 'closed by the clock', closedAt: new Date() }))!;
    expect(w.emitted).toEqual([]);
    expect(a.measure.modelFailed).toBe(true);
    expect(a.everythingElse).toEqual([]);
    expect(a.messages.map((m) => m.turnId)).toEqual(['t1', 't3', 't4', 't5']);
  });

  describe('what is said against the lead', () => {
    const COMPLAINT = 'Bisi shouts at me in front of customers and it is humiliating.';
    const turns = [
      { id: 'u0', role: 'AI', content: 'What is making it hard?' },
      { id: 'u1', role: 'PERSON', content: COMPLAINT },
      { id: 'u2', role: 'AI', content: 'What will you do next?' },
      { id: 'u3', role: 'PERSON', content: 'I will visit Green Mart on Friday.' },
    ];
    const against = { aboutTheLead: [{ words: COMPLAINT, from: [1], what: 'Bisi shouts at them in front of customers.' }] };
    const allWords = (a: any) => JSON.stringify([a.claims, a.workUpdates, a.promises, a.blockers, a.everythingElse, a.observations]);

    it('is asked on its own, several times at once, of the numbered conversation', async () => {
      const w = aWorld({ answers: [{ summary: 'x', nothingToRecord: [1, 2] }], turns, against });
      await assessTheConversation(w.deps, 'ci-2', { howItEnded: 'finished by the person', closedAt: new Date() });
      expect(w.asked).toHaveLength(THE_TIMES_IT_IS_ASKED);
      expect(w.asked[0]).toContain(`[1] They said: ${COMPLAINT}`);
      expect(w.asked[0]).toContain('Groundwork asked: What is making it hard?');
    });

    it('is set aside, and kept whole for the person, even when the large read fails (a failed read kept every message whole, complaint included)', async () => {
      const w = aWorld({ answers: [], turns, against, readFails: true });
      const a = (await assessTheConversation(w.deps, 'ci-2', { howItEnded: 'finished by the person', closedAt: new Date() }))!;
      expect(allWords(a)).not.toContain('humiliating');
      expect(allWords(a)).toContain('Green Mart');
      expect(a.keptFromTheLead!.items.map((i) => i.words)).toContain(COMPLAINT);
      expect(a.measure.modelFailed).toBe(true);
    });

    it('counts any one of its answers, and is only not asked when every ask fails', async () => {
      let n = 0;
      const w = aWorld({ answers: [{ summary: 'x', nothingToRecord: [1, 2] }], turns });
      const real = w.anthropic.extract.getMockImplementation()!;
      w.anthropic.extract.mockImplementation(async (system: string, h: any[]) => {
        if (!system.startsWith("Below is one person's conversation")) return real(system, h);
        return n++ === 0 ? { aboutTheLead: [] } : against;
      });
      const a = (await assessTheConversation(w.deps, 'ci-2', { howItEnded: 'finished by the person', closedAt: new Date() }))!;
      expect(a.keptFromTheLead!.items.map((i) => i.words)).toContain(COMPLAINT);
      expect(a.measure.modelFailed).toBe(false);
    });

    it('is not asked of the lead, who has nobody to complain about', async () => {
      const w = aWorld({ answers: [{ summary: 'x', nothingToRecord: [1, 2] }], turns, lead: true });
      const a = (await assessTheConversation(w.deps, 'ci-2', { howItEnded: 'finished by the person', closedAt: new Date() }))!;
      expect(w.asked).toEqual([]);
      expect(a.keptFromTheLead ?? null).toBeNull();
    });

    it('when it cannot be asked, nothing of the conversation is stored where the lead reads, and the read is owed', async () => {
      const w = aWorld({ answers: [FIRST, SECOND], againstFails: true });
      const a = (await assessTheConversation(w.deps, 'ci-2', { howItEnded: 'finished by the person', closedAt: new Date() }))!;
      expect(a.measure.modelFailed).toBe(true);
      expect(a.claims).toEqual([]);
      expect(a.everythingElse).toEqual([]);
      expect(w.asked).toHaveLength(THE_TIMES_IT_IS_ASKED);
    });
  });

  it('makes no call for a conversation where nothing was said (a session closed as missed), and is still announced', async () => {
    const w = aWorld({ answers: [], turns: [] });
    const a = (await assessTheConversation(w.deps, 'ci-2', { howItEnded: 'missed', closedAt: new Date() }))!;
    expect(w.anthropic.extract).not.toHaveBeenCalled();
    expect(a.measure.modelCalls).toBe(0);
  });
});

describe('the assessment of a setup', () => {
  it('reads setup\'s words first, numbered, with the lead\'s notes on each person, and keeps her report whole inside it', async () => {
    const report = { alignmentStatus: 'Clear', whatGroundworkSaw: 'A law firm with four people.' };
    const w = aWorld({
      answers: [{ summary: 'Setup.', setup: { privateNotes: [{ words: 'Wanjiru is new and needs support', from: [1], about: 'Wanjiru', note: 'new, needs support' }], objective: [{ words: 'clear the backlog of 30 files', from: [2], objective: 'Clear the backlog of 30 files' }] }, nothingToRecord: [3, 4, 5, 6] }],
      sessionReport: report,
    });
    const a = (await assessTheConversation(w.deps, 'ci-2', {
      howItEnded: 'setup saved', closedAt: new Date(),
      setup: { words: ['Wanjiru is new and needs support', 'We need to clear the backlog of 30 files by December'], given: ['Wanjiru: new, needs support'] },
    }))!;
    expect(w.calls[0].content).toContain('[1] THE LEAD, IN SETUP: Wanjiru is new and needs support');
    expect(w.calls[0].content).toContain('[3] THE PERSON: I delivered 40 cartons');
    expect(w.calls[0].content).toContain('  - Wanjiru: new, needs support');
    expect(a.setup!.privateNotes[0].whoMaySee).toBe('the lead only');
    /* CHANGED 4 NOVEMBER: the objective is setup's, so it is hers too (Hafsah: setup stays private to whoever runs the check-in). */
    expect(a.setup!.objective[0].whoMaySee).toBe('the lead only');
    expect(a.messages.slice(0, 2).map((m) => m.where)).toEqual(['setup', 'setup']);
    expect(a.about.channel).toBe('setup');
    /* Her report, as she read it, is inside the column whole. */
    expect(theReportTheyRead(w.writes[0].data.sessionReport)).toEqual(report);
  });
});

describe('nobody is served the assessment', () => {
  const report = { whatGroundworkSaw: 'What she read at the end of setup.' };
  const assessment = { kind: 'assessment', version: 1, observations: [{ words: 'avoided the question', whoMaySee: 'the lead only' }] } as unknown as TheAssessment;
  const row = { id: 'ci-1', groundId: 'g', participantId: 'p', sessionNumber: 1, status: 'COMPLETED', whatWeHave: { claims: [] }, sessionReport: theColumnWith(assessment, report) };

  it('the lead, who reads her own row whole, is served the report she read and not the assessment around it', () => {
    const served: any = theCheckInRowAsServed(row, true);
    expect(served.sessionReport).toEqual(report);
    expect(JSON.stringify(served)).not.toContain('avoided the question');
  });

  it('a person taking part is served the same, and nothing of the assessment', () => {
    const served: any = theCheckInRowAsServed(row, false);
    expect(served.sessionReport).toEqual(report);
    expect(JSON.stringify(served)).not.toContain('assessment');
  });

  it('a check-in with an assessment and no report of its own serves no report, exactly as before', () => {
    expect(theReportTheyRead(theColumnWith(assessment, null))).toBeNull();
    expect(theReportTheyRead(report)).toEqual(report);
    expect(theReportTheyRead(null)).toBeNull();
  });

  it('getSessionReport reads the column only through the report they read', () => {
    const src = require('fs').readFileSync(require('path').join(__dirname, 'conversation.service.ts'), 'utf8');
    const at = src.indexOf('async getSessionReport(');
    expect(src.slice(at, at + 1500)).toContain('theReportTheyRead(row?.sessionReport)');
  });
});

describe('who may see each part, decided in code', () => {
  /* CHANGED 4 NOVEMBER (Hafsah: setup stays private to whoever runs the check-in): every part of setup is the lead's, the objective,
     what success looks like and the rules included. They reach the team only through their own places, never as her words. */
  it('every part of setup, observations, role and focus are the lead\'s only', () => {
    for (const s of ['setup.objective', 'setup.success', 'setup.timing', 'setup.rules', 'setup.strategy', 'setup.notes', 'setup.privateNotes', 'setup.team', 'setup.risks', 'observations', 'roleSignals', 'areas', 'compared.disagreements']) expect(whoMaySee(s)).toBe('the lead only');
    for (const s of ['claims', 'promises', 'blockers', 'numbers', 'targets']) expect(whoMaySee(s)).toBe('the people in this check-in');
  });
});

describe('the instructions', () => {
  it('quote the promise and wait rules whole, so those rules have one home', () => {
    expect(THE_ASSESSMENT_PROMPT).toContain(READ_WHAT_THEY_PROMISED);
    expect(THE_ASSESSMENT_PROMPT).toContain(DEPENDENCY_EXTRACTION_PROMPT);
    expect(THE_ASSESSMENT_PROMPT).toContain('nothingToRecord');
  });

  it('a message number the model made up is dropped, so every item points at something they said', () => {
    const said = new Map([[1, 'I delivered 40 cartons']]);
    const parts = thePartsFrom({ claims: [{ words: 'I delivered 40 cartons', from: [1, 9] }] }, said, { hasSetup: false, previous: null, givenRole: null, read: 1 });
    expect(parts.claims[0].from).toEqual([1]);
  });
});

/*
 * CHANGED 21 DECEMBER 2026 (fix plan 14, T5). A correction named only an item of the previous assessment (`correctsItem`), and was kept as
 * that item's history, so a later word could correct nothing older than the check-in before it, and the record's lines, which every report,
 * pattern and Ask read, never changed. The read is now given the person's own earlier lines that stand, with ids, says which a later word
 * replaces, and the record's writer stamps those lines replaced. So this case now checks the line is named and kept by the record's id.
 */
describe('a later word names the earlier line it replaces, and the record keeps it by its id', () => {
  it('Amani\'s "I sent the Kilele proof on Monday" names his earlier line, and nothing is written into the earlier assessment', async () => {
    const earlierAssessment = { kind: 'assessment', version: 1, claims: [{ id: 'r1.claims.0', words: 'I have not sent the Kilele proof', from: [1], claim: 'The Kilele proof is not sent', proof: 'said' }], interventions: [] } as any;
    const w = aWorld({
      answers: [{ ...FIRST, corrections: [{ words: 'I sent the Kilele proof on Monday', from: [1], shouldSay: 'Amani sent the Kilele proof on Monday.', backed: false, replacesLines: ['e1', 'e9'] }] }, SECOND],
      earlier: [{ id: 'ci-1', sessionNumber: 1, completedAt: new Date('2026-10-26'), sessionReport: earlierAssessment }],
    });
    const asked: any[] = [];
    w.deps.prisma.recordEntry = { findMany: jest.fn(async (q: any) => { asked.push(q); return q?.select?.id ? [{ id: 'line-kilele', text: 'I have not sent the Kilele proof', createdAt: new Date('2026-10-26T09:00:00Z') }] : []; }) };
    const a = (await assessTheConversation(w.deps, 'ci-2', { howItEnded: 'finished by the person', closedAt: new Date() }))!;
    /* His earlier lines are read through the owner, as his current word only. */
    expect(asked.find((q) => q?.select?.id && q.where?.participantId === 'p-amani')?.where).toMatchObject({ participantId: 'p-amani', replacedAt: null, checkInId: { not: 'ci-2' } });
    expect(w.calls[0].content).toContain('WHAT THIS PERSON SAID IN THEIR EARLIER CHECK-INS, AS IT STANDS NOW');
    expect(w.calls[0].content).toContain('[e1] 2026-10-26 (the week of Monday 26 October 2026) I have not sent the Kilele proof');
    /* The read's id is made the record's; an id it was not given names nothing. */
    expect(a.corrections[0]).toMatchObject({ replacesLines: ['line-kilele'], shouldSay: 'Amani sent the Kilele proof on Monday.' });
    expect(w.writes.find((x) => x.where.id === 'ci-1')).toBeUndefined();
  });

  /*
   * Fix plan 15, U1 (D-02-R15-01): Achieng's 4 hours of reefer downtime for the week, two days after her 6, came as a figure, not as a
   * correction, and replaced nothing. The read is told a later figure for the same thing is a correction too, so it names the earlier line.
   */
  it('a later figure for the same thing is read as a correction, and names the earlier line it replaces', async () => {
    expect(THE_ASSESSMENT_PROMPT).toContain('A figure that is a later one of theirs for the same thing as a figure they gave before');
    const w = aWorld({
      answers: [{ ...FIRST, corrections: [{ words: 'Reefer downtime for the week came to 4 hours', from: [1], shouldSay: 'Reefer downtime this week came to 4 hours.', backed: false, replacesLines: ['e1'] }] }, SECOND],
    });
    w.deps.prisma.recordEntry = { findMany: jest.fn(async (q: any) => (q?.select?.id ? [{ id: 'line-six-hours', text: 'Wairimu says reefer downtime this week was 6 hours.', createdAt: new Date('2027-01-14T06:49:57Z') }] : [])) };
    const a = (await assessTheConversation(w.deps, 'ci-2', { howItEnded: 'finished by the person', closedAt: new Date() }))!;
    expect(w.calls[0].content).toContain('[e1] 2027-01-14 (the week of Monday 11 January 2027) Wairimu says reefer downtime this week was 6 hours.');
    expect(theLinesACorrectionReplaces(a)).toEqual([{ ids: ['line-six-hours'], backed: false }]);
  });
});

describe('a correction in the same conversation stamps the words it replaces, and every reading of those words (fix plan 14, T5)', () => {
  /* Joy's check-in on D2U2 (retest 14, D-02-R14-06): the same first sentence was read as a claim, a number, a target and a work update. */
  const FIRST_WORDS = 'The signed timesheets I handed finance on Friday add up to 730 dollars for the week, so we stayed under the 900.';
  const CORRECTION = 'I gave the sheets to finance on Thursday the 14th, it was finance who signed them on the Friday.';
  const joys = (backed: boolean, proof: 'said' | 'proved' = 'said') => ({
    ...anAssessmentHolding(),
    messages: [{ n: 1, turnId: 't1', where: 'check-in', at: '2027-01-17T08:48:00Z' }, { n: 2, turnId: 't2', where: 'check-in', at: '2027-01-17T08:49:00Z' }],
    claims: [{ id: 'r1.claims.0', words: FIRST_WORDS, from: [1], whoMaySee: 'the people in this check-in', proof }, { id: 'r1.claims.4', words: CORRECTION, from: [2], whoMaySee: 'the people in this check-in', proof: 'said' }],
    numbers: [{ id: 'r1.numbers.0', words: FIRST_WORDS, from: [1], whoMaySee: 'the people in this check-in' }],
    workUpdates: [{ id: 'r1.workUpdates.0', words: FIRST_WORDS, from: [1], whoMaySee: 'the people in this check-in' }],
    corrections: [{ id: 'r1.corrections.0', words: CORRECTION, from: [2], whoMaySee: 'the people in this check-in', backed, correctsWords: FIRST_WORDS, shouldSay: 'The 730 dollars of signed timesheets went to finance on Thursday 14 January, and finance signed them on Friday 15 January.' }],
  }) as any;
  it('her first sentence is one line, kept and stamped replaced; her correction is a line read as now', () => {
    const lines = theRecordLinesIn(joys(false), () => true);
    console.log(`JOY'S LINES\n${lines.map((l) => `${l.replaced ? '(replaced) ' : ''}${l.text}`).join('\n')}`);
    expect(lines.filter((l) => l.text === FIRST_WORDS)).toEqual([expect.objectContaining({ replaced: true })]);
    expect(lines.find((l) => l.text === CORRECTION)?.replaced).toBeUndefined();
    /* The correction's own line is the whole line as it now stands, so her 730 dollars is still read as now (fix plan 16, V1, D-02-R16-02). */
    expect(lines.filter((l) => !l.replaced && /730 dollars/.test(l.text)).map((l) => l.text)).toEqual(['The 730 dollars of signed timesheets went to finance on Thursday 14 January, and finance signed them on Friday 15 January.']);
  });
  it('words that stand proved are replaced only by a correction she backed', () => {
    expect(theRecordLinesIn(joys(false, 'proved'), () => true).find((l) => l.text === FIRST_WORDS)?.replaced).toBeUndefined();
    expect(theRecordLinesIn(joys(true, 'proved'), () => true).find((l) => l.text === FIRST_WORDS)?.replaced).toBe(true);
  });
  /* The recording bench, 28 December: "18 applications went to credit.", then "no 16". Her record said only "16", because the bare figure was
     kept first and the whole sentence of the correction gave way to it; with a day in the sentence the line took the day's kind. */
  it('a corrected figure is on the record as the whole sentence, as progress, never as the bare figure or its day', () => {
    const FIRST = '18 applications went to credit on Tuesday.';
    const line = (section: string, from: number, x: object) => ({ id: `r1.${section}.0`, from: [from], whoMaySee: 'the people in this check-in', ...x });
    const lines = theRecordLinesIn({
      ...anAssessmentHolding(),
      messages: [{ n: 1, turnId: 't1', where: 'check-in', at: null }, { n: 2, turnId: 't2', where: 'check-in', at: null }],
      claims: [line('claims', 1, { words: FIRST, proof: 'said' })],
      numbers: [line('numbers', 2, { words: '16', figure: '16' })],
      dates: [line('dates', 1, { words: 'Tuesday', when: 'Tuesday' })],
      corrections: [line('corrections', 2, { words: 'no 16', correctsWords: FIRST, shouldSay: '16 applications went to credit on Tuesday.' })],
    } as any, () => true);
    expect(lines.filter((l) => !l.replaced).map((l) => [l.type, l.text])).toEqual([['PROGRESS', '16 applications went to credit on Tuesday.']]);
    expect(lines.filter((l) => l.replaced).map((l) => l.text)).toEqual([FIRST]);
  });
  /* Every reading of the corrected words goes (2 January 2027): Nadia's "by 19 January" stood as a date of its own, and her sentence with it, after she had said the 22nd. */
  it('a part of the corrected words, and a longer line that holds them, are replaced too, and what the correction keeps still stands', () => {
    const line = (id: string, from: number, x: object) => ({ id, from: [from], whoMaySee: 'the people in this check-in', ...x });
    const lines = theRecordLinesIn({
      ...anAssessmentHolding(),
      messages: [{ n: 1, turnId: 't1', where: 'check-in', at: null }, { n: 2, turnId: 't2', where: 'check-in', at: null }],
      claims: [line('r1.claims.0', 1, { words: 'The refund screen is finished and Omar will test it by 19 January', proof: 'said' }), line('r1.claims.1', 1, { words: 'The refund screen is finished', proof: 'said' })],
      dates: [line('r1.dates.0', 1, { words: 'by 19 January', when: '19 January' })],
      corrections: [line('r1.corrections.0', 2, { words: 'no, by the 22nd', correctsWords: 'The refund screen is finished and Omar will test it by 19 January', shouldSay: 'The refund screen is finished and Omar will test it by 22 January.' })],
    } as any, () => true);
    expect(lines.filter((l) => !l.replaced && /19 January/.test(l.text))).toEqual([]);
    expect(lines.filter((l) => l.replaced && /19 January/.test(l.text)).length).toBeGreaterThan(0);
    expect(lines.filter((l) => !l.replaced).map((l) => l.text).join(' ')).toContain('The refund screen is finished');
  });
});

describe('a correction that names only the wrong part of what they said', () => {
  it('replaces every line of that message that holds it, and never the correction itself', () => {
    const line = (id: string, from: number, x: object) => ({ id, from: [from], whoMaySee: 'the people in this check-in', ...x });
    const lines = theRecordLinesIn({
      ...anAssessmentHolding(),
      messages: [{ n: 1, turnId: 't1', where: 'check-in', at: null }, { n: 2, turnId: 't2', where: 'check-in', at: null }],
      claims: [line('r1.claims.0', 1, { words: 'the auditor needs the stock count back by 15 January', proof: 'said' }), line('r1.claims.1', 2, { words: 'The auditor needs the stock count by 22 January, not 15 January', proof: 'said' })],
      corrections: [line('r1.corrections.0', 2, { words: 'by 22 January, not 15 January', correctsWords: '15 January', shouldSay: 'The auditor needs the stock count back by 22 January.' })],
    } as any, () => true);
    expect(lines.filter((l) => l.replaced).map((l) => l.text)).toEqual(['the auditor needs the stock count back by 15 January']);
    expect(lines.filter((l) => !l.replaced).map((l) => l.text).join(' ')).toContain('22 January');
  });

  /* Two things due on one day, and one of them put right: the other is still true, and stays on the board and on their own list. */
  const twoThingsOnOneDay = (correctsWords: string) => {
    const line = (id: string, from: number, x: object) => ({ id, from: [from], whoMaySee: 'the people in this check-in', ...x });
    return theRecordLinesIn({
      ...anAssessmentHolding(),
      messages: [{ n: 1, turnId: 't1', where: 'check-in', at: null }, { n: 2, turnId: 't2', where: 'check-in', at: null }],
      claims: [line('r1.claims.0', 1, { words: 'The stock count is due on 15 January', proof: 'said' }), line('r1.claims.1', 1, { words: 'the auditor comes on 15 January', proof: 'said' })],
      dates: [line('r1.dates.0', 1, { words: '15 January', when: '15 January' })],
      corrections: [line('r1.corrections.0', 2, { words: 'Sorry, the count is due on the 22nd', correctsWords, shouldSay: 'The stock count is due on 22 January.' })],
    } as any, () => true);
  };
  it('leaves another thing said with the same day alone, when the correction names the whole of what was wrong', () => {
    const lines = twoThingsOnOneDay('The stock count is due on 15 January');
    expect(lines.find((l) => /stock count is due on 15/.test(l.text))?.replaced).toBe(true);
    expect(lines.find((l) => /auditor/.test(l.text))?.replaced).toBeUndefined();
  });
  it('leaves it alone when the correction names only the day, which does not say which of the two was wrong', () => {
    expect(twoThingsOnOneDay('15 January').find((l) => /auditor/.test(l.text))?.replaced).toBeUndefined();
  });

  /* They name the old time more loosely than they first said it, so no words of the correction stand in the first message (2 January 2027: both lines stood). */
  const moreLoosely = (corrects: object, first: string[] = ['She starts on the 6th of June'], day = 'the 6th of June') => {
    const line = (id: string, from: number, x: object) => ({ id, from: [from], whoMaySee: 'the people in this check-in', ...x });
    return theRecordLinesIn({
      ...anAssessmentHolding(),
      messages: [1, 2, 3].map((n) => ({ n, turnId: `t${n}`, where: 'check-in', at: null })),
      claims: [...first.map((words, i) => line(`r1.claims.${i}`, 1, { words, proof: 'said' })), line('r1.claims.8', 2, { words: 'The desk has come', proof: 'said' }), line('r1.claims.9', 3, { words: 'she starts in July, not in June', proof: 'said' })],
      dates: [line('r1.dates.0', 1, { words: day, when: day })],
      corrections: [line('r1.corrections.0', 3, { words: 'she starts in July, not in June', shouldSay: 'She starts in July.', ...corrects })],
    } as any, () => true);
  };
  const standing = (lines: { text: string; replaced?: true }[]) => lines.filter((l) => !l.replaced).map((l) => l.text).join(' | ');
  it.each(['', 'in June', 'June', 'not in June', 'she starts in June', 'She starts on the 6th of June'])('replaces what the message it points at said, when the old words are given as "%s"', (correctsWords) => {
    const now = standing(moreLoosely({ correctsMessage: 1, correctsWords }));
    expect(now).not.toMatch(/6th of June/);
    expect(now).toMatch(/July/);
    expect(now).toContain('The desk has come');
  });
  it('takes the whole sentence of that message, and leaves the other thing the message said', () => {
    const now = standing(moreLoosely({ correctsMessage: 1, correctsWords: 'She starts on the 6th of June, for three months.' }, ['She starts on the 6th of June', 'the office has no heating']));
    expect(now).not.toMatch(/6th of June/);
    expect(now).toContain('the office has no heating');
  });
  it('replaces nothing where the message said two things and the words do not say which', () => {
    const now = standing(moreLoosely({ correctsMessage: 1, correctsWords: 'not in June' }, ['She starts on the 6th of June', 'the office has no heating']));
    expect(now).toContain('She starts on the 6th of June');
    expect(now).toContain('the office has no heating');
  });
  /* Ladi's opening message stood whole on the lead's board beside the corrected date (the WhatsApp run of 2 January 2027). */
  describe('a message that said several things', () => {
    const SAID = ['The Senate Committee on Trade wrote to Kanem Sugar today.', 'They want our production figures for 2026 by Wednesday 13 January.', 'I sent the letter to headquarters this morning.'];
    const now = (first: string[], correctsWords: string) => standing(moreLoosely({ correctsMessage: 1, correctsWords, shouldSay: 'The committee wants the figures by Friday 15 January.' }, first, 'by Wednesday 13 January'));
    it.each([SAID[1], 'by Wednesday 13 January', 'They want the figures by Wednesday 13 January.', ''])('kept as one line, it does not stand with the old date, when the old words are given as "%s"', (correctsWords) => {
      expect(now([SAID.join(' ')], correctsWords)).not.toContain('13 January');
      expect(now([SAID.join(' ')], correctsWords)).toContain('15 January');
    });
    it('kept as three, only the old date goes', () => {
      expect(now(SAID, SAID[1])).not.toContain('13 January');
      expect(now(SAID, SAID[1])).toContain(SAID[0]);
      expect(now(SAID, SAID[1])).toContain(SAID[2]);
    });
  });
  it('never takes the message of the correction itself as the one it corrects', () => {
    expect(standing(moreLoosely({ correctsMessage: 3, correctsWords: 'in June' }))).toMatch(/July/);
  });
});

describe('ASSESSMENT_READY is said once, after the readers, on every path', () => {
  it('after the waits and the promises are written, and even when the assessment could not be written', async () => {
    const order: string[] = [];
    const svc: any = Object.create(require('./conversation.service').ConversationService.prototype);
    Object.assign(svc, {
      prisma: { checkIn: { findUnique: async () => { throw new Error('the database is away'); } } },
      anthropic: { extract: async () => null }, prompts: null,
      events: { emit: (e: string, p: unknown) => order.push(`${e} ${JSON.stringify(p)}`) },
      logger: { log: () => undefined, warn: () => undefined },
      extractDependencies: async () => { order.push('waits'); },
      settleWhatTheySaidTheyWouldDo: async () => { order.push('settle'); return 0; },
      writeWhatTheyPromised: async () => { order.push('promises'); },
    });
    await svc.assessAndThenRead({ id: 'ci-9', participantId: 'p', groundId: 'g', sessionNumber: 4 }, { howItEnded: 'declined', closedAt: new Date() });
    expect(order[order.length - 1]).toBe(`${GroundworkEvents.ASSESSMENT_READY} {"checkInId":"ci-9","groundId":"g","participantId":"p","sessionNumber":4,"howItEnded":"declined"}`);
    expect(order.filter((x) => x.startsWith(GroundworkEvents.ASSESSMENT_READY))).toHaveLength(1);
    expect(order.indexOf('promises')).toBeLessThan(order.length - 1);
  });
});

describe('every path that ends a conversation is assessed, and none waits for it', () => {
  const { readFileSync } = require('fs');
  const { join } = require('path');
  const service = readFileSync(join(__dirname, 'conversation.service.ts'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
  const entry = readFileSync(join(__dirname, '..', 'entry', 'entry.service.ts'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
  const body = (src: string, from: string, to: string) => src.slice(src.indexOf(from), src.indexOf(to, src.indexOf(from) + from.length));

  it('the person finishing and the clock: after the one winning write, not awaited', () => {
    const finish = body(service, 'private async finishTheSession(', 'private async whatChangedOnTheirDealsToday(');
    const won = finish.indexOf('if (won.count === 0)');
    const at = finish.indexOf("this.assessAndThenRead(checkIn, { howItEnded: by === 'the clock' ? 'closed by the clock' : 'finished by the person'");
    expect(won).toBeGreaterThan(-1);
    expect(at).toBeGreaterThan(won);
    expect(finish.slice(at - 20, at)).not.toMatch(/await\s*$/);
    /* The waits and the promises no longer run before the assessment, from calls of their own. */
    expect(finish).not.toContain('this.extractDependencies(');
    expect(finish).not.toContain('this.writeWhatTheyPromised(');
  });

  it('a decline, a session closed as missed, and setup\'s commit', () => {
    expect(body(service, 'async decline(checkInId', 'private async closeTheRoundIfThisWasTheLastAnswer(')).toContain("this.assessAndThenRead(checkIn, { howItEnded: 'declined'");
    const missed = body(service, 'async closeAsMissed(', 'private async finishTheSession(');
    expect(missed).toContain("{ howItEnded: 'missed', closedAt }");
    expect(missed).toContain("theAssessmentIsReady({ events: this.events, prisma: this.prisma }, { checkInId: row.id");
    const commit = entry.slice(entry.indexOf('this.events.emit(GroundworkEvents.CHECK_IN_COMPLETED'));
    /* Changed for one source, part 2: setup's commit no longer writes her record first; the assessment writes it. */
    expect(commit).toMatch(/Promise\.resolve\(this\.conversation\?\.assessAndThenRead\?\.\(/);
    expect(commit).not.toMatch(/extractRecordEntries/);
    expect(commit).toContain("howItEnded: 'setup saved'");
  });

  it('the board\'s records and the patterns wait for the assessment, not the completion', () => {
    const board = readFileSync(join(__dirname, '..', 'board', 'board.listener.ts'), 'utf8');
    expect(board).toMatch(/@OnEvent\(GroundworkEvents\.ASSESSMENT_READY\)\s*async onCheckInCompleted\(/);
    const patterns = readFileSync(join(__dirname, '..', 'patterns', 'patterns.listener.ts'), 'utf8');
    expect(patterns).toMatch(/@OnEvent\(GroundworkEvents\.ASSESSMENT_READY\)\s*async onCheckInCompleted\(/);
  });
});

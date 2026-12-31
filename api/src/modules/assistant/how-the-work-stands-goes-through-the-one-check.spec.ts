import { AssistantService } from './assistant.service';
import { theOneReadingAsTheOldFakeMeantIt } from './the-one-reading-in-specs';
import { WhatIsTrueService } from './what-is-true.service';
import { WHAT_THEY_MEAN_PART } from './ask-understands-with-the-model';
import { CORRECTION_PROMPT } from './a-correction-is-checked-like-a-claim';
import { theFactsIn } from '../conversation/the-facts-on-record';

/**
 * HOW THE WORK STANDS GOES THROUGH THE ONE CHECK, BEFORE ANY LANE (20-day run, retest 22, D-02-R22-01, D-03-R22-02, D-02-R22-02).
 *
 * Achieng told Ask four times, in four wordings, that Naivas got the order Wairimu re-picked. The messages went to the answer from the
 * record ("I have noted your update", with nothing written), to to-do ticking ("More than one of these could be it. Which?") and to spending.
 * Moses told Ask that only two of the other nine tanks are done, that he will miss the end of the week, and that he will bring the job cards;
 * only the job cards were kept. A message the reading says is how the work stands is now checked against the record first, by the model:
 * the promise ends through its owner, the line it is about says what is true now, and a promise said beside it is kept as said.
 */
const ORG = 'org-x';

const anAssessment = (checkInId: string, participantId: string, who: string, words: string) => ({
  kind: 'assessment', version: 1,
  about: { checkInId, groundId: 'g', participantId, who, isTheLead: false, checkIn: 'Kakumiro tanks', sessionNumber: 3, startedAt: null, endedAt: '2027-01-16T01:51:00.000Z', channel: 'web', howItEnded: 'finished by the person' },
  workUpdates: [{ id: 'w1', words, from: [1], whoMaySee: 'the people in this check-in', saidWordForWord: true }],
  messages: [{ n: 1, turnId: 't1', where: 'check-in', at: null }],
});

function anAsk(o: { me: { user: string; first: string; participant: string }; ground: { id: string; label: string; initiatorId: string }; teamPromises?: any[]; ownPromises?: any[]; checkIns?: any[]; lines?: any[]; reading: any; verdict: any }) {
  const writes: any[] = [];
  const reports = new Map<string, any>((o.checkIns ?? []).map((c) => [c.id, c.sessionReport]));
  const prisma: any = {
    person: { findFirst: jest.fn(async () => ({ externalId: `ext-${o.me.first}`, linkedUserId: o.me.user, email: `${o.me.first}@x.test` })) },
    user: { findUnique: jest.fn(async () => ({ firstName: o.me.first })), findFirst: jest.fn(async () => ({ id: o.me.user })) },
    organizationMembership: { findFirst: jest.fn(async () => ({ userId: o.me.user })), findUnique: jest.fn(async () => ({ role: 'MEMBER' })) },
    groundParticipant: {
      findMany: jest.fn(async () => [{ id: o.me.participant, groundId: o.ground.id, ground: { ...o.ground, organizationId: ORG, kindOfWork: null, workStages: null } }]),
      findFirst: jest.fn(async () => null),
    },
    ground: { findMany: jest.fn(async ({ where }: any) => (where?.initiatorId === o.ground.initiatorId && o.me.user === o.ground.initiatorId ? [{ id: o.ground.id, initiatorId: o.ground.initiatorId }] : [])), findUnique: jest.fn(async () => ({ whoSeesTargets: 'THEIR_OWN' })), count: jest.fn(async () => 1) },
    groundCommitment: {
      findMany: jest.fn(async ({ where }: any) => {
        if (where?.id) return (o.ownPromises ?? []).map((p) => ({ id: p.id }));
        if (where?.OR?.some((x: any) => x?.participantId?.notIn)) return o.teamPromises ?? [];
        return o.ownPromises ?? [];
      }),
      update: jest.fn(async (a: any) => { writes.push(['promise', a.where.id, a.data.status]); return a; }),
    },
    groundDependency: { findMany: jest.fn(async () => []) },
    workItem: { findMany: jest.fn(async () => []) },
    personObjective: { findMany: jest.fn(async () => []), update: jest.fn() },
    recordEntry: {
      /* Changed in retest 22 (D-12-R22-01): the line an item wrote is found by reading the check-in's lines for the item's words, not by
         asking for the exact text, so the stand-in gives the check-in's standing lines. */
      findMany: jest.fn(async ({ where }: any) => (typeof where?.checkInId === 'string' && where?.replacedAt === null ? (o.lines ?? []).filter((l) => l.checkInId === where.checkInId) : [])),
      update: jest.fn(async (a: any) => { writes.push(['line', a.where.id, a.data.replacedAt ? 'replaced' : 'changed']); return a; }),
      updateMany: jest.fn(async () => ({ count: 0 })),
      create: jest.fn(async ({ data }: any) => { writes.push(['new line', data.checkInId, data.text]); return data; }),
    },
    groundObjective: { findMany: jest.fn(async () => []) },
    conversationTurn: { findMany: jest.fn(async () => []) },
    checkIn: {
      findMany: jest.fn(async ({ where }: any) => (where?.groundId === o.ground.id && !where?.participant ? (o.checkIns ?? []) : [])),
      findUnique: jest.fn(async ({ where }: any) => ({ sessionReport: reports.get(where.id) ?? null, groundId: o.ground.id, participantId: o.me.participant })),
      update: jest.fn(async ({ where, data }: any) => { reports.set(where.id, data.sessionReport); writes.push(['item', where.id]); return {}; }),
    },
    commitment: {
      create: jest.fn(async ({ data }: any) => { writes.push(['said in a message', data.text]); return { id: 'k1', ...data }; }),
      findFirst: jest.fn(async () => null),
      findMany: jest.fn(async () => []),
    },
    assistantProposal: { findFirst: jest.fn(async () => null), findMany: jest.fn(async () => []), create: jest.fn(async ({ data }: any) => ({ id: 'pr', ...data })), updateMany: jest.fn(async () => ({ count: 0 })) },
    assistantTurn: { count: jest.fn(async () => 1), createMany: jest.fn(async () => ({ count: 2 })), findMany: jest.fn(async () => []) },
    knowledgeCard: { findMany: jest.fn(async () => []) },
    subject: { findMany: jest.fn(async () => []) },
    organization: { findUnique: jest.fn(async () => ({ name: 'X', release1SalesBoardOn: false })) },
  };
  const lanes: string[] = [];
  const engine: any = theOneReadingAsTheOldFakeMeantIt({
    extract: jest.fn(async (_system: string, _messages: any[], tool: any) => {
      if (tool?.name) lanes.push(tool.name);
      if (tool?.name === 'what_they_mean') return o.reading;
      if (tool?.name === 'the_correction_checked') return o.verdict;
      return null;
    }),
    respond: jest.fn(async () => { throw new Error('model off'); }),
  });
  const service = new AssistantService(
    prisma, engine, { retrieve: jest.fn(async () => ({ cards: [], truncated: false })) } as any,
    { waitingAcrossTheOrg: async () => ({ waiting: [], waitedOn: [] }), whoNeedsYouThisWeek: async () => ({ buckets: [] }) } as any,
    {} as any, { pendingFor: async () => [] } as any, {} as any,
    new WhatIsTrueService(prisma), {} as any, {} as any, {} as any,
  );
  /* Their check-in is running, with a session open to them: the one reader of that needs the day's session, which this stand-in does not build. */
  jest.spyOn(service as any, 'theirRunningCheckIns').mockResolvedValue([o.ground.label]);
  const ask = async (q: string) => {
    const r: any = await service.respond(ORG, `person-${o.me.first}`, q);
    return { lane: r.lane as string, said: r.blocks.filter((b: any) => b.type === 'text').map((b: any) => b.body).join('\n') };
  };
  return { ask, writes, lanes, reports };
}

describe('the reading and the check are told that how the work stands is checked against the record', () => {
  it('"mark it as kept" about somebody else\'s promise stays an update; only a to-do on their own list is ticked off', () => {
    expect(WHAT_THEY_MEAN_PART).toContain('It is still update when they also ask Groundwork to mark it done, mark it kept or close it off');
    expect(WHAT_THEY_MEAN_PART).toContain('only a to-do on their own to-do list that they ask to tick off is wants');
  });
  it('the check reads progress, a slip and the lead\'s first-hand word about her team', () => {
    expect(CORRECTION_PROMPT).toContain('how far something has got, or that it will be late');
    expect(CORRECTION_PROMPT).toContain('so it is backed and needs no proof');
    expect(CORRECTION_PROMPT).toContain('she is the person who received it');
  });
});

describe('Achieng, in Ask, about the Naivas order Wairimu re-picked, in a check-in whose time is up', () => {
  const WAIRIMUS = { id: '34502f6c', text: "We're re-picking the Naivas order from Mombasa stock, they get it on Monday instead.", groundId: 'g-cold', createdAt: new Date('2027-01-16T05:01:00Z'), status: 'UNKNOWN', participant: { nameGiven: null, user: { firstName: 'Wairimu', lastName: 'Kamau' } } };
  const SETTLED = "You have the signed delivery note from Naivas. Please add it here so it is proven.";
  const her = (reading: any, verdict: any) => anAsk({
    me: { user: 'u-achieng', first: 'Achieng', participant: 'p-achieng' },
    ground: { id: 'g-cold', label: 'Kitengela cold room', initiatorId: 'u-achieng' },
    teamPromises: [WAIRIMUS], reading, verdict,
  });

  it('"Please mark it as kept" is checked, Wairimu\'s promise ends through its owner, and she reads what was written, never a to-do picker', async () => {
    const { ask, writes, lanes } = her({ kind: 'update', about: 'the Naivas order', parts: 1 }, { verdict: 'backed', found: SETTLED, promises: [{ id: '34502f6c', is: 'DONE' }] });
    const { said, lane } = await ask("Wairimu's promise about the Naivas re-pick is done. The order arrived at Naivas today and I have their signed delivery note. Please mark it as kept.");
    expect(writes).toEqual(expect.arrayContaining([['promise', '34502f6c', 'DONE']]));
    expect(lane).toBe('a_correction');
    /* Changed 22 December (BB4, D-02-R22-01): what she reads is written after the writes, from the row each changed (here as the product says
       it when the model is not reached), never the check's words, which were written before anything was. */
    expect(said).toBe(`Wairimu Kamau's promise "${WAIRIMUS.text}" in Kitengela cold room is now marked done.`);
    expect(said).not.toMatch(/More than one of these could be it/);
    expect(lanes).not.toContain('answer_from_the_documents');
  });

  it('when the check wants the proof first, she is asked for it, and is never told it was noted', async () => {
    const ASKED = 'To mark the Naivas delivery as done, please add the signed delivery note from the Naivas buyer here, and I will mark Wairimu Kamau\'s promise kept.';
    const { ask, writes } = her({ kind: 'update', about: 'the Naivas order', parts: 1 }, { verdict: 'needs_proof', found: ASKED });
    const { said } = await ask('Kitengela cold room news: Naivas got their order this afternoon, the one Wairimu re-picked out of Mombasa stock. You can close that one off.');
    expect(writes).toEqual([]);
    expect(said).toBe('Nobody has sent me anything that shows it yet, so I have not changed anything. Once you add what shows it, I can put it right.');
    expect(said).not.toMatch(/\bnoted\b|written down|I have marked/i);
  });

  it('a booking said as news is checked as how the work stands, never read as a request to spend', async () => {
    const HELD = 'That is already what I have. The reach stacker service is booked with the dealer for Thursday 21 January.';
    const { ask } = her({ kind: 'update', about: 'the reach stacker', parts: 1 }, { verdict: 'already_held', found: HELD });
    const { said, lane } = await ask('Yard update. The dealer has the reach stacker down for its 500-hour service, I booked it by phone, the mechanic is coming on the 21st. Mercy doesn\'t need to chase me on it any more.');
    expect(lane).toBe('a_correction');
    expect(said).toBe('Your record already says this, so I have not changed anything.');
    expect(said).not.toMatch(/Spending requests/);
  });
});

describe('Moses, in Ask: progress and a slip on his own promise, and a new promise beside them', () => {
  const NINE = 'do three a week from now, so the other 9 should be finished';
  const NOW = 'On 19 January, Moses said only two of the other nine tanks are done, at Kisiita and Kyabasaija, seven are still to do, and he will not finish them by the end of this week.';
  const moses = () => anAsk({
    me: { user: 'u-moses', first: 'Moses', participant: 'p-moses' },
    ground: { id: 'g-r8', label: 'Kakumiro tanks', initiatorId: 'u-patrick' },
    ownPromises: [{ id: '26e3cf90', groundId: 'g-r8', participantId: 'p-moses', text: NINE, status: 'UNKNOWN', createdAt: new Date('2027-01-16T01:51:00Z') }],
    checkIns: [{ id: 'c3', sessionReport: anAssessment('c3', 'p-moses', 'Moses Okwir', NINE) }],
    lines: [{ id: 'e-nine', checkInId: 'c3', text: NINE, participantId: 'p-moses', type: 'COMMITMENT' }],
    reading: { kind: 'update', about: 'the Kakumiro tanks', parts: 1 },
    verdict: { verdict: 'backed', found: 'Your line about the other nine tanks said they would be finished at three a week.', lines: [{ id: 'c3#w1', nowSays: NOW }] },
  });

  it('the progress and the slip land on his line, which every reader reads, and the job cards are kept as he said them', async () => {
    const { ask, writes, reports } = moses();
    const { said, lane } = await ask('Moses here on the Kakumiro tanks. Of the other nine, only two are done so far, the ones at Kisiita and Kyabasaija. Seven still to do, so I won\'t make the end of this week. I will bring the six job cards when we next meet.');
    expect(lane).toBe('a_correction');
    /* The line on the record now says where the work stands, for Moses and for Patrick, who runs the check-in. */
    expect(writes).toEqual(expect.arrayContaining([['item', 'c3'], ['line', 'e-nine', 'replaced'], ['new line', 'c3', NOW]]));
    expect(theFactsIn(reports.get('c3'), { kind: 'the lead', judgements: false }).map((f) => f.words)).toEqual([NOW]);
    expect(theFactsIn(reports.get('c3'), { kind: 'the person', participantId: 'p-moses' }).map((f) => f.words)).toEqual([NOW]);
    /* And what he reads says both: what changed on his line, and the promise he made beside it. */
    expect(said).toBe([
      `Your line in Kakumiro tanks on Saturday 16 January 2027 now says "${NOW}"`,
      'You said you would bring the six job cards when we next meet, and I have written that down.',
    ].join('\n'));
  });
});

import { isTheCheck, NOTHING_FOUND } from '../account/the-writers-check.stand-in';
import { askStartersFor } from './ask-name';
import { EVALUATION_SCENARIOS } from '../reports/is-this-an-evaluation-check-in';
import { askGroundwork, textOf } from './request-92-harness';
/* Retest 26, D-20-R26-01: each promise now starts with the day it was said ("On Monday 25 January, in ..."); the rest is unchanged. */
const withoutTheDay = (t: string) => t.replace(/(^|\n- )On [A-Z][a-z]+day \d{1,2} [A-Z][a-z]+, in /g, '$1In ');


/**
 * EVERY QUESTION ASK SUGGESTS CAN BE ANSWERED (requests 179 and 180 item 1, 7 October 2026).
 *
 * Four of the five starters, and the Company page's "Is the strategy moving?", answered "I cannot answer that one yet." People who use Ask got worse.
 * This sends every starter the engine serves, for each kind of reader, and the Company page's own question, through the same answering path a
 * typed message takes, and fails on the shrug. An option the shrug offers must send its key, not its label.
 */
const THE_COMPANY_PAGES_OWN = ['Is the strategy moving?'];

function everyStarterServed(): string[] {
  const all = new Set<string>(THE_COMPANY_PAGES_OWN);
  /* The old fixed list (askStarters) is gone; every starter comes from the one guide (Batch S, S5), so admins, HR and approvers are walked too. */
  for (const isAGuest of [true, false]) for (const takesPartInOne of [true, false]) for (const runsOne of [true, false])
    for (const leaveIsOn of [true, false]) for (const spendingIsOn of [true, false]) for (const contextIsHere of [true, false])
      for (const isAnAdmin of [true, false]) for (const looksAfterHr of [true, false]) for (const waitingForYou of [0, 1]) {
        askStartersFor({ isAGuest, takesPartInOne, hasOneToUse: takesPartInOne || runsOne, runsOne, leaveIsOn, spendingIsOn, contextIsHere, isAnAdmin, looksAfterHr, waitingForYou }).forEach((s) => all.add(s));
      }
  return [...all];
}

describe('what Ask offers is answered', () => {
  it('serves the starters this spec knows about', () => {
    expect(everyStarterServed()).toEqual(expect.arrayContaining([
      'What did I say I would do?', 'What is my check-in for, and who reads it?', 'When is my next check-in?',
      "What are the company's priorities right now?", 'Ask for leave.', 'Ask to spend money.', 'Is the strategy moving?',
    ]));
  });

  const readers = [
    ['a member who takes part in a check-in', { userId: 'u-miriam', role: 'MEMBER' }],
    ['a lead', { userId: 'lead-1', role: 'MEMBER' }],
    ['an admin', { userId: 'u-admin', role: 'ADMIN' }],
  ] as const;

  for (const starter of everyStarterServed()) {
    if (starter === 'Add a document or some context to my check-in.' || starter === 'Add a document for the whole organisation.') continue; // answered by the context and document lanes, which have their own specs
    for (const [who, o] of readers) {
      it(`"${starter}" is answered for ${who}`, async () => {
        /* CHANGED 1 December 2026 (Halden round 3, group 5): "Get a quarterly report." lost its rule on the words; the one reading reads it as a request
           for a report and a report on request starts. So that starter is read by a stand-in model, and the service has its report on request, as the app gives it. */
        const report = starter === 'Get a quarterly report.';
        const engine = report ? { respond: jest.fn(async () => { throw new Error('no composing here'); }), extract: jest.fn(async (_p: string, _h: any[], tool: any) => (tool?.name === 'what_they_mean' ? { kind: 'report' } : null)) } : undefined;
        const { service } = askGroundwork({ userId: o.userId, role: o.role, engine, participants: [{ id: 'pp1', groundId: 'g1', userId: 'u-miriam', partyType: 'PARTICIPANT', managingOnly: false }] });
        if (report) (service as any).reportsOnRequest = { start: jest.fn(async () => ({ said: 'I can put a quarterly report together from your check-ins. What should it cover?' })), hear: jest.fn(async () => null), openRequestOf: jest.fn(async () => null) };
        const reply: any = await service.respond('org-a', 'p1', starter);
        expect(reply.lane).not.toBe('unplaced');
        expect(textOf(reply)).not.toMatch(/I cannot answer that one yet/);
      });
    }
  }

  it('an option the shrug offers sends its key, so it never loops back to the same reply', async () => {
    const { service } = askGroundwork();
    const reply: any = await service.respond('org-a', 'p1', 'zxqv wibble');
    const picker = reply.blocks.find((b: any) => b.type === 'picker' || b.options);
    expect(picker).toBeTruthy();
    for (const o of picker.options) expect(o.key).toMatch(/^[a-z_]+$/);
  });
});

/** What each reader reads, in full, for the starters that answer from the record. */
describe('what each reader reads in answer', () => {
  const ground = { id: 'g1', label: 'Sales team, Q4', scenario: 'OKR_ALIGNMENT', peersVisibleToEachOther: true, organization: { name: 'Baridi' }, initiatorId: 'lead-1', organizationId: 'org-a', brief: 'Get the Q4 target back on track.', toldToParticipants: 'This check-in is about how the Q4 sales target is going.', initiator: { firstName: 'Wanjiku' } };
  const opens = new Date(Date.now() + 3 * 86_400_000);
  const as = (userId: string, extra: any = {}) => {
    const h = askGroundwork({ userId, grounds: [ground] as any, checkIns: [{ groundId: 'g1', status: 'NOT_STARTED', availableFrom: opens, sessionNumber: 2 }], ...extra });
    h.prisma.ground.findMany = jest.fn(async () => [ground]);
    return h;
  };

  it('Amina is told when her next check-in opens, in a full sentence', async () => {
    const reply: any = await as('u-amina').service.respond('org-a', 'p1', 'When is my next check-in?');
    expect(reply.lane).toBe('when_is_my_next_check_in');
    /* Changed 20 November 2026 (channel test W27): Ask says the day and the hour the way the check-in says them, in the organisation's day. */
    expect(textOf(reply)).toMatch(/^Your next check-in in "Sales team, Q4" opens on [A-Z][a-z]+day \d{1,2} [A-Z][a-z]+ at \d{1,2}(:\d{2})?[ap]m\.$/);
  });

  /* Changed 22 November 2026 (release test of 21 November, Ask #28; the standards: no privacy notes in messages): "Your questions to Ask stay private" is not part of who reads a check-in.
     Changed 13 December 2026 (channels month, run 12, R12-11): the answer is written by the model from the record; where it is not reached
     (as here), the facts are said once each, and the fixed lines about who reads what are no longer said in a message. Who may read what is
     unchanged and still tested by the access tests. */
  it('Amina is told what it is for, once, with no note about who reads it', async () => {
    const reply: any = await as('u-amina').service.respond('org-a', 'p1', 'What is my check-in for, and who reads it?');
    expect(textOf(reply)).toBe('You are in "Sales team, Q4". This check-in is about how the Q4 sales target is going.');
    expect(textOf(reply)).not.toMatch(/Nobody else reads your conversation|Admins can read/);
  });

  it('Amina never reads what the lead wrote as a brief', async () => {
    const reply: any = await as('u-amina').service.respond('org-a', 'p1', 'What is my check-in for, and who reads it?');
    expect(textOf(reply)).not.toContain('back on track');
  });

  /* Changed 13 December 2026 (R12-11): as above, no fixed line about who reads it. */
  it('Wanjiku, who runs it, reads her own brief', async () => {
    const reply: any = await as('lead-1').service.respond('org-a', 'p1', 'What is my check-in for, and who reads it?');
    expect(textOf(reply)).toBe('You are in "Sales team, Q4". Get the Q4 target back on track.');
  });

  it('the person a check-in is about reads "your first weeks", not her own name, and nobody else is changed (read on the server, 7 October)', async () => {
    const hire = { ...ground, label: 'Zawadi joins Sales', scenario: 'NEW_HIRE', toldToParticipants: "This check-in is about Zawadi's first weeks in Sales." };
    const asZawadi = (userId: string, firstName: string) => {
      const h = as(userId);
      h.prisma.ground.findMany = jest.fn(async () => [hire]);
      h.prisma.user = { ...(h.prisma.user ?? {}), findUnique: jest.fn(async () => ({ firstName })) };
      return h;
    };
    expect(textOf(await asZawadi('u-zawadi', 'Zawadi').service.respond('org-a', 'p1', 'What is my check-in for, and who reads it?'))).toContain('This check-in is about your first weeks in Sales.');
    expect(textOf(await asZawadi('u-amina', 'Amina').service.respond('org-a', 'p1', 'What is my check-in for, and who reads it?'))).toContain("This check-in is about Zawadi's first weeks in Sales.");
  });

  it('somebody in no check-in is told so plainly', async () => {
    const h = as('u-nia');
    h.prisma.ground.findMany = jest.fn(async () => []);
    expect(textOf(await h.service.respond('org-a', 'p1', 'When is my next check-in?'))).toBe('You have no check-in waiting for you right now. When one is coming up for you, I will tell you when it opens.');
  });

  it('the company priorities are listed for a member, from the company page', async () => {
    const subjects = [{ id: 's1', externalId: 'o1', type: 'OBJECTIVE', title: 'Open two new regions', measure: null, target: null, ownerExternalId: null, parentExternalId: null, syncedAt: new Date(), sourceDeletedAt: null, createdAt: new Date() }];
    const reply: any = await as('u-amina', { subjects }).service.respond('org-a', 'p1', "What are the company's priorities right now?");
    expect(textOf(reply)).toBe("The company's priorities right now are:\n1. Open two new regions");
  });

  it('and with none set, Ask says so, and Is the strategy moving? says there is nothing to say yet', async () => {
    /* Changed: the Company page is called the Desk now (S7; round 2, browser test row 40). */
    expect(textOf(await as('u-amina').service.respond('org-a', 'p1', "What are the company's priorities right now?"))).toBe('The company has not set any priorities here yet. When it does, they will be on the Desk and I will tell you them.');
    expect(textOf(await as('u-amina').service.respond('org-a', 'p1', 'Is the strategy moving?'))).toBe('The company has not set any priorities here yet, so there is no strategy to say anything about.');
  });

  it('leave and spending are told how, for what is switched on', async () => {
    const h = as('u-amina');
    h.prisma.organizationSuite = { findMany: jest.fn(async () => [{ suite: 'leave' }]) };
    expect(textOf(await h.service.respond('org-a', 'p1', 'Ask for leave.'))).toBe('For leave, tell me which days you want off, for example "I would like leave on 20 and 21 October". I will say it back to you first, and it goes to the person who approves it only once you say yes.');
    h.prisma.organizationSuite = { findMany: jest.fn(async () => []) };
    expect(textOf(await h.service.respond('org-a', 'p1', 'Ask for leave, or to spend money.'))).toBe('Leave and spending requests are not switched on for your organisation yet. An admin can switch them on.');
  });
});

/**
 * The asker's own places and the promises kept on them, as the one reader of a person's promises reads them (thePromisesOf, which My work
 * reads too): their places by their own user id, then the promises on those places by participant id. Changed 22 November 2026 (release
 * test of 22 November, Ask #25 and #26): Ask's own query (groundCommitment by `participant.userId`) is gone, so these rows are now found the
 * way My work finds them. What each person reads is unchanged.
 */
type APlace = { id: string; groundId: string; label: string; awaitingSeat?: boolean };
function theirPlaces(byUser: Record<string, APlace[]>) {
  return jest.fn(async ({ where }: any = {}) => (byUser[where?.userId] ?? []).map((p) => ({ id: p.id, groundId: p.groundId, awaitingSeat: !!p.awaitingSeat, ground: { label: p.label } })));
}
function keptOn(rows: any[]) {
  return jest.fn(async ({ where }: any = {}) => {
    const ids: string[] = typeof where?.participantId === 'string' ? [where.participantId] : where?.participantId?.in ?? [];
    return rows.filter((r) => ids.includes(r.participantId));
  });
}
const aPromise = (participantId: string, groundId: string, text: string, whenSaid: string | null, minute: number) =>
  ({ id: `c-${participantId}-${minute}`, participantId, groundId, text, whenSaid, status: 'UNKNOWN', createdAt: new Date(Date.UTC(2026, 10, 2, 9, minute)) });

/** REQUEST 180 ITEM 2, AS EACH PERSON READS IT. Baraka has two promises written down in "Sales team, Q3"; Esther has none. */
describe('"What did I say I would do?"', () => {
  const asBaraka = (userId: string) => {
    const h = askGroundwork({ userId });
    h.prisma.person.findFirst = jest.fn(async () => ({ id: 'p1', externalId: `ext-${userId}`, displayName: 'X', active: true, linkedUserId: userId }));
    h.prisma.commitment.findMany = jest.fn(async () => []);
    /* Esther is in the same check-in, with nothing of her own written down. */
    h.prisma.groundParticipant.findMany = theirPlaces({
      'u-baraka': [{ id: 'pp-b', groundId: 'g-q3', label: 'Sales team, Q3' }],
      'u-esther': [{ id: 'pp-e', groundId: 'g-q3', label: 'Sales team, Q3' }],
    });
    h.prisma.groundCommitment = { findMany: keptOn([
      aPromise('pp-b', 'g-q3', 'Send the Kisumu price list', 'by Friday', 1),
      aPromise('pp-b', 'g-q3', 'Ask Juma about the discount.', null, 2),
    ]) };
    return h;
  };

  it('Baraka reads both promises, in plain words, and never "open actions"', async () => {
    const reply: any = await asBaraka('u-baraka').service.respond('org-a', 'p1', 'What did I say I would do?');
    expect(withoutTheDay(textOf(reply))).toContain('You said you would do 2 things that are still waiting.\n- In "Sales team, Q3", you said you would send the Kisumu price list by Friday.\n- In "Sales team, Q3", you said you would ask Juma about the discount.');
    expect(textOf(reply)).not.toMatch(/open actions|You have no/i);
  });

  it('Esther reads none of Baraka\'s, and is told plainly she has said nothing is waiting', async () => {
    const reply: any = await asBaraka('u-esther').service.respond('org-a', 'p1', 'What did I say I would do?');
    expect(textOf(reply)).toContain('You have not said you will do anything that is still waiting.');
    expect(textOf(reply)).not.toContain('Kisumu');
  });
});

/** F-5 OF THE USER JOURNEYS. Wairimu's You page lists the promise she made while setting the check-in up; Ask told her she had said she would do nothing. */
describe('"What did I say I would do?" for a promise written down while setting a check-in up', () => {
  const asWairimu = (userId: string) => {
    const h = askGroundwork({ userId });
    h.prisma.person.findFirst = jest.fn(async () => ({ id: 'p1', externalId: `ext-${userId}`, displayName: 'X', active: true, linkedUserId: userId }));
    h.prisma.commitment.findMany = jest.fn(async () => []);
    h.prisma.groundCommitment = { findMany: jest.fn(async () => []) };
    h.prisma.groundParticipant.findMany = theirPlaces({
      'u-wairimu': [{ id: 'pp-w', groundId: 'g-last', label: 'Sales team, last quarter' }],
      'u-other': [{ id: 'pp-o', groundId: 'g-last', label: 'Sales team, last quarter' }],
    });
    h.prisma.personObjective = { findMany: keptOn([
      { id: 'po-w', groundId: 'g-last', participantId: 'pp-w', text: 'I will settle the 21 day credit rule with finance by the end of October.', kind: 'COMMITMENT', status: 'OPEN', statusChangedAt: null, authoredBy: 'self', dueSaid: 'by the end of October', createdAt: new Date('2026-10-01T09:00:00Z') },
    ]) };
    return h;
  };

  it('Wairimu reads her own promise, once, in the same words her You page holds', async () => {
    const reply: any = await asWairimu('u-wairimu').service.respond('org-a', 'p1', 'What did I say I would do?');
    /* CHANGED (channels month, run 14, R14-6): one promise is one plain sentence, with no heading over a list of one. */
    expect(textOf(reply)).toContain('It is still waiting.');
    expect(textOf(reply)).not.toContain('one thing that is still waiting');
    expect(textOf(reply)).toContain('settle the 21 day credit rule with finance by the end of October');
    expect(textOf(reply)).not.toContain('You have not said you will do anything');
  });

  it('somebody else in the organisation reads none of it', async () => {
    const reply: any = await asWairimu('u-other').service.respond('org-a', 'p1', 'What did I say I would do?');
    expect(textOf(reply)).toContain('You have not said you will do anything that is still waiting.');
    expect(textOf(reply)).not.toContain('credit rule');
  });
});

/** F-15 OF THE USER JOURNEYS. A promise that already says its day is not followed by "(you said ...)" with the same day again. */
describe('"What did I say I would do?" says each promise whole, once', () => {
  it('"I will send it by Friday now that I have the new name." is not followed by "(you said by Friday)"', async () => {
    const h = askGroundwork({ userId: 'u-amani' });
    h.prisma.person.findFirst = jest.fn(async () => ({ id: 'p1', externalId: 'ext-a', displayName: 'X', active: true, linkedUserId: 'u-amani' }));
    h.prisma.commitment.findMany = jest.fn(async () => []);
    h.prisma.groundParticipant.findMany = theirPlaces({ 'u-amani': [{ id: 'pp-a', groundId: 'g-q3', label: 'Sales team, Q3' }] });
    h.prisma.groundCommitment = { findMany: keptOn([
      aPromise('pp-a', 'g-q3', 'I will send it by Friday now that I have the new name.', 'by Friday', 1),
      aPromise('pp-a', 'g-q3', 'I will send the Kisumu list.', 'by Friday', 2),
    ]) };
    const t = textOf(await h.service.respond('org-a', 'p1', 'What did I say I would do?'));
    /* Each promise once, in the second person, as a full sentence (privacy sweep, 7 October, item 4). */
    expect(withoutTheDay(t)).toContain('- In "Sales team, Q3", you said you would send it by Friday now that you have the new name.');
    expect(withoutTheDay(t)).toContain('- In "Sales team, Q3", you said you would send the Kisumu list by Friday.');
    expect(t).not.toMatch(/\(you said|\bI will\b/);
  });

  it('a promise written down in the check-in and kept as her own to-do, in other words that read the same, is listed once', async () => {
    /* Read on the server, 7 October: Chidi was told 'You said you would do 2 things' and read 'call him on the 15th' twice. */
    const h = askGroundwork({ userId: 'u-chidi' });
    h.prisma.person.findFirst = jest.fn(async () => ({ id: 'p1', externalId: 'ext-c', displayName: 'X', active: true, linkedUserId: 'u-chidi' }));
    h.prisma.commitment.findMany = jest.fn(async () => []);
    h.prisma.groundCommitment = { findMany: jest.fn(async () => [{ text: 'I will call him', whenSaid: 'on the 15th', ground: { label: 'Sales team, Q4' } }]) };
    h.prisma.groundParticipant.findMany = jest.fn(async () => [{ id: 'pp-c', ground: { label: 'Sales team, Q4' } }]);
    h.prisma.personObjective = { findMany: jest.fn(async () => [{ text: 'I will call him on the 15th.', dueSaid: 'on the 15th', participantId: 'pp-c' }]) };
    const t = textOf(await h.service.respond('org-a', 'p1', 'What did I say I would do?'));
    expect(withoutTheDay(t)).toBe('In "Sales team, Q4", you said you would call him on the 15th. It is still waiting.');
    expect(t.split('you said you would call him on the 15th').length - 1).toBe(1);
  });
});

/**
 * F-13 OF THE USER JOURNEYS. Amani said it in her own check-in; Ask told her she had never mentioned it.
 * CHANGED 1 December 2026 (Halden round 3, group 5): the what_did_i_say lane and its own search are gone. The question is answered on Ask's one
 * road, which reads what each person said from their check-ins' assessments, as each reader may. So it is checked on what the model is given:
 * Amani's own words, with the check-in they were said in, reach the answer for her, and none of them for somebody else in the organisation.
 */
describe('"What did I say about ...?" finds what she said in her own check-ins', () => {
  const WORDS = 'The Green Mart proposal is ready and I will send it on Wednesday.';
  const asAmani = (userId: string) => {
    const engine = {
      respond: jest.fn(async () => { throw new Error('no composing here'); }),
      extract: jest.fn(async (_p: string, h: any[], tool: any) => (tool?.name === 'what_they_mean' ? { kind: 'question' } : isTheCheck(tool) ? NOTHING_FOUND
        : tool?.name === 'answer_from_the_documents' ? { found: true, lead: String(h[0].content).includes(WORDS) ? `On the record, you said in "Sales team, Q3": ${WORDS}` : 'You have not mentioned the Green Mart proposal in your check-ins.' }
          : null)),
    };
    const h = askGroundwork({ userId, engine });
    h.prisma.person.findFirst = jest.fn(async () => ({ id: 'p1', externalId: `ext-${userId}`, displayName: 'X', active: true, linkedUserId: userId }));
    h.prisma.ground.findMany = jest.fn(async ({ where }: any) => (where?.OR?.some((o: any) => o.participants?.some?.userId === 'u-amani' && userId === 'u-amani') ? [{ id: 'g1', label: 'Sales team, Q3', initiatorId: 'lead-1' }] : []));
    h.prisma.groundParticipant.findMany = jest.fn(async ({ where }: any) => (where?.groundId === 'g1' && (!where.userId || where.userId === 'u-amani') ? [{ id: 'pp-a', groundId: 'g1', userId: 'u-amani', email: 'amani@msingi.test', nameGiven: 'Amani' }] : []));
    h.prisma.checkIn.findMany = jest.fn(async ({ where }: any) => (where?.groundId === 'g1' && where?.participantId?.in?.includes('pp-a') ? [{ participantId: 'pp-a', sessionNumber: 1, status: 'COMPLETED', completedAt: new Date('2026-10-12T11:00:00Z'), sessionReport: {
      kind: 'assessment', version: 1, about: { checkInId: 'c-a', groundId: 'g1', participantId: 'pp-a', who: 'Amani', isTheLead: false, sessionNumber: 1, endedAt: '2026-10-12T11:00:00Z' },
      summary: '', setup: null, comparedWithLastTime: {}, promises: [{ id: 'green', words: WORDS, from: [1], whoMaySee: 'the people in this check-in', saidWordForWord: true }],
    } }] : []));
    return { ...h, engine };
  };
  const theAnswerCall = (h: any) => String((h.engine.extract.mock.calls.find((c: any[]) => c[2]?.name === 'answer_from_the_documents') ?? [])[1]?.[0]?.content ?? '');

  it('Amani is told what she said, with the check-in it was said in, and not that she never mentioned it', async () => {
    const h = asAmani('u-amani');
    const t = textOf(await h.service.respond('org-a', 'p1', 'What did I say about the Green Mart proposal?'));
    expect(theAnswerCall(h)).toContain(WORDS);
    expect(theAnswerCall(h)).toContain('the record of Sales team, Q3');
    expect(t).toContain(WORDS);
    expect(t).not.toContain('You have not mentioned');
  });

  it('somebody else in the organisation is told she has not mentioned it, and reads none of Amani\'s words', async () => {
    const h = asAmani('u-other');
    const t = textOf(await h.service.respond('org-a', 'p1', 'What did I say about the Green Mart proposal?'));
    expect(theAnswerCall(h)).not.toContain('ready and I will send it');
    expect(t).toContain('You have not mentioned');
    expect(t).not.toContain('ready and I will send it');
  });
});

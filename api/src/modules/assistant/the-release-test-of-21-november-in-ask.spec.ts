import { theWordsOf } from '../email/a-mail-as-it-is-read-for-specs';
import { askGroundwork, textOf } from './request-92-harness';
import { parseContextLine } from './a-line-or-a-note-typed-in-chat';
import { readACommitment, readTheDay } from './a-change-said-back-first';
import { theMail, askBeforeSending, whatBecameOfIt } from './anything-it-can-say-it-can-send';
import { forSomeoneWithNoScreen } from './a-reply-for-someone-with-no-screen';
import { whatMyCheckInIsFor, isTheStrategyMoving } from './about-your-check-ins-and-the-company';
import { GUIDE_BY_KEY } from './what-the-assistant-can-do';

jest.mock('../grounds/company.service', () => ({
  ...jest.requireActual('../grounds/company.service'),
  readTheCompanyPage: jest.fn(async () => ({ priorities: [{ number: 1, title: '40 new shops by December', reading: null }] })),
}));

/**
 * ASK, AS THE RELEASE TEST OF 21 NOVEMBER 2026 FOUND IT (docs/release-test-21-nov/report.md, Ask's rows), checked by what each person reads.
 *
 * The guide's own examples reach the thing that does them; a waiting step takes only its answer; an update is told where it goes; a decision
 * said is decided; a day typed short is a day; the mail says what became of it; a phone is never told to choose a file; and the purpose of a
 * check-in is what its page says, with no note about privacy.
 */

/** A model that reads each message as the test says, and each waiting step as the test says. */
function aModel(meaning: Record<string, any>, steps: Record<string, any> = {}) {
  return {
    respond: jest.fn(async () => { throw new Error('no composing here'); }),
    extract: jest.fn(async (prompt: string, h: any[]) => {
      const content = String(h[0].content);
      if (/^You read one message/.test(prompt)) return meaning[content.split('\n')[0]] ?? { kind: 'other' };
      if (/^Somebody's work assistant, Groundwork, is waiting/.test(prompt)) return steps[/Their message: (.*)$/m.exec(content)?.[1] ?? ''] ?? { for: 'the_check_in' };
      return null;
    }),
  };
}

function asWairimu(engine: any) {
  const h = askGroundwork({ userId: 'lead-1', role: 'LEAD', engine, grounds: [{ id: 'g1', label: 'Sales team, Q4', initiatorId: 'lead-1', organizationId: 'org-a' }], participants: [{ groundId: 'g1', partyType: 'INITIATOR' }] });
  const kept: any[] = [];
  h.prisma.assistantProposal.create = jest.fn(async ({ data }: any) => { const r = { id: `pr${kept.length + 1}`, state: 'PARKED', createdAt: new Date(), ...data }; kept.push(r); return r; });
  h.prisma.assistantProposal.findFirst = jest.fn(async () => [...kept].reverse().find((r) => r.state === 'PARKED') ?? null);
  h.prisma.assistantProposal.update = jest.fn(async ({ where, data }: any) => Object.assign(kept.find((r) => r.id === where.id) ?? {}, data));
  const say = async (m: string) => textOf(await h.service.respond('org-a', 'p1', m));
  return { ...h, kept, say, s: h.service as any };
}

describe('the guide’s own examples reach the thing that does them (Ask #17, #19, #37, #39)', () => {
  it.each([
    ['my list', 'my_to_dos', 'myToDos'],
    ['help me think thru the Q4 target', 'think_it_through', 'thinkItThrough'],
    ['questions for Juma', 'questions_for_people', 'questionsForPeopleByChat'],
    /* Changed 11 December 2026 (R6-29): how often and which day are the set-up conversation's, so "fortnightly" reaches it; how long stays the context chat's. */
    ['make the Q4 one fortnightly', 'change_a_check_in', 'offerToOpenOne'],
    ['run the Q4 one until March', 'change_a_check_ins_setup', 'addContext'],
  ])('"%s" is answered by its own lane, never "Tell me in your own words"', async (said, guide, lane) => {
    const w = asWairimu(aModel({ [said]: { kind: 'wants', guide } }));
    const ran = jest.spyOn(w.s, lane).mockResolvedValue({ lane: 'x', composedBy: 'rules', blocks: [{ type: 'text', body: 'done by its own lane' }] });
    const read = await w.say(said);
    expect(read).toBe('done by its own lane');
    expect(read).not.toMatch(/Tell me in your own words/);
    expect(ran).toHaveBeenCalled();
  });

  /* Changed 11 December 2026 (channels month, run 6, chat is king): the report is sent by asking, so there are no web steps left to name. */
  it('sharing a report is done by asking, with no web steps to name a tab in', () => {
    const g = GUIDE_BY_KEY.get('share_a_report')!;
    expect(g.onScreen).toBeUndefined();
    expect(g.doneByTellingMe).toBe(true);
  });
});

/* Channels month, run 7, R7-1: the set-up turn's read was waited for as a background report, five minutes, and one hung for three and a half. */
describe('a set-up turn is waited for as an answer, because a person is waiting for it', () => {
  it('the set-up read is asked as an answer, not as a background read', async () => {
    const said = 'Set up a check-in for my drivers.';
    const engine: any = aModel({ [said]: { kind: 'wants', guide: 'set_up_a_check_in' } });
    const w = asWairimu(engine);
    w.prisma.person.findMany = jest.fn(async () => []);
    await w.say(said);
    const setUpRead = engine.extract.mock.calls.find((c: any[]) => c[2]?.name === 'the_check_in_set_up');
    expect(setUpRead).toBeDefined();
    expect(setUpRead[3]).toEqual(expect.objectContaining({ anAnswer: true }));
  });
});

describe('a waiting step takes only its answer (Ask #20, #68)', () => {
  const aDraftAsking = (w: any) => {
    w.prisma.objectiveDraft = {
      findFirst: jest.fn(async () => ({ id: 'd1', workingTitle: 'Onboarding', proposedMeasure: 'new shops', proposedTarget: '40', justification: null, proposedApproach: null, state: 'DRAFTING' })),
      update: jest.fn(async () => ({})),
    };
    w.s.drafts = { answer: jest.fn(async () => { throw new Error('That is a word, not a reason. Say why this number is the one that matters.'); }) };
    /* The draft's question was the last thing Ask said to her: a draft waits only in the conversation that asked it (D-173). */
    const turns = w.prisma.assistantTurn ?? {};
    const before = turns.findMany ?? (async () => []);
    w.prisma.assistantTurn = { ...turns, findMany: jest.fn(async (a: any) => (a?.where?.role === 'assistant' && a?.take === 1 ? [{ lane: 'set_an_objective' }] : before(a))) };
  };

  it('"cancel" stops the draft and says so, and nothing was set', async () => {
    const w = asWairimu(aModel({}, { cancel: { for: 'the_check_in', stops: true } }));
    aDraftAsking(w);
    expect(await w.say('cancel')).toBe('I have stopped the draft of "Onboarding". Nothing was set.');
    expect(w.prisma.objectiveDraft.update).toHaveBeenCalledWith({ where: { id: 'd1' }, data: { state: 'ABANDONED' } });
  });

  it('"show me the outline" is something else: the draft does not answer it', async () => {
    const w = asWairimu(aModel({}, { 'show me the outline': { for: 'ask' } }));
    aDraftAsking(w);
    expect(await w.say('show me the outline')).not.toMatch(/That is a word, not a reason/);
    expect(w.s.drafts.answer).not.toHaveBeenCalled();
  });

  /* Changed for D-06-R2-01 (20-day retest 2): something else is still never read into the set-up and is answered as itself, but the set-up is
     no longer dropped by it. It waits, and its question is said as still waiting; only "stop" stops it. */
  it('a set-up waiting answers a request for something else as itself, and still waits', async () => {
    const said = 'i want to generate performance evaluation for 2 people on my team';
    const w = asWairimu(aModel({ [said]: { kind: 'wants', guide: 'start_a_review' } }, { [said]: { for: 'ask' } }));
    w.kept.push({ id: 'pr0', state: 'PARKED', kind: 'suite_setup', summary: 'How many days of annual leave does each person get a year?', payload: { suite: 'leave', asking: 'days' }, createdAt: new Date() });
    w.s.signedInAs = jest.fn(async () => 'lead-1');
    w.s.suites = {};
    w.s.maySetUpHere = jest.fn(async () => true);
    const read = await w.say(said);
    expect(read).not.toMatch(/I have stopped setting up/);
    expect(read).toMatch(/review/i);
    expect(read).toMatch(/This question is from setting up leave requests, and you have not answered it yet\. How many days of annual leave/);
    expect(w.kept[0].state).toBe('PARKED');
  });
});

describe('an update is told where it goes (Ask #27)', () => {
  /* Changed 1 December 2026 (Halden round 3, group 4): Ask no longer looks for a check-in open this minute to decide what to say ("nothing open"
     was one of three rules). Her check-in for this period always takes it now, by Add something or in the check-in itself, so one sentence
     is true whether one is open or not, and Ask still never puts it on the record itself. */
  it('"sold 12 today" is told how to put it on her record, and Ask does not put it there', async () => {
    const w = asWairimu(aModel({ 'sold 12 today': { kind: 'question', guide: 'an_update' } }));
    expect(await w.say('sold 12 today')).toBe('Thank you. I have not added that to your check-in yet. To put it there, say it in your check-in, or press Add something on your check-in.');
  });
});

describe('a decision said is decided, and the check-in is named (Ask #36; board #21, #31; Today #45; References #49)', () => {
  it('"decision: we drop the Westlands pilot" is kept with how the team works, never as still to decide', () => {
    expect(parseContextLine('decision: we drop the Westlands pilot')).toEqual({ kind: 'WAY_OF_WORKING', text: 'we drop the Westlands pilot', label: 'a decision' });
    expect(parseContextLine('to decide: do we drop the Westlands pilot')).toEqual({ kind: 'DECISION', text: 'do we drop the Westlands pilot', label: 'something still to decide' });
  });

  it('the say-back names the check-in and what it is', async () => {
    const w = asWairimu(aModel({}));
    w.s.resolveGroundFor = jest.fn(async () => ({ id: 'g1' }));
    expect(await w.say('decision: we drop the Westlands pilot')).toBe('Shall I add "we drop the Westlands pilot" to “Sales team, Q4” as a decision? Everybody in that check-in will read it.');
  });
});

describe('a day typed short is a day (Ask #14)', () => {
  it('"commit me to the client report by fri" sets Friday', () => {
    const c = readACommitment('commit me to the client report by fri')!;
    expect(c).toEqual({ text: 'the client report', dueSaid: 'by fri' });
    const day = readTheDay(c.dueSaid!, new Date('2026-11-22T09:00:00Z'));
    expect('date' in day && day.date.toISOString().slice(0, 10)).toBe('2026-11-27');
  });
});

describe('the mail says what became of it, and what it is about (Ask #18)', () => {
  it('a reply to a yes is mailed without "You asked: yes"', () => {
    const latest = { body: 'I have added "book the room" to your to-dos for Friday.', about: null, lane: 'add_a_to_do' };
    expect(askBeforeSending(latest, { displayName: 'Amani', email: 'amani@msingi.test' })).toBe('I will email you what I just said, to amani@msingi.test. Nobody else is copied. Send it?');
    const mail = theMail(latest);
    expect(mail.subject).toBe('Your answer: I have added "book the room" to your to-dos for Friday');
    expect(theWordsOf(mail)).toContain('I have added "book the room" to your to-dos for Friday.');
    expect(theWordsOf(mail)).not.toMatch(/You asked/);
  });

  it('says sent only when it went', () => {
    expect(whatBecameOfIt('sent', 'amani@msingi.test')).toBe('I have sent it to amani@msingi.test. Nobody else was copied.');
    expect(whatBecameOfIt('held', 'amani@msingi.test')).toBe('It is not sent yet. It is waiting to go to amani@msingi.test, and nobody else will be copied.');
    expect(whatBecameOfIt('suppressed', 'amani@msingi.test')).toBe('I have not sent it, because you have turned this kind of email off. It is still here.');
  });
});

describe('a phone is never told to choose a file (Ask #41)', () => {
  /* Change B: the answer from the record is written for the channel by its own call, so the model's reason reaches the phone as it gave it, and is
     never replaced by "I could not find that in what you have sent me", which was untrue when the answer call had only run out of time. */
  it('the model’s own reason for not finding it reaches WhatsApp as it gave it, with no screen named', async () => {
    const said = 'I looked through the available records, and there is no information about anyone being off next week.';
    const web = { lane: 'answer_from_documents', composedBy: 'rules', blocks: [{ type: 'text', body: said }] } as any;
    const phone = await forSomeoneWithNoScreen(null, null, web, 'whos off next week');
    expect(textOf(phone)).toBe(said);
    expect(textOf(phone)).not.toMatch(/Choose a file/);
  });
});

describe('what a check-in is for, and the Desk (Ask #28, #48)', () => {
  const prisma = (g: any) => ({
    ground: { findMany: jest.fn(async () => [g]) },
    groundParticipant: { findMany: jest.fn(async () => []) },
    user: { findUnique: jest.fn(async () => ({ firstName: 'Amani' })) },
  });

  it('Amani reads the purpose her check-in page shows, and no note about privacy', async () => {
    const g = { id: 'g1', label: 'Sales team, Q4', initiatorId: 'lead-1', brief: 'Close 40 shops.', toldToParticipants: 'We track new shops, payments and visits each week.', scenario: 'TEAM_UPDATES', peersVisibleToEachOther: true, organization: { name: 'Msingi Foods' }, initiator: { firstName: 'Wairimu' } };
    const said = await whatMyCheckInIsFor(prisma(g), 'org-a', 'u-amani');
    /* Changed 13 December 2026 (R12-11): the fixed "This is what ... is for." opening is gone; the purpose is said once. */
    expect(said).toBe('You are in "Sales team, Q4". We track new shops, payments and visits each week.');
    expect(said).not.toMatch(/stay private/);
  });

  it('a priority nobody has written about points to the Desk in two plain sentences', async () => {
    expect(await isTheStrategyMoving({}, {}, { userId: 'u-1', organizationId: 'org-a', role: 'MEMBER' }))
      .toBe('Nothing you can read says yet how "40 new shops by December" is moving. The Desk shows each priority as soon as there is something you may read about it.');
  });
});

/* DROP ACCESS, 22 NOVEMBER 2026: a lead told Ask her goal changed, and read "What you say here in Ask stays between you and Groundwork". */
describe('a lead changes a goal by telling Ask', () => {
  const SAID = 'Freezers are out of stock until January. The team’s goal changes now: a waitlist of 50 shops. Please change the target and tell the team.';
  function asWairimuWithGoals() {
    const engine: any = aModel({ [SAID]: { kind: 'update' }, yes: { kind: 'agreement' } });
    const read = engine.extract.getMockImplementation();
    engine.extract = jest.fn(async (prompt: string, h: any[]) => (/^Somebody who runs one or more check-ins/.test(prompt)
      ? { changes: true, replaces: ['o-amani', 'o-chidi'], aim: 'The team is building a waitlist of 50 shops', target: 50, whose: 'The team', because: 'Freezers are out of stock until January.', stopsTheWork: true }
      : read(prompt, h)));
    const w = asWairimu(engine);
    const goals = [
      { id: 'o-amani', name: 'Sell 10 freezers a week', target: 10, ownerParticipantId: 'p-amani' },
      { id: 'o-chidi', name: 'Sell 10 freezers a week', target: 10, ownerParticipantId: 'p-chidi' },
    ];
    w.prisma.ground.findMany = jest.fn(async () => [{
      id: 'g1', label: 'Drop Access sales', objectives: goals,
      participants: [
        { id: 'p-wairimu', partyType: 'INITIATOR', nameGiven: null, user: { id: 'lead-1', firstName: 'Wairimu' } },
        { id: 'p-amani', partyType: 'PARTICIPANT', nameGiven: null, user: { id: 'u-amani', firstName: 'Amani' } },
        { id: 'p-chidi', partyType: 'PARTICIPANT', nameGiven: null, user: { id: 'u-chidi', firstName: 'Chidi' } },
      ],
    }]);
    w.prisma.ground.findUnique = jest.fn(async () => ({ groundAuditLog: {} }));
    w.prisma.ground.update = jest.fn(async () => ({}));
    w.prisma.groundObjective = { update: jest.fn(async () => ({})), deleteMany: jest.fn(async () => ({ count: 1 })), findUnique: jest.fn(async () => ({ assumes: [] })) };
    w.prisma.checkIn.findFirst = jest.fn(async () => ({ sessionNumber: 2 }));
    return w;
  }

  it('says the change back and asks her yes, never the line about Ask being private', async () => {
    const w = asWairimuWithGoals();
    const read = await w.say(SAID);
    expect(read).toBe('I have that the goal on “Drop Access sales” is now “The team is building a waitlist of 50 shops”, because freezers are out of stock until January. It takes the place of Amani’s “Sell 10 freezers a week” and Chidi’s “Sell 10 freezers a week”. Is that right? When you say yes, I change it, and each person in the check-in is told the new goal in their next check-in.');
    expect(read).not.toMatch(/stays between you and Groundwork/);
    expect(w.prisma.groundObjective.update).not.toHaveBeenCalled();
  });

  it('on her yes the one goal row changes, the other goes, and the change is kept with its reason', async () => {
    const w = asWairimuWithGoals();
    await w.say(SAID);
    const done = await w.say('yes');
    /* Changed 18 December 2026 (fix round 3, D-02-R2-01): the reason she gave is kept with the goal on every change, and the Done line says it. */
    expect(done).toBe('Done. The goal on “Drop Access sales” is now “The team is building a waitlist of 50 shops”. I have kept the reason you gave with it, “Freezers are out of stock until January”. Each person in the check-in is told the new goal, and asked how they are doing on it, in their next check-in.');
    expect(w.prisma.groundObjective.update).toHaveBeenCalledWith({ where: { id: 'o-amani' }, data: { assumes: ['Freezers are out of stock until January.'] } });
    expect(w.prisma.groundObjective.update).toHaveBeenCalledWith(expect.objectContaining({ where: { id: 'o-amani' }, data: expect.objectContaining({ name: 'The team is building a waitlist of 50 shops', target: 50, ownerParticipantId: null, addedAtSession: 2, setByParticipantId: 'p-wairimu' }) }));
    expect(w.prisma.groundObjective.deleteMany).toHaveBeenCalledWith({ where: { id: { in: ['o-chidi'] }, groundId: 'g1' } });
    const log = (w.prisma.ground.update as jest.Mock).mock.calls[0][0].data.groundAuditLog;
    expect(log.targetChanges[0]).toMatchObject({ objectiveId: 'o-amani', because: 'Freezers are out of stock until January.', stopsTheWork: true, toName: 'The team is building a waitlist of 50 shops' });
  });

  it('on a no, nothing changes', async () => {
    const w = asWairimuWithGoals();
    await w.say(SAID);
    expect(await w.say('no')).toBe('All right. I have left the goal as it was.');
    expect(w.prisma.groundObjective.update).not.toHaveBeenCalled();
  });
});

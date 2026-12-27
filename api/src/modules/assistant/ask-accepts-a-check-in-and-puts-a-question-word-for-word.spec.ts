import { askGroundwork, textOf } from './request-92-harness';
import { whatWaitsForYouToDecide } from '../suites/what-waits-for-you-to-decide';
import { aCheckInToAccept, aDecisionSaidBack, aDecisionDone, aSuitesRequest, aSpendRequest } from '../suites/a-request-in-words';

/**
 * TWO THINGS ASK DOES ON REQUEST, AS THE 20-DAY RUN, DAY 02, FOUND THEM (D-167, D-169), checked by what the person reads.
 *
 * D-169: Wanjiru, an admin, wrote "Kevin set up D2 sprint check. Accept it please." and read four of Mercy's spending requests. A check-in
 * waiting for an admin is one of the things waiting for her, read by the model among every kind, said back, and accepted on her yes.
 *
 * D-167: Kevin wrote "In D2 login fix once, ask Faith exactly this question, word for word: Is pull request 212 merged, yes or no?" and read
 * "I cannot set the wording of the question". The question is said back word for word and kept in the check-in's own store on his yes.
 */

function aModel(meaning: Record<string, any>, read: Record<string, any> = {}) {
  return {
    respond: jest.fn(async () => { throw new Error('no composing here'); }),
    extract: jest.fn(async (prompt: string, h: any[], tool: any) => {
      const content = String(h[0].content);
      if (/^You read one message/.test(prompt)) return meaning[content.split('\n')[0]] ?? { kind: 'other' };
      return read[tool?.name] ?? null;
    }),
  };
}

function asSomebody(userId: string, role: string, engine: any, groundsService: any) {
  const h = askGroundwork({ userId, role, engine, groundsService, grounds: [{ id: 'g-login', label: 'D2 login fix once', initiatorId: 'kevin', organizationId: 'org-a' }], participants: [{ groundId: 'g-login', partyType: 'INITIATOR' }] });
  const kept: any[] = [];
  h.prisma.assistantProposal.create = jest.fn(async ({ data }: any) => { const r = { id: `pr${kept.length + 1}`, state: 'PARKED', createdAt: new Date(), ...data }; kept.push(r); return r; });
  h.prisma.assistantProposal.findFirst = jest.fn(async () => [...kept].reverse().find((r) => r.state === 'PARKED') ?? null);
  h.prisma.assistantProposal.findMany = jest.fn(async () => [...kept].reverse().filter((r) => r.state === 'PARKED'));
  h.prisma.assistantProposal.update = jest.fn(async ({ where, data }: any) => Object.assign(kept.find((r) => r.id === where.id) ?? {}, data));
  const say = async (m: string) => textOf(await h.service.respond('org-a', 'p1', m));
  return { ...h, kept, say, s: h.service as any };
}

describe('a check-in waiting for an admin is one of the things waiting for her (D-169)', () => {
  it('is listed with the spending requests, only from the check-ins board an admin is given', async () => {
    const waiting = await whatWaitsForYouToDecide({ userId: 'wanjiru', organizationId: 'org-a' }, {
      spending: { board: async () => ({ currency: 'KES', waiting: [{ id: 's1', firstName: 'Mercy', amount: 5000, what: 'boosting the launch post on Instagram', mayDecide: true }] }) },
      checkIns: { waitingFor: async () => [{ id: 'g-sprint', label: 'D2 sprint check', leadName: 'Kevin Otieno' }] },
    });
    expect(waiting.map((w) => w.thing)).toEqual(["Mercy's request to spend KES 5,000 for boosting the launch post on Instagram", 'Kevin Otieno\'s check-in "D2 sprint check"']);
    /* A question or a suite's message is about a suite's request only, never a check-in or a seat. */
    expect(waiting.filter(aSuitesRequest).map((w) => w.ref)).toEqual(['s1']);
  });

  it('says the lead confirms it before anybody is invited, where it was set up for them to confirm', () => {
    const waits = aCheckInToAccept('g-savings', 'Rafiki Odenyo', 'Savings groups', true);
    expect(aDecisionSaidBack(waits, 'approved')).toBe('You are accepting Rafiki Odenyo\'s check-in "Savings groups". The people in the check-in "Savings groups" will be invited once Rafiki confirms it. Is that right?');
  });

  it('is accepted, never approved, in what the admin reads', () => {
    const r = aCheckInToAccept('g-sprint', 'Kevin Otieno', 'D2 sprint check');
    expect(aDecisionSaidBack(r, 'approved')).toBe('You are accepting Kevin Otieno\'s check-in "D2 sprint check". The people in it will be invited as soon as you say yes. Is that right?');
    expect(aDecisionDone(r, 'approved')).toBe('Kevin Otieno\'s check-in "D2 sprint check" is accepted now. I have let Kevin know.');
    expect(aDecisionDone(r, 'declined')).toBe('Kevin Otieno\'s check-in "D2 sprint check" is declined now. I have let Kevin know.');
    expect(aDecisionSaidBack(aSpendRequest('s1', null, 'Mercy', 5000, 'KES', 'flyers'), 'approved')).toBe("You are approving Mercy's request to spend KES 5,000 for flyers. Is that right?");
  });

  it('Wanjiru accepts it by asking: the model reads which one among every kind, she reads it back, and her yes accepts it', async () => {
    const said = 'Kevin set up D2 sprint check. Accept it please.';
    const approve = jest.fn(async () => ({ id: 'g-sprint', status: 'OPEN' }));
    const w = asSomebody('wanjiru', 'ADMIN', aModel({ [said]: { kind: 'wants', guide: 'approve_a_request' } }, { the_request: { decision: 'approve', which: 'g-sprint' } }), {
      /* The list's own shape (grounds.service listAwaitingApproval): the lead's name is createdBy; "A lead" stood in for it (D-201). */
      listAwaitingApproval: async () => [{ id: 'g-sprint', label: 'D2 sprint check', createdBy: 'Kevin Otieno' }],
      approve,
    });
    w.s.spending = { board: async () => ({ currency: 'KES', waiting: ['boosting the launch post', 'printing flyers'].map((what, i) => ({ id: `s${i}`, firstName: 'Mercy', amount: 3000, what, mayDecide: true })) }) };
    const first = await w.say(said);
    expect(first).toBe('You are accepting Kevin Otieno\'s check-in "D2 sprint check". The people in it will be invited as soon as you say yes. Is that right?');
    expect(first).not.toMatch(/Mercy|A lead/);
    w.prisma.person.findFirst = jest.fn(async () => ({ id: 'p1', linkedUserId: 'wanjiru', externalId: 'p1' }));
    expect(await w.say('yes')).toBe('Kevin Otieno\'s check-in "D2 sprint check" is accepted now. I have let Kevin know.');
    expect(approve).toHaveBeenCalledWith('g-sprint', 'org-a', 'wanjiru');
  });
});

describe('several check-ins waiting for an admin are accepted on one yes', () => {
  const TWO = [{ id: 'g-sprint', label: 'Sprint check', createdBy: 'Kevin Otieno' }, { id: 'g-sales', label: 'Sales check', createdBy: 'Aisha Abdi' }];
  const both = 'Accept both check-ins.';
  const waiting = (read: any, approve = jest.fn(async (_ref: string) => ({})), spending = false) => {
    const w = asSomebody('wanjiru', 'ADMIN', aModel({ [both]: { kind: 'wants', guide: 'approve_a_request' }, 'Accept them all.': { kind: 'wants', guide: 'approve_a_request' } }, { the_request: read }), { listAwaitingApproval: async () => TWO, approve });
    if (spending) w.s.spending = { board: async () => ({ currency: 'KES', waiting: [{ id: 's1', firstName: 'Mercy', amount: 3000, what: 'printing flyers', mayDecide: true }] }) };
    w.prisma.person.findFirst = jest.fn(async () => ({ id: 'p1', linkedUserId: 'wanjiru', externalId: 'p1' }));
    return { ...w, approve };
  };
  const named = 'Kevin Otieno\'s check-in "Sprint check" and Aisha Abdi\'s check-in "Sales check"';

  it('both are said back in one sentence, and her one yes accepts each', async () => {
    const w = waiting({ decision: 'approve', whichOnes: ['g-sprint', 'g-sales'] });
    expect(await w.say(both)).toBe(`You are accepting ${named}. The people in them will be invited as soon as you say yes. Is that right?`);
    expect(w.approve).not.toHaveBeenCalled();
    expect(await w.say('yes')).toBe(`${named} are accepted now. I have let Kevin and Aisha know.`);
    expect(w.approve.mock.calls).toEqual([['g-sprint', 'org-a', 'wanjiru'], ['g-sales', 'org-a', 'wanjiru']]);
  });

  it('a no accepts neither, and one that cannot be accepted stops no other', async () => {
    const no = waiting({ decision: 'approve', whichOnes: ['g-sprint', 'g-sales'] });
    await no.say(both);
    expect(await no.say('no')).toBe(`I have not changed anything. ${named} are still waiting for you.`);
    expect(no.approve).not.toHaveBeenCalled();
    const one = waiting({ decision: 'approve', whichOnes: ['g-sprint', 'g-sales'] }, jest.fn(async (ref: string) => { if (ref === 'g-sales') throw new Error('x'); return {}; }));
    await one.say(both);
    expect(await one.say('yes')).toMatch(/^Kevin Otieno's check-in "Sprint check" is accepted now\. I have let Kevin know\. I could not accept Aisha Abdi's check-in "Sales check"\./);
  });

  it('"both", answering which one she meant, is both', async () => {
    const w = waiting({ decision: 'approve' });
    expect(await w.say(both)).toContain('Which one do you mean?');
    const extract = w.s.engine.extract;
    w.s.engine.extract = jest.fn(async (p: string, h: any[], t: any) => (t?.name === 'the_request' ? { whichOnes: ['g-sprint', 'g-sales'] } : extract(p, h, t)));
    expect(await w.say('Both')).toContain(`You are accepting ${named}.`);
  });

  it('money is never decided together with them', async () => {
    const w = waiting({ decision: 'approve', whichOnes: ['g-sprint', 'g-sales', 's1'] }, undefined, true);
    expect(await w.say('Accept them all.')).toContain('Which one do you mean?');
    expect(w.approve).not.toHaveBeenCalled();
  });
});

describe('a question for one person, in any words, is said back word for word and kept on a yes (D-167)', () => {
  it('Kevin reads the exact question before anything is kept', async () => {
    const said = 'In D2 login fix once, ask Faith exactly this question, word for word: Is pull request 212 merged, yes or no?';
    const theQuestionForAPerson = jest.fn(async (_g: string, _u: string, asked: any) => ({ participantId: 'faith', who: 'Faith Chepkoech', exactQuestion: asked.leadWords.replace(/^Ask Faith: /, '') }));
    const keepAQuestionForAPerson = jest.fn(async () => ({ say: 'I have kept it. Groundwork will ask Faith Chepkoech "Is pull request 212 merged, yes or no?" in her next check-in.' }));
    const w = asSomebody('kevin', 'LEAD', aModel({ [said]: { kind: 'wants', guide: 'questions_for_people' } }, {
      say_what_kind_of_thing_this_was: { kind: 'question_for_person', about: 'Faith', question: 'Is pull request 212 merged, yes or no?' },
    }), { questionsForPeople: async () => [], theQuestionForAPerson, keepAQuestionForAPerson });
    const read = await w.say(said);
    expect(read).toBe('I will ask Faith Chepkoech, word for word, "Is pull request 212 merged, yes or no?" in Faith\'s next check-in. Shall I keep it for then?');
    expect(read).not.toMatch(/cannot set the wording/);
    expect(theQuestionForAPerson).toHaveBeenCalledWith('g-login', 'kevin', { name: 'Faith', leadWords: 'Ask Faith: Is pull request 212 merged, yes or no?' });
    expect(keepAQuestionForAPerson).not.toHaveBeenCalled();
  });
});

describe('a question for everybody in a check-in, word for word, is said back and kept for each (D-167, retest 1)', () => {
  it('Kevin\'s "I want them asked this question exactly as I write it" is kept for Aisha and Faith, never "there is no question waiting"', async () => {
    const said = 'For D2 login fix once, I want them asked this question exactly as I write it: Which bug fixes did you close this week, and which screen is next?';
    const q = 'Which bug fixes did you close this week, and which screen is next?';
    const people = [{ participantId: 'aisha', who: 'Aisha Abdi', exactQuestion: q, leadWords: `Ask Aisha: ${q}` }, { participantId: 'faith', who: 'Faith Chepkoech', exactQuestion: q, leadWords: `Ask Faith: ${q}` }];
    const theQuestionForAPerson = jest.fn(async () => ({ ...people[0], people }));
    /* What the one door returns: who it is for, the question and whether it is for every round (grounds.service confirmQuestionForPerson). */
    const keepAQuestionForAPerson = jest.fn(async (_g: string, _u: string, p: any) => ({ who: p.participantId === 'aisha' ? 'Aisha Abdi' : 'Faith Chepkoech', exactQuestion: q, everyRound: p.everyRound === true, say: 'not read' }));
    const w = asSomebody('kevin', 'LEAD', aModel({ [said]: { kind: 'wants', guide: 'questions_for_people' } }, {
      say_what_kind_of_thing_this_was: { kind: 'question_for_person', everyone: true, question: q },
    }), { questionsForPeople: async () => [], theQuestionForAPerson, keepAQuestionForAPerson });
    const read = await w.say(said);
    expect(read).toBe(`I will ask Aisha Abdi and Faith Chepkoech, word for word, "${q}" in their next check-in. Shall I keep it for then?`);
    expect(read).not.toMatch(/no question waiting/);
    expect(theQuestionForAPerson).toHaveBeenCalledWith('g-login', 'kevin', { name: 'everybody', leadWords: `Ask everybody: ${q}`, everyone: true });
    w.prisma.person.findFirst = jest.fn(async () => ({ id: 'p1', linkedUserId: 'kevin', externalId: 'p1' }));
    /* CHANGED (D-292M): confirmed once for both, from what each keep returned, never "I have confirmed it." once per person. */
    expect(await w.say('yes')).toBe(`I have confirmed it. I will ask Aisha Abdi and Faith Chepkoech "${q}" in their next check-ins, word for word.`);
    expect(keepAQuestionForAPerson).toHaveBeenCalledTimes(2);
  });

  /* D-292M, day 02 retest 4: "On D2U checkout Tuesdays, ask Aisha and Faith this word for word every week: Which checkout screen is stuck, and
     who is it waiting on?" was said back and kept for their next check-in only. Asked for every week, it is kept for every check-in, and said so. */
  it('Kevin\'s "every week" is said back and kept for every check-in, confirmed once', async () => {
    const said = 'On D2U checkout Tuesdays, ask Aisha and Faith this word for word every week: Which checkout screen is stuck, and who is it waiting on?';
    const q = 'Which checkout screen is stuck, and who is it waiting on?';
    const people = [{ participantId: 'aisha', who: 'Aisha Abdi', exactQuestion: q, leadWords: `Ask Aisha, Faith: ${q}` }, { participantId: 'faith', who: 'Faith Chepkoech', exactQuestion: q, leadWords: `Ask Aisha, Faith: ${q}` }];
    const theQuestionForAPerson = jest.fn(async () => ({ ...people[0], people }));
    const keepAQuestionForAPerson = jest.fn(async (_g: string, _u: string, p: any) => ({ who: p.participantId === 'aisha' ? 'Aisha Abdi' : 'Faith Chepkoech', exactQuestion: q, everyRound: p.everyRound === true, say: 'not read' }));
    const w = asSomebody('kevin', 'LEAD', aModel({ [said]: { kind: 'wants', guide: 'questions_for_people' } }, {
      say_what_kind_of_thing_this_was: { kind: 'question_for_person', about: 'Aisha, Faith', question: q, everyRound: true },
    }), { questionsForPeople: async () => [], theQuestionForAPerson, keepAQuestionForAPerson });
    const read = await w.say(said);
    console.log(`WHAT KEVIN READS (D-292M)\n${read}`);
    expect(read).toBe(`I will ask Aisha Abdi and Faith Chepkoech, word for word, "${q}" in every check-in. Shall I keep it?`);
    w.prisma.person.findFirst = jest.fn(async () => ({ id: 'p1', linkedUserId: 'kevin', externalId: 'p1' }));
    const done = await w.say('yes');
    console.log(`WHAT KEVIN READS AFTER "yes" (D-292M)\n${done}`);
    expect(keepAQuestionForAPerson.mock.calls.map((c: any[]) => c[2].everyRound)).toEqual([true, true]);
    expect(done).toBe(`I have confirmed it. I will ask Aisha Abdi and Faith Chepkoech "${q}" in every check-in, word for word.`);
  });

  it('with nothing it can read, the lead is told what it could not tell, not that no question is waiting', async () => {
    const said = 'For D2 login fix once, sort the questions out.';
    const w = asSomebody('kevin', 'LEAD', aModel({ [said]: { kind: 'wants', guide: 'questions_for_people' } }, {}), { questionsForPeople: async () => [] });
    expect(await w.say(said)).toBe('I could not tell who you want asked on "D2 login fix once", or what. Say the person and the question, for example: Ask Faith, word for word, has the release gone out?');
  });
});

describe('more time is asked on the check-in it is about (D-172)', () => {
  const said = 'Can I have more time on my check-in? I need till Friday.';
  function asAisha(grounds: { id: string; label: string; status?: string; participants?: any[] }[]) {
    const ask = jest.fn(async (groundId: string) => ({ asked: true, checkInName: grounds.find((g) => g.id === groundId)!.label, leadFirstName: 'Kevin' }));
    const w = asSomebody('aisha', 'MEMBER', aModel({ [said]: { kind: 'wants', guide: 'ask_for_more_time' }, 'API retest': { kind: 'question' } }), {});
    w.prisma.ground.findMany = jest.fn(async () => grounds.map((g) => ({ status: 'AWAITING_PARTIES', participants: [{ userId: 'aisha' }, { userId: 'kevin' }], ...g, initiatorId: 'kevin', createdAt: new Date() })));
    w.prisma.user.findUnique = jest.fn(async () => ({ role: 'MEMBER', organizationId: 'org-a', email: 'aisha.abdi@kodi.test' }));
    w.prisma.person.findFirst = jest.fn(async () => ({ id: 'p1', linkedUserId: 'aisha', externalId: 'p1' }));
    w.s.moduleRef = { get: () => ({ ask }) };
    return { ...w, ask };
  }

  it('with one open, Kevin is asked on it, in her words, and she reads which check-in', async () => {
    const a = asAisha([{ id: 'g-kodi', label: 'Kodi weekly delivery' }]);
    expect(await a.say(said)).toBe('I have asked Kevin, who runs "Kodi weekly delivery", for more time on it, in your words. Only the person who runs a check-in can give more time on it. You can ask again tomorrow if you need to.');
    expect(a.ask).toHaveBeenCalledWith('g-kodi', 'aisha', expect.any(Date), said);
  });

  /* D-250M: Tolu was offered a check-in still waiting for its lead, and not the one he had just been invited to and not yet joined. */
  it('a check-in waiting for its lead is never offered, and one she was just invited to, before joining, is', async () => {
    const a = asAisha([
      { id: 'g-waits', label: 'D2S Kano reconciliation', status: 'AWAITING_LEAD' },
      { id: 'g-new', label: 'D2T Kano trucks and payments', participants: [{ userId: null, email: 'Aisha.Abdi@kodi.test' }, { userId: 'kevin' }] },
    ]);
    expect(await a.say(said)).toBe('I have asked Kevin, who runs "D2T Kano trucks and payments", for more time on it, in your words. Only the person who runs a check-in can give more time on it. You can ask again tomorrow if you need to.');
    expect(a.ask).toHaveBeenCalledWith('g-new', 'aisha', expect.any(Date), said);
  });

  /* Her pick was read as a question about that check-in and the request was lost (retest 1): the pick answers "which" first. */
  it('with two open, she is asked which once, and her answer asks on that one, even when the name alone reads as a question', async () => {
    const a = asAisha([{ id: 'g-kodi', label: 'Kodi weekly delivery' }, { id: 'g-api', label: 'API retest' }]);
    expect(await a.say(said)).toBe('Which check-in do you mean? Kodi weekly delivery, API retest.');
    expect(a.ask).not.toHaveBeenCalled();
    expect(await a.say('API retest')).toBe('I have asked Kevin, who runs "API retest", for more time on it, in your words. Only the person who runs a check-in can give more time on it. You can ask again tomorrow if you need to.');
    expect(a.ask).toHaveBeenCalledWith('g-api', 'aisha', expect.any(Date), said);
  });
});

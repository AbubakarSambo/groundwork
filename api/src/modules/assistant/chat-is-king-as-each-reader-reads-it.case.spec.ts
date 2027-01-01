/* CHANGED 31 DECEMBER 2026: asked twice, the model still judged; one plain sentence with a next step is said, in place of a fixed refusal for each case. */
import { NO_VIEW_OF_A_PERSON } from './a-question-is-answered-from-the-documents';
import { isTheCheck, NOTHING_FOUND } from '../account/the-writers-check.stand-in';
import { askGroundwork, textOf } from './request-92-harness';
import { route } from './the-router-is-deterministic';
import { RoleMapService } from '../suites/the-role-map.service';
import { askStartersFor } from './ask-name';
import { whatYouCanAskSaid } from './what-you-can-ask-here';
import { thePeriodAskedAbout } from './a-quarter-or-a-year-by-asking';
import { whoseHistory } from './a-persons-history-by-asking';
import { AssistantService } from './assistant.service';
/* CHANGED 31 DECEMBER 2026: a refusal is now worded by the writer on the way out (why-not-is-said-by-the-writer.spec.ts). No writer runs here, so these
   read the reason itself as the code decides it and hands it over: who may, who may not, and why are held exactly as before. */
beforeEach(() => { jest.spyOn(AssistantService.prototype as any, 'whyNotSaidToThem').mockImplementation(async (_o: any, _p: any, _m: any, reply: any) => reply); });

/**
 * CHAT IS KING, SECTION 8: WHAT EACH READER READS WHEN THEY ASK, AND WHAT THEY ARE NEVER GIVEN.
 *
 * Grace Achieng runs "Sales team, Q4" at Baridi (lead-1 here). Mercy, Kevin and Joseph take part. Kevin is also in "Support, Q4", run by
 * somebody else (lead-2), which Grace does not run and cannot read. Each answer is checked as the words a person reads, for the lead, for a
 * member, for an admin who does not run it, and for a person asking about themselves. The history is read through the My work page's own
 * reader, so the privacy cases here are the page's, reached by asking.
 */
const NOW_ISH = new Date();
const at = (d: string, h = 8) => new Date(`2026-08-${d}T${String(h).padStart(2, '0')}:00:00Z`);

const person = (id: string, userId: string, first: string, last: string, over: any = {}) => ({
  id, userId, email: `${first.toLowerCase()}@baridi.test`, nameGiven: null, partyType: 'PARTICIPANT', managingOnly: false, createdAt: at('01'), joinedAt: at('01'),
  user: { firstName: first, lastName: last }, ...over,
});
const salesGround = {
  id: 'g-sales', label: 'Sales team, Q4', organizationId: 'org-a', initiatorId: 'lead-1', scenario: 'OKR_ALIGNMENT', kindOfWork: 'sales team', peersVisibleToEachOther: true,
  initiator: { firstName: 'Grace', lastName: 'Achieng' }, organization: { timeZone: 'Africa/Nairobi' },
  participants: [
    person('p-grace', 'lead-1', 'Grace', 'Achieng', { partyType: 'INITIATOR', managingOnly: true }),
    person('p-mercy', 'u-mercy', 'Mercy', 'Wairimu'),
    person('p-kevin', 'u-kevin', 'Kevin', 'Omondi'),
    person('p-joseph', 'u-joseph', 'Joseph', 'Kariuki'),
  ],
};
const supportGround = {
  id: 'g-support', label: 'Support, Q4', organizationId: 'org-a', initiatorId: 'lead-2', scenario: 'OKR_ALIGNMENT', kindOfWork: 'support team', peersVisibleToEachOther: true,
  initiator: { firstName: 'Tom', lastName: 'Ndegwa' }, organization: { timeZone: 'Africa/Nairobi' },
  participants: [person('p-tom', 'lead-2', 'Tom', 'Ndegwa', { partyType: 'INITIATOR', managingOnly: true }), person('p-kevin2', 'u-kevin', 'Kevin', 'Omondi'), person('p-nia', 'u-nia', 'Nia', 'Chebet')],
};
const GROUNDS = [salesGround, supportGround];

const done = (n: number, pid: string, specific = true) => ({
  id: `c-${pid}-${n}`, participantId: pid, groundId: 'g-sales', sessionNumber: n, status: 'COMPLETED',
  availableFrom: at(String(n + 4).padStart(2, '0')), createdAt: at('01'), completedAt: at(String(n + 4).padStart(2, '0'), 10), specificityLevel: specific ? 'specific' : 'directional',
});

/**
 * A stand-in model for the one reading and the answer from the record (Halden round 3, group 5). The one reading's "what they mean" is given the
 * way the old second reading was (theOneReadingAsTheOldFakeMeantIt, in the harness): a report when they ask for one, otherwise a question. The
 * answer is what the test says, or, by default, a plain line, so what the model was given can be checked.
 */
function aModel(answer: (content: string) => any = () => ({ found: true, lead: 'Here is what the record shows.' })) {
  return {
    respond: jest.fn(async () => { throw new Error('no composing here'); }),
    extract: jest.fn(async (_p: string, h: any[], tool: any) => {
      if (isTheCheck(tool)) return NOTHING_FOUND;
      const content = String(h?.[0]?.content ?? '');
      if (tool?.name === 'what_they_mean') return /\breport\b/i.test(content.split('\n')[0]) ? { kind: 'report' } : { kind: 'question' };
      if (tool?.name === 'answer_from_the_documents') return answer(content);
      return null;
    }),
  };
}

function theAssistant(userId: string, role = 'MEMBER', engine?: any) {
  const h: any = askGroundwork({ userId, role, grounds: GROUNDS as any, participants: [], engine });
  h.engine = engine;
  const p = h.prisma;
  /* The one road reads each check-in's people as the reader may: a lead all of hers, anybody else only their own place. */
  p.groundParticipant.findMany = jest.fn(async ({ where }: any = {}) => GROUNDS.flatMap((g) => g.participants.map((x) => ({ ...x, groundId: g.id })))
    .filter((x) => (!where?.groundId || x.groundId === where.groundId) && (!where?.userId || x.userId === where.userId)));
  /* The where is honoured, so a lead is never handed a check-in somebody else runs. */
  p.ground.findMany = jest.fn(async ({ where }: any = {}) => GROUNDS.filter((g) => (where?.initiatorId ? g.initiatorId === where.initiatorId : where?.participants?.some ? g.participants.some((x) => x.userId === where.participants.some.userId) : true)));
  p.ground.findFirst = jest.fn(async ({ where }: any) => GROUNDS.find((g) => g.id === where.id) ?? null);
  p.organization.findUnique = jest.fn(async () => ({ name: 'Baridi', release1bTabsOn: true, personJudgementsOn: true }));
  p.groundCommitment = { findMany: async () => [] };
  p.groundDependency = { findMany: async () => [] };
  p.workMention = { findMany: async () => [] };
  p.groundObjective = { findMany: async () => [] };
  const rows = [...[1, 2, 3, 4, 5].map((n) => done(n, 'p-mercy', n !== 4)), done(1, 'p-kevin', false)];
  p.checkIn = { findMany: async ({ where, select }: any = {}) => {
    if (select?.sessionReport) return [];
    if (where?.participantId && typeof where.participantId === 'string') return rows.filter((c) => c.participantId === where.participantId);
    if (where?.groundId && where?.completedAt) return rows.filter((c) => c.groundId === where.groundId && c.completedAt >= where.completedAt.gte && c.completedAt < where.completedAt.lt);
    return [];
  } };
  p.groundContextItem = { findMany: async ({ where }: any) => {
    const all = [
      { kind: 'WAY_OF_WORKING', text: 'Book the next step before you leave each visit.', audience: 'EVERYONE', aboutParticipantId: null, groundId: 'g-sales' },
      { kind: 'WAY_OF_WORKING', text: 'No quote before the decision maker is named.', audience: 'EVERYONE', aboutParticipantId: null, groundId: 'g-sales' },
      { kind: 'DECISION', text: 'Who owns Juja.', audience: 'EVERYONE', aboutParticipantId: null, groundId: 'g-sales' },
      { kind: 'COACHING', text: 'Book the next step before you leave each visit.', audience: 'EVERYONE', aboutParticipantId: null, groundId: 'g-sales' },
      { kind: 'HELP_WITH', text: 'Find the decision maker at each school before quoting.', audience: 'LEAD_ONLY', aboutParticipantId: 'p-mercy', groundId: 'g-sales' },
    ];
    return all.filter((l) => (!where.groundId || l.groundId === where.groundId)
      && (!where.kind?.in || where.kind.in.includes(l.kind))
      && (!where.audience || l.audience === where.audience)
      && (!where.OR || where.OR.some((o: any) => o.kind === l.kind && (o.aboutParticipantId === undefined || o.aboutParticipantId === l.aboutParticipantId) && (!o.audience || o.audience === l.audience))));
  } };
  (h.service as any).board = { get: async () => ({ workRecords: [], patterns: [], howItIsGoing: { latestSummary: 'Three of the four people have answered this round.' } }) };
  return h;
}

const ask = async (h: ReturnType<typeof theAssistant>, message: string) => { const r: any = await h.service.respond('org-a', 'p1', message); return { lane: r.lane as string, said: textOf(r) }; };
/** Everything the answer from the record was given, for each time it was asked. */
const given = (h: ReturnType<typeof theAssistant>) => ((h as any).engine?.extract?.mock?.calls ?? []).filter((c: any[]) => c[2]?.name === 'answer_from_the_documents').map((c: any[]) => String(c[1][0].content)).join('\n');
/** A model that gives a view of how the named person is doing, every time it is asked, so the product's own hold on whom the asker may hear about decides. */
const aViewOf = (name: string) => aModel(() => ({ found: true, lead: `${name} is doing well.`, judgesAPerson: true, aboutPeople: [name] }));

/*
 * CHANGED 1 December 2026 (Halden round 3, group 5): the performance_history and period_report lanes are gone, with their fixed pages. A
 * person's history is a question answered on Ask's one road, from the record as each reader may read it, and whom the asker may hear a view of
 * is held by the product whatever the model says (O-15). A quarterly or annual report is a report on request. The privacy cases are the same,
 * checked on what the model is given and on what the person reads.
 */
describe('a person’s history, asked for by name', () => {
  it('Grace, who runs the check-in, is answered from Mercy’s record in the check-in she runs, and nothing of the one she does not', async () => {
    const h = theAssistant('lead-1', 'MEMBER', aModel());
    const r = await ask(h, 'How has Mercy been performing?');
    expect(r.lane).toBe('answer_from_documents');
    expect(given(h)).toContain('PERSON: Mercy Wairimu');
    expect(given(h)).toContain('the record of Sales team, Q4');
    expect(given(h)).not.toContain('Support, Q4');
    expect(r.said).not.toMatch(/\b(PIP|at risk|low performer|rating)\b/i);
  });

  it('Grace is told plainly she is given no view of a person who is not in anything she runs, whether or not that person exists', async () => {
    const nia = await ask(theAssistant('lead-1', 'MEMBER', aViewOf('Nia Chebet')), 'How has Nia been performing?');
    const nobody = await ask(theAssistant('lead-1', 'MEMBER', aViewOf('Zuri')), 'How has Zuri been performing?');
    expect(nia.said).toBe(NO_VIEW_OF_A_PERSON);
    expect(nobody.said).toBe(NO_VIEW_OF_A_PERSON);
    expect(nia.said).not.toContain('Support, Q4');
  });

  it('Kevin is in two check-ins, and Grace reads only the one she runs', async () => {
    const h = theAssistant('lead-1', 'MEMBER', aModel());
    await ask(h, 'Show me the performance history of Kevin');
    expect(given(h)).toContain('the record of Sales team, Q4');
    expect(given(h)).not.toContain('Support, Q4');
  });

  it('a member asking about a colleague reads nothing of the colleague, and is given no view of them', async () => {
    const h = theAssistant('u-mercy', 'MEMBER', aViewOf('Kevin Omondi'));
    const r = await ask(h, 'How has Kevin been performing?');
    expect(given(h)).not.toContain('PERSON: Kevin Omondi');
    expect(r.said).toBe(NO_VIEW_OF_A_PERSON);
  });

  it('an admin who runs nothing is not handed a team’s history through the chat', async () => {
    const h = theAssistant('u-admin', 'ADMIN', aViewOf('Mercy Wairimu'));
    const r = await ask(h, 'How has Mercy been performing?');
    expect(given(h)).not.toContain('PERSON: Mercy Wairimu');
    expect(r.said).toBe(NO_VIEW_OF_A_PERSON);
  });

  it('Mercy asking about herself is answered from her own place, as "you"', async () => {
    const h = theAssistant('u-mercy', 'MEMBER', aModel());
    await ask(h, 'Show me the performance history for myself');
    expect(given(h)).toContain('PERSON: Mercy Wairimu (you)');
    expect(given(h)).not.toContain('PERSON: Kevin Omondi');
  });

  it('the lead’s own note about a person is never in what the person is given about themselves', async () => {
    const lead = theAssistant('lead-1', 'MEMBER', aModel());
    const mercy = theAssistant('u-mercy', 'MEMBER', aModel());
    await ask(lead, 'How has Mercy been performing?');
    await ask(mercy, 'Show me the performance history for myself');
    expect(given(mercy)).not.toContain('Find the decision maker at each school before quoting');
    expect(given(lead) + given(mercy)).not.toContain('LEAD_ONLY');
  });

  it('is read from the question, and a question about the team or about me is not taken for it', () => {
    expect(whoseHistory('How has Joseph been performing?')).toBe('Joseph');
    expect(whoseHistory('Kevin’s track record')).toBe('Kevin');
    expect(whoseHistory('how has the team been doing')).toBeNull();
    expect(whoseHistory('how am I doing')).toBeNull();
  });
});

describe('a quarterly or an annual report, asked for by saying so', () => {
  const withReports = (h: any) => {
    const start = jest.fn(async (a: any) => ({ said: `I can write that report from what you can read. What should it cover? (${a.userId})` }));
    h.service.reportsOnRequest = { start, hear: jest.fn(async () => null), openRequestOf: jest.fn(async () => null) };
    return start;
  };

  it('Grace’s request starts a report on request, written from what she may read', async () => {
    const h = theAssistant('lead-1', 'LEAD', aModel());
    const start = withReports(h);
    const r = await ask(h, 'Get me the quarterly report for Q3 2026');
    expect(start).toHaveBeenCalledWith(expect.objectContaining({ organizationId: 'org-a', userId: 'lead-1', message: 'Get me the quarterly report for Q3 2026' }));
    expect(r.said).toBe('I can write that report from what you can read. What should it cover? (lead-1)');
    expect(r.said).not.toMatch(/may not read|that you may read|Company page|does not name what people said/);
  });

  it('is started as the person who asked, so it reads only what they may read', async () => {
    const h = theAssistant('u-mercy', 'MEMBER', aModel());
    const start = withReports(h);
    await ask(h, 'Get me a quarterly report');
    expect(start).toHaveBeenCalledWith(expect.objectContaining({ userId: 'u-mercy' }));
    expect(given(h)).toBe('');
  });

  it('reads the period from the words', () => {
    const now = new Date('2026-11-19T09:00:00Z');
    expect(thePeriodAskedAbout('quarterly report', now).said).toBe('Q4 2026');
    expect(thePeriodAskedAbout('last quarter', now).said).toBe('Q3 2026');
    expect(thePeriodAskedAbout('annual report', now).said).toBe('2026');
    expect(thePeriodAskedAbout('report for Q1', new Date('2027-02-01T00:00:00Z')).said).toBe('Q1 2027');
    expect(thePeriodAskedAbout('last quarter', new Date('2027-02-01T00:00:00Z')).said).toBe('Q4 2026');
  });
});

describe('being guided through connecting a platform', () => {
  it('an admin is told where Slack stands and where to finish it, and is told not to type the address here', async () => {
    const h = theAssistant('u-admin', 'ADMIN');
    h.prisma.workspaceNotifier = { findMany: async () => [] };
    const r = await ask(h, 'Connect Slack');
    expect(r.lane).toBe('connect_a_platform');
    expect(r.said).toBe('Slack is not connected.\n\nTo connect Slack, make an incoming webhook for the channel you want the notices in, then paste its address on the Integrations page. It arrives switched off, and you switch it on when you are ready.\n\nDo not type the address or the keys into this chat, because what is typed here is kept. Paste them on the page, and I will tell you where it stands.');
  });

  it('says when one is connected but the last notice did not arrive', async () => {
    const h = theAssistant('u-admin', 'ADMIN');
    h.prisma.workspaceNotifier = { findMany: async () => [{ kind: 'TEAMS', enabled: true, lastError: 'bad' }] };
    const r = await ask(h, 'how do I connect Teams?');
    expect(r.said).toContain('Teams is connected, but the last notice did not arrive. Its address may have changed, so connect it again.');
    expect(r.said).not.toContain('bad');
  });

  it('a member and a lead are told an admin does it, and nothing is read about the organisation’s connections', async () => {
    for (const role of ['MEMBER', 'LEAD']) {
      const h = theAssistant('u-x', role);
      const find = jest.fn(async () => []);
      h.prisma.workspaceNotifier = { findMany: find };
      const r = await ask(h, 'connect another platform');
      expect(r.said).toBe('Only an admin connects Groundwork to another platform. Ask an admin in your organisation to do it, and they can ask me to take them through it. Nothing has changed.');
      expect(find).not.toHaveBeenCalled();
    }
  });

  it('WhatsApp is pointed at the Connections page, with no keys asked for', async () => {
    const r = await ask(theAssistant('u-admin', 'ADMIN'), 'set up WhatsApp');
    expect(r.said).toContain('WhatsApp is connected on the Connections page');
  });
});

describe('the role map, asked about', () => {
  /* The role map's own tables, on the one prisma both Ask's road and the role map's service read. */
  const withMap = (membership: string, engine?: any, told: any[] = [], waiting: any[] = []) => {
    const h = theAssistant('u-admin', membership, engine);
    Object.assign(h.prisma, {
      organizationSuite: { findUnique: async () => ({ isOn: true }) },
      role: { findMany: async () => [{ key: 'sales-lead', name: 'Sales lead', description: 'The sales team' }, { key: 'stock', name: 'Stock planning', description: 'Booking freezers' }] },
      roleAssignment: { findMany: async () => [{ personExternalId: 'p-grace', roleName: 'Sales lead', endedAt: null }, { personExternalId: 'p-kevin', roleName: 'Sales lead', endedAt: null }] },
      roleInterviewAnswer: { findMany: async () => told },
      roleGapNote: { findMany: async () => [] },
    });
    h.prisma.person.findMany = async () => [
      { externalId: 'p-grace', displayName: 'Grace Achieng', givenName: 'Grace', familyName: 'Achieng', title: null },
      { externalId: 'p-kevin', displayName: 'Kevin Omondi', givenName: 'Kevin', familyName: 'Omondi', title: null },
    ];
    h.prisma.assistantProposal.findMany = async ({ where }: any = {}) => (where?.kind === 'role_interview' ? waiting : []);
    (h.service as any).roleMap = new RoleMapService(h.prisma);
    return h;
  };
  const GRACE_TOLD = {
    roleName: 'Sales lead', personExternalId: 'p-grace', source: 'interview', createdAt: new Date('2027-01-15T20:49:00Z'),
    owns: 'the sales target and the Juja schools', decides: 'which school we visit first', dependsOn: 'Omondi in finance, who releases the money', dependedOnBy: 'the four sales reps',
  };

  it('an admin is answered from the map: who holds each role and which jobs nobody holds, with no note on who may read it', async () => {
    const h = withMap('ADMIN', aModel());
    const r = await ask(h, 'who holds each role');
    expect(r.said).toContain('Here is what the record shows.');
    expect(given(h)).toContain('Sales lead is held by Grace Achieng and Kevin Omondi. The role map says it owns The sales team.');
    expect(given(h)).toContain('Stock planning is a job nobody holds right now.');
    expect(r.said).not.toContain('Only admins can read this');
    expect(given(h)).not.toContain('Only admins can read this');
  });

  it('Janet asking whether somebody answered the role interview is answered from what they said, in plain sentences, and who it still waits on', async () => {
    const h = withMap('ADMIN', aModel(), [GRACE_TOLD], [{ personExternalId: 'p-kevin', payload: { roleName: 'Sales lead' } }]);
    await ask(h, 'Has Grace Achieng answered the role questions yet, and what did she say she owns?');
    const read = given(h);
    expect(read).toContain('Grace Achieng answered the role interview on 15 January 2027, and said they own "the sales target and the Juja schools", they decide "which school we visit first" themselves, they depend on "Omondi in finance, who releases the money" and "the four sales reps" depend on them.');
    expect(read).toContain('The role interview was sent to Kevin Omondi and still waits for their answers.');
    expect(read).not.toContain('It owns I own');
  });

  it('asking to change it is answered that nothing was changed, here or on the page', async () => {
    const r = await ask(withMap('ADMIN'), 'build the role map');
    expect(r.said.startsWith('The role map cannot be changed here, by chat or on the page.')).toBe(true);
    expect(r.said).toContain('I have changed nothing.');
  });

  it('a lead and a member are refused in the page’s own words, and their answers from the record are never given the map', async () => {
    for (const m of ['LEAD', 'MEMBER']) {
      const r = await ask(withMap(m), 'Show me the role map');
      expect(r.said).toBe('Only an admin can open this board.');
      const h = withMap(m, aModel(), [GRACE_TOLD]);
      await ask(h, 'What did Grace say she owns in the role interview?');
      expect(given(h)).not.toContain('THE ROLE MAP');
      expect(given(h)).not.toContain('the sales target and the Juja schools');
    }
  });
});

describe('who is away, said when asking for something', () => {
  const asking = (role: string) => {
    const h = theAssistant('lead-1', role);
    (h.service as any).grounds = { theQuestionForAPerson: async () => ({ participantId: 'p-joseph', who: 'Joseph Kariuki', exactQuestion: 'How is Juja going?' }), list: async () => [] };
    const iso = (d: number) => new Date(Date.now() + d * 86_400_000).toISOString().slice(0, 10);
    (h.service as any).leave = { board: async () => ({ off: [{ name: 'Joseph Kariuki', startsOn: iso(3), endsOn: iso(6) }] }) };
    return { h, iso };
  };

  it('a lead asking Joseph something is told he is off, in dates, before it is kept', async () => {
    const { h } = asking('LEAD');
    const r = await ask(h, 'Ask Joseph about Juja');
    expect(r.said).toMatch(/Just so you know, Joseph is off from \d{1,2} \w+ to \d{1,2} \w+, from approved leave, so the answer may take longer\. Shall I keep it for then\?/);
  });

  it('a member is told nothing about anybody’s leave this way', async () => {
    const { h } = asking('MEMBER');
    const r = await ask(h, 'Ask Joseph about Juja');
    expect(r.said).not.toContain('off from');
  });
});

describe('what people are told they can do', () => {
  /* Read from the one guide now (Batch S, S5): one sentence and one example for each thing, the reader's own role first. The checks are the same:
     a lead reads setting one up, the team and a report; an admin reads leave, connecting a platform and the role map; a member reads none of those.
     The promise "I will ask for the people and how to reach them" is gone from the help, because the check-in setup now does it. */
  const facts = { isAGuest: false, takesPartInOne: false, hasOneToUse: false, runsOne: false, leaveIsOn: false, spendingIsOn: false, hoursAreOn: false, contextIsHere: true, waitingForYou: 0 };

  it('a lead who runs a check-in reads setting one up, how the team is doing and a report, and not the admin list', () => {
    const said = whatYouCanAskSaid({ ...facts, takesPartInOne: true, hasOneToUse: true, runsOne: true });
    expect(said).toContain('You can set up a check-in to hear from people regularly about their work. For example, say "Get updates from my team on deals, payments and visits."');
    expect(said).toContain('You can ask how your team is doing. For example, say "How is my team doing?"');
    expect(said).toContain('You can get a quarterly or an annual report.');
    expect(said).not.toContain('role map');
  });

  it('an admin reads leave, spending, time sheets, reviews, connecting a platform and the role map, and a report, but not how a team is doing', () => {
    const said = whatYouCanAskSaid({ ...facts, isAnAdmin: true });
    expect(said).toContain('You can set up how leave, spending, time sheets or reviews work. For example, say "Set up our leave process."');
    expect(said).toContain('You can connect Slack, Teams or WhatsApp.');
    expect(said).toContain('You can read the role map.');
    expect(said).toContain('You can get a quarterly or an annual report.');
    expect(said).not.toContain('how your team is doing');
  });

  it('a member reads none of what a lead or an admin does', () => {
    const said = whatYouCanAskSaid({ ...facts, takesPartInOne: true, hasOneToUse: true });
    expect(said).not.toContain('quarterly');
    expect(said).not.toContain('role map');
    expect(said).not.toContain('how your team is doing');
  });

  it('is answered when asked in the chat, for an admin', async () => {
    const h = theAssistant('u-admin', 'ADMIN');
    const r = await ask(h, 'What can you do?');
    expect(r.lane).toBe('what_can_you_do');
    expect(r.said).toContain('You can set up how leave, spending, time sheets or reviews work.');
  });

  it('the first-open list offers a lead and an admin what fits them, and a member none of it', () => {
    const base = { isAGuest: false, takesPartInOne: true, hasOneToUse: true, runsOne: false, leaveIsOn: false, spendingIsOn: false, contextIsHere: true };
    expect(askStartersFor({ ...base, runsOne: true })).toEqual(expect.arrayContaining(['How is my team doing?', 'Get a quarterly report.']));
    expect(askStartersFor({ ...base, runsOne: true })).not.toContain('Set up our leave process.');
    expect(askStartersFor({ ...base, isAnAdmin: true })).toEqual(expect.arrayContaining(['Get a quarterly report.', 'Set up our leave process.']));
    expect(askStartersFor(base)).not.toEqual(expect.arrayContaining(['Get a quarterly report.']));
    expect(askStartersFor({ ...base, isAGuest: true, isAnAdmin: true, runsOne: true })).toEqual(expect.not.arrayContaining(['Get a quarterly report.']));
  });

  /* CHANGED 1 December 2026 (Halden round 3, group 5): "How is my team doing?" and "Get a quarterly report." are placed by the one reading (a question
     for the record, a request for a report), not by a rule on the words; "Set up our leave process." still has its rule. None is the shrug. */
  it('every one of those offers is answered, never the shrug', async () => {
    expect(route('Set up our leave process.').lane).not.toBe('unplaced');
    const team = await ask(theAssistant('lead-1', 'MEMBER', aModel()), 'How is my team doing?');
    expect(team.lane).toBe('answer_from_documents');
    const h = theAssistant('lead-1', 'LEAD', aModel());
    h.service.reportsOnRequest = { start: jest.fn(async () => ({ said: 'I can write that report. What should it cover?' })), hear: jest.fn(async () => null), openRequestOf: jest.fn(async () => null) };
    expect((await ask(h, 'Get a quarterly report.')).said).toBe('I can write that report. What should it cover?');
  });
});

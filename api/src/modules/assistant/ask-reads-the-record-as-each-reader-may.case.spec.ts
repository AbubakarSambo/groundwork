/* CHANGED 31 DECEMBER 2026: asked twice, the model still judged; one plain sentence with a next step is said, in place of a fixed refusal for each case. */
import { NO_VIEW_OF_A_PERSON } from './a-question-is-answered-from-the-documents';
import { theRecordTheyMayRead, answerFromTheDocuments } from './a-question-is-answered-from-the-documents';

/**
 * Polish round 1, 26 October 2026: Ask reads the record, a lead their team's and anybody else only their own.
 * 1 November 2026: what each person said is read from their conversations' assessments, through the one reader (theFactsOnRecord),
 * so a record line lost to a failed write no longer empties Ask. The same walls hold, and two more are pinned: a lead-only item never
 * reaches the person it is about, and what judges a person reaches a lead only while the person-judgements switch is on.
 */
const NOW = new Date('2026-10-19T09:00:00+03:00');
const people = [
  { id: 'p-kevin', groundId: 'g', userId: 'u-kevin', email: 'kevin@x.test', nameGiven: null },
  { id: 'p-joseph', groundId: 'g', userId: 'u-joseph', email: 'joseph@x.test', nameGiven: null },
  { id: 'p-grace', groundId: 'g', userId: 'u-grace', email: 'grace@x.test', nameGiven: null },
];
const users = [{ id: 'u-kevin', firstName: 'Kevin', lastName: 'Omondi' }, { id: 'u-joseph', firstName: 'Joseph', lastName: 'Kariuki' }, { id: 'u-grace', firstName: 'Grace', lastName: 'Wambui' }];
const item = (words: string, extra: Record<string, unknown> = {}, whoMaySee = 'the people in this check-in') => ({ id: words.slice(0, 8), words, from: [1], whoMaySee, saidWordForWord: true, ...extra });
const anAssessment = (participantId: string, who: string, endedAt: string, parts: Record<string, unknown>) => ({
  kind: 'assessment', version: 1,
  about: { checkInId: `c-${participantId}`, groundId: 'g', participantId, who, isTheLead: false, sessionNumber: 1, endedAt },
  summary: '', setup: null, comparedWithLastTime: {}, ...parts,
});
const checkIns = [
  { participantId: 'p-kevin', completedAt: new Date('2026-10-12T11:00:00Z'), sessionReport: anAssessment('p-kevin', 'Kevin Omondi', '2026-10-12T11:00:00Z', {
    claims: [item('Kilele Hotel paid for 40 units.', { proof: 'proved', proofIs: 'the M-Pesa message' })],
    observations: [item('I think it went fine.', { observed: 'vague answer', what: 'He did not say which units.' }, 'the lead only')],
  }) },
  { participantId: 'p-joseph', completedAt: new Date('2026-10-13T11:00:00Z'), sessionReport: anAssessment('p-joseph', 'Joseph Kariuki', '2026-10-13T11:00:00Z', {
    claims: [item('Mama Pima is a done deal, 15 units.', { proof: 'said' })],
  }) },
  /* Grace's setup: her words are message 1, said in setup; her first check-in's are message 2. */
  { participantId: 'p-grace', completedAt: new Date('2026-10-05T08:00:00Z'), sessionReport: anAssessment('p-grace', 'Grace Wambui', '2026-10-05T08:00:00Z', {
    messages: [{ n: 1, turnId: null, where: 'setup', at: null }, { n: 2, turnId: 't2', where: 'check-in', at: null }],
    setup: {
      objective: [item('Sell 120 water filters to offices by 15 December.')], success: [], team: [], timing: [], risks: [],
      rules: [item('A sale counts only when it is paid.')],
      privateNotes: [item('Kevin oversells, check his proof.', {}, 'the lead only')],
    },
    workUpdates: [{ ...item('I met the Bidco buyer myself.'), from: [2] }],
  }) },
];
function aPrisma(judgementsOn = true): any {
  return {
    organization: { findUnique: jest.fn(async () => ({ personJudgementsOn: judgementsOn })) },
    ground: { findMany: jest.fn(async ({ where }: any) => [{ id: 'g', label: 'Sales team, Q4', initiatorId: 'u-grace', cadence: 'WEEKLY', cadenceDays: [1, 4], cadenceAnchorDay: 1, workingDays: [1, 2, 3, 4, 5] }].filter((g) => where.OR.some((o: any) => o.initiatorId === g.initiatorId || (o.participants && people.some((p) => p.userId === o.participants.some.userId))))) },
    groundParticipant: { findMany: jest.fn(async ({ where }: any) => people.filter((p) => !where.userId || p.userId === where.userId).map((p) => ({ ...p }))) },
    user: { findMany: jest.fn(async ({ where }: any) => users.filter((u) => where.id.in.includes(u.id))) },
    checkIn: { findMany: jest.fn(async ({ where }: any) => checkIns.filter((c) => !where.participantId?.in || where.participantId.in.includes(c.participantId))) },
    workItem: { findMany: jest.fn(async ({ where }: any) => [
      { id: 'w1', kind: 'deal', name: 'Kilele Hotel', stage: null, fields: { Units: '40' }, ownerParticipantId: 'p-kevin' },
      { id: 'w2', kind: 'deal', name: 'Mama Pima', stage: null, fields: { Units: '15' }, ownerParticipantId: 'p-joseph' },
    ].filter((i) => !where.ownerParticipantId || where.ownerParticipantId.in.includes(i.ownerParticipantId))) },
    itemEvidence: { findMany: jest.fn(async () => [{ workItemId: 'w1', readAs: 'A payment', countsAs: 'A payment' }]) },
  };
}

describe('Ask reads the record as each reader may', () => {
  it('Grace, who leads it, reads each person, what is proven and what is their word', async () => {
    const [doc] = await theRecordTheyMayRead(aPrisma(), { organizationId: 'o', userId: 'u-grace' }, NOW);
    expect(doc.fileName).toBe('the record of Sales team, Q4');
    expect(doc.content).toContain('PERSON: Kevin Omondi');
    expect(doc.content).toContain('Monday 12 October, Kevin Omondi said, claims, proven: Kilele Hotel paid for 40 units. (proof the M-Pesa message)');
    expect(doc.content).toContain('Tuesday 13 October, Joseph Kariuki said, claims, their word: Mama Pima is a done deal, 15 units.');
    /* Changed 25 December: each thing is read as its account since 24 December (one-source plan, step 4), with the plain sentences about it. */
    /* Changed 26 December (06e589c61, recording 14): being written down is nobody's claim, so it is said plainly and carries no word. */
    expect(doc.content).toContain('Kilele Hotel is on record, and the payment shows it.');
    expect(doc.content).toContain("Kilele Hotel's units is 40.");
    expect(doc.content).toContain('Mama Pima is on record.');
    expect(doc.content).toContain("Mama Pima's units is 15.");
  });
  it('Kevin reads only his own, never Joseph\'s, and his own lines say "you said"', async () => {
    const [doc] = await theRecordTheyMayRead(aPrisma(), { organizationId: 'o', userId: 'u-kevin' }, NOW);
    expect(doc.content).toContain('PERSON: Kevin Omondi (you)');
    expect(doc.content).toContain('Monday 12 October, you said, claims, proven: Kilele Hotel paid for 40 units.');
    expect(doc.content).not.toMatch(/Joseph|Mama Pima/);
  });
  /* Assessment test, 2 November: Ruth was told "you said you had spent most of last week building a dashboard", which Sarah said. */
  it('Grace never reads a member\'s words as her own: every line names who said it, and only her own say "you said"', async () => {
    const [doc] = await theRecordTheyMayRead(aPrisma(), { organizationId: 'o', userId: 'u-grace' }, NOW);
    const lines = doc.content.split('\n').filter((l) => l.startsWith('- ') && / said/.test(l));
    expect(lines.filter((l) => / you said/.test(l))).toEqual(lines.filter((l) => /I met the Bidco buyer|120 water filters|paid\.$|check his proof/.test(l)));
    expect(doc.content).not.toMatch(/you said[^\n]*(Kilele|Mama Pima)/);
  });
  it('Grace reads what she said in setup first, her private note included, and no member ever reads it', async () => {
    const [grace] = await theRecordTheyMayRead(aPrisma(), { organizationId: 'o', userId: 'u-grace' }, NOW);
    const setup = grace.content.slice(grace.content.indexOf('WHAT WAS SAID IN SETUP:'), grace.content.indexOf('PERSON:'));
    expect(setup).toContain('Monday 5 October, you said in setup, setup, objective, their word: Sell 120 water filters to offices by 15 December.');
    expect(setup).toContain('you said in setup, setup, rules, their word: A sale counts only when it is paid.');
    expect(setup).toContain('Kevin oversells, check his proof.');
    expect(setup).not.toContain('I met the Bidco buyer myself.');
    for (const member of ['u-kevin', 'u-joseph']) {
      const [doc] = await theRecordTheyMayRead(aPrisma(), { organizationId: 'o', userId: member }, NOW);
      expect(doc.content).not.toMatch(/SET ?UP|water filters|counts only when|oversells/i);
    }
  });
  /* Assessment test, 2 November: Ask said "the team checks in every Monday" of a check-in set to Monday and Thursday. */
  it('says how often people check in from the check-in itself, with its days', async () => {
    const [doc] = await theRecordTheyMayRead(aPrisma(), { organizationId: 'o', userId: 'u-kevin' }, NOW);
    expect(doc.content.split('\n')[0]).toBe('HOW OFTEN PEOPLE CHECK IN: twice a week, on Monday and Thursday.');
  });
  it('Kevin never reads what was noted about him for the lead', async () => {
    const [doc] = await theRecordTheyMayRead(aPrisma(), { organizationId: 'o', userId: 'u-kevin' }, NOW);
    expect(doc.content).toContain('Kilele Hotel paid for 40 units.');
    expect(doc.content).not.toContain('I think it went fine.');
  });
  it('Grace reads what judges a person only while the switch is on', async () => {
    const [on] = await theRecordTheyMayRead(aPrisma(true), { organizationId: 'o', userId: 'u-grace' }, NOW);
    expect(on.content).toContain('I think it went fine.');
    const [off] = await theRecordTheyMayRead(aPrisma(false), { organizationId: 'o', userId: 'u-grace' }, NOW);
    expect(off.content).not.toContain('I think it went fine.');
    /* What happened is still read: the switch holds back judgements, never the facts. */
    expect(off.content).toContain('Kilele Hotel paid for 40 units.');
  });
  it('Zainab, who looks after finance and is not in it, reads its work and never anybody\'s words, the lead\'s notes or a judgement; without the duty she reads none of it', async () => {
    const asZainab = async (finance: string, over: Record<string, unknown> = {}) => {
      const prisma = aPrisma();
      prisma.organizationSuite = { findUnique: jest.fn(async () => ({ answers: { finance } })) };
      prisma.organizationMembership = { findUnique: jest.fn(async () => ({ role: 'MEMBER', heldForASeat: false })) };
      const row = { id: 'g', organizationId: 'o', label: 'Sales team, Q4', initiatorId: 'u-grace', scenario: 'OKR_ALIGNMENT', mode: 'SHARED', status: 'ACTIVE', peersVisibleToEachOther: true, cadence: 'WEEKLY', cadenceDays: [1, 4], cadenceAnchorDay: 1, workingDays: [1, 2, 3, 4, 5], participants: people, ...over };
      /* The database's own answer to the where Ask asks: her duty's part of the list, and nothing else lets her in. */
      prisma.ground.findMany = jest.fn(async ({ where }: any) => (JSON.stringify(where).includes('"mode":"SHARED"') ? [row] : []));
      prisma.ground.findUnique = jest.fn(async () => row);
      return theRecordTheyMayRead(prisma, { organizationId: 'o', userId: 'u-zainab' }, NOW);
    };
    const [doc] = await asZainab('u-zainab');
    console.log(`WHAT ASK IS GIVEN FOR ZAINAB\n${doc.content}`);
    expect(doc.content).toContain('Kilele Hotel');
    expect(doc.content).toContain("Mama Pima's units is 15.");
    expect(doc.content).not.toMatch(/paid for 40 units|done deal|oversells|it went fine|did not say which units|I met the Bidco/);
    expect(await asZainab('u-somebody-else')).toEqual([]);
  });
  it('a question that judges a named person is not answered while the switch is off', async () => {
    const engine = { extract: jest.fn(async () => ({ found: true, answer: 'Kevin is your best performer this month.', judgesAPerson: true })) };
    const prisma = aPrisma(false);
    prisma.groundDocument = { findMany: jest.fn(async () => []) };
    const groundsFor = prisma.ground.findMany;
    prisma.ground.findMany = jest.fn(async (a: any) => (await groundsFor(a)).map((g: any) => ({ ...g, participants: [] })));
    const said = await answerFromTheDocuments({ prisma, engine }, { organizationId: 'o', userId: 'u-grace', question: "Who's my best performer this month?" });
    expect(said).toBe(NO_VIEW_OF_A_PERSON);
  });
});

/*
 * FACTS LOST ON THE WAY, AND WORDS NOBODY SAID (docs/fix-plan.md, group 3). Ask read only 45 days of the record, so what was said in
 * setup and older work were gone; and it could put quote marks round words nobody typed.
 */
describe('Ask reads the whole record, and quotes only words said word for word', () => {
  it('reads what was said months ago, which the 45-day window cut', async () => {
    const [doc] = await theRecordTheyMayRead(aPrisma(), { organizationId: 'o', userId: 'u-kevin' }, new Date('2027-03-01T09:00:00Z'));
    expect(doc.content).toContain('Kilele Hotel paid for 40 units.');
  });

  it('an answer that quotes words nobody said loses the marks; words said word for word keep them', async () => {
    const prisma = aPrisma();
    prisma.groundDocument = { findMany: jest.fn(async () => []) };
    const groundsFor = prisma.ground.findMany;
    prisma.ground.findMany = jest.fn(async (a: any) => (await groundsFor(a)).map((g: any) => ({ ...g, participants: [] })));
    const said = (answer: string) => answerFromTheDocuments({ prisma, engine: { extract: jest.fn(async () => ({ found: true, answer, judgesAPerson: false })) } }, { organizationId: 'o', userId: 'u-kevin', question: 'What did I say about Kilele?' });
    expect(await said('You said “Kilele Hotel paid for 40 units.”')).toBe('You said “Kilele Hotel paid for 40 units.”');
    expect(await said('You said “Kilele paid in full and asked for more”, which is what you told me.')).not.toMatch(/[“”"]/);
  });
});

/*
 * A PERSON'S LATER WORD REPLACES THEIR EARLIER ONE (fix plan 14, T5; retest 14, D-02-R14-06). Ask quoted Joy's "The signed timesheets I handed
 * finance on Friday" after she had said "I gave the sheets to finance on Thursday the 14th". The line her correction replaced is stamped
 * replaced by the record's writer, and the one reader of the facts reads the stamp: nobody reads the replaced words as now, and the
 * correction is read with what it now says whole.
 */
describe('Ask reads each person\'s current word', () => {
  const FIRST = 'Mama Pima is a done deal, 15 units.';
  const LATER = 'Sorry, small mistake from me, Mama Pima is 12 units, not 15.';
  const withTheCorrection = () => {
    const prisma = aPrisma();
    const joseph = anAssessment('p-joseph', 'Joseph Kariuki', '2026-10-13T11:00:00Z', {
      claims: [item(FIRST, { proof: 'said' })],
      corrections: [item(LATER, { shouldSay: 'Mama Pima is a done deal for 12 units.', correctsWords: FIRST })],
    });
    const rows = checkIns.map((c) => ({ ...c, id: `c-${c.participantId}`, sessionReport: c.participantId === 'p-joseph' ? joseph : c.sessionReport }));
    prisma.checkIn.findMany = jest.fn(async ({ where }: any) => rows.filter((c) => !where.participantId?.in || where.participantId.in.includes(c.participantId)));
    /* Changed 27 December (the merge with the full handoff): the facts read every stamp of a check-in's lines by its id (the-facts-on-record.ts,
       fix round 31 B), not by a question about replaced lines alone, so the stand-in answers both ways it is asked. */
    const replaced = [{ checkInId: 'c-p-joseph', text: FIRST, confirmedAt: null, anchoredDocumentId: null, replacedAt: new Date('2026-10-13T11:00:00Z') }];
    prisma.recordEntry = { findMany: jest.fn(async ({ where }: any) => (where?.OR?.some((o: any) => o.replacedAt) || where?.checkInId?.in?.includes('c-p-joseph') ? replaced : [])) };
    return prisma;
  };
  it('Grace reads Joseph\'s correction with what it now says, and never his replaced words as now', async () => {
    const [doc] = await theRecordTheyMayRead(withTheCorrection(), { organizationId: 'o', userId: 'u-grace' }, NOW);
    console.log(`WHAT ASK IS GIVEN FOR GRACE\n${doc.content.split('\n').filter((l) => /Joseph/.test(l)).join('\n')}`);
    expect(doc.content).toContain(`Tuesday 13 October, Joseph Kariuki said, corrections, their word: ${LATER} (Mama Pima is a done deal for 12 units.)`);
    expect(doc.content).not.toContain(FIRST);
  });
  it('Joseph reads his own current word the same way', async () => {
    const [doc] = await theRecordTheyMayRead(withTheCorrection(), { organizationId: 'o', userId: 'u-joseph' }, NOW);
    expect(doc.content).toContain(`you said, corrections, their word: ${LATER}`);
    expect(doc.content).not.toContain(FIRST);
  });
});

/*
 * WHAT SOMEBODY TOOK BACK IS READ AS TAKEN BACK (retest 21, D-12-R20-01). Mercy withdrew her bank letters and minutes through Ask, her
 * lines were marked disputed by her own correction, and Lilian's Ask said "Nobody has taken back their statements". Here Joseph takes back
 * "Mama Pima is a done deal, 15 units.": the lead reads that he took it back, with the day, and never reads it as his word now; Kevin,
 * who may not read Joseph's lines, reads neither.
 */
describe('a line its own person took back', () => {
  const withJosephsTakenBack = () => {
    const prisma = aPrisma();
    const rows = checkIns.map((c) => ({ ...c, id: `c-${c.participantId}` }));
    prisma.checkIn.findMany = jest.fn(async ({ where }: any) => rows.filter((c) => !where.participantId?.in || where.participantId.in.includes(c.participantId)));
    prisma.recordEntry = { findMany: jest.fn(async ({ where }: any) => {
      const lines = [{ checkInId: 'c-p-joseph', participantId: 'p-joseph', text: 'Mama Pima is a done deal, 15 units.', confirmedAt: null, anchoredDocumentId: null, replacedAt: null, disputedAt: new Date('2026-10-16T10:00:00Z'), aboutParticipantId: null, standing: null, type: null }];
      /* As the database reads them: a read of the lines that stand (disputedAt null) is not given a line taken back. */
      return (where?.participant?.groundId || where?.checkInId ? lines : []).filter((l) => where?.disputedAt !== null || !l.disputedAt);
    }) };
    return prisma;
  };
  it('Grace, who leads it, reads that Joseph took it back on Friday 16 October, and not as his word now', async () => {
    const [doc] = await theRecordTheyMayRead(withJosephsTakenBack(), { organizationId: 'o', userId: 'u-grace' }, NOW);
    expect(doc.content).toContain('WHAT PEOPLE HAVE TAKEN BACK OF THEIR OWN WORDS.');
    expect(doc.content).toContain('- Friday 16 October, Joseph Kariuki took back "Mama Pima is a done deal, 15 units."');
    expect(doc.content).not.toContain('Joseph Kariuki said, claims, their word: Mama Pima is a done deal, 15 units.');
    expect(doc.standing).toContain('Joseph Kariuki took back');
  });
  it('Kevin reads none of it', async () => {
    const [doc] = await theRecordTheyMayRead(withJosephsTakenBack(), { organizationId: 'o', userId: 'u-kevin' }, NOW);
    expect(doc.content).not.toMatch(/Joseph|Mama Pima|TAKEN BACK/);
  });
});

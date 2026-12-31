import { readFileSync } from 'fs';
import { join } from 'path';
import { GROUND, LUCY, MARY, ORG, SAM, aShelfFakePrisma, aWriterFor } from './a-shelf-for-specs';
import { ABOUT_AS_LONG_AS_IT_GETS, pickFromTheFiles, theirSavedLines, whatCameBack, whatKeepsComingBack, whatMattersForThemNow, type WhatThereIs } from './what-matters-for-them-now';

/*
 * WHAT A PERSON'S OWN CHECK-IN IS GIVEN FROM WHAT IS SAVED ABOUT THEM (31 December 2026). What is only for the lead must not be in the prompt
 * at all: the lead's private notes, how the lead's file says they work, the role as judged, what the lead or anybody else said of them, and a
 * colleague's name.
 */
const NOW = new Date('2026-12-31T10:00:00Z');
const nothing: WhatThereIs = { questions: [], coaching: '', roleToConfirm: '', howTheyTalk: '', earlierStep: null, helpsInTheirRole: null };

async function written() {
  const prisma = aShelfFakePrisma();
  await aWriterFor(prisma).rebuildOrganisation(ORG, NOW);
  return prisma;
}
const who = (participantId: string, roleKind: string | null = null) => ({ organizationId: ORG, groundId: GROUND, participantId, roleKind });

describe('what reaches the person\'s own check-in', () => {
  it('Mary: what came of her last step, and nothing of what is only for the lead or what was said about her', async () => {
    const lines = await theirSavedLines(await written(), who(MARY.participantId));
    expect(lines.earlierStep).toBe('An earlier step was "Name the next step". What came of it is that it was done.');
    const { block } = whatMattersForThemNow({ ...nothing, ...lines, questions: ['Did the Kilele proof go on Monday?'] });
    expect(block).toContain('Did the Kilele proof go on Monday?');
    expect(block).not.toMatch(/paperwork|big accounts|account manager|moved the date|incident|recommended|closes fewer|Lucy|hospital|shouts/i);
  });

  it('Lucy leads the check-in, and in her own check-in still gets nothing of the lead-only lines in a file', async () => {
    const prisma = await written();
    const marys = await prisma.memoryFile.findFirst({ where: { organizationId: ORG, path: `person/${MARY.participantId}.md` } });
    expect(pickFromTheFiles(marys, null, { groundId: GROUND, participantId: LUCY.participantId, roleKind: null })).toEqual({ earlierStep: null, helpsInTheirRole: null });
    expect(await theirSavedLines(prisma, who(LUCY.participantId))).toEqual({ earlierStep: null, helpsInTheirRole: null });
  });

  it('Sam, a colleague, never gets a line from Mary\'s file', async () => {
    expect(JSON.stringify(await theirSavedLines(await written(), who(SAM.participantId)))).not.toMatch(/Mary|next step/);
  });

  it('a lead-only section stays out even where it holds the line that would fit best, and a step not yet said is left to the coach', () => {
    const st = (text: string, over = {}) => ({ text, cites: ['a:1'], asOf: '2026-12-31', ...over });
    const own: any = { kind: 'person', header: { subject: { kind: 'person' }, scope: { groundId: GROUND, participantId: 'p' } }, sections: [
      { key: 'coaching', title: 'x', readers: ['lead'], statements: [st('A lead-only coaching line.', { sure: 'they said it' })] },
      { key: 'what-the-lead-said', title: 'x', readers: ['person', 'lead'], statements: [st('The lead said it.', { sure: 'they said it' })] },
    ] };
    expect(pickFromTheFiles(own, null, { groundId: GROUND, participantId: 'p', roleKind: null }).earlierStep).toBeNull();
    own.sections[0].readers = ['person', 'lead'];
    own.sections[0].statements = [st('The next step for them is this.')];
    expect(pickFromTheFiles(own, null, { groundId: GROUND, participantId: 'p', roleKind: null }).earlierStep).toBeNull();
  });

  it('what helps in their kind of work, for that kind only, and never the leaders\' line of what was seen', () => {
    const org: any = { kind: 'org', header: { subject: { kind: 'org' }, scope: {} }, sections: [
      { key: 'role-tendencies', title: 'x', readers: ['leaders'], statements: [{ text: 'More than one person has let a day pass.', cites: ['r:ground:g'], asOf: '2026-12-31', roleKind: 'OPS' }] },
      { key: 'what-helps-in-each-role', title: 'x', readers: ['everyone'], statements: [{ text: 'In operations work here, it helps to say early when a date will move.', cites: ['r:ground:g'], asOf: '2026-12-31', roleKind: 'OPS' }] },
    ] };
    const pick = (roleKind: string | null) => pickFromTheFiles(null, org, { groundId: GROUND, participantId: 'p', roleKind }).helpsInTheirRole;
    expect(pick('OPS')).toBe('In operations work here, it helps to say early when a date will move.');
    expect(pick('SALES')).toBeNull();
    expect(pick(null)).toBeNull();
  });
});

describe('the block', () => {
  it('is empty when there is nothing, and says which kinds it carried', () => {
    expect(whatMattersForThemNow(nothing)).toEqual({ block: '', carried: [], leftOut: 0 });
    expect(whatMattersForThemNow({ ...nothing, questions: ['A?'], coaching: '# One thing to try', howTheyTalk: 'HOW TO TALK' }).carried).toEqual(['work', 'coaching', 'how they talk']);
  });

  it('stays a few lines: past the first four, the questions that do not fit are left out and counted, and the step is never the thing dropped', () => {
    const m = whatMattersForThemNow({ ...nothing, coaching: 'STEP '.repeat(60), questions: Array.from({ length: 8 }, (_, k) => `Question ${k} ${'about the work '.repeat(12)}?`) });
    expect(m.block.length).toBeLessThanOrEqual(ABOUT_AS_LONG_AS_IT_GETS + 10);
    expect(m.leftOut).toBeGreaterThan(0);
    expect(m.block).toContain('Question 3');
    expect(m.carried).toEqual(['work', 'coaching']);
  });

  it('is the one place each of these reaches the prompt, in the ordinary prompt and in the short one', () => {
    const src = readFileSync(join(__dirname, '..', 'conversation', 'conversation.service.ts'), 'utf8');
    const ordinary = src.slice(src.indexOf('return [systemPrompt, theirLanguage, VOCABULARY_RULE'), src.indexOf('theRulesKeptTheRestWithoutStandInLabels(all, theRules'));
    const short = src.slice(src.indexOf('return [THE_LEAN_CORE'), src.indexOf('theRulesKeptTheRestWithoutStandInLabels(all, theLeanRules'));
    for (const prompt of [ordinary, short]) {
      expect(prompt.match(/\bwhatMattersNow\b/g)).toHaveLength(1);
      expect(prompt).not.toMatch(/coachingBlock|roleConfirmationBlock|patternProbeBlock|styleBlock|howTheyTalk/);
    }
  });
});

describe('what keeps coming back after a step was tried', () => {
  const at = (n: number, on: string, words: string, over = {}) => ({ checkInId: `c${n}`, sessionNumber: n, on, item: 'requests', words: [words], saidWordForWord: true, ...over });
  const record = (over: any = {}) => ({ participantId: 'p-grace', marks: {}, record: { role: null, focus: null, toAskNextTime: [], patterns: [{
    key: 'overload', kind: 'too much on', state: 'holds', participantId: 'p-grace', who: 'Grace', saying: 'In four check-ins, Grace described having too much on.',
    instances: [
      at(1, '2026-12-14', 'I spent most of the week answering data requests.'), at(2, '2026-12-21', 'There were three urgent requests.'),
      at(4, '2027-01-04', 'Most of my week went to requests again.', { saidOtherwise: { who: 'Harriet', on: '2027-01-05', words: 'She only had one request.', saidWordForWord: true } }),
      at(5, '2027-01-13', 'Both programme managers keep pulling me onto their own things.'),
    ], ...over }] } }) as any;
  const step = { step: 'What is on your plate this week, and what could wait or go to somebody else?', pattern: 'overload', givenAtSession: 2, raisedAtSession: 5, outcome: 'done' as const, said: 'I kept Wednesday clear.' };

  it('Grace: her own words and days, what was tried and what came of it, and the next step for her', () => {
    const { block, carried } = whatMattersForThemNow({ ...nothing, earlierStep: 'An earlier step was "x".', comesBack: whatCameBack(record(), [step]) });
    expect(carried).toEqual(['what comes back']);
    expect(block).toContain('This came up in 4 of their check-ins.');
    expect(block).toMatch(/On 13 January, the words were .Both programme managers keep pulling me onto their own things/);
    expect(block).toContain('I kept Wednesday clear.');
    expect(block).toContain('The next step for them is "Say when you have too much on, and agree with your lead what can wait."');
  });

  it('nothing written for the lead and nothing anybody else said is in it', () => {
    const said = JSON.stringify(whatCameBack(record(), [step]));
    expect(said).not.toMatch(/Harriet|only had one request|described having too much on|Talk with|overload/);
  });

  it('nothing comes back before a step was tried, before it is seen again, where the lead marked it wrong, or from somebody else\'s record', () => {
    expect(whatCameBack(record(), [])).toBeNull();
    expect(whatCameBack(record(), [{ ...step, outcome: null }])).toBeNull();
    expect(whatCameBack(record(), [{ ...step, givenAtSession: 5 }])).toBeNull();
    expect(whatCameBack({ ...record(), marks: { 'across:p-grace:overload': { mark: 'WRONG' } } }, [step])).toBeNull();
    expect(whatCameBack(record({ participantId: 'p-ivan' }), [step])).toBeNull();
  });

  it('beside a step still outstanding no second one is given, and once both steps for them were tried the rest is the lead\'s', () => {
    const c = whatCameBack(record(), [step]);
    expect(whatMattersForThemNow({ ...nothing, coaching: '# Last session\'s step', comesBack: c }).block).not.toContain('The next step for them');
    expect(whatCameBack(record(), [step, { ...step, step: 'Say when you have too much on, and agree with your lead what can wait.' }])!.next).toBeNull();
  });

  it('is read from their own newest check-in before this one', async () => {
    const findMany = jest.fn(async (_q: any) => []);
    expect(await whatKeepsComingBack({ checkIn: { findMany } }, { participantId: 'p-grace', sessionNumber: 7 })).toBeNull();
    expect(findMany.mock.calls[0][0].where).toMatchObject({ participantId: { in: ['p-grace'] }, sessionNumber: { lte: 6 } });
  });
});

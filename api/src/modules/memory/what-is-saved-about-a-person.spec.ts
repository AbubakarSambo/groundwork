import { GROUND, LUCY, MARY, ORG, SAM, ADMIN, aShelfFakePrisma, aWriterFor, anAssessment, item } from './a-shelf-for-specs';
import { theReaderOf } from './who-reads-memory';
import { Librarian } from './the-librarian';
import { buildPersonFile } from './build-the-files';
import { whatKeepsHappeningAcross } from './what-keeps-happening';
import { theRecordAcrossTime } from '../patterns/patterns-across-the-assessments';
import { theInterventionsAfter, theSmallStepForThePerson } from '../patterns/the-next-step-for-each-pattern';

/*
 * WHAT IS SAVED ABOUT A PERSON, AND HOW IT IS CLASSIFIED (Hafsah, 31 December 2026): a thing seen is an incident until it has come up at three
 * separate times, and only then a pattern; each carries its days, what points the other way and the recommended response; what a kind of role
 * tends to do is only ever said from more than one person, and names nobody.
 */
const NOW = new Date('2026-12-31T10:00:00Z');
const seen = (n: number, over: Record<string, unknown> = {}) => ({ checkInId: `ci-${n}`, sessionNumber: n, on: `2026-12-${String(7 * n).padStart(2, '0')}`, item: `send report ${n}`, words: [`I will send report ${n}`], saidWordForWord: true, ...over });
const slipping = (times: number, over: Record<string, unknown> = {}) => ({ key: 'slipping-promises', participantId: 'p', kind: 'needs work', saying: `Tunde has let ${times} promised days pass without the work done.`, state: times > 1 ? 'holds' : 'forming', instances: Array.from({ length: times }, (_, k) => seen(k + 1)), ...over }) as any;

function hisFile(patterns: any[], over: Record<string, unknown> = {}, name = 'Tunde', id = 'p') {
  const from = { checkInId: 'ci-3', groundId: 'g', participantId: id, sessionNumber: 3, on: '2026-12-21', assessment: anAssessment({ checkInId: 'ci-3', participantId: id, who: name }) };
  return buildPersonFile({
    person: { participantId: id, groundId: 'g', userId: `u-${id}`, name, leftAt: null }, theirs: [from], saidAboutThem: [],
    record: { patterns, role: null, focus: null, toAskNextTime: [] }, recordFrom: from, coaching: { currentStep: null, history: [] }, leadNotes: [], now: NOW, ...over,
  } as any);
}
const linesOf = (f: any, key: string) => f.sections.find((s: any) => s.key === key).statements;

describe('a thing seen is an incident until it has come up three separate times', () => {
  it('once and twice are incidents with their days, and three times is a pattern', () => {
    for (const times of [1, 2]) {
      const [line] = linesOf(hisFile([slipping(times)]), 'how-they-work');
      expect(line.behaviour).toEqual({ key: 'slipping-promises', is: 'incident' });
      expect(line.text).toContain('It is an incident, not a pattern.');
      expect(line.sure).toBe('it was noticed once or twice');
    }
    const [line] = linesOf(hisFile([slipping(3)]), 'how-they-work');
    expect(line.behaviour.is).toBe('pattern');
    expect(line.sure).toBe('it keeps happening');
    expect(line.text).toContain('It was seen on 7 December, 14 December and 21 December.');
  });

  it('three days of one week of a daily check-in are one time, by the one rule for a period', () => {
    const inOneWeek = [1, 2, 3].map((n) => seen(n, { on: `2026-12-0${6 + n}` }));
    expect(linesOf(hisFile([slipping(3, { instances: inOneWeek })], { schedule: { cadence: 'DAILY' } }), 'how-they-work')[0].behaviour.is).toBe('incident');
  });

  it('says what points the other way, the recommended response, and what came of it', () => {
    const p = slipping(3, { otherWay: 'Tunde also kept two promises on time.' });
    const before = linesOf(hisFile([p]), 'how-they-work')[0].text;
    expect(before).toContain('Tunde also kept two promises on time.');
    expect(before).toContain('The recommended response is to put this to Tunde, "Which of the things you said you would do since last time is still open, and what day will you finish it?" It has not been put to Tunde yet.');
    const after = linesOf(hisFile([p], { coaching: { currentStep: null, history: [{ step: 'Say what is open.', pattern: 'slipping-promises', givenAtSession: 2, raisedAtSession: 3, outcome: 'done' }] } }), 'how-they-work')[0].text;
    expect(after).toContain('Before that, "Say what is open." was put to Tunde in check-in 3, and it was done.');
  });

  it('is never said again once the lead has marked it wrong', () => {
    expect(linesOf(hisFile([slipping(3)], { markedWrong: new Set(['slipping-promises']) }), 'how-they-work')).toEqual([]);
  });
});

describe('the coaching in the file', () => {
  it('says a step chosen but not yet said has not been put to them', () => {
    const f = hisFile([], { coaching: { currentStep: 'Call the depot first.', history: [{ step: 'Call the depot first.', givenAtSession: 3, outcome: null }] } });
    expect(linesOf(f, 'coaching')[0].text).toBe('The next step for Tunde is "Call the depot first." It has not been put to them yet.');
  });

  it('is written after the coach has read the check-in, never beside the assessment', () => {
    const read = (...p: string[]) => require('fs').readFileSync(require('path').join(__dirname, '..', ...p), 'utf8');
    expect(read('memory', 'the-memory-writer.ts')).toMatch(/@OnEvent\(GroundworkEvents\.COACH_HAS_READ\)\s*async onAssessmentReady/);
    expect(read('conversation', 'conversation.service.ts')).toMatch(/await this\.observeForCoaching\([\s\S]{0,300}emit\(GroundworkEvents\.COACH_HAS_READ, e\)/);
  });
});

describe('what a person is told prompted their step', () => {
  it('is their own items and days, with nothing anybody else said and nothing the lead said', () => {
    const p = slipping(2, { key: 'claims-rarely-proved', saying: 'Tunde has said two things that nothing backs, as you described it in setup.', instances: [seen(1, { saidOtherwise: { who: 'Amina', on: '2026-12-08', words: 'It never arrived.', saidWordForWord: true } }), seen(2)] });
    const steps = theInterventionsAfter([], [p], { checkInId: 'ci-2', sessionNumber: 2 });
    expect(steps[0].because).toContain('Amina');
    const { reason } = theSmallStepForThePerson(steps, 'ci-2')!;
    expect(reason).toContain('On 7 December');
    expect(reason).not.toMatch(/Amina|never arrived|in setup|nothing backs/);
  });
});

describe('what the record holds for the next check-in and the other way', () => {
  const of = (n: number, over: any) => ({ checkInId: `ci-${n}`, sessionNumber: n, on: `2026-12-${7 * n}`, assessment: anAssessment({ checkInId: `ci-${n}`, participantId: 'p', who: 'Tunde', ...over }) });

  it('asks about what is due before proof of what was said, with the newest claim first', () => {
    const claims = (words: string) => [item({ words, claim: words, needsProof: true, proof: 'said' })];
    const asks = theRecordAcrossTime('p', [of(1, { claims: claims('The first load arrived.') }), of(2, { claims: claims('The second load arrived.'), promises: [item({ byThePerson: true, kind: 'promise', clear: 'deliver the last 70 tonnes on Thursday' })] })] as any).toAskNextTime;
    expect(asks[0]).toBe('Last time you said you would deliver the last 70 tonnes on Thursday. Did it happen?');
    expect(asks[1]).toContain('The second load arrived.');
    expect(asks[2]).toContain('The first load arrived.');
  });

  it('says the promises kept beside the ones that slipped', () => {
    const due = (id: string, outcome: string) => item({ previousItem: `c:${id}`, outcome, promise: id });
    const past = (n: number, promisesDue: any[]) => of(n, { comparedWithLastTime: { previousCheckInId: null, promisesDue } });
    const { patterns } = theRecordAcrossTime('p', [past(1, [due('a', 'not kept')]), past(2, [due('b', 'not kept'), due('c', 'kept')])] as any);
    expect(patterns.find((p) => p.key === 'slipping-promises')!.otherWay).toBe('Tunde also kept one promise on time.');
  });
});

describe('what keeps happening across people', () => {
  const inOps = (id: string, name: string, patterns: any[]) => hisFile(patterns, { roleKind: { fn: 'OPS', confirmed: true } }, name, id) as any;
  const across = (files: any[], where: any = 'the organisation') => whatKeepsHappeningAcross(files, (id) => `u-${id}`, where);

  it('is never said from one person, however often they did it, nor from one person in two check-ins', () => {
    const one = across([inOps('a', 'Tunde', [slipping(5)]), inOps('b', 'Amina', []), inOps('c', 'Kito', [])]);
    expect(one).toEqual({ keepsHappening: [], roleTendencies: [], whatHelps: [] });
    const twice = whatKeepsHappeningAcross([inOps('a', 'Tunde', [slipping(3)]), inOps('b', 'Tunde', [slipping(3)]), inOps('c', 'Kito', [])], (id) => (id === 'c' ? 'u-c' : 'u-same'), 'the organisation');
    expect(twice.roleTendencies).toEqual([]);
  });

  it('across the organisation it names nobody and points at no person\'s own check-in; what helps says only what helps', () => {
    const a = across([inOps('a', 'Tunde', [slipping(3)]), inOps('b', 'Amina', [slipping(1)]), inOps('c', 'Kito', [])]);
    expect(a.roleTendencies[0].text).toBe('In operations and people work here, more than one person has let a promised day pass without the work done.');
    expect(a.whatHelps[0].text).toBe('In operations and people work here, it helps to promise only what can be finished, and say early when a date will move.');
    expect(JSON.stringify(a)).not.toMatch(/Tunde|Amina|Kito|a:ci/);
  });

  it('with only two people in a kind of work, nothing is said of it across teams, because that would be naming them', () => {
    expect(across([inOps('a', 'Tunde', [slipping(3)]), inOps('b', 'Amina', [slipping(3)])]).roleTendencies).toEqual([]);
  });

  it("a team's own lead is told who, and a role tendency still names nobody", () => {
    const t = across([inOps('a', 'Tunde', [slipping(3)]), inOps('b', 'Amina', [slipping(1)])], 'a team');
    expect(t.keepsHappening[0].text).toContain('This is about Tunde and Amina.');
    expect(t.roleTendencies[0].text).not.toMatch(/Tunde|Amina/);
  });
});

describe('each reader, on files the writer really wrote', () => {
  it('Mary never reads how she works or her role as judged; how she likes to talk is read by Mary alone', async () => {
    const prisma = aShelfFakePrisma();
    prisma.personStyleProfile = { findMany: async () => [{ id: 's1', userId: MARY.userId, answersBriefly: true, needsPlainLanguage: false, asksWhoReadsThis: false }] };
    await aWriterFor(prisma).rebuildOrganisation(ORG, NOW);
    const reads = async (userId: string, path: string) => (await new Librarian(prisma).open(await theReaderOf(prisma, userId, ORG), [path]))[0]?.markdown ?? '';
    const path = `person/${MARY.participantId}.md`;
    expect(await reads(MARY.userId, path)).toContain('Mary answers in a line or two.');
    expect(await reads(MARY.userId, path)).not.toMatch(/incident|recommended response|account manager|weak on paperwork/);
    expect(await reads(LUCY.userId, path)).toContain('It is an incident, not a pattern.');
    expect(await reads(LUCY.userId, path)).not.toContain('answers in a line or two');
    for (const other of [SAM.userId, ADMIN.userId]) expect(await reads(other, path)).toBe('');
    expect(await reads(SAM.userId, `team/${GROUND}.md`)).not.toMatch(/keeps happening|tends to do/);
  });
});

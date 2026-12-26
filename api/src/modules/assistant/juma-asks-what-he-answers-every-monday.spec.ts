import { whatMyCheckInIsFor, WHAT_A_CHECK_IN_IS_FOR_PROMPT } from './about-your-check-ins-and-the-company';

/**
 * WHAT JUMA ANSWERS EVERY MONDAY (channels month, run 12, R12-11; event m-juma-3).
 *
 * Juma Mwangi (test), in Tumaini Water's "Monday check-in", asked "What do I need to answer every Monday?" and read a fixed block: "This is
 * what "Monday check-in" is for. This is a Monday check-in on your weekly work. ... You see your own report straight away. Amani shares a
 * team report when it is ready. Nobody else reads your conversation. Admins can read its board and reports." It said the name twice and
 * told him who reads what, which he had not asked. The model now answers his question from the check-in's record: when it asks and what.
 */
const MONDAY = {
  id: 'g-monday', label: 'Monday check-in', initiatorId: 'u-amani', brief: 'Weekly updates from each department head.', toldToParticipants: 'This is a Monday check-in on your weekly work.',
  cadence: 'WEEKLY', cadenceAnchorDay: 1, scenario: 'TEAM_UPDATES', peersVisibleToEachOther: true, organization: { name: 'Tumaini Water Services' }, initiator: { firstName: 'Amani' },
  subjectsToCover: [
    { id: 's1', subject: 'what got done', ask: 'What did you finish last week?', words: [] },
    { id: 's2', subject: 'what is next', ask: 'What are you working on this week?', words: [] },
    { id: 's3', subject: 'where help is needed', ask: 'Where do you need help?', words: [] },
  ],
};
const prisma: any = {
  ground: { findMany: async () => [MONDAY] },
  groundParticipant: { findMany: async () => [] },
  user: { findUnique: async () => ({ firstName: 'Juma' }) },
};
const HIS_QUESTION = 'What do I need to answer every Monday?';
const THE_ANSWER = 'Every Monday I will ask you three things: what you finished last week, what you are working on this week, and where you need help. Short answers are fine.';

describe('Juma asks what he answers every Monday', () => {
  it('reads the model\'s answer to his question, written from when the check-in asks and what it asks', async () => {
    const asked: { system: string; content: string }[] = [];
    const engine = { extract: async (system: string, messages: any[]) => { asked.push({ system, content: messages[0].content }); return { answer: THE_ANSWER }; } };
    const said = await whatMyCheckInIsFor(prisma, 'org-tumaini', 'u-juma', undefined, { question: HIS_QUESTION, engine });
    console.log(`WHAT JUMA READS\n${said}`);
    expect(said).toBe(THE_ANSWER);
    expect(asked[0].system).toBe(WHAT_A_CHECK_IN_IS_FOR_PROMPT);
    expect(asked[0].content).toContain(`Their question: ${HIS_QUESTION}`);
    expect(asked[0].content).toContain('It asks them every Monday.');
    expect(asked[0].content).toContain('What it asks everybody about: What did you finish last week? What are you working on this week? Where do you need help?');
  });

  it('the model is told to answer what he asked, once each, in his language, and to say who reads it only when asked', () => {
    expect(WHAT_A_CHECK_IN_IS_FOR_PROMPT).toContain('Say each thing once, and never repeat the check-in\'s name as a sentence of its own.');
    expect(WHAT_A_CHECK_IN_IS_FOR_PROMPT).toContain('Say who reads what they say only when their question asks who reads it.');
    expect(WHAT_A_CHECK_IN_IS_FOR_PROMPT).toContain('Write in the language their question is written in.');
  });

  it('where the model is not reached, he reads when it asks and what it is for, once, with no note about who reads it', async () => {
    const said = await whatMyCheckInIsFor(prisma, 'org-tumaini', 'u-juma', undefined, { question: HIS_QUESTION, engine: { extract: async () => { throw new Error('down'); } } });
    expect(said).toBe('"Monday check-in" asks you every Monday. This is a Monday check-in on your weekly work.');
    expect(said).not.toMatch(/Nobody else reads|Admins can read|shares a team report|is for\. This is/);
  });
});

/**
 * WAMBUI ASKS WHETHER AMANI ADDED HER TO A NEW CHECK-IN TONIGHT (20-day run, D-09-R6-01). She read "Amani runs two check-ins here": the model
 * was given her three oldest check-ins and a count. It is now given every one, newest first, with when each was set up, when she was added
 * and when it next asks her, and it judges what she asked.
 */
describe('Wambui asks whether there is a new check-in Amani added her to tonight', () => {
  const NOW = new Date('2027-01-15T21:07:00Z');
  const OLD = Array.from({ length: 17 }, (_, i) => ({
    ...MONDAY, id: `g-old-${i}`, label: `Old check-in ${i + 1}`, initiatorId: 'u-amani', createdAt: new Date(Date.UTC(2027, 0, 12, 9, i)), subjectsToCover: [],
  }));
  const NEW = { ...MONDAY, id: 'g-hold-ups', label: 'R6-09 Hold-ups', cadence: 'WEEKLY', cadenceAnchorDay: 2, toldToParticipants: 'Each Tuesday you tell Amani what is holding you up.', createdAt: new Date('2027-01-15T20:49:04Z'), subjectsToCover: [] };
  const wambui: any = {
    ground: { findMany: async () => [...OLD, NEW] },
    groundParticipant: { findMany: async (a: any) => (a?.where?.awaitingSeat ? [] : [{ groundId: 'g-hold-ups', createdAt: new Date('2027-01-15T20:49:05Z') }]) },
    checkIn: { findMany: async () => [{ groundId: 'g-hold-ups', status: 'NOT_STARTED', availableFrom: new Date('2027-01-19T05:00:00Z') }] },
    user: { findUnique: async () => ({ firstName: 'Wambui' }) },
    organization: { findUnique: async () => ({ timeZone: 'Africa/Nairobi' }) },
  };
  const QUESTION = 'is there a new check-in Amani added me to tonight? what does it want from me and when do I start?';

  it('the model is given every check-in, the newest first, with when it was set up, when she was added and when it next asks her', async () => {
    const asked: string[] = [];
    const engine = { extract: async (_s: string, m: any[]) => { asked.push(m[0].content); return { answer: 'Yes. Amani set up "R6-09 Hold-ups" tonight.' }; } };
    const said = await whatMyCheckInIsFor(wambui, 'org-tana', 'u-wambui', undefined, { question: QUESTION, engine }, NOW);
    expect(said).toBe('Yes. Amani set up "R6-09 Hold-ups" tonight.');
    const content = asked[0];
    console.log(`WHAT THE MODEL IS GIVEN FOR WAMBUI (first lines)\n${content.split('\n').slice(0, 12).join('\n')}`);
    expect(content.indexOf('Check-in "R6-09 Hold-ups", run by Amani')).toBeGreaterThan(-1);
    expect(content.indexOf('Check-in "R6-09 Hold-ups"')).toBeLessThan(content.indexOf('Check-in "Old check-in 17"'));
    for (let i = 1; i <= 17; i++) expect(content).toContain(`Check-in "Old check-in ${i}", run by Amani`);
    expect(content).toMatch(/It was set up on Friday 15 January at 11:49pm\./);
    expect(content).toMatch(/They were added to it on Friday 15 January at 11:49pm\./);
    expect(content).toContain('Their next check-in in it opens on Tuesday 19 January at 8am.');
    expect(content).not.toMatch(/more, and I can tell you about any of them/);
  });

  it('where the model is not reached, she reads the newest three first, and the rest are counted', async () => {
    const said = await whatMyCheckInIsFor(wambui, 'org-tana', 'u-wambui', undefined, { question: QUESTION, engine: { extract: async () => { throw new Error('down'); } } }, NOW);
    expect(said.split('\n')[0]).toBe('"R6-09 Hold-ups" asks you every Tuesday. Each Tuesday you tell Amani what is holding you up.');
    expect(said).toContain('You are in 15 more, and I can tell you about any of them if you name it.');
  });
});

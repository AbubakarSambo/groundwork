import { PLAIN_WORDS, ONE_VOICE, WHAT_YOU_WERE_GIVEN } from '../conversation/plain-words';
import { ONE_VOICE as THE_LIBRARYS_VOICE } from '../conversation/prompt-library';
import { withOneVoice } from '../conversation/anthropic.service';
import { theRecordTheyMayRead, ANSWER_FROM_THE_DOCUMENTS_PROMPT } from './a-question-is-answered-from-the-documents';
import { saidBack, NOTHING_YET } from './a-check-in-set-up-by-talking';
import { WHAT_YOU_CAN_DO_AS_A_COLLEAGUE } from './what-you-can-ask-here';

/**
 * ONE VOICE, AND NOTHING OF WHAT THE MODEL WAS GIVEN IN THE ANSWER (channels month runs 12 and 13: R12-20, R12-19's live summary, R13-1,
 * R13-2). Groundwork said "Thank you for letting us know" and "we only have email addresses"; Amani's weekly summary opened "Today is
 * Sunday 13 December" on a run whose clock said 9 February, wrapped Joseph's words in triple quotes and named its source "the patterns
 * across your check-ins"; a set-up say-back said "asks for updates on spending reports" of "Friday spending reports"; and an admin who
 * forgot what Groundwork was for read a description of the product. Each rule is given once, and every writer reads it.
 */
describe('one voice, given once and read by every writer', () => {
  it('"I", and what was given is for the model alone, are part of PLAIN_WORDS, with one source for the voice', () => {
    expect(PLAIN_WORDS).toContain(ONE_VOICE);
    expect(PLAIN_WORDS).toContain(WHAT_YOU_WERE_GIVEN);
    expect(THE_LIBRARYS_VOICE).toBe(ONE_VOICE);
    expect(ONE_VOICE).toContain('Never call yourself "we" or "us"');
    expect(WHAT_YOU_WERE_GIVEN).toContain('Never name, quote or repeat them in what you write');
    expect(WHAT_YOU_WERE_GIVEN).toContain('Never say what today\'s date is unless you are asked for it.');
    expect(WHAT_YOU_WERE_GIVEN).toContain('never in triple quotation marks');
  });

  it('the engine adds both to any call whose instructions lack them, once, and nothing to one that has them', () => {
    const passedOn = withOneVoice('Write the line that tells the lead it was passed on.');
    expect(passedOn.split(ONE_VOICE).length).toBe(2);
    expect(passedOn.split(WHAT_YOU_WERE_GIVEN).length).toBe(2);
    expect(withOneVoice(passedOn)).toBe(passedOn);
    expect(withOneVoice(`A writer.\n\n${PLAIN_WORDS}`)).toBe(`A writer.\n\n${PLAIN_WORDS}`);
  });

  it('Ask names only a file somebody sent, never the headings it was given', () => {
    expect(ANSWER_FROM_THE_DOCUMENTS_PROMPT).toContain('Where the answer comes from a file somebody sent or added, say which, by its name. Never name the headings of what you are given.');
    expect(ANSWER_FROM_THE_DOCUMENTS_PROMPT).not.toContain('Say which file the answer comes from, by its file name.');
  });
});

describe('the day is the clock\'s, a local test run\'s moved clock included', () => {
  const was = { ...process.env };
  afterEach(() => { process.env = { ...was }; });
  it('Ask reads the moved clock\'s day, not the computer\'s', async () => {
    process.env.NODE_ENV = 'test';
    process.env.LOCAL_TEST_CLOCK_ALLOWED = 'true';
    process.env.LOCAL_TEST_CLOCK = '2027-02-09T06:00:00Z';
    const prisma: any = {
      organization: { findUnique: async () => ({ personJudgementsOn: true }) },
      ground: { findMany: async () => [{ id: 'g', label: 'Monday check-in', initiatorId: 'u-amani' }] },
      groundParticipant: { findMany: async () => [{ id: 'p-amani', groundId: 'g', userId: 'u-amani', email: 'amani@tumaini.test', nameGiven: 'Amani' }] },
      user: { findMany: async () => [] },
    };
    const record = (await theRecordTheyMayRead(prisma, { organizationId: 'o', userId: 'u-amani' })).find((d) => d.fileName === 'the record of Monday check-in');
    expect(record?.content).toContain('TODAY IS Tuesday 9 February 2027.');
  });
});

describe('what a new check-in asks, said in plain words (R13-2)', () => {
  it('"Friday spending reports" asks Zawadi what was spent and on what, never "updates on spending reports"', () => {
    const said = saidBack({ ...NOTHING_YET, newOnes: [{ name: 'Friday spending reports', updatesOn: 'spending reports', asks: 'what was spent this week and on what', brief: 'Each Friday you share your spending report.', people: [{ name: 'Zawadi Achieng', email: 'zawadi@tumaini.test' }], cadence: 'WEEKLY', day: 5 }] } as any);
    console.log(`THE SAY-BACK WAIRIMU READS\n${said}`);
    expect(said).toContain('It is called "Friday spending reports", and it asks Zawadi what was spent this week and on what.');
    expect(said).not.toContain('updates on spending reports');
  });
});

describe('somebody who forgot what Groundwork is for hears about them, not the product (R13-1)', () => {
  it('the model is told to start from what happened with them, and never to describe the product in general', () => {
    expect(WHAT_YOU_CAN_DO_AS_A_COLLEAGUE).toContain('start from them, not from how Groundwork works');
    expect(WHAT_YOU_CAN_DO_AS_A_COLLEAGUE).toContain('Never describe the product in general, such as a shared picture, where people agree and differ');
    expect(WHAT_YOU_CAN_DO_AS_A_COLLEAGUE.split(ONE_VOICE).length).toBe(2);
  });
});

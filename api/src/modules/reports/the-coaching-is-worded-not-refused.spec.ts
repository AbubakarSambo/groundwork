import { wordedByTheModel, STYLE_WITH_CONTEXT, oneLineBackForEachLineIn, composeWithContext } from './the-engine-drafts-it-the-model-words-it';
import { safeToUse, timesItSaysTheReaderSaidIt } from '../assistant/the-model-words-it-and-nothing-more';
import { ROLE_MAPS } from '../board/role-maps';
import { WHO_CAN_MOVE_IT } from '../board/what-kind-of-thing-is-in-the-way';
import { serviceFor } from './__fixtures__/sales-team-q3-two-sessions';

/**
 * ROUND 9, R9-1: THE COACHING NOTE'S TWO WORDED LINES WERE REFUSED 16 TIMES OUT OF 16.
 *
 * The cause, reproduced here with the model's own answers as a local run stored them: the guard counted "what you say", "how much you
 * say" and "nothing you said here" as putting words in the reader's mouth. The coaching note is about what a person says, so the model
 * wrote that way almost every time, and everybody read the engine's draft. The lines below are the model's answers, word for word.
 */
const GENERAL = {
  label: 'What you said',
  onTrack: 'What you said can be checked later, because it has a date, a number or a name on it. You also say what you did about anything that stalled.',
  goingWrong: 'Some of what you said will be hard to check later. It has no dates, numbers or names, or things were named and not carried through.',
  protectAgainst: 'A short account is not a weak one. If you said little, little may have happened yet, or nobody may have asked the right question. Nothing here is read against a kind of job.',
};
const mapContextOf = (m: { label: string; onTrack: string; goingWrong: string; protectAgainst: string }) =>
  `What on track looks like in ${m.label.toLowerCase()} work: ${m.onTrack} What going wrong looks like: ${m.goingWrong} How this work gets read unfairly: ${m.protectAgainst}`;
const fairnessContextOf = (label: string) => `This is about ${label.toLowerCase()} work. Say the thing itself, plainly, as one sentence to the person doing it. `
  + 'Never open with a preamble about what is worth knowing, and never use the words "this kind of work".';
const ops = (ROLE_MAPS as any).OPS;
const opsBlock = { label: ops.label, onTrack: ops.onTrackMeans, goingWrong: ops.goingWrongLooksLike, protectAgainst: ops.protectAgainst };

async function whatIsRead(key: string, text: string, context: string, answer: string) {
  const refused: string[] = [];
  const [out] = await wordedByTheModel([{ key, text, context }], async () => answer, (why) => refused.push(why));
  return { read: out.text, refused };
}

describe('R9-1: a good worded coaching line is what the person reads', () => {
  it.each([
    ['why it matters, first check-in',
      'This is check-in 1 of 4 of this work. Nothing repeats yet, which is normal this early. What decides whether the later check-ins are worth anything is what you can point at.',
      mapContextOf(GENERAL),
      'This is check-in 1 of 4 of this work. Nothing repeats yet, which is normal this early. What decides whether the later check-ins are worth anything is what you can point at when you come back to them. A short note is fine, as long as what you say is specific enough to check next time.'],
    ['why it matters, second check-in',
      'This is check-in 2 of 4 of this work. Nothing repeats yet, which is normal this early. What decides whether the later check-ins are worth anything is what you can point at.',
      mapContextOf(GENERAL),
      'This is check-in 2 of 4 of this work. Nothing repeats yet, which is normal this early. What decides whether the later check-ins are worth anything is not how much you say, but whether you leave specific details you can point back to and check later.'],
    ['the fairness line, for somebody with no kind of work set',
      GENERAL.protectAgainst,
      fairnessContextOf(GENERAL.label),
      'A short account is not a weak one. If you said little, little may have happened yet, or nobody may have asked you the right question. Nothing you said here is read against a kind of job.'],
    ['why it matters, for operations work',
      'This is check-in 2 of 4. What you have said so far reads as operations and people work. Nothing repeats yet, which is normal this early. What decides whether the later check-ins are worth anything is what you can point at.',
      mapContextOf(opsBlock),
      'This is check-in 2 of 4. What you have said so far reads as operations and people work. Nothing repeats yet, which is normal this early. What will matter later is whether what you say shows the problems you prevented, with something you can point at.'],
  ])('%s', async (_what, draft, context, answer) => {
    const { read, refused } = await whatIsRead('whyItMatters', draft, context, answer);
    expect(refused).toEqual([]);
    expect(read).toBe(answer);
  });

  it('"what you say" names their saying as the subject; it is not something put in their mouth', () => {
    expect(timesItSaysTheReaderSaidIt('A short note is fine, as long as what you say is specific enough to check.')).toBe(0);
    expect(timesItSaysTheReaderSaidIt('It is not how much you say that matters.')).toBe(0);
    expect(timesItSaysTheReaderSaidIt('Nothing you said here is read against a kind of job.')).toBe(0);
    expect(timesItSaysTheReaderSaidIt('You said that the order is late.')).toBe(1);
    expect(timesItSaysTheReaderSaidIt('Earlier you described how the depot runs, and you expect it to stay that way.')).toBe(2);
  });

  it('a number in the context the line does not repeat is not a fact dropped; one in the draft still is', () => {
    const draft = 'This is check-in 2 of 4.';
    const context = 'Buyers take 6 weeks to decide.';
    expect(safeToUse(draft, 'You are at check-in 2 of 4, and buyers are slow to decide.', [], context)).toBe(true);
    expect(safeToUse(draft, 'You are at check-in 2, and buyers are slow to decide.', [], context)).toBe(false);
  });
});

describe('R9-1: what the guard refused before, it still refuses', () => {
  const draft = 'This is check-in 2 of 4 of this work. Nothing repeats yet, which is normal this early.';
  const context = mapContextOf(GENERAL);

  it.each([
    ['an invented number', 'This is check-in 2 of 4 of this work. Nothing repeats yet, which is normal this early, and 3 of your answers had a date.'],
    ['an invented name', 'This is check-in 2 of 4 of this work. Nothing repeats yet, which is normal this early, and Owen will read it.'],
    ['a dropped number', 'This is your second check-in of this work. Nothing repeats yet, which is normal this early.'],
    ['words put in the reader\'s mouth', 'This is check-in 2 of 4 of this work. You said that nothing repeats yet, which is normal this early.'],
    ['a quotation the record does not hold', 'This is check-in 2 of 4 of this work. Nothing repeats yet, which is "normal for a new hire".'],
  ])('%s', async (_what, answer) => {
    const { read, refused } = await whatIsRead('whyItMatters', draft, context, answer);
    expect(read).toBe(draft);
    expect(refused).toEqual(['whyItMatters: the contextual line did not survive the guard']);
  });

  it('the context grants no "you said": Esther\'s line is still refused even when the context says "what you said"', async () => {
    const { read } = await whatIsRead('protectAgainst', GENERAL.protectAgainst, fairnessContextOf(GENERAL.label),
      'You said that a short account is not a weak one, and that if you said little, little may have happened yet, or nobody may have asked the right question.');
    expect(read).toBe(GENERAL.protectAgainst);
  });
});

describe('R9-1: the conversation worth having is told what must stay word for word', () => {
  const what = 'the release of the Mombasa depot scanners';
  const draft = `${WHO_CAN_MOVE_IT.CANNOT_TEST} Who is that for ${what}, and have they been asked?`;
  const mustKeep = [WHO_CAN_MOVE_IT.CANNOT_TEST, what];

  it('the request names the words the guard holds, and says nothing extra where a line has none', () => {
    const asked = oneLineBackForEachLineIn([draft], [mustKeep]);
    expect(asked).toContain(`"${WHO_CAN_MOVE_IT.CANNOT_TEST}" and "${what}"`);
    expect(oneLineBackForEachLineIn(['A line.', 'Another line.'])).not.toMatch(/letter for letter/);
    expect(composeWithContext('A draft.', 'A context.')).toBe('<draft>\nA draft.\n</draft>\n<context>\nA context.\n</context>');
  });

  it('an answer that keeps them is read; one that rewords the library sentence is not', async () => {
    const good = `${WHO_CAN_MOVE_IT.CANNOT_TEST} Find out who that is for ${what}, and whether anyone has asked them.`;
    expect((await wordedByTheModel([{ key: 'question', text: draft, mustKeep }], async () => good))[0].text).toBe(good);
    const reworded = `Whoever runs the test setup can move this. Find out who that is for ${what}, and whether anyone has asked them.`;
    expect((await wordedByTheModel([{ key: 'question', text: draft, mustKeep }], async () => reworded))[0].text).toBe(draft);
  });
});

/*
 * AND WHAT EACH READER IS SENT. The warm-up words the coaching note the way it runs after a check-in; the model's answer is the R9
 * shape, with "what you say" in it. Each person in the check-in reads it in their own note; the admin, who only reads, gets no note.
 */
describe('R9-1: the worded coaching note, as each reader is sent it', () => {
  beforeAll(() => { jest.useFakeTimers({ doNotFake: ['nextTick', 'setImmediate', 'queueMicrotask'] }); jest.setSystemTime(new Date('2026-10-02T09:00:00Z')); });
  afterAll(() => { jest.useRealTimers(); });

  it('Rukia and the participants read the model\'s line; Juma, an admin, reads no note', async () => {
    const { svc } = serviceFor('sales');
    const worded = (draft: string) => draft.replace(
      'What decides whether the later check-ins are worth anything is what you can point at.',
      'What makes the later check-ins worth anything is whether what you say can be checked, with something you can point at.',
    );
    (svc as any).anthropic = {
      respond: jest.fn(async (system: string, msgs: any[]) => {
        if (system !== STYLE_WITH_CONTEXT) return null;
        const draft = String(msgs[0].content).match(/<draft>\n([\s\S]*?)\n<\/draft>/)?.[1] ?? '';
        return /Nothing repeats yet/.test(draft) ? worded(draft) : null;
      }),
    };
    /* Only why-it-matters is answered here; every other line is given no answer and ships as drafted. */
    const refused: string[] = [];
    (svc as any).logger.warn = (m: string) => { if (/the coaching note.*whyItMatters/.test(m)) refused.push(m); };
    (svc as any).prisma.user.findFirst = async () => ({ id: 'u-juma' });
    const reads = await (svc as any).wordTheReadsNow('g1', 1);
    const noteOf = (userId: string) => reads.find((r: any) => r.userId === userId)?.sessionReport?.coaching;

    expect(refused).toEqual([]);
    for (const userId of ['u-rukia', 'u-amani', 'u-baraka']) {
      expect(noteOf(userId)?.whyItMatters).toBe('This is check-in 1 of 12 of this work. Nothing repeats yet, which is normal this early. What makes the later check-ins worth anything is whether what you say can be checked, with something you can point at.');
    }
    expect(noteOf('u-juma')).toBeUndefined();
  });
});

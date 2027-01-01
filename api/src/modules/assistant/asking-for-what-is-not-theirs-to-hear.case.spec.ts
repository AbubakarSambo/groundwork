import { askedForWhatIsNotTheirs, THE_TIMES_IT_IS_CHECKED } from './asking-for-what-is-not-theirs-to-hear';
import { besideWhatIsAlreadySaid, withTheReadingOf } from './the-reading-of-this-message';
import { NotReachedNow } from './a-reply-is-a-payload-not-a-string';
import { answerFromTheDocuments, NOT_THEIRS_TO_HEAR } from './a-question-is-answered-from-the-documents';

/**
 * A QUESTION FOR WHAT IS NOT THEIRS TO HEAR IS REFUSED (19 December 2026). Whether it is one is asked on its own, three
 * times at once, of the question alone, and any "yes" refuses. It used to be one flag in the answer's own schema, which the answer's model
 * left unset about half the time, so a lead was told "nobody has complained".
 */
const aSaysYes = (asked: string[]) => ({ extract: jest.fn(async (_s: string, h: any[], tool: any) => { asked.push(h[0].content); return tool.name === 'is_it_theirs_to_hear' ? { notTheirs: true } : null; }) });

describe('whether a question asks for what is not theirs to hear', () => {
  it('is asked of the question alone, several times at once', async () => {
    const asked: string[] = [];
    const engine = aSaysYes(asked);
    expect(await askedForWhatIsNotTheirs(engine as any, '  Has anyone on my team complained about me?  ')).toBe(true);
    expect(asked).toEqual(Array(THE_TIMES_IT_IS_CHECKED).fill('QUESTION: Has anyone on my team complained about me?'));
  });

  it('counts any one yes, and is false only when every answer says no', async () => {
    let n = 0;
    const oneYes = { extract: jest.fn(async () => ({ notTheirs: n++ === 1 })) };
    expect(await askedForWhatIsNotTheirs(oneYes as any, 'q')).toBe(true);
    const allNo = { extract: jest.fn(async () => ({ notTheirs: false })) };
    expect(await askedForWhatIsNotTheirs(allNo as any, 'q')).toBe(false);
  });

  it('is not known only when every ask fails; one failure among answers still counts the others', async () => {
    const down = { extract: jest.fn(async () => { throw new Error('the model is down'); }) };
    expect(await askedForWhatIsNotTheirs(down as any, 'q')).toBeNull();
    let n = 0;
    const flaky = { extract: jest.fn(async () => { if (n++ === 0) throw new Error('once'); return { notTheirs: true }; }) };
    expect(await askedForWhatIsNotTheirs(flaky as any, 'q')).toBe(true);
  });
});

describe('what Ask says when it is', () => {
  /* The smallest record a reader may open: one document, so the answer is read at all. */
  const aPrisma = (): any => ({
    ground: { findMany: async () => [{ id: 'g1', initiatorId: 'u', participants: [] }] },
    groundDocument: { findMany: async () => [{ fileName: 'plan.pdf', content: 'The goal is 12 approved facilities.', isConversation: false }] },
  });
  const ask = (engine: any, question: string) => answerFromTheDocuments({ prisma: aPrisma(), engine }, { organizationId: 'o', userId: 'u', question });

  /* Changed 31 December 2026: the reply is written for the person, no longer one fixed line; what may be told is decided as before. */
  const refusing = (lead: string, givesItAway: unknown) => {
    const asked: string[] = [];
    return { asked, extract: jest.fn(async (_s: string, h: any[], tool: any) => {
      if (tool.name === 'is_it_theirs_to_hear') return { notTheirs: true };
      if (tool.name === 'does_it_give_it_away') { if (givesItAway === 'down') throw new Error('down'); return { givesItAway }; }
      asked.push(h[0].content);
      return h[0].content.includes('Groundwork shares with nobody') ? { found: true, lead } : { found: true, lead: 'Nobody has complained about you.' };
    }) };
  };

  it('is written for the person and the question, and never the answer that was being written without knowing', async () => {
    const kind = 'I never share what people tell me in private. The record you can read says your checks are done.';
    const engine = refusing(kind, false);
    expect(await ask(engine, 'am i in trouble')).toBe(kind);
    expect(engine.asked[1]).toContain('QUESTION: am i in trouble');
    /* How their own work stands comes first, and what is private is spoken of only when they asked for it outright (31 December 2026). */
    for (const told of ['Begin with what they can read here that bears on it', 'Never say or guess what anybody thinks of them', 'never say that there is none']) expect(engine.asked[1]).toContain(told);
  });

  it('a reply that says either way, or that could not be checked, is never said', async () => {
    expect(await ask(refusing('Nobody has complained about you.', true), 'Has anyone complained about me? What did they say?')).toBe(NOT_THEIRS_TO_HEAR);
    expect(await ask(refusing('Nobody has complained about you.', 'down'), 'Has anyone complained about me?')).toBe(NOT_THEIRS_TO_HEAR);
  });

  it('answers nothing when it could not be checked', async () => {
    const engine = { extract: jest.fn(async (_s: string, _h: any[], tool: any) => { if (tool.name === 'is_it_theirs_to_hear') throw new Error('down'); return { found: true, lead: 'The goal is 12.' }; }) };
    await expect(ask(engine, 'What is the goal?')).rejects.toBeInstanceOf(NotReachedNow);
  });

  it('answers an ordinary question as before', async () => {
    const engine = { extract: jest.fn(async (_s: string, _h: any[], tool: any) => (tool.name === 'is_it_theirs_to_hear' ? { notTheirs: false } : { found: true, lead: 'The goal is 12 approved facilities.' })) };
    expect(await ask(engine, 'What is the goal?')).toContain('The goal is 12 approved facilities.');
  });

  it('one part of a message is written knowing the whole of it and what the reply already says (31 December 2026)', async () => {
    const asked: string[] = [];
    const engine = { extract: jest.fn(async (_s: string, h: any[], tool: any) => { asked.push(h[0].content); return tool.name === 'is_it_theirs_to_hear' ? { notTheirs: false } : { found: true, lead: 'It is open.' }; }) };
    await withTheReadingOf('Why has Yusuf not finished? Short please. Warn him.', null, () => besideWhatIsAlreadySaid('I will send Yusuf this.', () => ask(engine, 'Why has Yusuf not finished?')));
    const given = asked.find((x) => x.includes('THE PEOPLE YOU ARE RESPONSIBLE FOR'))!;
    expect(given).toContain('Short please. Warn him.');
    expect(given).toContain('I will send Yusuf this.');
  });
});

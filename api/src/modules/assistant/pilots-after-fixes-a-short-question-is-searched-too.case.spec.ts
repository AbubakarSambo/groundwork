import { answerFromTheDocuments, ANSWER_FROM_THE_DOCUMENTS_PROMPT } from './a-question-is-answered-from-the-documents';

/**
 * PILOTS AFTER FIXES, 14 OCTOBER (A6): "When is the Kamau defence due?" read "I could not find the answer to that in the
 * documents you can open", while the longer "What date is the Kamau v. Apex defence due, according to the matter list?"
 * was answered. The matter list was older than the other files, so it fell outside what was read.
 */
const MATTER_LIST = { fileName: 'matter-list.pdf', content: 'Kamau v. Apex Ltd. Defence due 22 October 2026. Kasarani land matter. Title search pending.', isConversation: false };
const BIG_NEWER = Array.from({ length: 4 }, (_x, i) => ({ fileName: `minutes-${i}.pdf`, content: 'Minutes of the meeting. '.repeat(600), isConversation: false }));

function world(minutes = BIG_NEWER) {
  const sent: string[] = [];
  const picks: string[] = [];
  const prisma: any = {
    ground: { findMany: jest.fn(async () => [{ id: 'g1', initiatorId: 'u-njeri', participants: [] }]) },
    groundDocument: { findMany: jest.fn(async () => [...minutes, MATTER_LIST]) },
  };
  const engine = {
    extract: jest.fn(async (_s: string, history: any[], tool?: any) => {
      /* Changed 19 December 2026: whether the question asks for what is not theirs to hear is a call of its own (asking-for-what-is-not-theirs-to-hear.ts). */
      if (tool?.name === 'is_it_theirs_to_hear') return { notTheirs: false };
      const content = history[0].content as string;
      /* The model picks what to open by what each file is, from one line each: the matter list, for a question about a defence. */
      if (tool?.name === 'which_to_open') {
        picks.push(content);
        const n = content.split('\n').find((l) => l.includes('matter-list.pdf'))?.match(/^(\d+)\./)?.[1];
        return { open: n ? [Number(n)] : [] };
      }
      sent.push(content);
      return content.includes('Defence due 22 October 2026')
        ? { found: true, answer: 'The defence in Kamau v. Apex Ltd is due on 22 October 2026, according to matter-list.pdf.' }
        : { found: false, answer: '' };
    }),
  };
  return { prisma, engine, sent, picks };
}

describe('a short question is answered from the documents too', () => {
  /*
   * CHANGED 1 December 2026 (Halden round 3, group 5): the documents are no longer ranked by the question's words (theMostLikelyFirst is gone).
   * When they all fit one read, all of them are read whole, so the matter list cannot fall outside; when they do not, the model is shown one line
   * for each and picks what to open, and the matter list is opened for a question about a defence.
   */
  it('when everything fits one read, the matter list is read with the rest, so "When is the Kamau defence due?" is answered', async () => {
    const w = world();
    const said = await answerFromTheDocuments({ prisma: w.prisma, engine: w.engine }, { organizationId: 'o1', userId: 'u-njeri', question: 'When is the Kamau defence due?' });
    expect(said).toBe('The defence in Kamau v. Apex Ltd is due on 22 October 2026, according to matter-list.pdf.');
    expect(w.picks).toEqual([]);
    expect(w.sent[0]).toContain('DOCUMENT the file "matter-list.pdf"');
  });
  it('when they do not fit, the model picks the matter list from one line about each, and it is opened whole', async () => {
    const w = world(Array.from({ length: 6 }, (_x, i) => ({ fileName: `minutes-${i}.pdf`, content: 'Minutes of the meeting. '.repeat(600), isConversation: false })));
    const said = await answerFromTheDocuments({ prisma: w.prisma, engine: w.engine }, { organizationId: 'o1', userId: 'u-njeri', question: 'When is the Kamau defence due?' });
    expect(said).toBe('The defence in Kamau v. Apex Ltd is due on 22 October 2026, according to matter-list.pdf.');
    expect(w.picks[0]).toContain('matter-list.pdf');
    expect(w.sent[0]).toContain('DOCUMENT the file "matter-list.pdf"');
    expect(w.sent[0]).not.toContain('DOCUMENT the file "minutes-0.pdf"');
    expect(w.sent[0]).toMatch(/ALSO ON RECORD, NOT OPENED FOR THIS QUESTION[\s\S]*minutes-0\.pdf/);
    expect(w.sent[0]).not.toMatch(/did not fit in this read|could not read/i);
  });
  it('the model is told to match a short name to the fuller one', () => {
    expect(ANSWER_FROM_THE_DOCUMENTS_PROMPT).toContain('"The Kamau defence" is the defence in "Kamau v. Apex Ltd"');
  });
});

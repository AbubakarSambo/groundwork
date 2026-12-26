jest.mock('../conversation/a-wait-is-over-from-what-it-means', () => ({
  ...jest.requireActual('../conversation/a-wait-is-over-from-what-it-means'),
  clearTheWaitsTheRecordEnds: jest.fn(async () => Object.assign([], { reworded: [] })),
}));

import { askGroundwork } from './request-92-harness';
import { CORRECTION_SCHEMA, CORRECTION_PROMPT, type WhatTheRecordHolds } from './a-correction-is-checked-like-a-claim';
import { CORRECTION_REPLY_SCHEMA } from './the-reply-to-a-correction';
import { thePromptsReadThroughGetActive } from '../prompts/the-prompts-read-through-get-active';
import { eachLineInTheirName } from '../board/what-each-person-said-is-in-their-name';
import { mayBeQuoted } from '../conversation/their-words-as-said';

/*
 * A LINE OF NEWS IS THE RECORD'S SENTENCE ABOUT THEM, BY NAME (20-day run, D-02-R26-04). Achieng told Ask "That is sorted, I handed her a
 * fresh book on Wednesday and she is already writing seals in it." The check was told to write news "in their own voice", so the line kept
 * was "I handed Faith a fresh gate book on Wednesday and she is already writing seals in it.", not her words word for word, so never quoted,
 * and the board's Who owns what served it plainly: "I", with nobody to be. A line that is not their words is the record's sentence about
 * what they said, as every other line this check writes is, and that is what each reader reads.
 */
const THE_NEWS = 'Achieng says she handed Faith a new gate book on Wednesday, and Faith is already writing seal numbers in it.';

describe('the check is asked for the record\'s sentence, by name, never their voice', () => {
  it('the prompt that runs (the one the start seeds from the file) asks for it by name and never for "their own voice"', () => {
    const running = thePromptsReadThroughGetActive().find((p) => p.key === 'ask.check-a-correction')!.content;
    expect(running).toBe(CORRECTION_PROMPT);
    expect(running).toContain('in one full sentence that says what they told you, by their name, with everybody in it named');
    expect(running).toContain('It is the record\'s sentence about what they said, never their words: it never starts with "I"');
    expect(running).not.toMatch(/in their own voice/);
  });
});

describe('Achieng: her word on Faith\'s gate book, as each reader reads it', () => {
  const record: WhatTheRecordHolds = {
    promises: [], lines: [], numbers: [], documents: [], firstName: 'Achieng',
    items: [{ id: 'wi-gate', name: 'New gate book for the Kitengela gate', stage: null, stages: [], checkIn: 'D2U2 Kitengela yard', groundId: 'g-d2u2' } as any],
  };
  const check = { verdict: 'backed', found: 'Faith asked on Sunday 17 January for a new gate book.', promises: [], news: [{ about: 'wi-gate', says: THE_NEWS, kind: 'PROGRESS' }] };

  async function written() {
    const extract = jest.fn(async (_s: string, _h: any[], tool: any) => (tool?.name === CORRECTION_SCHEMA.name ? check : tool?.name === CORRECTION_REPLY_SCHEMA.name ? null : null));
    const h = askGroundwork({ userId: 'u-achieng', engine: { extract } });
    (h.service as any).whatTheRecordHoldsFor = async () => record;
    const created: any[] = [];
    h.prisma.recordEntry = {
      create: jest.fn(async ({ data }: any) => { created.push(data); return { id: 'line-news', ...data }; }),
      update: jest.fn(async () => ({})), updateMany: jest.fn(async () => ({ count: 0 })), findUnique: jest.fn(async () => null), findMany: jest.fn(async () => []),
    };
    h.prisma.groundCommitment = { findMany: jest.fn(async () => []), update: jest.fn(async () => ({})), deleteMany: jest.fn(async () => ({ count: 0 })) };
    h.prisma.workItem = { ...(h.prisma.workItem ?? {}), findUnique: jest.fn(async () => ({ groundId: 'g-d2u2' })), findMany: jest.fn(async () => []) };
    h.prisma.checkIn = { ...(h.prisma.checkIn ?? {}), findUnique: jest.fn(async () => null) };
    h.prisma.groundParticipant.findFirst = jest.fn(async () => ({ id: 'gp-achieng', ground: { label: 'D2U2 Kitengela yard' } }));
    h.prisma.groundParticipant.findMany = jest.fn(async () => [{ groundId: 'g-d2u2' }]);
    const checked = await (h.service as any).aCorrectionChecked('org-a', 'u-achieng', 'Kitengela yard: the board still has me down to get Faith a gate book. That is sorted, I handed her a fresh book on Wednesday and she is already writing seals in it. Please stop listing it as open.');
    return { created, checked };
  }

  it('the line kept is the record\'s sentence, never quoted as hers, and the reply says what it says', async () => {
    const { created, checked } = await written();
    console.log(`WHAT ACHIENG READS IN ASK\n${checked.reply}`);
    expect(created).toEqual([expect.objectContaining({ participantId: 'gp-achieng', checkInId: null, type: 'PROGRESS', text: THE_NEWS, saidWordForWord: false })]);
    expect(checked.reply).toContain(`It says "${THE_NEWS}"`);
    expect(checked.reply).not.toMatch(/"I handed/);
  });

  it('on Who owns what, Achieng (as "You"), Faith and the admin each read it by name, with no "I" and no quotation marks', async () => {
    const { created } = await written();
    const line = created[0];
    const row = (asSaid: string) => ({ participantId: 'gp-achieng', name: asSaid, items: [{ id: 'line-news', type: 'PROGRESS', text: line.text, saidAs: mayBeQuoted(line.saidWordForWord) ? 'their-words' : 'the-records-words' }] });
    const forAchieng = eachLineInTheirName([row('You')], 'gp-achieng')[0].items![0].text;
    const forFaith = eachLineInTheirName([row('Achieng Oduya')], 'gp-faith')[0].items![0].text;
    console.log(`WHO OWNS WHAT\nAchieng reads: ${forAchieng}\nFaith reads: ${forFaith}`);
    for (const text of [forAchieng, forFaith]) {
      expect(text).toBe(THE_NEWS);
      expect(text).not.toMatch(/^I\b|"/);
    }
  });
});

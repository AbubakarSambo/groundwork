import { AssistantService } from './assistant.service';
import { ANSWER_FROM_THE_DOCUMENTS_PROMPT, THE_REASON_IT_CANNOT_BE_DONE, WHO_CAN_BE_ASKED } from './a-question-is-answered-from-the-documents';
import { rules, text, whyNot, type Reply } from './a-reply-is-a-payload-not-a-string';
import { whoTheyCanCarryTo } from './a-message-is-carried';

/**
 * WHAT GROUNDWORK CANNOT DO IS SAID BY THE WRITER, WITH WHO CAN (31 December 2026). Maryam asked to be added to a check-in and read "You do not run
 * a check-in here, and that is done in a check-in you run", and asked for a flight and read only "I cannot book travel".
 */
const WHY = 'That is done by the person who runs a check-in, and you do not run one here.';
const saying = async (answer: any, o: { userId?: string | null; beside?: string } = {}) => {
  const asked: string[] = [];
  const self: any = {
    prisma: { person: { findFirst: async () => ({ externalId: 'maryam' }) } }, logger: { warn: () => undefined, log: () => undefined },
    engine: { extract: async (_p: string, h: any[], t: any) => { asked.push(h[0].content); return t.name === 'answer_from_the_documents' ? answer : {}; } },
    aMessageAnAnswerOffers: () => async () => null,
    theirSignInFor: async () => (o.userId === undefined ? 'u-maryam' : o.userId),
    whatElseAskReads: async () => [{ fileName: WHO_CAN_BE_ASKED, content: '- Ebele Eze, who runs “Letters”', mayBeQuoted: [] }],
  };
  const reply = rules('how_do_i', ...(o.beside ? [text(o.beside)] : []), whyNot(WHY));
  const r: Reply = await (AssistantService.prototype as any).whyNotSaidToThem.call(self, 'o', 'maryam', 'Add me to the letters check-in', reply);
  return { said: r.blocks.map((b: any) => b.body), r, asked };
};

describe('why not, said by the writer', () => {
  const SAYS = 'I cannot add you myself, because Ebele runs that check-in. Shall I ask Ebele to add you?';
  it('the writer is given the reason and who may be asked, and its words are what the person reads, beside what was done', async () => {
    const { said, asked, r } = await saying({ found: true, lead: SAYS }, { beside: 'I have noted the letter.' });
    expect(said).toEqual(['I have noted the letter.', SAYS]);
    expect(r.blocks.some((b: any) => b.whyNot)).toBe(false);
    expect(asked.some((x) => x.includes(THE_REASON_IT_CANNOT_BE_DONE) && x.includes(WHY) && x.includes('Ebele Eze') && x.includes('I have noted the letter.'))).toBe(true);
  });

  it('with no writer to be reached, they are told the reason itself (it said "I cannot tell you why just now", which was not true)', async () => {
    expect((await saying(null)).said).toEqual([WHY]);
  });

  it('somebody with no sign-in is told the reason itself, and nothing of the organisation is read for them', async () => {
    const { said, asked } = await saying({ found: true, lead: SAYS }, { userId: null });
    expect(said).toEqual([WHY]);
    expect(asked).toEqual([]);
  });

  it('nobody is offered on a guess, nor the person a complaint is about', () => {
    expect(ANSWER_FROM_THE_DOCUMENTS_PROMPT).toContain('Name somebody only where what you are given shows they handle it');
    expect(ANSWER_FROM_THE_DOCUMENTS_PROMPT).toContain('Never offer somebody the message complains about');
  });

  it('their own assistant can be written to, and one whose place was ended cannot', async () => {
    const findMany = jest.fn(async (q: any) => (q.where.revokedAt === null && q.where.principalUserId === 'u-maryam' ? [{ delegateName: 'Amina Bello', delegateEmail: 'amina@halden.test', delegateUserId: null }] : []));
    const { people } = await whoTheyCanCarryTo({ ground: { findMany: async () => [] }, delegate: { findMany } }, 'o', 'u-maryam');
    expect(people).toMatchObject([{ name: 'Amina Bello', how: 'your assistant' }]);
  });

  it('a message an answer offers waits for one yes with its exact words and who gets it, and waits for nobody when the name is not one person', async () => {
    const make = jest.fn(async (_q: any) => ({}));
    const row = (id: string, first: string, last: string) => ({ id: `p-${id}`, userId: id, email: `${id}@halden.test`, nameGiven: null, leftAt: null, user: { id, email: `${id}@halden.test`, firstName: first, lastName: last } });
    const g = { id: 'g', label: 'Letters', initiatorId: 'u-ebele', initiator: { id: 'u-ebele', email: 'ebele@halden.test', firstName: 'Ebele', lastName: 'Eze' }, participants: [row('u-maryam', 'Maryam', 'Idris'), row('u-ada', 'Ada', 'Obi'), row('u-ada2', 'Ada', 'Nwosu')] };
    const self: any = { prisma: {
      ground: { findMany: async () => [g] }, groundParticipant: { findMany: async () => g.participants }, person: { findMany: async () => [] },
      user: { findMany: async () => [], findUnique: async () => ({ firstName: 'Maryam' }) }, organizationMembership: { findMany: async () => [] }, persistentJob: { create: make },
    } };
    const offer = (AssistantService.prototype as any).aMessageAnAnswerOffers.call(self, 'o', 'u-maryam', 'Add me to the letters check-in');
    expect(await offer('Ebele Eze', 'Please add Maryam to Letters.')).toBe('I will send Ebele this. Please add Maryam to Letters. Shall I send it?');
    expect(make.mock.calls[0][0].data).toMatchObject({ principalUserId: 'u-maryam', state: 'proposed', details: { words: 'Please add Maryam to Letters.', to: { userId: 'u-ebele' } } });
    expect(await offer('Ada', 'Please call.')).toBeNull();
    expect(await offer('Somebody Else', 'Please call.')).toBeNull();
    expect(make).toHaveBeenCalledTimes(1);
  });
});

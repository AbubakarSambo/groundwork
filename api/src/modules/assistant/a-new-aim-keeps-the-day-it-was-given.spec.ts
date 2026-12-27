import { askGroundwork, textOf } from './request-92-harness';
import { UNDERSTAND_PROMPT } from './ask-understands-with-the-model';
import { READ_THE_REQUEST_PROMPT, theDraftAsChecked } from './a-request-read-by-the-model';

/**
 * MOSES'S NEW AIM IS WRITTEN WITH THE DAY HE GAVE (retest 33, D-03-R32-01 and D-03-R33-01).
 *
 * His three-tanks-a-week plan was already called off. He asked in Ask for his new aim to be written down, "I will finish the last five
 * rainwater tanks by mid March", and read "What will you do, and by when?" twice. When he used the reply's own example wording, "by Monday
 * 15 March" was read as next Monday, and he was offered Monday 25 January. What he will do and the day he gave are now read by the model
 * into the one draft, on the road every channel shares (Chat, Ask, WhatsApp, email), and the day is checked and said back as he gave it.
 *
 * The model is a stand-in that answers as the prompt asks. What is checked is what Moses reads, and what is written on his yes.
 */

const TODAY = new Date('2027-01-23T15:40:00Z');
const FIRST = 'You took my three-tanks-a-week plan off, thank you, but the new aim I gave you never got written down. Please put it down: I will finish the last five rainwater tanks by mid March.';
const AGAIN = 'Finish the last five rainwater tanks at the Kakumiro health centres, by Monday 15 March.';
const THE_EXAMPLE = 'add a commitment: Finish the last five rainwater tanks by Monday 15 March.';
const MOSES = { id: 'p-moses', externalId: 'moses', displayName: 'Moses Kato', givenName: 'Moses', active: true, linkedUserId: 'moses-u' };

function moses(read: (content: string) => any) {
  const seen: string[] = [];
  const engine = {
    respond: jest.fn(async () => { throw new Error('no composing here'); }),
    extract: jest.fn(async (prompt: string, h: any[]) => {
      const content = String(h[0].content);
      if (prompt === UNDERSTAND_PROMPT) return { kind: 'wants', guide: 'add_a_commitment', about: 'the last five rainwater tanks' };
      if (prompt === READ_THE_REQUEST_PROMPT) { seen.push(content); return read(content); }
      return null;
    }),
  };
  const h = askGroundwork({ userId: MOSES.linkedUserId, role: 'MEMBER', displayName: MOSES.displayName, engine, participants: [] });
  const kept: any[] = [];
  h.prisma.assistantProposal.create = jest.fn(async ({ data }: any) => { const r = { id: `pr${kept.length + 1}`, state: 'PARKED', createdAt: new Date(), ...data }; kept.push(r); return r; });
  h.prisma.assistantProposal.findFirst = jest.fn(async () => [...kept].reverse().find((r) => r.state === 'PARKED') ?? null);
  h.prisma.assistantProposal.findMany = jest.fn(async () => kept.filter((r) => r.state === 'PARKED'));
  h.prisma.assistantProposal.update = jest.fn(async ({ where, data }: any) => Object.assign(kept.find((r) => r.id === where.id) ?? {}, data));
  h.prisma.person.findFirst = jest.fn(async () => MOSES);
  const written: any[] = [];
  h.prisma.commitment = { ...(h.prisma.commitment ?? {}), create: jest.fn(async ({ data }: any) => { written.push(data); return { id: 'c-new', ...data }; }) };
  const ask = async (m: string) => textOf(await h.service.respond('org-a', MOSES.id, m));
  const onWhatsApp = async (m: string) => textOf(await h.service.respondOnWhatsApp('org-a', MOSES.id, m));
  return { ask, onWhatsApp, kept, written, seen, service: h.service };
}

/* As the model reads each of his messages: the aim in his words, without the day, and the day he gave. */
const asTheModelReadsIt = () => ({ promise: 'Finish the last five rainwater tanks', dueOn: '2027-03-15' });

describe('Moses asks for his new aim to be written down', () => {
  beforeEach(() => { jest.useFakeTimers({ now: TODAY, doNotFake: ['nextTick', 'setImmediate', 'setTimeout', 'setInterval', 'queueMicrotask'] }); });
  afterEach(() => { jest.useRealTimers(); });

  it.each([
    ['his first words, in Ask', FIRST],
    ['his answer with the place and the day', AGAIN],
    ["the reply's own example", THE_EXAMPLE],
  ])('%s are asked back once, with 15 March', async (_, said) => {
    const m = moses(asTheModelReadsIt);
    const reads = await m.ask(said);
    console.log(`WHAT MOSES READS\n> ${said}\n< ${reads}`);
    expect(reads).toBe('Shall I add "Finish the last five rainwater tanks" as something you will do by Monday 15 March?');
    expect(reads).not.toMatch(/25 January|What will you do, and by when/);
    /* The model is shown his words and the day it is, so "mid March" is this year's. */
    expect(m.seen[0]).toContain('Today is Saturday 2027-01-23.');
    expect(m.seen[0]).toContain(said);
  });

  it('on WhatsApp too, and his yes writes the aim due on 15 March', async () => {
    const m = moses(asTheModelReadsIt);
    expect(await m.onWhatsApp(FIRST)).toBe('Shall I add "Finish the last five rainwater tanks" as something you will do by Monday 15 March?');
    const done = await m.onWhatsApp('Yes');
    console.log(`AFTER HIS YES\n< ${done}`);
    expect(done).toBe('I have added "Finish the last five rainwater tanks" as something you will do by Monday 15 March.');
    expect(m.written).toEqual([expect.objectContaining({ personExternalId: 'moses', text: 'Finish the last five rainwater tanks', dueSaid: 'by Monday 15 March', dueAt: new Date('2027-03-15T00:00:00.000Z'), state: 'OPEN' })]);
  });

  it('an aim with no day is asked back without one, and never given a day he did not say', async () => {
    const m = moses(() => ({ promise: 'Finish the last five rainwater tanks' }));
    expect(await m.ask('Please write down that I will finish the last five rainwater tanks.')).toBe('Shall I add "Finish the last five rainwater tanks" as something you will do?');
  });
});

describe('his aim is written in the check-in it belongs to (retest 34, D-03-R34-01)', () => {
  beforeEach(() => { jest.useFakeTimers({ now: TODAY, doNotFake: ['nextTick', 'setImmediate', 'setTimeout', 'setInterval', 'queueMicrotask'] }); });
  afterEach(() => { jest.useRealTimers(); });

  /* Stored apart from R8-03, Ask listed it while his My work read "You have not said you would do anything yet." and his R8-03 board read none. */
  it('is asked back and written as an R8-03 promise, which My work and the board read, and never kept apart', async () => {
    const R803 = { groundId: 'g-r803', ground: { label: 'R8-03 Kakumiro water tank repairs' } };
    const m = moses((content) => ({ ...asTheModelReadsIt(), ...(content.includes('g-r803: the check-in "R8-03 Kakumiro water tank repairs"') ? { which: 'g-r803' } : {}) }));
    const h: any = (m.service as any).prisma;
    h.groundParticipant.findMany = jest.fn(async () => [R803, { groundId: 'g-hoima', ground: { label: 'S3-03 Hoima malaria nets' } }]);
    h.groundParticipant.findFirst = jest.fn(async ({ where }: any) => (where.groundId === 'g-r803' && where.userId === MOSES.linkedUserId ? { id: 'gp-moses' } : null));
    const inTheCheckIn: any[] = [];
    h.groundCommitment = { create: jest.fn(async ({ data }: any) => { inTheCheckIn.push(data); return { id: 'gc-new', ...data }; }) };
    const asked = await m.ask('My old plan of three tanks a week is gone now, good. Please write down my new aim: I will finish the last five rainwater tanks by Monday 15 March.');
    expect(asked).toBe('Shall I add "Finish the last five rainwater tanks" as something you will do by Monday 15 March, in "R8-03 Kakumiro water tank repairs"?');
    const done = await m.onWhatsApp('Yes');
    console.log(`WHAT MOSES READS\n< ${asked}\n> Yes\n< ${done}`);
    expect(done).toBe('I have added "Finish the last five rainwater tanks" as something you will do by Monday 15 March, in "R8-03 Kakumiro water tank repairs".');
    expect(inTheCheckIn).toEqual([expect.objectContaining({ groundId: 'g-r803', participantId: 'gp-moses', text: 'Finish the last five rainwater tanks', whenSaid: 'by Monday 15 March', explicit: true, status: 'UNKNOWN' })]);
    expect(m.written).toEqual([]);
  });
});

describe('the draft keeps the day he gave, and only a real one', () => {
  it('keeps a day ahead, and leaves out a day gone or one with no aim', () => {
    expect(theDraftAsChecked({ promise: 'Finish the last five rainwater tanks.', dueOn: '2027-03-15' }, TODAY)).toEqual({ promise: 'Finish the last five rainwater tanks', dueOn: '2027-03-15' });
    expect(theDraftAsChecked({ promise: 'Finish the tanks', dueOn: '2027-01-18' }, TODAY)).toEqual({ promise: 'Finish the tanks' });
    expect(theDraftAsChecked({ promise: 'Finish the tanks', dueOn: '15 March' }, TODAY)).toEqual({ promise: 'Finish the tanks' });
    expect(theDraftAsChecked({ dueOn: '2027-03-15' }, TODAY)).toEqual({});
  });
});

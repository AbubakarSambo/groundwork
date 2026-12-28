import * as theAccount from '../account/the-account';
import { whatIsNewToTell, rememberWhatTheMorningSaid, stillOpenFromBefore } from './what-the-morning-said';
import { hasBeenToldOnce, nowToldOnce } from './a-message-sent-once';
import { aNumberInWords } from './a-number-in-words';

/**
 * WHAT THE LEAD WAS TOLD (release test, 22 November 2026, bug 34). Wairimu read the same words four mornings running. What each morning
 * told is kept, with how it stood; a later morning leaves out what stands as it did and says how many are still open.
 */
function aStore() {
  const rows = new Map<string, any>();
  return {
    platformSetting: {
      findUnique: jest.fn(async ({ where }: any) => (rows.has(where.key) ? { key: where.key, value: rows.get(where.key) } : null)),
      create: jest.fn(async ({ data }: any) => { if (rows.has(data.key)) throw new Error('exists'); rows.set(data.key, data.value); return data; }),
      update: jest.fn(async ({ where, data }: any) => { rows.set(where.key, data.value); return data; }),
      findMany: jest.fn(async ({ where, orderBy, take }: any) => [...rows.entries()]
        .filter(([k]) => k.startsWith(where.key.startsWith) && k < where.key.lt)
        .sort(([a], [b]) => (orderBy?.key === 'desc' ? b.localeCompare(a) : a.localeCompare(b)))
        .slice(0, take ?? Infinity).map(([key, value]) => ({ key, value }))),
    },
  };
}

describe('what the lead was told', () => {
  /* Changed 27 December 2026 (the Busara run, B2.3): what was told is kept by the thing and how it stood on the record, for as long as it is
     open, and no longer by the words of the day before. A risk is written in other words each day, and Jabari was told five days running
     that one proposal was due on Monday 11 October. */
  const PROPOSAL = (text: string) => ({ groundId: 'g', is: ['risk:i-1'], text });
  const world = (item: { stage: string; due: string; saidBy?: string } = { stage: 'Need established', due: '2027-10-11' }) => {
    const prisma = aStore();
    jest.spyOn(theAccount, 'theAccountOf').mockImplementation(async () => ({
      wall: { theLeadsParticipantId: 'p-jabari' }, waits: [], promises: [], people: [],
      items: [{ id: 'i-1', name: 'The school farm proposal', stage: item.stage, due: { day: item.due }, ownerParticipantId: 'p-jabari', details: [], files: [], waits: [], saidSince: item.saidBy ? [{ id: `l-${item.saidBy}`, participantId: item.saidBy }] : [] }],
    }) as any);
    /** One morning: whether there is a reason to write, and what was told is kept. */
    const morning = async (day: string, ...things: any[]) => {
      const news = await whatIsNewToTell(prisma, 'u-jabari', things, day);
      const said = things.map((t) => news.isNew(t));
      await news.keep();
      return said;
    };
    return { morning, item };
  };
  afterEach(() => jest.restoreAllMocks());

  it('tells one proposal when it is new, on its day, and once when the day has passed, however it is worded', async () => {
    const { morning } = world();
    const days = ['06', '07', '08', '11', '12', '13', '14'];
    const said: string[] = [];
    for (const d of days) if ((await morning(`2027-10-${d}`, PROPOSAL(`Written again on the ${d}th in other words.`)))[0]) said.push(d);
    expect(said).toEqual(['06', '11', '12']);
  });

  it('tells it again when it changed on the record, and not because the lead spoke of it', async () => {
    const { morning, item } = world({ stage: 'Need established', due: '2027-10-20' });
    expect(await morning('2027-10-06', PROPOSAL('a'))).toEqual([true]);
    item.saidBy = 'p-jabari';
    expect(await morning('2027-10-07', PROPOSAL('b'))).toEqual([false]);
    item.saidBy = 'p-somebody-else';
    expect(await morning('2027-10-08', PROPOSAL('c'))).toEqual([true]);
    item.due = '2027-10-22';
    expect(await morning('2027-10-11', PROPOSAL('d'))).toEqual([true]);
    expect(await morning('2027-10-12', PROPOSAL('d'))).toEqual([false]);
  });

  it('a thing the record does not hold is told when it stands otherwise, and one that ended and came back after a week is new', async () => {
    const { morning } = world();
    const quiet = (n: number) => ({ groundId: 'g', is: ['quiet:g'], stands: String(n), text: 'People have not answered.' });
    expect(await morning('2027-10-12', quiet(3))).toEqual([true]);
    expect(await morning('2027-10-13')).toEqual([]);
    expect(await morning('2027-10-14', quiet(3))).toEqual([false]);
    expect(await morning('2027-10-15', quiet(4))).toEqual([true]);
    expect(await morning('2027-10-29', quiet(4))).toEqual([true]);
  });

  it('is kept beside the day\'s own record, which still says the morning went', async () => {
    const prisma = aStore();
    const monday = 'direct-morning.u-wairimu.2026-11-23';
    await nowToldOnce(prisma, monday, 'sent');
    await rememberWhatTheMorningSaid(prisma, monday, ['Amani is waiting on Baraka.']);
    expect(await hasBeenToldOnce(prisma, monday)).toBe(true);
  });

  it('says how many told before are still open, in one plain sentence', () => {
    /* Changed 22 December (the 21 December demo run, F4.E4): the count alone did not say which thing; each is named in its short form. */
    expect(stillOpenFromBefore([], aNumberInWords)).toBeNull();
    expect(stillOpenFromBefore([{ text: 'The memo on the sugar bill is due on Friday 8 January. Nothing shows it was sent.', short: 'The sugar bill memo is due on Friday 8 January' }], aNumberInWords))
      .toBe('One thing from before is still open, and your board has it. The sugar bill memo is due on Friday 8 January.');
    expect(stillOpenFromBefore([{ text: 'Tunde owes the boiler letter. He said so on Monday.' }, { text: 'Ngozi has not checked in.' }, { text: 'The demurrage starts on Friday.' }], aNumberInWords))
      .toBe('Three things from before are still open, and your board has them all. Tunde owes the boiler letter. Ngozi has not checked in. The demurrage starts on Friday.');
  });
});

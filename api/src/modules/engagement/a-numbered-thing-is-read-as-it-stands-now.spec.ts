import { anEmailAsRead } from './an-email-as-it-is-read-for-specs';
import { theParagraph } from './the-direct-morning';
import { theMorningByEmail } from './the-morning-by-email';
import { rememberWhatTheMorningSaid, theNumberedThingsSheWasSent, theDirectMorningsKey, theNumberedThingsAsTheyStandNow, aNumberedThing } from './what-the-morning-said';

/**
 * A NUMBERED THING IS READ AS ITS RECORD STANDS WHEN SHE ASKS (the 21 December demo run, F5.E5).
 *
 * Fatima's Monday morning numbered the packaging machinery reply as "was expected by Tuesday 5 January 2027 and has not arrived". A minute
 * after it went, Tunde wrote "Done. The ministry has replied on the packaging machinery.", and the record set the item done on his word.
 * Her "Tell me more about number 2" was answered "the reply is now overdue and no reply has arrived": Ask was handed the morning's words
 * alone. Each number now keeps the record it is about, and Ask is handed that record as it stands, in the one wording every reader uses.
 * The whole pattern: an item moved after the morning (said done, nothing filed), an item that did not move, a wait that ended, a wait still
 * waited for, a number about something with no record of its own, and a record that is gone.
 *
 * CHANGED 24 DECEMBER (one-source plan, step 4, part 3): the list is kept as {n, ref}, never as text used as a fact, and each number is said
 * from the check-in's account by the one renderer, the same words the board and the morning use.
 */
const PACKAGING = 'The Ministry of Finance reply on the Import Duty Exemption Certificate for the packaging machinery was expected by Tuesday 5 January 2027 and has not arrived.';
const HEARING = 'The memo for the sugar bill is due to the House Committee on Industry by Friday 8 January.';
const SPARES = 'Tunde is waiting on the Ministry of Finance for the spare parts approval.';
const DIFF = 'The cash book and the bank statement differ by ₦12,000.';
const SENT = '2027-01-11T07:15:00.000Z';

const morning = (groundId: string, label: string, lines: [string, string][]) => ({
  groundId, label,
  parts: [{ key: 'needsYou', heading: 'What needs you today', lead: 'Needs you today:', lines: lines.map(([ref, text]) => ({ text, rank: 1, ref })) }],
}) as any;
const MORNINGS = [morning('g-federal', 'Federal requests', [['risk-packaging', PACKAGING], ['wait-spares', SPARES], ['difference-d1', DIFF]]), morning('g-assembly', 'National Assembly', [['risk-hearing', HEARING]])];

const world = () => {
  const settings = new Map<string, any>();
  const items: any[] = [
    {
      id: 'packaging', groundId: 'g-federal', kind: 'office item', name: 'Import Duty Exemption Certificate for the packaging machinery', stage: 'Done', ownerParticipantId: 'p-tunde', createdAt: new Date('2027-01-04T08:00:00Z'),
      fields: { 'Amount at stake': '₦92,500,000', _stages: [{ stage: 'Waiting on someone else', on: '2027-01-08T07:57:14.676Z', by: 'check-in' }, { stage: 'Done', on: '2027-01-11T07:21:43.201Z', by: 'check-in' }] },
    },
    {
      id: 'hearing', groundId: 'g-assembly', kind: 'office item', name: 'National Sugar Development Council (Amendment) Bill 2026', stage: 'Logged', ownerParticipantId: 'p-ngozi', createdAt: new Date('2027-01-08T07:49:41.478Z'),
      fields: { _stages: [{ stage: 'Logged', on: '2027-01-08T07:49:41.478Z', by: 'check-in' }] },
    },
    { id: 'spares', groundId: 'g-federal', kind: 'office item', name: 'TED/IDEC/2026/0418 sugar refinery spare parts', stage: 'Waiting on someone else', ownerParticipantId: 'p-tunde', fields: {}, createdAt: new Date('2027-01-04T08:00:00Z') },
  ];
  const waits: any[] = [{
    id: 'spares', groundId: 'g-federal', status: 'CLEARED', clearedAt: new Date('2027-01-11T07:30:00.000Z'), workItemId: 'spares', fromParticipantId: 'p-tunde', onParticipantId: null,
    onLabel: 'the Ministry of Finance', what: 'the spare parts approval', createdAt: new Date('2027-01-04T09:00:00.000Z'),
  }];
  const people = { 'g-federal': [{ id: 'p-tunde', userId: 'u-tunde' }, { id: 'p-fatima', userId: 'u-fatima' }], 'g-assembly': [{ id: 'p-ngozi', userId: null }, { id: 'p-fatima-2', userId: 'u-fatima' }] } as Record<string, any[]>;
  const prisma = {
    platformSetting: {
      findUnique: async ({ where }: any) => settings.get(where.key) ?? null,
      create: async ({ data }: any) => { settings.set(data.key, { ...data, value: { ...data.value, sentAt: SENT } }); return data; },
      update: async ({ where, data }: any) => { settings.set(where.key, { ...settings.get(where.key), ...data }); return data; },
      findMany: async ({ where, take }: any) => [...settings.entries()].filter(([k]) => k.startsWith(where.key.startsWith) && (where.key.lte ? k <= where.key.lte : k < where.key.lt))
        .sort(([a], [b]) => b.localeCompare(a)).slice(0, take ?? Infinity).map(([key, r]) => ({ ...r, key })),
    },
    ground: { findUnique: async ({ where }: any) => (people[where.id] ? { id: where.id, initiatorId: 'u-fatima', participants: people[where.id] } : null) },
    workItem: { findMany: async ({ where }: any) => items.filter((i) => i.groundId === where.groundId) },
    groundDependency: { findMany: async ({ where }: any) => waits.filter((w) => w.groundId === where.groundId) },
    groundParticipant: { findMany: async ({ where }: any) => [
      { id: 'p-fatima', groundId: 'g-federal', userId: 'u-fatima', partyType: 'INITIATOR', createdAt: new Date('2027-01-01'), nameGiven: null, user: { firstName: 'Fatima', lastName: 'Bello' } },
      { id: 'p-tunde', groundId: 'g-federal', userId: 'u-tunde', partyType: 'PARTICIPANT', createdAt: new Date('2027-01-02'), nameGiven: null, user: { firstName: 'Tunde', lastName: 'Adeyemi' } },
      { id: 'p-fatima-2', groundId: 'g-assembly', userId: 'u-fatima', partyType: 'INITIATOR', createdAt: new Date('2027-01-01'), nameGiven: null, user: { firstName: 'Fatima', lastName: 'Bello' } },
      { id: 'p-ngozi', groundId: 'g-assembly', userId: null, partyType: 'PARTICIPANT', createdAt: new Date('2027-01-02'), nameGiven: 'Ngozi Eze', user: null },
    ].filter((p) => !where?.groundId || p.groundId === where.groundId) },
  };
  return { prisma, items, waits };
};
const NOW = new Date('2027-01-11T09:00:00.000Z');
const SENT_LIST = [aNumberedThing(1, 'g-federal', 'risk-packaging', PACKAGING), aNumberedThing(2, 'g-federal', 'wait-spares', SPARES), aNumberedThing(3, 'g-federal', 'difference-d1', DIFF), aNumberedThing(4, 'g-assembly', 'risk-hearing', HEARING)];
const standsNow = async (prisma: any, numbered: any[]) => theNumberedThingsAsTheyStandNow(prisma, { numbered, sentAt: SENT }, NOW);

describe('each numbered thing keeps the record it is about', () => {
  it('the message and the email both keep, for each number, the record it is about, in the same order as its words', () => {
    const phone = theParagraph(MORNINGS, 5000);
    expect(phone.items).toEqual([PACKAGING, SPARES, DIFF, HEARING]);
    /* Changed 24 December 2026 (recording 9, F4.E4): a risk is kept as the risk on its item, so Ask reads the risk, not the item alone.
       Changed 25 December 2026 (recording 10, F4): each number keeps the words she read too, so a risk no longer served still opens on them. */
    expect(phone.numbered).toEqual([
      { n: 1, groundId: 'g-federal', item: 'packaging', risk: true, words: PACKAGING }, { n: 2, groundId: 'g-federal', wait: 'spares', words: SPARES },
      { n: 3, groundId: 'g-federal', words: DIFF }, { n: 4, groundId: 'g-assembly', item: 'hearing', risk: true, words: HEARING },
    ]);
    /* Changed 30 December 2026 (every email looks right): the email says three things and how many more are on the board, so it numbers those three. */
    const email = theMorningByEmail('Fatima', MORNINGS, 'https://app.test/today');
    expect(email.numbered).toEqual(phone.numbered.slice(0, 3));
    expect(anEmailAsRead(email).words).toContain('1 more thing is open on your board.');
  });

  it('a number cut from a short message takes its record with it, so the numbers stay beside their words', () => {
    const short = theParagraph(MORNINGS, 300);
    expect(short.numbered).toHaveLength(short.items.length);
    short.numbered.forEach((x, i) => expect(x.n).toBe(i + 1));
  });

  it('the morning remembers each number with its record, and Ask reads them back with the time it was sent', async () => {
    const { prisma } = world();
    const key = theDirectMorningsKey('u-fatima', '2027-01-11');
    const email = theMorningByEmail('Fatima', MORNINGS, 'https://app.test/today');
    await rememberWhatTheMorningSaid(prisma, key, ['x'], email.numbered);
    const sent = await theNumberedThingsSheWasSent(prisma, 'u-fatima', '2027-01-11');
    expect(sent).toEqual({ day: '2027-01-11', numbered: email.numbered, sentAt: SENT });
  });
});

describe('where each numbered thing stands when she asks', () => {
  it('Fatima\'s number 1: the item Tunde said is done after the morning went is said as done on his word, and as having moved since', async () => {
    const { prisma } = world();
    const [now] = await standsNow(prisma, [SENT_LIST[0]]);
    console.log(`WHAT ASK IS HANDED FOR NUMBER 1\n${now}`);
    /* Changed 25 December 2026 (recording 10, F4): the line she read opens it, so the number is the one she read, and where it stands now
       follows, from the account: "has not arrived" is only ever what the morning said, never what is so now. */
    expect(now.startsWith(`1. ${PACKAGING} Here is where it stands now, as the record holds it. Import Duty Exemption Certificate for the packaging machinery is `)).toBe(true);
    expect(now).toContain('It came to stand like this after the morning message was sent, from what was said in a check-in.');
    expect(now.slice(`1. ${PACKAGING}`.length)).not.toMatch(/has not arrived/);
  });

  it('an item that has not moved since the morning is said as it stands, with nothing said about a change', async () => {
    const { prisma } = world();
    const [hearing] = await standsNow(prisma, [SENT_LIST[3]]);
    expect(hearing.startsWith(`4. ${HEARING} Here is where it stands now, as the record holds it. National Sugar Development Council (Amendment) Bill 2026 is `)).toBe(true);
    expect(hearing).not.toContain('after the morning message was sent');
  });

  it('a wait is said from the wait and from the item it is linked to: one that ended says so, one still open says so', async () => {
    const { prisma, waits } = world();
    const [ended] = await standsNow(prisma, [SENT_LIST[1]]);
    console.log(`WHAT ASK IS HANDED FOR NUMBER 2\n${ended}`);
    expect(ended).toContain('Tunde Adeyemi was waiting on the Ministry of Finance for the spare parts approval');
    expect(ended).toContain('that ended on Monday 11 January');
    expect(ended).toContain('TED/IDEC/2026/0418 sugar refinery spare parts');
    waits[0].status = 'WAITING'; waits[0].clearedAt = null;
    const [open] = await standsNow(prisma, [SENT_LIST[1]]);
    expect(open).toContain('Tunde Adeyemi is waiting on the Ministry of Finance for the spare parts approval, since at least Monday 4 January');
  });

  it('a number with no record of its own is said by its words, and one whose record is gone says so', async () => {
    const { prisma } = world();
    expect(await standsNow(prisma, [SENT_LIST[2], aNumberedThing(5, 'g-federal', 'risk-gone', 'x'), aNumberedThing(6, 'g-federal', 'wait-gone', 'y')])).toEqual([
      `3. ${DIFF}`, '5. x The record no longer holds what this was about.', '6. y The record no longer holds what this was about.',
    ]);
  });
});

/*
 * A RISK'S NUMBER IS THE RISK, NOT ONLY ITS ITEM (the 21 December demo run, recording 9, F4.E4). Fatima's Friday list said "2. Demurrage on the two
 * containers at Apapa port starts on Friday 8 January.", the risk the writer kept on the spare parts IDEC, the item it holds up most. The list kept
 * number 2 as that item alone, and her "Tell me more about number 2." was answered "Number 2 is IDEC for the spare parts".
 */
describe('a numbered risk, when she asks about it', () => {
  const DEMURRAGE = 'Demurrage on the two containers at Apapa port starts on Friday 8 January.';
  const withTheRisk = () => {
    const w = world();
    w.items.find((i) => i.id === 'spares')!.fields = { _risk: {
      key: 'k1', actBy: '2027-01-08', writtenOn: '2027-01-08T03:00:00.000Z', inShort: DEMURRAGE,
      says: { toTheLead: 'Unless the ministry approves the IDEC, the two containers at Apapa port cannot be cleared, and demurrage starts on Friday 8 January.', toTheTeam: '' },
    } };
    return w;
  };

  it('number 2 opens on the demurrage she read, then the spare parts it is a risk on, never on the item alone', async () => {
    const { prisma } = withTheRisk();
    const [two] = await standsNow(prisma, [aNumberedThing(2, 'g-federal', 'risk-spares', DEMURRAGE)]);
    console.log(`WHAT ASK IS HANDED FOR FATIMA'S NUMBER 2\n${two}`);
    expect(two.startsWith(`2. ${DEMURRAGE} Here is where it stands now, as the record holds it. Unless the ministry approves the IDEC`)).toBe(true);
    expect(two).toContain('It is a risk on TED/IDEC/2026/0418 sugar refinery spare parts, which is ');
    expect(two).not.toMatch(/^2\. TED\/IDEC/);
  });

  /* Changed 25 December 2026 (recording 10, F4): this read a risk no longer served by its item alone, and Fatima's "Tell me more about number
     2" was answered "Number 2 is the IDEC for the spare parts" once Tunde said it was done. It still opens on the demurrage she read. */
  it('a risk no longer kept still opens on the demurrage she read, then its item as it stands now', async () => {
    const { prisma } = world();
    const [two] = await standsNow(prisma, [aNumberedThing(2, 'g-federal', 'risk-spares', DEMURRAGE)]);
    console.log(`WHAT ASK IS HANDED FOR FATIMA'S NUMBER 2, ITS RISK NO LONGER SERVED\n${two}`);
    expect(two.startsWith(`2. ${DEMURRAGE} Here is where it stands now, as the record holds it. TED/IDEC/2026/0418 sugar refinery spare parts is `)).toBe(true);
  });
});

/**
 * A RISK AN ANSWER OR A PROOF HAS OVERTAKEN IS NOT SAID AS IT STOOD BEFORE (the Busara recording, B4.1 and B4.5).
 *
 * On Monday 8 November Rafiki wrote "The design report for Mavuno Demo Trust is done. They accepted it on Friday." A minute later the
 * same-day message told Rafiki "The design report was due on Friday 5 November, with nothing filed that shows it yet", from the risk written
 * at six that morning: his words were on the record at once, and the item had not been read again. On 29 November the invoices board said
 * "100% of what's due is paid, with proof" and beside it that MDT-001 "is still invoiced with nothing filed", from the risk written before
 * the bank slip was filed. One store, one cause: every reader reads the risk through theRisksOn, which asks what came after it was read.
 */
import { anEmailAsRead } from '../engagement/an-email-as-it-is-read-for-specs';
import { theRisksAsThisReaderReadsThem, theRisksOn, theRiskKeptOn, writeTheRisks, RISK_KEPT } from './the-risk-writer';
import { tellTheLeadsTheSameDay } from '../engagement/a-risk-told-the-same-day';
import { answeringBothReadings } from './the-risk-writers-two-readings.stand-in';

const WRITTEN = '2027-11-08T03:00:00.000Z';
const SAID = '2027-11-08T07:00:36.732Z';
const NOW = new Date('2027-11-08T07:02:00Z');
const THE_RISK = 'The design report was due on Friday 5 November, with nothing filed that shows it yet.';
const HIS_WORDS = 'The design report for Mavuno Demo Trust is done. They accepted it on Friday.';
const LEAD = { runsIt: true, participantId: null };

const kept = (over: Record<string, unknown> = {}) => ({
  key: 'k', says: { toTheLead: THE_RISK, toTheTeam: null }, actBy: '2027-11-05', inShort: THE_RISK, cost: null, restsOn: null, restsOnShared: true,
  actsParticipantId: null, cameFrom: null, aboutDifferences: [], aboutWaits: [], alsoOn: [], writtenOn: WRITTEN, writtenWith: 'test', ...over,
});
const turn = (content: string) => ({ id: 't-1', role: 'PERSON', content, createdAt: new Date(SAID) });
const line = (text: string, type = 'PROGRESS', at = SAID) => ({ id: 'l-1', participantId: 'p-rafiki', text, type, aboutParticipantId: null, standing: 'said', disputedAt: null, replacedAt: null, createdAt: new Date(at), checkInId: 'c-1', checkIn: null });
const slip = (at: string, countsAs: string | null = 'A payment') => ({ id: 'e-1', workItemId: 'i-report', documentId: 'd-1', readAs: 'The bank slip', countsAs, shows: 'USD 36,000 was credited', createdAt: new Date(at), participantId: 'p-rafiki', document: null });

function theCheckIn(o: { turns?: any[]; lines?: any[]; filed?: any[]; stage?: string; stages?: any[]; risk?: Record<string, unknown> } = {}) {
  const items: any[] = [
    { id: 'i-report', kind: 'milestone', name: 'the design report', stage: o.stage ?? 'Design', dueAt: new Date('2027-11-05T00:00:00Z'), ownerParticipantId: 'p-rafiki', sourceEntryId: null, createdAt: new Date('2027-10-19T07:00:00Z'), fields: { [RISK_KEPT]: kept(o.risk), ...(o.stages ? { _stages: o.stages } : {}) } },
    { id: 'i-pilot', kind: 'milestone', name: 'pilot complete', stage: 'Planned', dueAt: new Date('2027-11-12T00:00:00Z'), ownerParticipantId: 'p-rafiki', sourceEntryId: null, createdAt: new Date('2027-10-19T07:00:00Z'), fields: { [RISK_KEPT]: kept({ key: 'k2', says: { toTheLead: 'Pilot complete could miss its deadline on Friday 12 November.', toTheTeam: null }, inShort: null, actBy: '2027-11-08' }) } },
  ];
  const people = [{ id: 'p-rafiki', userId: 'u-rafiki', nameGiven: null, leftAt: null, managingOnly: false, partyType: 'INITIATOR', createdAt: new Date('2027-10-01'), user: { firstName: 'Rafiki' } }];
  const told: any[] = [];
  const tables: Record<string, any> = {
    ground: {
      findUnique: async () => ({ id: 'g', label: 'Savings groups', organizationId: 'org', initiatorId: 'u-rafiki', brief: null, scenario: null, whoSeesTargets: 'THEIR_OWN', peersVisibleToEachOther: true, participants: people }),
      findMany: async () => [{ id: 'g', label: 'Savings groups', organizationId: 'org', initiatorId: 'u-rafiki', scenario: null, overWhatsApp: true, workingDays: null }],
    },
    user: { findUnique: async () => ({ firstName: 'Rafiki', email: 'rafiki@demo.test', phoneNumber: null, organizationId: 'org' }), findMany: async () => [] },
    workItem: {
      findMany: async (q: any) => items.filter((i) => !q?.where?.id?.in || q.where.id.in.includes(i.id)),
      findUnique: async ({ where }: any) => items.find((i) => i.id === where.id) ?? null,
      update: async ({ where, data }: any) => { const i = items.find((x) => x.id === where.id); i.fields = data.fields; return i; },
    },
    recordEntry: { findMany: async (q: any) => (q?.where?.id || q?.where?.standing || q?.where?.replacedAt?.not === null || q?.where?.anchoredDocumentId ? [] : o.lines ?? []) },
    checkIn: { findMany: async (q: any) => (q?.select?.turns ? [{ id: 'c-1', participantId: 'p-rafiki', sessionNumber: 1, sessionReport: null, turns: o.turns ?? [] }] : []) },
    groundParticipant: { findMany: async () => people },
    itemEvidence: { findMany: async () => o.filed ?? [] },
    organization: { findUnique: async () => ({ timeZone: 'Africa/Nairobi', timezone: 'Africa/Nairobi' }) },
    notification: { create: async (x: any) => { told.push(x.data); return x.data; } },
  };
  const prisma: any = new Proxy(tables, { get: (t, m: string) => t[m] ?? new Proxy({}, { get: (_x, f: string) => async () => (/^findMany|groupBy/.test(f) ? [] : /count/.test(f) ? 0 : null) }) });
  return { prisma, items };
}
const read = async (o: Parameters<typeof theCheckIn>[0], now = NOW) => (await theRisksAsThisReaderReadsThem(theCheckIn(o).prisma, 'g', LEAD, now)).map((r) => r.itemId);

describe('a risk is not said once something newer about its item is on record', () => {
  it('nothing new: both risks are said', async () => {
    expect(await read({})).toEqual(['i-report', 'i-pilot']);
  });

  it('B4.1: the words said a minute ago, which no read holds yet, name the item: its risk waits, and the other item keeps its own', async () => {
    expect(await read({ turns: [turn(HIS_WORDS)] })).toEqual(['i-pilot']);
  });

  it('B4.1: once they are read onto the record and before the risk is written again, it still waits', async () => {
    expect(await read({ lines: [line(HIS_WORDS)] })).toEqual(['i-pilot']);
    expect(await read({ stage: 'Accepted', stages: [{ by: 'check-in', on: SAID, stage: 'Accepted' }] })).toEqual(['i-pilot']);
  });

  it('B4.5: a payment slip filed after the risk was written', async () => {
    expect(await read({ filed: [slip(SAID)] })).toEqual(['i-pilot']);
  });

  it('the one place serves it to every reader: the store itself leaves it out', async () => {
    const { prisma } = theCheckIn({ filed: [slip(SAID)] });
    expect((await theRisksOn(prisma, 'g', NOW)).map((r) => r.itemId)).toEqual(['i-pilot']);
  });
});

describe('a true risk is never hidden', () => {
  it('words that name another thing, or were known when it was written, leave it', async () => {
    expect(await read({ turns: [turn('The farm team has a new partner list.')] })).toContain('i-report');
    expect(await read({ lines: [line(HIS_WORDS, 'PROGRESS', '2027-11-07T10:00:00Z')] })).toContain('i-report');
    expect(await read({ filed: [slip('2027-11-07T10:00:00Z')] })).toContain('i-report');
  });

  it('a new problem on it, a promise about it, or a file that proves nothing leaves it', async () => {
    expect(await read({ lines: [line('The design report is stuck with the printer.', 'BLOCKER')] })).toContain('i-report');
    expect(await read({ lines: [line('I will send the design report on Thursday.', 'COMMITMENT')] })).toContain('i-report');
    expect(await read({ filed: [slip(SAID, null)] })).toContain('i-report');
  });

  it('said to be done, with nothing filed: read again since, it is said, as said without proof', async () => {
    expect(await read({ stage: 'Accepted', lines: [line(HIS_WORDS)], risk: { writtenOn: '2027-11-08T07:01:30.000Z' } })).toContain('i-report');
  });

  it('a rewrite that comes to the same risk says it again, and it keeps the day it was first written', async () => {
    const { prisma, items } = theCheckIn({ lines: [line(HIS_WORDS)], risk: { says: { toTheLead: THE_RISK, toTheTeam: null } } });
    const answer = { risks: [{ item: 'i-report', says_to_the_lead: [{ says: 'The design report has nothing filed that shows it.', about: [{ ref: 'i-report', fact: 'name' }] }], in_short: 'It has no proof.', latest_useful_date: '2027-11-05', cost: null, rests_on: '', who_acts: '', from_what_was_just_said: false, differences: [], waits: [], also_items: [], day_moved_by: '' }] };
    const doors = { prisma, anthropic: answeringBothReadings({ extract: async () => answer }) as any, history: async () => null };
    await writeTheRisks(doors, 'g', new Date('2027-11-08T03:00:00Z'));
    expect((await theRisksOn(prisma, 'g', NOW)).map((r) => r.itemId)).toEqual([]);
    const first = theRiskKeptOn(items[0].fields)!;
    await writeTheRisks(doors, 'g', new Date('2027-11-08T07:05:00Z'));
    const again = theRiskKeptOn(items[0].fields)!;
    expect(again.writtenOn).toBe(first.writtenOn);
    expect(again.readOn).toBe('2027-11-08T07:05:00.000Z');
    expect((await theRisksOn(prisma, 'g', new Date('2027-11-08T07:06:00Z'))).map((r) => r.itemId)).toEqual(['i-report']);
  });
});

describe('the same-day message', () => {
  const NOON = new Date('2027-11-08T10:15:00Z');
  const send = async (o: Parameters<typeof theCheckIn>[0]) => {
    const sent: string[] = [];
    await tellTheLeadsTheSameDay({ prisma: theCheckIn(o).prisma, frontendUrl: 'http://x', whatsapp: { isEnabled: async () => false, sendFor: async () => ({ sent: false }) }, email: { sendTheMessageByEmail: async (_e: any, _s: any, mail: any) => { sent.push(anEmailAsRead(mail).words); return 'sent'; } } } as any, NOON);
    return sent.join('\n');
  };
  it('says the design report before it is answered, and only the pilot once it is', async () => {
    expect(await send({})).toContain('The design report was due on Friday 5 November');
    const after = await send({ turns: [turn(HIS_WORDS)] });
    expect(after).toContain('Pilot complete could miss its deadline');
    expect(after).not.toContain('design report');
  });
});

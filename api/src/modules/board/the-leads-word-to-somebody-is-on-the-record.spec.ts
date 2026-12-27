import { whatTheRiskWriterReads, theRisksOnTheirOwnWorkBlock, THE_RISK_WRITER_PROMPT } from './the-risk-writer';

/**
 * A LEAD'S DECISION IS PART OF THE WORK'S RECORD, AND NOBODY IS ASKED TO ACCOUNT FOR SOMEBODY ELSE'S (channels month, run 11, R11-13).
 *
 * On 26 January Amani wrote in Ask "Approve the 84,000 for the pickup. Zawadi can pay it today", and it went to Zawadi at once (R11-8). Zawadi
 * paid on 27 January. On 28 January Joseph said in his check-in "Pickup is back. Starting Likoni routes tomorrow." and was asked: "payment
 * went out on Wednesday 27 January with no approval from Amani shown. Where does Amani's approval on that payment stand now?" Untrue, because
 * the risk writer never read what Amani sent; and the wrong person, because the risk was Amani's to act on and was put to Joseph.
 */

const AMANI = 'u-amani';
const PEOPLE = [
  { id: 'p-amani', userId: AMANI, nameGiven: null, leftAt: null, managingOnly: true, partyType: 'INITIATOR', createdAt: new Date('2027-01-01'), user: { firstName: 'Amani' } },
  { id: 'p-zawadi', userId: 'u-zawadi', nameGiven: null, leftAt: null, managingOnly: false, partyType: 'PARTICIPANT', createdAt: new Date('2027-01-02'), user: { firstName: 'Zawadi' } },
  { id: 'p-joseph', userId: 'u-joseph', nameGiven: null, leftAt: null, managingOnly: false, partyType: 'PARTICIPANT', createdAt: new Date('2027-01-03'), user: { firstName: 'Joseph' } },
];
const LINES = [
  { participantId: 'p-zawadi', text: 'The garage invoice for the field ops pickup is 84,000, it needs approval before I pay.', type: 'BLOCKER', aboutParticipantId: null, standing: null, disputedAt: null, createdAt: new Date('2027-01-26T05:30:00Z'), checkIn: null },
  { participantId: 'p-zawadi', text: 'Paid Mwembe Motors 84,000 this morning. Receipt attached.', type: 'PROGRESS', aboutParticipantId: null, standing: null, disputedAt: null, createdAt: new Date('2027-01-27T08:10:00Z'), checkIn: null },
];
const ITEMS = [{ id: 'i-pickup', kind: 'field task', name: 'Field ops pickup repair', stage: 'In progress', dueAt: null, ownerParticipantId: 'p-joseph', fields: { Amount: '84,000', Garage: 'Mwembe Motors' } }];
/* Amani's message, carried at once from Ask (a-message-is-carried.ts), and one he only said back and never sent, which is nobody's record. */
const CARRIES = [
  { kind: 'carry:1', state: 'done', principalUserId: AMANI, createdAt: new Date('2027-01-26T10:00:00Z'), details: { words: 'Approve the 84,000 for the pickup. Zawadi can pay it today.', to: { userId: 'u-zawadi', first: 'Zawadi' }, confirmedAt: '2027-01-26T10:00:05Z' } },
];

/* The person filter as the database applies it: by who sent it, or (withUserId) sent by them or passed to them. */
function thePersonMatches(c: any, where: any): boolean {
  if (where?.principalUserId) return c.principalUserId === where.principalUserId;
  if (Array.isArray(where?.OR)) return where.OR.some((o: any) => (o.principalUserId ? c.principalUserId === o.principalUserId : c.details?.to?.userId === o.details?.equals));
  return true;
}

function tumaini(items: any[] = ITEMS) {
  const asked: any[] = [];
  const tables: Record<string, any> = {
    ground: { findUnique: async () => ({ id: 'g-updates', label: 'Weekly updates', organizationId: 'org-tumaini', initiatorId: AMANI, brief: 'What you did last week and where you need help.', whatACompleteAnswerHolds: null, whoSeesTargets: 'EVERYONE', peersVisibleToEachOther: true, scenario: null, participants: PEOPLE }) },
    workItem: { findMany: async () => items },
    recordEntry: { findMany: async () => LINES },
    persistentJob: { findMany: async (q: any) => { asked.push(q); return CARRIES.filter((c) => c.state === q?.where?.state && c.kind.startsWith(q?.where?.kind?.startsWith ?? '') && thePersonMatches(c, q?.where)); } },
    organization: { findUnique: async () => ({ timeZone: 'Africa/Nairobi' }) },
  };
  const prisma: any = new Proxy(tables, {
    get: (t, model: string) => t[model] ?? new Proxy({}, { get: (_x, method: string) => async () => (/^findMany|groupBy/.test(method) ? [] : /count/.test(method) ? 0 : null) }),
  });
  return { prisma, asked };
}

describe('a lead\'s word to somebody in the check-in is on the record the risks are written from (R11-13)', () => {
  it('the writer reads Amani\'s go-ahead to Zawadi, with its day, as his own word, in his reading only', async () => {
    const { prisma, asked } = tumaini();
    const reading = await whatTheRiskWriterReads({ prisma, anthropic: null } as any, 'g-updates', new Date('2027-01-28T10:00:00Z'));
    expect(reading!.content).toContain('WHAT PEOPLE IN THE CHECK-IN TOLD EACH OTHER THROUGH GROUNDWORK');
    /* Changed 24 December 2026 (the 20-day rebuild on 3ec7c5025): the lead is named by her real id, never "[lead]", which the writer copied into its sentences' refs and the cut then dropped for every reader. */
    expect(reading!.content).toMatch(/\[p-amani\] Amani told \[p-zawadi\] Zawadi: Approve the 84,000 for the pickup\. Zawadi can pay it today\./);
    expect(reading!.content).toMatch(/On Tuesday 26 January[^\n]*\[p-amani\] Amani told \[p-zawadi\]/);
    /* What he said to one person is never handed to the reading the team's sentences are written from. */
    expect(reading!.forTheTeam).not.toContain('Approve the 84,000');
    /* Only messages that went: never one still waiting for a yes. */
    expect(asked[0].where).toMatchObject({ state: 'done', kind: { startsWith: 'carry:' } });
    expect(THE_RISK_WRITER_PROMPT).toContain('an approval or a go-ahead the lead gave there is given, and is never missing');
  });
});

describe('a person is probed only about a risk that is theirs to act on (R11-13)', () => {
  const risk = (acts: string | null) => ({ key: `k-${acts}`, says: { toTheLead: 'The pickup payment of KES 84,000 went out on Wednesday 27 January.', toTheTeam: 'The pickup payment of KES 84,000 went out on Wednesday 27 January.' }, actBy: '2027-01-29', cost: null, restsOn: null, restsOnShared: true, actsParticipantId: acts, writtenOn: '2027-01-27T10:00:00Z', writtenWith: 'test' });
  const NOW = new Date('2027-01-28T10:00:00Z');

  it('Joseph is not asked about a risk on his item that Amani is the one to act on', async () => {
    const { prisma } = tumaini([{ ...ITEMS[0], fields: { ...ITEMS[0].fields, _risk: risk(null) } }]);
    expect(await theRisksOnTheirOwnWorkBlock(prisma, 'g-updates', { runsIt: false, participantId: 'p-joseph' }, NOW)).toBe('');
    /* Amani, in a check-in of his own, is asked about it, because it is his. */
    expect(await theRisksOnTheirOwnWorkBlock(prisma, 'g-updates', { runsIt: true, participantId: 'p-amani' }, NOW)).toContain('It is yours to act on.');
  });

  it('nor about one Zawadi is the one to act on; one that is his own is still put to him first', async () => {
    const zawadis = tumaini([{ ...ITEMS[0], fields: { ...ITEMS[0].fields, _risk: risk('p-zawadi') } }]);
    expect(await theRisksOnTheirOwnWorkBlock(zawadis.prisma, 'g-updates', { runsIt: false, participantId: 'p-joseph' }, NOW)).toBe('');
    const his = tumaini([{ ...ITEMS[0], fields: { ...ITEMS[0].fields, _risk: risk('p-joseph') } }]);
    expect(await theRisksOnTheirOwnWorkBlock(his.prisma, 'g-updates', { runsIt: false, participantId: 'p-joseph' }, NOW)).toBe(
      'A RISK ON THEIR OWN WORK, READ FROM THE RECORD AGAINST TODAY. Ask about it first, before anything else the check-in needs, in your own words: where it stands now, and what is being done before the day given. Say the day and the figures as they are given here. Never say anybody is at fault, and never put a label on anybody.\n'
      + '- On Field ops pickup repair: The pickup payment of KES 84,000 went out on Wednesday 27 January. The latest useful day to act is Friday 29 January. It is yours to act on.',
    );
  });
});

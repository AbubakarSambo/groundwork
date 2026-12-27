/**
 * A CLOSE MESSAGE SAYS WHAT THE REPORT FOUND ONLY ONCE THE REPORT HAS READ THE ROUND (recording 18, F2.5).
 *
 * Tunde's Federal requests check-in 2 closed while the model could not be reached, so the read of his answers was owed. The report was still
 * the one written before his Tuesday "approved", and his close message said it found the spare parts "waiting on the Ministry of Finance" since
 * Wednesday 14 October 2026; a few lines later the risk, read from the record, said them "done on word alone". One item, two stages, in one
 * message. What the report found is said once the report holds every answer of the round, by the share's own count; the risks say the rest.
 */
const RISK = 'TED/IDEC/2026/0418 sugar refinery spare parts, with ₦185,000,000 at stake, is said to be done on word alone, while the letter from the Ministry of Finance acknowledging the IDEC application only shows receipt of the application and not approval. The latest useful day to act is Thursday 7 January. It is yours to act on.';
const STALE = 'TED/IDEC/2026/0418 sugar refinery spare parts is said to be waiting on the Ministry of Finance, and you have been waiting on that approval since Wednesday 14 October 2026.';

jest.mock('../reports/how-many-have-answered', () => ({ howManyHaveAnswered: async () => null }));
jest.mock('../board/the-risk-writer', () => ({
  ...jest.requireActual('../board/the-risk-writer'),
  whenTheRiskWriteUnderWayIsDone: async () => undefined,
  theRisksAsThisReaderReadsThem: async () => [{ text: RISK, itemId: 'i-spares', risk: { key: 'act', actBy: '2027-01-07' } }],
}));
import { RoundDigestService } from './round-digest.service';
import { digestBody } from './nothing-lands-at-3am';

const BASE = { groundLabel: 'Federal requests', sessionNumber: 2, participantCount: 1, accountsGiven: 1, permalink: 'http://localhost:5380/grounds/g-federal' };
const OWED = [{ step: 'the assessment', tries: 1, firstFailedAt: '2027-01-05T23:01:39Z', lastError: 'the model could not read the conversation', nextTryAt: '2027-01-06T00:01:39Z' }];

function theService(his: { writesOwed?: unknown; readyAt?: string | null }) {
  const tables: any = {
    ground: { findUnique: async () => ({ organizationId: 'org-halden', initiatorId: 'u-fatima', scenario: null, peersVisibleToEachOther: false, participants: [
      { id: 'gp-fatima', userId: 'u-fatima', partyType: 'INITIATOR', managingOnly: true, createdAt: new Date() },
      { id: 'gp-tunde', userId: 'u-tunde', partyType: 'PARTICIPANT', managingOnly: false, createdAt: new Date() },
    ] }) },
    report: { findUnique: async () => ({ builtAt: new Date('2027-01-05T07:14:00Z') }) },
    checkIn: { findMany: async () => [{ id: 'ci-tunde-2', participantId: 'gp-tunde', completedAt: new Date('2027-01-05T23:01:39Z'), writesOwed: his.writesOwed ?? null,
      sessionReport: his.readyAt ? { kind: 'assessment', version: 1, messages: [], measure: { readyAt: his.readyAt } } : null, turns: [] }], findFirst: async () => null },
  };
  const prisma: any = new Proxy(tables, { get: (t, m: string) => t[m] ?? new Proxy({}, { get: (_x, k: string) => async () => (k === 'findMany' ? [] : k === 'count' ? 0 : null) }) });
  const moduleRef: any = { get: () => ({ get: async () => ({ findings: [{ participantId: 'gp-tunde', text: STALE }] }) }) };
  return new RoundDigestService(prisma, {} as any, { get: () => undefined } as any, moduleRef) as any;
}

describe('Tunde\'s check-in 2 close message', () => {
  it('while the read of his answers is owed, says the risk from the record and not the report written before them', async () => {
    const mail = digestBody(await theService({ writesOwed: OWED }).theDigestFor('g-federal', 'gp-tunde', BASE));
    console.log(`WHAT TUNDE READS\n${mail}`);
    expect(mail).toContain(`Here is what is at risk. ${RISK}`);
    expect(mail).not.toContain('Here is what the report found');
    expect(mail).not.toContain('since Wednesday 14 October 2026');
  });

  it('once his answers are read and the report has not been written from them, still says only the risk', async () => {
    const mail = digestBody(await theService({ readyAt: '2027-01-06T00:47:43Z' }).theDigestFor('g-federal', 'gp-tunde', BASE));
    expect(mail).not.toContain('Here is what the report found');
    expect(mail).toContain(RISK);
  });

  it('once the report has read them, says what it found and the risk', async () => {
    const mail = digestBody(await theService({ readyAt: '2027-01-05T07:00:00Z' }).theDigestFor('g-federal', 'gp-tunde', BASE));
    expect(mail).toContain(`Here is what the report found. ${STALE}`);
    expect(mail).toContain(RISK);
  });
});

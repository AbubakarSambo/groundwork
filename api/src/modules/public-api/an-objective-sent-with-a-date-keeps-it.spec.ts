import { GroundsByApiService } from './grounds-by-api.service';
import { senseCheck } from '../detectors/nobody-checked-the-management';

/**
 * AN OBJECTIVE SENT WITH A DATE KEEPS IT, AND ITS AUTHOR IS THE KEY THAT SENT IT (20-day run, day 01 retest 3, D-084). The Kodi ops tool
 * sent "Ship the payments screen to the app store by 29 January" with dueSaid "29 January", and "Hand the final icons to Aisha" with "next
 * Friday". Both were stored as words only, so the sense check said each "has no date on it", and both said authored_by "lovedida", another
 * integration's name. Now the date is read once, by the reader a check-in uses, into the field the check reads, and the author is the key.
 */
function aService() {
  const upserts: any[] = [];
  const tx = { personObjective: { upsert: jest.fn(async ({ create }: any) => { upserts.push(create); return { id: `o${upserts.length}`, kind: create.kind }; }) } };
  const prisma: any = {
    ground: { findFirst: jest.fn(async () => ({ id: 'g1' })) },
    person: { findFirst: jest.fn(async ({ where }: any) => ({ email: `${where.externalId}@kodilabs.test` })) },
    groundParticipant: { findFirst: jest.fn(async ({ where }: any) => ({ id: `p-${where.email}` })) },
    apiCredential: { findUnique: jest.fn(async ({ where }: any) => (where.clientId === 'gwc_kodi' ? { name: 'Kodi ops tool', sourceSystem: 'kodi-ops-tool' } : null)) },
    $transaction: jest.fn(async (fn: any) => fn(tx)),
  };
  return { service: new GroundsByApiService(prisma, {} as any, {} as any, {} as any, {} as any), upserts };
}
const KODI_KEY = { clientId: 'gwc_kodi' };
const SENT = [
  { externalId: 'kodi-o1', personExternalId: 'aisha', kind: 'TARGET', text: 'Ship the payments screen to the app store by 29 January', dueSaid: '29 January' },
  { externalId: 'kodi-o2', personExternalId: 'faith', kind: 'COMMITMENT', text: 'Hand the final icons to Aisha', owedToPersonExternalId: 'aisha', dueSaid: 'next Friday' },
];

describe('the Kodi ops tool sends two objectives on Monday 11 January 2027', () => {
  beforeAll(() => { jest.useFakeTimers({ now: new Date('2027-01-11T09:20:00Z'), doNotFake: ['nextTick', 'setImmediate'] }); });
  afterAll(() => { jest.useRealTimers(); });

  it('each keeps the words sent and the day they mean, as a date', async () => {
    const { service, upserts } = aService();
    await service.seedObjectives('org-kodi', 'g1', SENT as any, KODI_KEY);
    expect(upserts.map((u) => [u.dueSaid, u.dueKind, u.dueDate?.toISOString().slice(0, 10)])).toEqual([
      ['29 January', 'A_DATE', '2027-01-29'],
      /* "Next Friday" said on a Monday is the Friday of the week after, as the one day reader reads it on every board (one-source audit
         R6). The second parser read it as the coming Friday, so the objective and the board gave two different Fridays. */
      ['next Friday', 'A_DATE', '2027-01-22'],
    ]);
  });

  it('and the sense check no longer says they have no date', async () => {
    const { service, upserts } = aService();
    await service.seedObjectives('org-kodi', 'g1', SENT as any, KODI_KEY);
    const asked = senseCheck(upserts.map((u, i) => ({ externalId: SENT[i].externalId, personExternalId: SENT[i].personExternalId, text: u.text, kind: u.kind, scope: u.scope, check: u.check, dueKind: u.dueKind, owedToPersonExternalId: SENT[i].owedToPersonExternalId ?? null, seenBySubject: true, authoredBy: u.authoredBy, approvedByExternalId: null, managerExternalId: 'brian' })), 'kevin').map((q) => q.asks);
    expect(asked.filter((a) => /has no date on it/.test(a))).toEqual([]);
  });

  it('words with no one meaning stay words, and the check still asks', async () => {
    const { service, upserts } = aService();
    await service.seedObjectives('org-kodi', 'g1', [{ ...SENT[0], dueSaid: 'soon' }] as any, KODI_KEY);
    expect(upserts[0]).toMatchObject({ dueSaid: 'soon', dueKind: null, dueDate: null });
  });

  it('the author is the key that sent them, by the name it was given', async () => {
    const { service, upserts } = aService();
    await service.seedObjectives('org-kodi', 'g1', SENT as any, KODI_KEY);
    expect(upserts.map((u) => u.authoredBy)).toEqual(['Kodi ops tool', 'Kodi ops tool']);
  });
});

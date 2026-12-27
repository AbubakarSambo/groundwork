import { aCheckInSuggested, aSuggestionSaidNotNow, whatSheSaidNotNowTo, neverOfferAgain } from './a-check-in-ask-suggested';
import { WhatsAppForAnOrganisationService } from '../public-api/whatsapp-for-an-organisation.service';

/*
 * D-168 and D-183 (20-day run, day 02). Zainab's "Not now" to the vendor officers check-in lived only in the conversation, and it was offered
 * again a minute later; Peter's "Not now." to Ask's suggestion read "Your check-in is still open". These check what is kept and what is read.
 */
function aTable() {
  const rows: any[] = [];
  const match = (r: any, w: any) => Object.entries(w).every(([k, v]) => r[k] === v);
  return {
    rows,
    recommendation: {
      create: jest.fn(async ({ data }: any) => { const r = { id: `r${rows.length + 1}`, state: 'PROPOSED', ...data }; rows.push(r); return r; }),
      findMany: jest.fn(async ({ where }: any) => rows.filter((r) => match(r, where))),
      updateMany: jest.fn(async ({ where, data }: any) => { const hit = rows.filter((r) => match(r, where)); hit.forEach((r) => Object.assign(r, data)); return { count: hit.length }; }),
    },
  };
}

describe('a check-in Ask suggested, and her "not now" to it, kept on Recommendation (D-168)', () => {
  it('is kept when offered, declined by her on "not now", and read back so it is never offered again', async () => {
    const db = aTable();
    const who = { organizationId: 'org', personExternalId: 'zainab' };
    await aCheckInSuggested(db as any, { ...who, suggestion: 'a weekly check-in with your vendor officers' });
    await aCheckInSuggested(db as any, { ...who, suggestion: 'a weekly check-in with your vendor officers' });
    expect(db.rows).toHaveLength(1);
    await aSuggestionSaidNotNow(db as any, { ...who, suggestion: 'a weekly check-in with your vendor officers' });
    expect(db.rows[0]).toEqual(expect.objectContaining({ kind: 'check_in_suggested', state: 'DECLINED', resolvedByExternalId: 'zainab' }));
    expect(await whatSheSaidNotNowTo(db as any, 'org', 'zainab')).toEqual(['a weekly check-in with your vendor officers']);
    expect(neverOfferAgain(['a weekly check-in with your vendor officers'])).toMatch(/Never suggest them again/);
    expect(neverOfferAgain([])).toBe('');
  });

  it('keeps a "not now" to an offer that was never kept, declined', async () => {
    const db = aTable();
    await aSuggestionSaidNotNow(db as any, { organizationId: 'org', personExternalId: 'peter', suggestion: 'a weekly check-in with your deputy directors' });
    expect(db.rows).toEqual([expect.objectContaining({ state: 'DECLINED', body: 'a weekly check-in with your deputy directors' })]);
  });
});

describe('"Not now" on WhatsApp right after Ask asked something is Ask\'s to answer (D-183)', () => {
  function asPeter(lastAskAt: Date | null, lastOpenedAt: Date | null) {
    const svc = Object.create(WhatsAppForAnOrganisationService.prototype) as any;
    svc.prisma = {
      person: { findUnique: async () => ({ externalId: 'peter', linkedUserId: 'u-peter' }) },
      assistantTurn: { findMany: async () => (lastAskAt ? [{ createdAt: lastAskAt }] : []) },
      checkIn: { findFirst: async () => (lastOpenedAt ? { createdAt: lastOpenedAt } : null) },
    };
    return (svc.askSpokeLast as Function).call(svc, 'org', { personId: 'p-peter', userId: 'u-peter' });
  }
  const t = (m: number) => new Date(Date.UTC(2027, 0, 13, 9, m));

  it('goes to Ask when Ask spoke after his check-in was opened', async () => {
    expect(await asPeter(t(30), t(0))).toBe(true);
  });
  it('stays the check-in\'s "Not now" when his check-in was opened after Ask last spoke', async () => {
    expect(await asPeter(t(0), t(30))).toBe(false);
  });
  it('stays the check-in\'s "Not now" when he never used Ask', async () => {
    expect(await asPeter(null, t(30))).toBe(false);
  });
});

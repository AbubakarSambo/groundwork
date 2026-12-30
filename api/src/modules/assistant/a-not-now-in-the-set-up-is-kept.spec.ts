import { theModelsTurn, keepWhatTheSetUpSuggested, whatTheSetUpMayNotOffer } from './a-check-in-set-up-by-talking';

/** D-168: Zainab's "Not now for the vendor officers. Leave that one." was held only in the conversation, and the offer came back a minute later. */
describe('Zainab’s not now, in the set-up', () => {
  function aStore() {
    const rows: any[] = [];
    const matches = (r: any, w: any) => Object.entries(w).every(([k, v]) => r[k] === v);
    return {
      rows,
      recommendation: {
        create: jest.fn(async ({ data }: any) => { rows.push({ state: 'PROPOSED', ...data }); }),
        findMany: jest.fn(async ({ where }: any) => rows.filter((r) => matches(r, where))),
        updateMany: jest.fn(async ({ where, data }: any) => { const hit = rows.filter((r) => matches(r, where)); hit.forEach((r) => Object.assign(r, data)); return { count: hit.length }; }),
      },
    };
  }
  const nothing = { newOnes: [], changes: [], asked: 'talking', said: [] } as any;

  it('the suggestion is kept when made, and declined when she says not now', async () => {
    const db = aStore();
    await keepWhatTheSetUpSuggested(db, 'org', 'zainab', theModelsTurn({ reply: 'Would you like a weekly check-in with your vendor officers too?', suggests: 'a weekly check-in with your vendor officers' }, nothing, [], 'zainab', 'Set up the stock counts', []));
    expect(db.rows).toEqual([expect.objectContaining({ body: 'a weekly check-in with your vendor officers', state: 'PROPOSED' })]);
    await keepWhatTheSetUpSuggested(db, 'org', 'zainab', theModelsTurn({ reply: 'I will leave that one.', notNow: ['a weekly check-in with your vendor officers'] }, nothing, [], 'zainab', 'Not now for the vendor officers. Leave that one.', []));
    expect(db.rows).toEqual([expect.objectContaining({ state: 'DECLINED' })]);
  });

  it('the next turn of the set-up is told never to offer it again', async () => {
    const db = aStore();
    await keepWhatTheSetUpSuggested(db, 'org', 'zainab', { notNow: ['a weekly check-in with your vendor officers'] });
    expect(await whatTheSetUpMayNotOffer(db, 'org', 'zainab')).toBe('They said not now to these check-ins you suggested. Never suggest them again, and never count them as missing, unless they ask for one themselves: "a weekly check-in with your vendor officers".');
  });
});
